
# Function to divide text into smaller chunks
def chunk_text(text: str, chunk_size: int = 200, overlap: int = 40) -> list[str]:

    # Check whether the chunk settings are valid
    if chunk_size <= 0 or overlap < 0 or overlap >= chunk_size:
        raise ValueError("Invalid chunk size or overlap.")

    # Split the complete text into words
    words = text.split()

    # Store the generated chunks
    chunks = []

    # Calculate how many new words to move forward
    step = chunk_size - overlap

    # Create chunks until all words are processed
    for start in range(0, len(words), step):

        # Select words for the current chunk
        chunk_words = words[start:start + chunk_size]

        # Convert the selected words back into text
        chunk = " ".join(chunk_words)

        # Store the chunk if it is not empty
        if chunk:
            chunks.append(chunk)

    # Return all generated chunks
    return chunks

# Function to divide PDF pages into chunks while preserving page numbers
def chunk_pages(pages: list[dict], chunk_size: int = 200, overlap: int = 40) -> list[dict]:

    all_chunks = []

    # Process each PDF page separately
    for page in pages:

        # Get the original page number
        page_number = page["page_number"]

        # Get the text belonging to that page
        page_text = page["text"]

        # Divide the page text into smaller chunks
        page_chunks = chunk_text(page_text, chunk_size, overlap)

        # Store each chunk along with its page number
        for chunk in page_chunks:
            all_chunks.append({
                "page_number": page_number,
                "text": chunk
            })

    return all_chunks
