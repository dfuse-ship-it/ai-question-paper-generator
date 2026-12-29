"""Descriptive statistics over reviewed PYQs. Each paper has equal weight."""
from collections import Counter, defaultdict


def calculate_trends(questions, papers):
    years = {p.id: p.academic_year for p in papers}
    counts = Counter(years.values())
    topics = defaultdict(lambda: {"appearances": 0, "marks": 0, "weighted": 0.0,
                                  "weighted_marks": 0.0, "years": set(), "formats": set()})
    chapters = defaultdict(lambda: {"questions": 0, "marks": 0})
    types, difficulties, competencies = Counter(), Counter(), Counter()
    for q in questions:
        if q.paper_id not in years:
            continue
        year = years[q.paper_id]
        topic = (q.topic or q.chapter_name or "Unclassified").strip()
        item = topics[topic]
        item["appearances"] += 1
        item["marks"] += q.marks
        item["weighted"] += 1 / counts[year]
        item["weighted_marks"] += q.marks / counts[year]
        item["years"].add(year)
        item["formats"].add(q.question_type)
        chapter = chapters[q.chapter_name or "Unclassified"]
        chapter["questions"] += 1
        chapter["marks"] += q.marks
        types[q.question_type] += 1
        difficulties[q.difficulty] += 1
        competencies[q.competency] += 1
    return {"paper_count": len(years), "papers_per_year": dict(counts),
            "topics": [{"topic": name, "appearances": v["appearances"], "marks": v["marks"],
                        "years": sorted(v["years"]), "formats": sorted(v["formats"]),
                        "normalized_marks": round(v["weighted_marks"] / max(len(counts), 1), 4),
                        "normalized_frequency": round(v["weighted"] / max(len(counts), 1), 4)}
                       for name, v in sorted(topics.items(), key=lambda x: -x[1]["weighted"])],
            "chapters": dict(chapters), "types": dict(types), "difficulties": dict(difficulties),
            "competencies": dict(competencies)}


def trend_scores(trends, weights=None):
    """Combine descriptive signals. Weights are relative and may be customized."""
    weights = weights or {"frequency": 0.4, "marks": 0.25, "recency": 0.2, "formats": 0.15}
    years = sorted(trends["papers_per_year"])
    topics = trends["topics"]
    max_marks = max((t["normalized_marks"] for t in topics), default=1) or 1
    max_frequency = max((t["normalized_frequency"] for t in topics), default=1) or 1
    result = {}
    for t in topics:
        latest = max((years.index(y) + 1 for y in t["years"]), default=0) / max(len(years), 1)
        result[t["topic"].lower()] = (
            weights.get("frequency", 0) * t["normalized_frequency"] / max_frequency
            + weights.get("marks", 0) * t["normalized_marks"] / max_marks
            + weights.get("recency", 0) * latest
            + weights.get("formats", 0) * min(len(t["formats"]) / 4, 1)
        )
    return result
