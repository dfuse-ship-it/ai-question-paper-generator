"""Authentication endpoints: register, login, current user, and study preferences."""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.security import create_access_token, hash_password, verify_password
from app.db.session import get_db
from app.models.curriculum import EducationBoard, SchoolClass, Subject
from app.models.user import User
from app.schemas.auth import (
    LoginRequest,
    RegisterRequest,
    TokenResponse,
    UpdatePreferencesRequest,
    UserResponse,
)

router = APIRouter(prefix="/api/auth", tags=["Authentication"])


def _validate_curriculum_selection(
    db: Session,
    board_id: int | None,
    class_id: int | None,
    subject_id: int | None,
) -> tuple[int | None, int | None, int | None]:
    """Ensure selected board, class, and subject exist and belong together.

    This enforces strict board isolation so a student cannot mix, for example,
    a Tamil Nadu State Board class with a CBSE subject.
    """
    if board_id is None and class_id is None and subject_id is None:
        return None, None, None

    if board_id is not None:
        board = db.get(EducationBoard, board_id)
        if board is None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Selected education board does not exist.",
            )

    if class_id is not None:
        school_class = db.get(SchoolClass, class_id)
        if school_class is None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Selected class does not exist.",
            )
        if board_id is not None and school_class.board_id != board_id:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Selected class does not belong to the chosen education board.",
            )
        board_id = school_class.board_id

    if subject_id is not None:
        subject = db.get(Subject, subject_id)
        if subject is None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Selected subject does not exist.",
            )
        if board_id is not None and subject.board_id != board_id:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Selected subject does not belong to the chosen education board.",
            )
        if class_id is not None and subject.class_id != class_id:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Selected subject does not belong to the chosen class.",
            )
        board_id = subject.board_id
        class_id = subject.class_id

    return board_id, class_id, subject_id


def _get_default_prototype_selection(db: Session) -> tuple[int | None, int | None, int | None]:
    """Return Tamil Nadu State Board / Class 10 / Science IDs if seeded."""
    board = db.scalar(
        select(EducationBoard).where(EducationBoard.is_prototype_default.is_(True))
    )
    if board is None:
        return None, None, None
    school_class = db.scalar(
        select(SchoolClass).where(
            SchoolClass.board_id == board.id,
            SchoolClass.level == 10,
        )
    )
    if school_class is None:
        return board.id, None, None
    subject = db.scalar(
        select(Subject).where(
            Subject.board_id == board.id,
            Subject.class_id == school_class.id,
            Subject.code == "SCIENCE",
        )
    )
    return board.id, school_class.id, subject.id if subject else None


@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
def register_student(payload: RegisterRequest, db: Session = Depends(get_db)) -> TokenResponse:
    existing = db.scalar(select(User).where(User.email == payload.email))
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )

    if (
        payload.preferred_board_id is None
        and payload.preferred_class_id is None
        and payload.preferred_subject_id is None
    ):
        board_id, class_id, subject_id = _get_default_prototype_selection(db)
    else:
        board_id, class_id, subject_id = _validate_curriculum_selection(
            db,
            payload.preferred_board_id,
            payload.preferred_class_id,
            payload.preferred_subject_id,
        )

    # Public signup strictly assigns the "student" role.
    user = User(
        full_name=payload.full_name,
        email=payload.email,
        password_hash=hash_password(payload.password),
        role="student",
        preferred_board_id=board_id,
        preferred_class_id=class_id,
        preferred_subject_id=subject_id,
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    token = create_access_token(user_id=user.id, role=user.role)
    return TokenResponse(access_token=token, user=UserResponse.model_validate(user))


@router.post("/login", response_model=TokenResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)) -> TokenResponse:
    user = db.scalar(select(User).where(User.email == payload.email))
    if user is None or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password.",
        )
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This account is currently disabled.",
        )

    token = create_access_token(user_id=user.id, role=user.role)
    return TokenResponse(access_token=token, user=UserResponse.model_validate(user))


@router.get("/me", response_model=UserResponse)
def get_me(current_user: User = Depends(get_current_user)) -> UserResponse:
    return UserResponse.model_validate(current_user)


@router.patch("/me/preferences", response_model=UserResponse)
def update_preferences(
    payload: UpdatePreferencesRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> UserResponse:
    if payload.full_name is not None:
        current_user.full_name = payload.full_name

    # Validate board/class/subject hierarchy when any selection field is provided.
    fields_set = payload.model_fields_set
    if {
        "preferred_board_id",
        "preferred_class_id",
        "preferred_subject_id",
    } & fields_set:
        board_id = payload.preferred_board_id
        class_id = payload.preferred_class_id
        subject_id = payload.preferred_subject_id

        validated_board, validated_class, validated_subject = _validate_curriculum_selection(
            db, board_id, class_id, subject_id
        )
        current_user.preferred_board_id = validated_board
        current_user.preferred_class_id = validated_class
        current_user.preferred_subject_id = validated_subject

    db.add(current_user)
    db.commit()
    db.refresh(current_user)
    return UserResponse.model_validate(current_user)
