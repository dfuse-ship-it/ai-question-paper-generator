"""Structural validation and explicit limits of automated answer checking."""
from collections import Counter

from app.services.paper_engine import normalized


def validate_paper(sections, blueprint):
    errors, warnings, seen = [], [], set()
    total = 0
    chapter_marks = Counter()
    if len(sections) != len(blueprint.sections):
        errors.append("Section count differs from blueprint.")
    for section, rule in zip(sections, blueprint.sections):
        questions = section["questions"]
        if len(questions) != rule.total_questions:
            errors.append(f"{rule.section_code}: incorrect question count.")
        total += rule.questions_to_answer * rule.marks_per_question
        for primary in questions:
            chapter_marks[primary["chapter_id"]] += primary["marks"]
            if rule.has_internal_choice and not primary.get("alternative"):
                errors.append(f"{rule.section_code}: missing internal choice.")
            for q in [primary] + ([primary["alternative"]] if primary.get("alternative") else []):
                text = normalized(q.get("text") or "")
                if not text or text in seen:
                    errors.append("Blank or duplicate question.")
                seen.add(text)
                if q["marks"] != rule.marks_per_question or normalized(q["type"]) != normalized(rule.question_type):
                    errors.append(f"{rule.section_code}: incompatible marks or type.")
                if not (q.get("answer") or "").strip():
                    warnings.append("A source question has no answer key.")
                if q.get("origin") == "ai_generated":
                    warnings.append("AI-generated answers require teacher review, especially numerical solutions.")
    if total != blueprint.total_marks:
        errors.append("Total marks differ from blueprint.")
    for rule in blueprint.chapter_constraints or []:
        count = chapter_marks[rule.get("chapter_id")] if rule.get("chapter_id") else sum(
            q["marks"] for s in sections for q in s["questions"] if q.get("chapter") == rule.get("chapter_name"))
        if count < rule.get("min_marks", 0) or (rule.get("max_marks") is not None and count > rule["max_marks"]):
            errors.append(f"Chapter constraint not met: {rule.get('chapter_name', '')}.")
    return {"valid": not errors, "errors": sorted(set(errors)), "warnings": sorted(set(warnings)),
            "checks": ["section counts", "marks", "question types", "duplicate text", "answer presence"],
            "answer_verification": "Human review required for factual and mathematical correctness."}
