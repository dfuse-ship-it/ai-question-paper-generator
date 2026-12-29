"""Deterministic selection from reviewed questions, with blueprint validation."""
import re
from collections import Counter


def normalized(text: str) -> str:
    return " ".join(re.findall(r"\w+", text.lower()))


def select_questions(sections, questions, chapter_ids, use_trends=True, difficulty=None, trend_scores=None,
                     chapter_constraints=None, difficulty_distribution=None, competency_distribution=None,
                     semantic_scores=None):
    eligible = [q for q in questions if q.chapter_id in chapter_ids
                and (q.verification_status == "approved" or getattr(q, "origin", "") == "ai_generated")
                and q.question_text.strip()]
    frequency = Counter((q.topic or q.chapter_name or "").lower() for q in eligible)
    used_text, used_chapters, used_papers = set(), Counter(), Counter()
    chapter_marks, difficulty_marks, competency_marks = Counter(), Counter(), Counter()
    constraints = chapter_constraints or []
    result, errors = [], []
    for section in sections:
        chosen = []
        slots = section.total_questions * (2 if getattr(section, "has_internal_choice", False) else 1)
        for slot in range(slots):
            is_alternative = getattr(section, "has_internal_choice", False) and slot % 2 == 1
            candidates = [q for q in eligible
                          if q.marks == section.marks_per_question
                          and normalized(q.question_type) == normalized(section.question_type)
                          and normalized(q.question_text) not in used_text
                          and (not difficulty or q.difficulty.lower() == difficulty.lower())]
            def matching_limit(q):
                for rule in constraints:
                    if (rule.get("chapter_id") == q.chapter_id or
                        (not rule.get("chapter_id") and rule.get("chapter_name") == q.chapter_name)):
                        return rule
                return {}
            candidates = [q for q in candidates if is_alternative or matching_limit(q).get("max_marks") is None
                          or chapter_marks[q.chapter_id] + q.marks <= matching_limit(q)["max_marks"]]
            if not candidates:
                errors.append(f"Section {section.section_code} needs {slots} distinct matching questions; found {len(chosen)}.")
                break

            def score(q):
                topic = (q.topic or q.chapter_name or "").lower()
                trend = (trend_scores or {}).get(topic, 0) if use_trends else 0
                origin = getattr(q, "origin", "reviewed_pyq")
                rule = matching_limit(q)
                needs_chapter = not is_alternative and chapter_marks[q.chapter_id] < rule.get("min_marks", 0)
                def balance(target, current, key):
                    if not target:
                        return 0
                    total = sum(current.values()) + q.marks
                    return (target.get(key, 0) * total / 100 - current[key]) / max(total, 1)
                return (needs_chapter, {"reviewed_pyq": 2, "practice_template": 1, "ai_generated": 0}.get(origin, 0),
                        trend - 0.35 * used_chapters[q.chapter_id] - 0.2 * used_papers[q.paper_id]
                        + 0.15 * (semantic_scores or {}).get(q.id, 0)
                        + balance(difficulty_distribution, difficulty_marks, q.difficulty.lower())
                        + balance(competency_distribution, competency_marks, q.competency.lower()),
                        -abs(q.id))

            q = max(candidates, key=score)
            key = normalized(q.question_text)
            used_text.add(key)
            used_chapters[q.chapter_id] += 1
            used_papers[q.paper_id] += 1
            if not is_alternative:
                chapter_marks[q.chapter_id] += q.marks
                difficulty_marks[q.difficulty.lower()] += q.marks
                competency_marks[q.competency.lower()] += q.marks
            chosen.append({
                "source_question_id": q.id if q.id > 0 else None,
                "source_paper_id": q.paper_id if q.paper_id > 0 else None,
                "source_template_id": getattr(q, "template_id", None),
                "text": q.question_text, "marks": q.marks, "type": q.question_type,
                "chapter": q.chapter_name, "chapter_id": q.chapter_id,
                "topic": q.topic, "difficulty": q.difficulty, "competency": q.competency,
                "answer": q.answer_text, "options": q.options_json,
                "source_page": q.source_page, "origin": getattr(q, "origin", "reviewed_pyq"),
                "explanation": ("AI-generated practice draft matching the selected chapter and section. Review the answer before use."
                                if getattr(q, "origin", "") == "ai_generated" else
                                "Approved practice template matching the selected chapter, section marks and type."
                                if getattr(q, "origin", "") == "practice_template" else
                                f"Matches the selected syllabus and section marks and type. Topic occurs {frequency[(q.topic or q.chapter_name or '').lower()]} times in the available reviewed question pool; chapter and source diversity were considered.")
            })
        if getattr(section, "has_internal_choice", False):
            chosen = [dict(chosen[i], alternative=chosen[i + 1]) for i in range(0, len(chosen) - 1, 2)]
        result.append({"code": section.section_code, "title": section.title,
                       "instructions": section.instructions, "answer_count": section.questions_to_answer,
                       "questions": chosen})
    marks = sum(s.questions_to_answer * s.marks_per_question for s in sections)
    return result, errors, marks
