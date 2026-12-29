"""Optional local semantic similarity for ranking already eligible questions."""
from functools import lru_cache

from fastapi import HTTPException


@lru_cache
def load_model(path):
    from sentence_transformers import SentenceTransformer
    return SentenceTransformer(path)


def semantic_scores(path, chapters, questions):
    if not path or not questions:
        return {}
    try:
        model = load_model(path)
        objectives = {c.id: " ".join([c.name] + [
            " ".join(filter(None, [x.topic, x.sub_topic, x.learning_objective]))
            for x in c.concepts if not x.is_deleted_from_syllabus]) for c in chapters}
        texts = [q.question_text for q in questions]
        targets = [objectives[q.chapter_id] for q in questions]
        vectors = model.encode(texts + targets, normalize_embeddings=True)
        n = len(questions)
        return {q.id: float(vectors[i] @ vectors[n + i]) for i, q in enumerate(questions)}
    except Exception as exc:
        raise HTTPException(503, "Configured embedding model could not be loaded or evaluated.") from exc
