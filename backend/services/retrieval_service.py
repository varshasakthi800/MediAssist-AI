
import math

from backend.services.embedding_service import (
    generate_embedding,
    generate_embeddings
)


def cosine_similarity(
    embedding_a: list[float],
    embedding_b: list[float]
) -> float:
    """Calculate cosine similarity between two embeddings."""

    if len(embedding_a) != len(embedding_b):
        raise ValueError("Embedding dimensions do not match.")

    dot_product = sum(
        a * b for a, b in zip(embedding_a, embedding_b)
    )

    magnitude_a = math.sqrt(sum(a * a for a in embedding_a))
    magnitude_b = math.sqrt(sum(b * b for b in embedding_b))

    if magnitude_a == 0 or magnitude_b == 0:
        return 0.0

    return dot_product / (magnitude_a * magnitude_b)


# Find the most relevant text chunk
def find_most_relevant_chunk(question: str, chunks: list[str]):

    if not question.strip():
        raise ValueError("Question cannot be empty.")

    if not chunks:
        raise ValueError("No text chunks available.")

    valid_chunks = [
        chunk for chunk in chunks
        if isinstance(chunk, str) and chunk.strip()
    ]

    if not valid_chunks:
        raise ValueError("No valid text chunks found.")

    question_embedding = generate_embedding(question)

    chunk_embeddings = generate_embeddings(valid_chunks)

    best_index = -1
    best_score = -1.0

    for index, chunk_embedding in enumerate(chunk_embeddings):

        similarity = cosine_similarity(
            question_embedding,
            chunk_embedding
        )

        if similarity > best_score:
            best_score = similarity
            best_index = index

    return valid_chunks[best_index], best_score


# Find the most relevant chunk while preserving its PDF page number
def find_most_relevant_page_chunk(
    question: str,
    chunks: list[dict]
):

    if not question.strip():
        raise ValueError("Question cannot be empty.")

    if not chunks:
        raise ValueError("No text chunks available.")

    valid_chunks = [
        chunk for chunk in chunks
        if isinstance(chunk.get("text"), str)
        and chunk["text"].strip()
    ]

    if not valid_chunks:
        raise ValueError("No valid text chunks found.")

    question_embedding = generate_embedding(question)

    chunk_embeddings = generate_embeddings([
        chunk["text"] for chunk in valid_chunks
    ])

    best_index = -1
    best_score = -1.0

    for index, chunk_embedding in enumerate(chunk_embeddings):

        similarity = cosine_similarity(
            question_embedding,
            chunk_embedding
        )

        if similarity > best_score:
            best_score = similarity
            best_index = index

    return valid_chunks[best_index], best_score


# Find the top K most relevant document chunks
def find_top_relevant_chunks(
    question: str,
    chunks: list[dict],
    top_k: int = 3,
    min_score: float = 0.30
):

    if not question.strip():
        raise ValueError("Question cannot be empty.")

    if not chunks:
        raise ValueError("No text chunks available.")

    if top_k <= 0:
        raise ValueError("top_k must be greater than zero.")

    if not -1 <= min_score <= 1:
        raise ValueError("min_score must be between -1 and 1.")

    valid_chunks = [
        chunk for chunk in chunks
        if isinstance(chunk.get("text"), str)
        and chunk["text"].strip()
    ]

    if not valid_chunks:
        return []

    question_embedding = generate_embedding(question)

    chunk_embeddings = generate_embeddings([
        chunk["text"] for chunk in valid_chunks
    ])

    scored_chunks = []

    for chunk, chunk_embedding in zip(
        valid_chunks,
        chunk_embeddings
    ):

        similarity = cosine_similarity(
            question_embedding,
            chunk_embedding
        )

        if similarity >= min_score:
            scored_chunks.append({
                "page_number": chunk["page_number"],
                "text": chunk["text"],
                "similarity_score": similarity
            })

    scored_chunks.sort(
        key=lambda item: item["similarity_score"],
        reverse=True
    )

    return scored_chunks[:top_k]
