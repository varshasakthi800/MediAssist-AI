# Import the required library
from sentence_transformers import SentenceTransformer

# Select the pretrained embedding model
MODEL_NAME = "sentence-transformers/all-MiniLM-L6-v2"

# Load the model locally
model = SentenceTransformer(MODEL_NAME)

# Function to generate embeddings
def generate_embedding(text: str) -> list[float]:

    # Check whether the input is empty
    if not text.strip():
        raise ValueError("Cannot generate an embedding for empty text.")

    # Convert text into a numerical vector
    embedding = model.encode(text)

    # Return the embedding as a Python list
    return embedding.tolist()