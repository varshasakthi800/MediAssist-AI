
# Select the existing pretrained embedding model
MODEL_NAME = "sentence-transformers/all-MiniLM-L6-v2"

# Load neither the AI library nor the model during application startup
SentenceTransformer = None
model = None


def generate_embedding(text: str) -> list[float]:
    global model

    # Check whether the input is empty
    if not text.strip():
        raise ValueError("Cannot generate an embedding for empty text.")

    # Import Sentence Transformers only when an embedding is required
    if model is None:
        global SentenceTransformer

        if SentenceTransformer is None:
            from sentence_transformers import SentenceTransformer as ModelClass
        else:
            ModelClass = SentenceTransformer

        model = ModelClass(MODEL_NAME)

    # Convert the input text into a numerical vector
    embedding = model.encode(text)

    # Return the embedding as a Python list
    return embedding.tolist()
