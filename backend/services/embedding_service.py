
# Select the existing pretrained embedding model
MODEL_NAME = "sentence-transformers/all-MiniLM-L6-v2"

# Keep the model unloaded during application startup
model = None


def get_model():
    """Load the model only when an embedding is required."""
    global model

    if model is None:
        from sentence_transformers import SentenceTransformer

        model = SentenceTransformer(
            MODEL_NAME,
            device="cpu"
        )

    return model


def generate_embeddings(texts: list[str]) -> list[list[float]]:
    """Generate embeddings for multiple text inputs."""

    if not texts:
        return []

    if any(
        not isinstance(text, str) or not text.strip()
        for text in texts
    ):
        raise ValueError("Embedding inputs cannot contain empty text.")

    embedding_model = get_model()

    embeddings = embedding_model.encode(
        texts,
        batch_size=8,
        show_progress_bar=False,
        convert_to_numpy=True,
        normalize_embeddings=True
    )

    return embeddings.tolist()


def generate_embedding(text: str) -> list[float]:
    """Generate an embedding for a single text input."""

    if not isinstance(text, str) or not text.strip():
        raise ValueError("Cannot generate an embedding for empty text.")

    embedding_model = get_model()

    embedding = embedding_model.encode(text)

    return embedding.tolist()