"""Deterministic selection from reviewed questions, with blueprint validation."""
import re
from collections import Counter


def normalized(text: str) -> str:
    return " ".join(re.findall(r"\w+", text.lower()))


def select_questions(sections, questions, chapter_ids, use_trends=True, difficulty=None):
    eligible = [q for q in questions if q.chapter_id in chapter_ids
                and q.verification_status == "approved" and q.question_text.strip()]
    frequency = Counter((q.topic or q.chapter_name or "").lower() for q in eligible)
    used_text, used_chapters, used_papers = set(), Counter(), Counter()
    result, errors = [], []
    for section in sections:
        chosen = []
        for _ in range(section.total_questions):
            candidates = [q for q in eligible
                          if q.marks == section.marks_per_question
                          and normalized(q.question_type) == normalized(section.question_type)
                          and normalized(q.question_text) not in used_text
                          and (not difficulty or q.difficulty.lower() == difficulty.lower())]
            if not candidates:
                errors.append(f"Section {section.section_code} needs {section.total_questions} distinct matching questions; found {len(chosen)}.")
                break

            def score(q):
                topic = (q.topic or q.chapter_name or "").lower()
                return (-used_chapters[q.chapter_id], -used_papers[q.paper_id],
                        frequency[topic] if use_trends else 0, -q.id)

            q = max(candidates, key=score)
            key = normalized(q.question_text)
            used_text.add(key)
            used_chapters[q.chapter_id] += 1
            used_papers[q.paper_id] += 1
            chosen.append({
                "source_question_id": q.id, "source_paper_id": q.paper_id,
                "text": q.question_text, "marks": q.marks, "type": q.question_type,
                "chapter": q.chapter_name, "chapter_id": q.chapter_id,
                "topic": q.topic, "difficulty": q.difficulty, "competency": q.competency,
                "answer": q.answer_text, "options": q.options_json,
                "source_page": q.source_page, "origin": "reviewed_pyq",
                "explanation": f"Matches the selected syllabus and section marks and type. Topic occurs {frequency[(q.topic or q.chapter_name or '').lower()]} times in the available reviewed question pool; chapter and source diversity were considered."
            })
        result.append({"code": section.section_code, "title": section.title,
                       "instructions": section.instructions, "answer_count": section.questions_to_answer,
                       "questions": chosen})
    marks = sum(s.questions_to_answer * s.marks_per_question for s in sections)
    return result, errors, marks
