
from sentence_transformers import SentenceTransformer

# Select the existing pretrained embedding model
MODEL_NAME = "sentence-transformers/all-MiniLM-L6-v2"

# The model will be loaded only when first required
model = None


def generate_embedding(text: str) -> list[float]:

    global model

    # Check whether the input is empty
    if not text.strip():
        raise ValueError("Cannot generate an embedding for empty text.")

    # Load the model only when needed
    if model is None:
        model = SentenceTransformer(MODEL_NAME)

    # Convert the input text into a numerical vector
    embedding = model.encode(text)

    # Return the embedding as a Python list
    return embedding.tolist()
