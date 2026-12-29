"""
User management router.
Handles user profile operations.
"""
import logging

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from sqlalchemy.orm import Session
from ...db import models
from .. import apple
from ..dependencies import get_db, get_current_user
from ..schemas import PasswordChange, UserResponse, UserUpdate
from .auth import get_password_hash, limiter, update_current_user_profile, verify_password

router = APIRouter()
logger = logging.getLogger(__name__)

@router.get("/me", response_model=UserResponse)
async def get_me(user: models.User = Depends(get_current_user)):
    """Get current authenticated user."""
    return UserResponse.model_validate(user)

@router.put("/me", response_model=UserResponse)
def update_me(
    update_data: UserUpdate,
    user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Update current user profile."""
    return update_current_user_profile(update_data, user, db)

@router.put("/me/password", response_model=UserResponse)
@limiter.limit("5/minute")
def set_password(
    request: Request,
    data: PasswordChange,
    user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Change the password, or add one to a Google or Apple account so it can sign in anywhere."""
    if user.is_guest:
        raise HTTPException(status_code=400, detail="Create an account to set a password.")
    if user.has_password and not verify_password(data.current_password or "", user.hashed_password):
        raise HTTPException(status_code=400, detail="Current password is incorrect.")
    user.hashed_password = get_password_hash(data.new_password)
    db.commit()
    db.refresh(user)
    return UserResponse.model_validate(user)

@router.delete("/me", status_code=status.HTTP_204_NO_CONTENT)
def delete_me(user: models.User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Permanently delete the account with its runs, Pokemon and activity."""
    if user.apple_refresh_token:
        try:
            apple.revoke(apple.decrypt_token(user.apple_refresh_token))
        except apple.AppleError:
            # Apple being unreachable must not stop someone deleting their data.
            logger.exception("could not revoke Apple access while deleting an account")

    # Spelled out rather than left to ON DELETE CASCADE, so it can't depend on
    # how an older database's constraints were created.
    user_id = user.id
    runs = db.query(models.GameFiles.id).filter(models.GameFiles.user_id == user_id)
    db.query(models.OwnedPokemon).filter(
        models.OwnedPokemon.game_file_id.in_(runs.scalar_subquery())).delete(synchronize_session=False)
    db.query(models.GameFiles).filter(models.GameFiles.user_id == user_id).delete(synchronize_session=False)
    db.query(models.UserActivityDay).filter(
        models.UserActivityDay.user_id == user_id).delete(synchronize_session=False)
    db.query(models.User).filter(models.User.id == user_id).delete(synchronize_session=False)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
