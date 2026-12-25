"""Initial metadata seeding for supported education boards.

IMPORTANT DATA POLICY:
We ONLY seed the basic board/class/subject directory so the selection
dropdowns work in Phase 1. We do NOT fabricate official syllabuses,
examination blueprints, previous-year papers, or historical statistics.
Those will be uploaded and verified in Phases 2 and 3.
"""

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.curriculum import EducationBoard, SchoolClass, Subject

INITIAL_BOARDS = [
    {
        "code": "TN_STATE",
        "name": "Tamil Nadu State Board",
        "short_name": "TN State Board",
        "region": "Tamil Nadu",
        "description": "Directorate of Government Examinations / SCERT Tamil Nadu (initial prototype target).",
        "is_prototype_default": True,
    },
    {
        "code": "CBSE",
        "name": "Central Board of Secondary Education",
        "short_name": "CBSE",
        "region": "National (India)",
        "description": "National school education board. Syllabus and blueprint data must be uploaded separately.",
        "is_prototype_default": False,
    },
    {
        "code": "ICSE",
        "name": "Indian Certificate of Secondary Education",
        "short_name": "ICSE",
        "region": "National (India)",
        "description": "CISCE secondary education board. Syllabus and blueprint data must be uploaded separately.",
        "is_prototype_default": False,
    },
]

INITIAL_CLASSES = [
    {"level": 10, "name": "Class 10"},
]

INITIAL_SUBJECTS = [
    {"code": "SCIENCE", "name": "Science", "description": "Class 10 Science (syllabus pending upload in Phase 2)."},
]


def seed_initial_metadata(db: Session) -> None:
    """Idempotently insert supported boards, initial class, and subject shells."""
    for board_data in INITIAL_BOARDS:
        board = db.scalar(
            select(EducationBoard).where(EducationBoard.code == board_data["code"])
        )
        if board is None:
            board = EducationBoard(**board_data)
            db.add(board)
            db.flush()

        for class_data in INITIAL_CLASSES:
            school_class = db.scalar(
                select(SchoolClass).where(
                    SchoolClass.board_id == board.id,
                    SchoolClass.level == class_data["level"],
                )
            )
            if school_class is None:
                school_class = SchoolClass(
                    board_id=board.id,
                    level=class_data["level"],
                    name=class_data["name"],
                )
                db.add(school_class)
                db.flush()

            for subject_data in INITIAL_SUBJECTS:
                subject = db.scalar(
                    select(Subject).where(
                        Subject.board_id == board.id,
                        Subject.class_id == school_class.id,
                        Subject.code == subject_data["code"],
                    )
                )
                if subject is None:
                    subject = Subject(
                        board_id=board.id,
                        class_id=school_class.id,
                        code=subject_data["code"],
                        name=subject_data["name"],
                        description=subject_data["description"],
                        has_verified_syllabus=False,
                        has_verified_blueprint=False,
                        pyq_count=0,
                    )
                    db.add(subject)

    db.commit()
