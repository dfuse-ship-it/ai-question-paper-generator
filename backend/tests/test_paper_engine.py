from types import SimpleNamespace as NS

from app.services.paper_engine import select_questions


def test_selection_excludes_duplicates_and_wrong_chapters():
    section = NS(section_code="A", title="Short", total_questions=2,
                 questions_to_answer=2, marks_per_question=2,
                 question_type="Short Answer", instructions=None)
    def question(i, chapter, text):
        return NS(id=i, chapter_id=chapter, chapter_name="Science", topic="Matter",
                  paper_id=1, question_text=text, verification_status="approved",
                  marks=2, question_type="Short Answer", difficulty="medium",
                  competency="understanding", answer_text="Answer", options_json=None,
                  source_page=1)
    result, errors, marks = select_questions(
        [section], [question(1, 1, "Explain matter"), question(2, 1, "Explain matter"),
                    question(3, 2, "Describe atoms")], {1})
    assert marks == 4
    assert len(result[0]["questions"]) == 1
    assert errors
