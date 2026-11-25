from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth import create_access_token, get_current_user, hash_password, verify_password
from app.db import get_db
from app.models import User
from app.schemas import (
    AuthLogin,
    AuthRegister,
    AuthTokenOut,
    PreferencesUpdate,
    UserOut,
)

router = APIRouter(prefix="/api/auth", tags=["auth"])


def _user_out(user: User) -> UserOut:
    return UserOut(
        id=user.id,
        username=user.username or user.email.split("@")[0],
        email=user.email,
        role=user.role,
        restaurant_id=user.restaurant_id,
        saved_preferences=user.saved_preferences or {},
    )


@router.post("/register", response_model=AuthTokenOut, status_code=201)
def register(payload: AuthRegister, db: Session = Depends(get_db)):
    email = payload.email.strip().lower()
    if db.scalar(select(User).where(User.email == email)):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT, detail="Email already registered"
        )
    user = User(
        username=payload.username.strip(),
        email=email,
        password_hash=hash_password(payload.password),
        role="diner",
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return AuthTokenOut(access_token=create_access_token(user), user=_user_out(user))


@router.post("/login", response_model=AuthTokenOut)
def login(payload: AuthLogin, db: Session = Depends(get_db)):
    email = payload.email.strip().lower()
    user = db.scalar(select(User).where(User.email == email))
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid credentials"
        )
    return AuthTokenOut(access_token=create_access_token(user), user=_user_out(user))


@router.get("/me", response_model=UserOut)
def me(user: User = Depends(get_current_user)):
    return _user_out(user)


@router.patch("/preferences", response_model=UserOut)
def update_preferences(
    payload: PreferencesUpdate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    prefs = dict(user.saved_preferences or {})
    updates = payload.model_dump(exclude_none=True)
    prefs.update(updates)
    user.saved_preferences = prefs
    db.commit()
    db.refresh(user)
    return _user_out(user)

