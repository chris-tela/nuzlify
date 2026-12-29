"""
Authentication router for JWT and OAuth-based authentication.
Handles both JWT (username/password) and Google OAuth login flows.
"""
import uuid
import secrets
from typing import Optional
from urllib.parse import urlencode, quote_plus
from datetime import datetime, timedelta, timezone
from fastapi import APIRouter, HTTPException, Depends, Request, status
from fastapi.responses import RedirectResponse
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from slowapi import Limiter
from slowapi.util import get_remote_address
from sqlalchemy.orm import Session
from jose import jwt
import bcrypt
from .. import config, google
from ..dependencies import get_db, get_current_user
from ..schemas import TokenResponse, UserRegister, UserLogin, UserResponse, UserUpdate
from ...db import models

limiter = Limiter(key_func=get_remote_address)
router = APIRouter()


# JTIs of revoked tokens. In-process only, so each worker has its own copy.
token_blacklist: set[str] = set()

security = HTTPBearer(auto_error=False)

def create_access_token(user_id: int, guest: bool = False) -> str:
    """Create a JWT access token for the user with a unique JTI.

    Guest tokens last 1 year since guests can't re-authenticate.
    """
    if guest:
        expire = datetime.now(timezone.utc) + timedelta(days=365)
    else:
        expire = datetime.now(timezone.utc) + timedelta(minutes=config.ACCESS_TOKEN_EXPIRE_MINUTES)
    payload = {"sub": str(user_id), "exp": expire, "jti": str(uuid.uuid4())}
    return jwt.encode(payload, config.SECRET_KEY, algorithm=config.ALGORITHM)

def is_token_blacklisted(jti: str) -> bool:
    """Check if a token JTI has been revoked."""
    return jti in token_blacklist

def _cleanup_expired_oauth_temp(db: Session) -> None:
    """Remove expired OAuth states and auth codes from database."""
    now = datetime.now(timezone.utc)
    from ...db.models import OAuthTemp
    db.query(OAuthTemp).filter(OAuthTemp.expires_at < now).delete(synchronize_session=False)
    db.commit()

def _truncate_to_72_bytes(password: str) -> bytes:
    """bcrypt only uses the first 72 bytes; cut there without splitting a UTF-8 character."""
    password_bytes = password.encode('utf-8')
    if len(password_bytes) <= 72:
        return password_bytes
    truncated = password_bytes[:72]
    # Drop continuation bytes left over from a character cut in half.
    while truncated and truncated[-1] & 0b11000000 == 0b10000000:
        truncated = truncated[:-1]
    return truncated

def verify_password(plain_password: str, hashed_password: str) -> bool:
    password_bytes = _truncate_to_72_bytes(plain_password)
    return bcrypt.checkpw(password_bytes, hashed_password.encode('utf-8'))

def get_password_hash(password: str) -> str:
    password_bytes = _truncate_to_72_bytes(password)
    salt = bcrypt.gensalt()
    hashed = bcrypt.hashpw(password_bytes, salt)
    return hashed.decode('utf-8')

def get_or_create_user(db: Session, google_user_info: dict) -> models.User:
    """Get existing user or create new user from Google OAuth info.

    Accounts are matched by Google ID only, never by email. The email on an
    existing account was never verified by us, so matching on it would sign a
    first-time Google user into whichever account had claimed their address.
    """
    name = google_user_info.get("name", "")
    google_id = str(google_user_info.get("id", ""))
    # Only an address Google has verified proves who owns it.
    email = google_user_info.get("email", "") if google_user_info.get("verified_email") is True else ""

    user = None
    if google_id:
        user = db.query(models.User).filter(
            models.User.oauth_provider == "google",
            models.User.oauth_provider_id == google_id
        ).first()

    if user:
        return user

    if email:
        # The verified owner takes the address back from any account holding it.
        for holder in db.query(models.User).filter(models.User.email == email).all():
            setattr(holder, 'email', None)
        db.flush()

    username = email.split("@")[0] if email else name.lower().replace(" ", "_")
    base_username = username
    counter = 1
    while db.query(models.User).filter(models.User.username == username).first():
        username = f"{base_username}_{counter}"
        counter += 1

    user = models.User(
        username=username,
        email=email if email else None,
        oauth_provider="google",
        oauth_provider_id=google_id if google_id else None,
        hashed_password=None  # OAuth users don't have passwords
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    return user

def update_current_user_profile(
    update_data: UserUpdate,
    user: models.User,
    db: Session
):
    if update_data.username is not None:
        new_username = update_data.username.strip()

        if not new_username:
            raise HTTPException(status_code=400, detail="New username is empty!")

        existing_user = db.query(models.User).filter(models.User.username == new_username,
                                                     models.User.id != user.id).first()
        
        if existing_user:
            raise HTTPException(status_code=409, detail="Username is taken!")

        user.username = new_username # type: ignore

    if update_data.email is not None:
        # Emails come only from a verified Google sign-in; a typed-in address
        # proves nothing about who owns it.
        raise HTTPException(status_code=400, detail="Email cannot be changed.")

    if update_data.email is None and update_data.username is None:
        raise HTTPException(status_code=400, detail="No field provided!")
    else:
        db.commit()
        db.refresh(user)

    return UserResponse.model_validate(user)


@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
@limiter.limit("3/minute")
def register(
    request: Request,
    user_data: UserRegister,
    db: Session = Depends(get_db),
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(security),
):
    """Register a new user, or upgrade a guest account if a guest token is provided."""
    guest_user = None
    if credentials:
        try:
            token = credentials.credentials
            payload = jwt.decode(token, config.SECRET_KEY, algorithms=[config.ALGORITHM])
            jti = payload.get("jti")
            if jti and is_token_blacklisted(jti):
                guest_user = None
            else:
                user_id_str = payload.get("sub")
                if user_id_str:
                    user = db.query(models.User).filter(models.User.id == int(user_id_str)).first()
                    if user and getattr(user, 'is_guest', False):
                        guest_user = user
        except Exception:
            guest_user = None  # Invalid token, treat as normal registration

    # The guest being upgraded may keep its own username.
    existing_query = db.query(models.User).filter(models.User.username == user_data.username)
    if guest_user:
        existing_query = existing_query.filter(models.User.id != guest_user.id)
    existing_user = existing_query.first()
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Username already exists"
        )

    if not user_data.username or len(user_data.username.strip()) == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Username cannot be empty"
        )

    if not user_data.password or len(user_data.password) < 8:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Password must be at least 8 characters"
        )

    hashed_password = get_password_hash(user_data.password)

    if guest_user:
        # Upgrade the guest row in place so its game files carry over.
        guest_user.username = user_data.username.strip()
        guest_user.hashed_password = hashed_password
        guest_user.is_guest = False
        guest_user.upgraded_at = datetime.now(timezone.utc)
        db.commit()
        db.refresh(guest_user)
        user = guest_user
    else:
        user = models.User(
            username=user_data.username.strip(),
            hashed_password=hashed_password,
        )
        db.add(user)
        db.commit()
        db.refresh(user)

    access_token = create_access_token(int(user.id))

    return TokenResponse(
        access_token=access_token,
        token_type="bearer",
        user=UserResponse.model_validate(user),
    )

@router.post("/guest", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
@limiter.limit("5/minute")
def create_guest(request: Request, db: Session = Depends(get_db)):
    """Create a guest account with a generated username. No credentials needed."""
    guest_username = f"guest_{uuid.uuid4().hex[:8]}"

    while db.query(models.User).filter(models.User.username == guest_username).first():
        guest_username = f"guest_{uuid.uuid4().hex[:8]}"

    guest_user = models.User(
        username=guest_username,
        hashed_password=None,
        is_guest=True,
    )
    db.add(guest_user)
    db.commit()
    db.refresh(guest_user)

    access_token = create_access_token(int(guest_user.id), guest=True)

    return TokenResponse(
        access_token=access_token,
        token_type="bearer",
        user=UserResponse.model_validate(guest_user),
    )

@router.post("/login", response_model=TokenResponse)
@limiter.limit("5/minute")
def login(request: Request, user_data: UserLogin, db: Session = Depends(get_db)):
    """Login with username and password."""
    user = db.query(models.User).filter(models.User.username == user_data.username).first()

    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect username or password",
            headers={"WWW-Authenticate": "Bearer"},
        )

    # OAuth accounts have no password.
    hashed_pwd = getattr(user, 'hashed_password', None)
    if not hashed_pwd:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="This account was created with OAuth. Please use OAuth to login.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if not verify_password(user_data.password, hashed_pwd):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect username or password",
            headers={"WWW-Authenticate": "Bearer"},
        )

    access_token = create_access_token(int(user.id))  # type: ignore

    return TokenResponse(
        access_token=access_token,
        token_type="bearer",
        user=UserResponse.model_validate(user)
    )

@router.post("/logout")
async def logout(credentials: HTTPAuthorizationCredentials = Depends(security)):
    """Logout endpoint — blacklists the token's JTI so it cannot be reused."""
    if credentials:
        try:
            payload = jwt.decode(
                credentials.credentials,
                config.SECRET_KEY,
                algorithms=[config.ALGORITHM],
            )
            jti = payload.get("jti")
            if jti:
                token_blacklist.add(jti)
        except Exception:
            pass  # Token already invalid, nothing to blacklist
    return {"message": "Logged out successfully"}

@router.get("/google/login")
@limiter.limit("5/minute")
async def login_google(request: Request, mode: Optional[str] = "register", db: Session = Depends(get_db)):
    """Start the Google OAuth flow and return the URL to send the user to.

    ``mode`` ("login" or "register") is stored with the state; the callback
    signs in or creates the account either way.
    """
    if not config.GOOGLE_CLIENT_ID:
        raise HTTPException(
            status_code=500,
            detail="Google OAuth not configured. Please set GOOGLE_CLIENT_ID."
        )

    _cleanup_expired_oauth_temp(db)

    if mode not in ["login", "register"]:
        mode = "register"

    state = secrets.token_urlsafe(32)
    now = datetime.now(timezone.utc)
    expires_at = now + timedelta(minutes=5)
    from ...db.models import OAuthTemp
    row = OAuthTemp(
        key=state,
        kind="oauth_state",
        payload={"mode": mode},
        expires_at=expires_at,
    )
    db.add(row)
    db.commit()

    params = {
        "response_type": "code",
        "client_id": config.GOOGLE_CLIENT_ID,
        "redirect_uri": config.GOOGLE_REDIRECT_URI,
        "scope": "openid email profile",
        "state": state,
        "access_type": "online"
    }
    auth_url = f"{config.GOOGLE_AUTHORIZATION_URL}?{urlencode(params)}"
    return {"url": auth_url}

@router.get("/google/callback")
@router.get("/callback/google")  # older path, kept so existing redirect URIs work
def google_callback(
    code: Optional[str] = None,
    state: Optional[str] = None,
    db: Session = Depends(get_db)
):
    """Handle Google OAuth callback and create/login user."""
    if not code:
        raise HTTPException(status_code=400, detail="No authorization code provided")

    if not state:
        raise HTTPException(status_code=400, detail="No state parameter provided")

    from ...db.models import OAuthTemp
    row = db.query(OAuthTemp).filter(
        OAuthTemp.key == state,
        OAuthTemp.kind == "oauth_state"
    ).first()
    if not row:
        raise HTTPException(status_code=400, detail="Invalid state parameter")

    if row.expires_at and datetime.now(timezone.utc) > row.expires_at:
        db.delete(row)
        db.commit()
        raise HTTPException(status_code=400, detail="State parameter expired")

    db.delete(row)
    db.commit()

    try:
        result = google.get_user_infos_from_google_token_url(code)

        if not result.get('status') or not result.get('user_infos'):
            frontend_url = config.FRONTEND_URL
            error_msg = "Failed to get user information from Google"
            redirect_url = f"{frontend_url}/auth/callback?error={quote_plus(error_msg)}"
            return RedirectResponse(url=redirect_url)

        # Get-or-create in both modes: "Continue with Google" should sign the
        # user in if the account exists and create it otherwise.
        user = get_or_create_user(db, result['user_infos'])

        access_token = create_access_token(int(user.id))  # type: ignore

        code = secrets.token_urlsafe(32)
        expires_at = datetime.now(timezone.utc) + timedelta(minutes=2)
        auth_row = OAuthTemp(
            key=code,
            kind="auth_code",
            payload={
                "token": access_token,
                "user": UserResponse.model_validate(user).model_dump(mode="json"),
            },
            expires_at=expires_at,
        )
        db.add(auth_row)
        db.commit()

        frontend_url = config.FRONTEND_URL
        redirect_url = f"{frontend_url}/auth/callback?code={code}"

        return RedirectResponse(url=redirect_url)

    except HTTPException as e:
        frontend_url = config.FRONTEND_URL
        error_msg = e.detail if hasattr(e, 'detail') else "Authentication failed"
        redirect_url = f"{frontend_url}/auth/callback?error={quote_plus(error_msg)}"
        return RedirectResponse(url=redirect_url)
    except Exception as e:
        frontend_url = config.FRONTEND_URL
        error_msg = f"Authentication failed: {str(e)}"
        redirect_url = f"{frontend_url}/auth/callback?error={quote_plus(error_msg)}"
        return RedirectResponse(url=redirect_url)

@router.get("/me")
async def get_me(user: models.User = Depends(get_current_user)):
    """Get current authenticated user."""
    return UserResponse.model_validate(user)


@router.post("/refresh", response_model=TokenResponse)
async def refresh_token(user: models.User = Depends(get_current_user)):
    """Issue a fresh token for the current authenticated user."""
    # A guest can't sign in again, so their long expiry has to survive a refresh.
    new_token = create_access_token(int(user.id), guest=bool(user.is_guest))
    return TokenResponse(
        access_token=new_token,
        token_type="bearer",
        user=UserResponse.model_validate(user),
    )


@router.post("/exchange-code", response_model=TokenResponse)
async def exchange_code(payload: dict, db: Session = Depends(get_db)):
    """Exchange a short-lived auth code for a JWT token.

    Used after OAuth callback to avoid passing JWT directly in URL.
    """
    from ...db.models import OAuthTemp

    code = payload.get("code")
    if not code:
        raise HTTPException(status_code=400, detail="Invalid or expired code")

    row = db.query(OAuthTemp).filter(
        OAuthTemp.key == code,
        OAuthTemp.kind == "auth_code"
    ).first()
    if not row:
        raise HTTPException(status_code=400, detail="Invalid or expired code")

    if row.expires_at and datetime.now(timezone.utc) > row.expires_at:
        db.delete(row)
        db.commit()
        raise HTTPException(status_code=400, detail="Code expired")

    code_data = row.payload
    db.delete(row)
    db.commit()

    return TokenResponse(
        access_token=code_data["token"],
        token_type="bearer",
        user=UserResponse(**code_data["user"]),
    )

