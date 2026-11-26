from fastapi import APIRouter, Depends, HTTPException
from google.auth.transport import requests
from google.oauth2 import id_token
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.config import GOOGLE_CLIENT_ID
from app.core.security import create_access_token, hash_password, verify_password
from app.db.session import get_db
from app.models import User
from app.schemas import GoogleRegister, UserLogin, UserRegister

router = APIRouter(tags=["authentication"])


@router.post("/register")
def register(
    user_data: UserRegister,
    db: Session = Depends(get_db)
):

    email = user_data.email.lower()

    existing_user = db.query(User).filter(
        User.email == email
    ).first()

    if existing_user:
        raise HTTPException(
            status_code=400,
            detail="Email already registered"
        )

    new_user = User(
        full_name=user_data.full_name,
        email=email,
        mobile_number=user_data.mobile_number,
        password=hash_password(user_data.password),
        auth_provider="local"
    )

    try:
        db.add(new_user)
        db.commit()
        db.refresh(new_user)

    except IntegrityError:
        db.rollback()

        raise HTTPException(
            status_code=400,
            detail="Email already registered"
        )

    return {
        "message": "Registration successful",
        "user": {
            "user_id": new_user.user_id,
            "full_name": new_user.full_name,
            "email": new_user.email
        }
    }


@router.post("/login")
def login(
    login_data: UserLogin,
    db: Session = Depends(get_db)
):

    email = login_data.email.lower()

    user = db.query(User).filter(
        User.email == email
    ).first()

    if (
        not user
        or not user.password
        or not verify_password(login_data.password, user.password)
    ):

        raise HTTPException(
            status_code=401,
            detail="Invalid email or password"
        )

    access_token = create_access_token(
        user.user_id,
        user.email
    )

    return {
        "message": "Login successful",
        "access_token": access_token,
        "token_type": "bearer",
        "user": {
            "user_id": user.user_id,
            "full_name": user.full_name,
            "email": user.email,
            "mobile_number": user.mobile_number
        }
    }


@router.post("/auth/google")
def google_auth(
    google_data: GoogleRegister,
    db: Session = Depends(get_db)
):

    try:

        google_user = id_token.verify_oauth2_token(
            google_data.credential,
            requests.Request(),
            GOOGLE_CLIENT_ID
        )

        email = google_user.get("email", "").lower()
        google_sub = google_user.get("sub")
        full_name = google_user.get("name", "")
        email_verified = google_user.get("email_verified", False)

        if not email or not google_sub or not email_verified:
            raise HTTPException(
                status_code=400,
                detail="Google account verification failed"
            )

    except HTTPException:
        raise

    except Exception:
        raise HTTPException(
            status_code=400,
            detail="Invalid Google authentication"
        )

    # Check existing Google account

    existing_google_user = db.query(User).filter(
        User.google_sub == google_sub
    ).first()

    if existing_google_user:

        access_token = create_access_token(
            existing_google_user.user_id,
            existing_google_user.email
        )

        return {
            "status": "login_success",
            "message": "Google login successful",
            "access_token": access_token,
            "token_type": "bearer",
            "user": {
                "user_id": existing_google_user.user_id,
                "full_name": existing_google_user.full_name,
                "email": existing_google_user.email,
                "mobile_number": existing_google_user.mobile_number
            }
        }

    # Check whether email already belongs to another account

    existing_email_user = db.query(User).filter(
        User.email == email
    ).first()

    if existing_email_user:

        raise HTTPException(
            status_code=400,
            detail="This email is already registered using another login method"
        )

    # Ask for mobile number if it is missing

    if not google_data.mobile_number:

        return {
            "status": "registration_required",
            "message": "Mobile number is required",
            "email": email,
            "full_name": full_name
        }

    # Create new Google user

    new_user = User(
        full_name=full_name,
        email=email,
        mobile_number=google_data.mobile_number,
        password=None,
        google_sub=google_sub,
        auth_provider="google"
    )

    try:

        db.add(new_user)
        db.commit()
        db.refresh(new_user)

    except IntegrityError:

        db.rollback()

        raise HTTPException(
            status_code=400,
            detail="Google account already registered"
        )

    access_token = create_access_token(
        new_user.user_id,
        new_user.email
    )

    return {
        "status": "registration_success",
        "message": "Google registration successful",
        "access_token": access_token,
        "token_type": "bearer",
        "user": {
            "user_id": new_user.user_id,
            "full_name": new_user.full_name,
            "email": new_user.email,
            "mobile_number": new_user.mobile_number
        }
    }
