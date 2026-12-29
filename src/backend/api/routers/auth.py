"""
Authentication router for JWT and OAuth-based authentication.
Handles username/password, Google and Apple sign-in, and guest accounts.
"""
import base64
import hashlib
import hmac
import re
import logging
import uuid
import secrets
from typing import Optional
from urllib.parse import urlencode, quote_plus
from datetime import datetime, timedelta, timezone
from fastapi import APIRouter, HTTPException, Depends, Request, status
from fastapi.responses import RedirectResponse
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from slowapi import Limiter
from sqlalchemy.orm import Session
from jose import jwt
import bcrypt
from .. import apple, config, google
from ..dependencies import get_db, get_current_user
from ..rate_limits import client_key
from ..schemas import (
    AppleLogin, ExchangeCode, PasswordChange, TokenResponse, UserRegister, UserLogin, UserResponse, UserUpdate,
)
from ...db import models

# By player, not by proxy: behind Vercel and Railway the direct peer is shared by everyone.
limiter = Limiter(key_func=client_key)
router = APIRouter()
logger = logging.getLogger(__name__)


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

def _free_username(db: Session, base: str) -> str:
    base = base[:40] or "trainer"
    username = base
    counter = 1
    while db.query(models.User).filter(models.User.username == username).first():
        username = f"{base}_{counter}"
        counter += 1
    return username

def get_or_create_oauth_user(
    db: Session, provider: str, provider_id: str, email: str, username: str,
    guest: Optional[models.User] = None,
) -> models.User:
    """Get the account for a Google or Apple identity, or create it.

    Accounts are matched by the provider's user ID only, never by email. The
    email on an existing account was never verified by us, so matching on it
    would sign a first-time user into whichever account had claimed their
    address. ``email`` must be one the provider has verified, or empty.

    A new identity takes over ``guest`` in place, so a guest's runs carry over.
    """
    if not provider_id:
        raise HTTPException(status_code=400, detail="Sign-in did not return an account")
    user = db.query(models.User).filter(
        models.User.oauth_provider == provider,
        models.User.oauth_provider_id == provider_id
    ).first()
    if user:
        return user

    if email:
        # The verified owner takes the address back from any account holding it,
        # unless another provider verified it there too: that's the same person.
        holder = db.query(models.User).filter(models.User.email == email).first()
        if holder and holder.oauth_provider not in (None, provider):
            email = ""
        elif holder:
            setattr(holder, 'email', None)
            db.flush()

    user = guest or models.User(hashed_password=None)
    user.username = _free_username(db, username)
    user.email = email or None
    user.oauth_provider = provider
    user.oauth_provider_id = provider_id
    if guest:
        user.is_guest = False
        user.upgraded_at = datetime.now(timezone.utc)
    else:
        db.add(user)
    db.commit()
    db.refresh(user)
    return user

def get_or_create_user(db: Session, google_user_info: dict, guest: Optional[models.User] = None) -> models.User:
    """The account for Google's user info."""
    name = google_user_info.get("name") or ""
    # Only an address Google has verified proves who owns it.
    email = (google_user_info.get("email") or "") if google_user_info.get("verified_email") is True else ""
    username = email.split("@")[0] if email else name.lower().replace(" ", "_")
    return get_or_create_oauth_user(
        db, "google", str(google_user_info.get("id") or ""), email, username, guest)

def current_guest(credentials: Optional[HTTPAuthorizationCredentials], db: Session) -> Optional[models.User]:
    """The guest account the caller is signed in to, or None. A bad token counts as none."""
    if not credentials:
        return None
    try:
        payload = jwt.decode(credentials.credentials, config.SECRET_KEY, algorithms=[config.ALGORITHM])
        jti = payload.get("jti")
        if jti and is_token_blacklisted(jti):
            return None
        user = db.query(models.User).filter(models.User.id == int(payload["sub"])).first()
    except Exception:
        return None
    return user if user and user.is_guest else None

def _signed_in(db: Session, user: models.User, guest_id: Optional[int]) -> TokenResponse:
    """Token for ``user``, noting any runs left on the guest account they were using."""
    left = 0
    if guest_id is not None and guest_id != user.id:
        left = db.query(models.GameFiles).filter(models.GameFiles.user_id == guest_id).count()
    return TokenResponse(
        access_token=create_access_token(int(user.id)),
        user=UserResponse.model_validate(user),
        left_guest_runs=left,
    )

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
    guest_user = current_guest(credentials, db)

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
def login_google(
    request: Request,
    mode: Optional[str] = "register",
    client: Optional[str] = None,
    code_challenge: Optional[str] = None,
    db: Session = Depends(get_db),
):
    """Start the Google OAuth flow and return the URL to send the user to.

    ``mode`` ("login" or "register") is stored with the state; the callback
    signs in or creates the account either way.

    The mobile app passes ``client=mobile`` and a PKCE ``code_challenge`` (S256).
    Another app could register the same nuzlify:// scheme and receive the code,
    but can't exchange it without the verifier.
    """
    if not config.GOOGLE_CLIENT_ID:
        raise HTTPException(
            status_code=500,
            detail="Google OAuth not configured. Please set GOOGLE_CLIENT_ID."
        )

    state_payload = {}
    if client == "mobile":
        if not re.fullmatch(r"[A-Za-z0-9_-]{43}", code_challenge or ""):
            raise HTTPException(status_code=400, detail="A valid code_challenge is required")
        state_payload = {"client": "mobile", "code_challenge": code_challenge}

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
        payload={"mode": mode, **state_payload},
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
    """Handle Google's redirect: check who signed in and hand back a short-lived code.

    The account is only created or upgraded in exchange_code(), where the
    caller proves which guest they are. Doing it here would let someone start
    the flow as their own guest and have a victim finish it.
    """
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

    challenge = (row.payload or {}).get("code_challenge")
    callback_url = config.MOBILE_CALLBACK_URL if challenge else f"{config.FRONTEND_URL}/auth/callback"
    db.delete(row)
    db.commit()

    try:
        result = google.get_user_infos_from_google_token_url(code)

        if not result.get('status') or not result.get('user_infos'):
            error_msg = "Failed to get user information from Google"
            redirect_url = f"{callback_url}?error={quote_plus(error_msg)}"
            return RedirectResponse(url=redirect_url)

        code = secrets.token_urlsafe(32)
        expires_at = datetime.now(timezone.utc) + timedelta(minutes=2)
        auth_row = OAuthTemp(
            key=code,
            kind="auth_code",
            payload={
                "google": {k: result["user_infos"].get(k) for k in ("id", "email", "verified_email", "name")},
                "code_challenge": challenge,
            },
            expires_at=expires_at,
        )
        db.add(auth_row)
        db.commit()

        redirect_url = f"{callback_url}?code={code}"

        return RedirectResponse(url=redirect_url)

    except HTTPException as e:
        error_msg = e.detail if hasattr(e, 'detail') else "Authentication failed"
        redirect_url = f"{callback_url}?error={quote_plus(error_msg)}"
        return RedirectResponse(url=redirect_url)
    except Exception as e:
        error_msg = f"Authentication failed: {str(e)}"
        redirect_url = f"{callback_url}?error={quote_plus(error_msg)}"
        return RedirectResponse(url=redirect_url)

@router.get("/me")
async def get_me(user: models.User = Depends(get_current_user)):
    """Get current authenticated user."""
    return UserResponse.model_validate(user)


@router.post("/refresh", response_model=TokenResponse)
async def refresh_token(user: models.User = Depends(get_current_user)):
    """Issue a fresh token for the current authenticated user."""
    new_token = create_access_token(int(user.id))
    return TokenResponse(
        access_token=new_token,
        token_type="bearer",
        user=UserResponse.model_validate(user),
    )


@router.post("/exchange-code", response_model=TokenResponse)
def exchange_code(
    payload: ExchangeCode,
    db: Session = Depends(get_db),
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(security),
):
    """Exchange a short-lived code from the Google callback for a JWT.

    Used after the callback to avoid passing the JWT in a URL. Signs in if the
    account exists and creates it otherwise; a guest calling this keeps their runs.
    """
    from ...db.models import OAuthTemp

    row = db.query(OAuthTemp).filter(
        OAuthTemp.key == payload.code,
        OAuthTemp.kind == "auth_code"
    ).first()
    if not row:
        raise HTTPException(status_code=400, detail="Invalid or expired code")

    if row.expires_at and datetime.now(timezone.utc) > row.expires_at:
        db.delete(row)
        db.commit()
        raise HTTPException(status_code=400, detail="Code expired")

    challenge = row.payload.get("code_challenge")
    if challenge:
        digest = hashlib.sha256((payload.code_verifier or "").encode("utf-8")).digest()
        actual = base64.urlsafe_b64encode(digest).rstrip(b"=").decode("ascii")
        if not hmac.compare_digest(actual, challenge):
            raise HTTPException(status_code=400, detail="Invalid or expired code")

    google_info = row.payload["google"]
    db.delete(row)
    db.commit()

    guest = current_guest(credentials, db)
    guest_id = int(guest.id) if guest else None
    return _signed_in(db, get_or_create_user(db, google_info, guest), guest_id)


@router.post("/apple", response_model=TokenResponse)
@limiter.limit("10/minute")
def login_apple(
    request: Request,
    data: AppleLogin,
    db: Session = Depends(get_db),
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(security),
):
    """Sign in with Apple from the iOS app. A guest calling this keeps their runs."""
    try:
        claims = apple.verify_identity_token(data.identity_token, data.nonce)
        # The code works once, so a stolen identity token can't be replayed.
        refresh_token, code_owner = apple.exchange_code(data.authorization_code)
        if code_owner != claims["sub"]:
            raise apple.AppleError("Code and token belong to different people")
    except apple.AppleError as e:
        logger.warning("Apple sign-in refused: %s", e)
        raise HTTPException(status_code=401, detail="Apple sign-in failed. Please try again.")

    verified = str(claims.get("email_verified", "")).lower() == "true"
    guest = current_guest(credentials, db)
    guest_id = int(guest.id) if guest else None
    user = get_or_create_oauth_user(
        db, "apple", claims["sub"], (claims.get("email") or "") if verified else "",
        "_".join((data.name or "").lower().split()), guest)
    user.apple_refresh_token = apple.encrypt_token(refresh_token)
    db.commit()
    db.refresh(user)
    return _signed_in(db, user, guest_id)
