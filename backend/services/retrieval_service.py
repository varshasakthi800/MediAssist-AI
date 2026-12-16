
# Import cosine similarity functionality
from sentence_transformers import util

# Import our existing embedding function
from backend.services.embedding_service import generate_embedding

# Find the most relevant text chunk
def find_most_relevant_chunk(question: str, chunks: list[str]):

    # Check whether the question is empty
    if not question.strip():
        raise ValueError("Question cannot be empty.")

    # Check whether any text chunks are available
    if not chunks:
        raise ValueError("No text chunks available.")

    # Convert the user's question into an embedding
    question_embedding = generate_embedding(question)

    # Store the best matching chunk and its score
    best_chunk = None
    best_score = -1

    # Compare the question with every text chunk
    for chunk in chunks:

        # Skip empty chunks
        if not chunk.strip():
            continue

        # Convert the current chunk into an embedding
        chunk_embedding = generate_embedding(chunk)

        # Calculate cosine similarity
        similarity = util.cos_sim(
            question_embedding,
            chunk_embedding
        ).item()

        # Update the best match if this score is higher
        if similarity > best_score:
            best_score = similarity
            best_chunk = chunk

    # Check whether a valid chunk was found
    if best_chunk is None:
        raise ValueError("No valid text chunks found.")

    # Return the best matching chunk and similarity score
    return best_chunk, best_score

# Find the most relevant chunk while preserving its PDF page number
def find_most_relevant_page_chunk(question: str, chunks: list[dict]):

    # Check whether the question is empty
    if not question.strip():
        raise ValueError("Question cannot be empty.")

    # Check whether chunks are available
    if not chunks:
        raise ValueError("No text chunks available.")

    # Generate embedding for the user's question
    question_embedding = generate_embedding(question)

    best_chunk = None
    best_score = -1

    # Compare the question with every chunk
    for chunk in chunks:

        chunk_text = chunk["text"]

        if not chunk_text.strip():
            continue

        # Generate embedding for the chunk text
        chunk_embedding = generate_embedding(chunk_text)

        # Calculate cosine similarity
        similarity = util.cos_sim(
            question_embedding,
            chunk_embedding
        ).item()

        # Keep the chunk with the highest similarity
        if similarity > best_score:
            best_score = similarity
            best_chunk = chunk

    # Check whether a valid chunk was found
    if best_chunk is None:
        raise ValueError("No valid text chunks found.")

    return best_chunk, best_score



def find_top_relevant_chunks(
    question: str,
    chunks: list[dict],
    top_k: int = 3,
    min_score: float = 0.30
):
    # Check whether the question is empty
    if not question.strip():
        raise ValueError("Question cannot be empty.")

    # Check whether chunks are available
    if not chunks:
        raise ValueError("No text chunks available.")

    # Check whether top_k is valid
    if top_k <= 0:
        raise ValueError("top_k must be greater than zero.")

    # Check whether the similarity threshold is valid
    if not -1 <= min_score <= 1:
        raise ValueError("min_score must be between -1 and 1.")

    # Convert the question into an embedding
    question_embedding = generate_embedding(question)

    scored_chunks = []

    # Compare the question with every chunk
    for chunk in chunks:
        chunk_text = chunk["text"]

        if not chunk_text.strip():
            continue

        chunk_embedding = generate_embedding(chunk_text)

        # Calculate cosine similarity
        similarity = util.cos_sim(
            question_embedding,
            chunk_embedding
        ).item()

        # Keep only sufficiently relevant chunks
        if similarity >= min_score:
            scored_chunks.append({
                "page_number": chunk["page_number"],
                "text": chunk_text,
                "similarity_score": similarity
            })

    # Arrange chunks from highest to lowest similarity
    scored_chunks.sort(
        key=lambda item: item["similarity_score"],
        reverse=True
    )

    # Return only the top K relevant chunks
    return scored_chunks[:top_k]

