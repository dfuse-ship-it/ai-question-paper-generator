"""Opt-in fictional practice curriculum. Never represents an official board or PYQ."""
from sqlalchemy import select

from app.models.curriculum import EducationBoard, SchoolClass, Subject
from app.models.syllabus import Syllabus, Chapter, Concept
from app.models.blueprint import ExaminationBlueprint, BlueprintSection
from app.models.template import QuestionTemplate


def seed_demo(db):
    if db.scalar(select(EducationBoard).where(EducationBoard.code == "DEMO_PRACTICE")):
        return False
    board = EducationBoard(code="DEMO_PRACTICE", name="Demonstration Practice Board",
                           short_name="Demo Practice", region="Demo")
    cls = SchoolClass(board=board, level=10, name="Class 10 Demo")
    subject = Subject(board=board, school_class=cls, code="SCIENCE", name="Science Demo")
    syllabus = Syllabus(board=board, school_class=cls, subject=subject,
        title="Demonstration science practice syllabus", academic_year="demo",
        source_name="Original demonstration content", license_type="open_license",
        verification_status="verified", notes="Illustrative practice curriculum only.")
    electricity = Chapter(chapter_number=1, name="Electricity")
    electricity.concepts.append(Concept(topic="Current"))
    optics = Chapter(chapter_number=2, name="Optics")
    optics.concepts.append(Concept(topic="Reflection"))
    syllabus.chapters.extend([electricity, optics])
    blueprint = ExaminationBlueprint(board=board, school_class=cls, subject=subject, syllabus=syllabus,
        name="Demonstration practice paper", academic_year="demo", exam_type="custom_practice",
        total_marks=4, duration_minutes=30, is_official=False, verification_status="verified",
        source_name="Original demonstration configuration", license_type="open_license")
    blueprint.sections.append(BlueprintSection(section_code="A", title="Short answers",
        question_type="Short Answer", total_questions=2, questions_to_answer=2, marks_per_question=2))
    db.add_all([board, cls, subject, syllabus, blueprint])
    db.flush()
    for chapter, topic, text, answer in [
        (electricity, "Current", "Define electric current and state its SI unit.", "Current is charge passing per unit time. Its SI unit is the ampere."),
        (electricity, "Current", "A charge of 6 C passes in 3 s. Calculate the current.", "I = Q/t = 6/3 = 2 A."),
        (optics, "Reflection", "State the two laws of reflection.", "The angles of incidence and reflection are equal. The incident ray, reflected ray and normal lie in one plane."),
        (optics, "Reflection", "A ray strikes a mirror at 30 degrees to the normal. Find its angle of reflection.", "The angle of reflection equals the angle of incidence, so it is 30 degrees."),
    ]:
        db.add(QuestionTemplate(chapter_id=chapter.id, topic=topic, text=text, answer=answer,
            question_type="Short Answer", marks=2, difficulty="medium",
            competency="understanding", status="approved"))
    db.commit()
    return True
