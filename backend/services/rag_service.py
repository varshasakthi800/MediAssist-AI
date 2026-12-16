
from backend.services.retrieval_service import find_most_relevant_chunk
from backend.services.retrieval_service import find_most_relevant_page_chunk
from backend.services.retrieval_service import find_top_relevant_chunks
from backend.services.ai_service import generate_response


# Existing RAG function for ordinary text chunks
def answer_from_document(question: str, chunks: list[str]):

    relevant_chunk, similarity_score = find_most_relevant_chunk(
        question, chunks
    )

    prompt = f"""
    Answer the user's question using the medical document
    information provided below.

    MEDICAL DOCUMENT INFORMATION:
    {relevant_chunk}

    USER QUESTION:
    {question}

    INSTRUCTIONS:
    1. Use only the information provided in the document.
    2. Do not invent missing medical values.
    3. If the answer is not available, clearly say so.
    4. Explain the answer in simple language.
    5. Do not diagnose diseases or prescribe medicines.
    6. Encourage the user to consult a qualified healthcare professional.
    """

    answer = generate_response(prompt)

    return {
        "answer": answer,
        "source": relevant_chunk,
        "similarity_score": round(similarity_score, 4)
    }


# New RAG function that preserves PDF page numbers
def answer_from_pdf(question: str, chunks: list[dict]):

    # Find the most relevant page-aware chunk
    relevant_chunk, similarity_score = find_most_relevant_page_chunk(
        question, chunks
    )

    # Extract its text
    source_text = relevant_chunk["text"]

    # Extract its original PDF page number
    page_number = relevant_chunk["page_number"]

    # Prepare the prompt for the AI model
    prompt = f"""
    Answer the user's question using the medical document
    information provided below.

    MEDICAL DOCUMENT INFORMATION:
    {source_text}

    USER QUESTION:
    {question}

    INSTRUCTIONS:
    1. Use only the information provided in the document.
    2. Do not invent missing medical values.
    3. If the answer is not available, clearly say so.
    4. Explain the answer in simple language.
    5. Do not diagnose diseases or prescribe medicines.
    6. Encourage the user to consult a qualified healthcare professional.
    """

    # Generate the AI answer
    answer = generate_response(prompt)

    # Return answer, source, page number and similarity score
    return {
        "answer": answer,
        "source": source_text,
        "page_number": page_number,
        "similarity_score": round(similarity_score, 4)
    }

# Function to generate answers using page-aware document retrieval
def answer_from_document_pages(question: str, chunks: list[dict]):

    # Find the most relevant chunk and its similarity score
    relevant_chunk, similarity_score = find_most_relevant_page_chunk(
        question, chunks
    )

    # Extract the text and page number
    source_text = relevant_chunk["text"]
    page_number = relevant_chunk["page_number"]

    # Prepare the prompt for the AI model
    prompt = f"""
    Answer the user's question using the medical document
    information provided below.

    MEDICAL DOCUMENT INFORMATION:
    {source_text}

    USER QUESTION:
    {question}

    INSTRUCTIONS:
    1. Use only the information provided in the document.
    2. Do not invent missing medical values.
    3. If the answer is not available, clearly say so.
    4. Explain the answer in simple language.
    5. Do not diagnose diseases or prescribe medicines.
    6. Encourage the user to consult a qualified healthcare professional.
    """

    # Generate the AI answer
    answer = generate_response(prompt)

    # Return the answer and its source information
    return {
        "answer": answer,
        "source": source_text,
        "page_number": page_number,
        "similarity_score": round(similarity_score, 4)
    }

# Function to generate answers using Top-3 document retrieval
def answer_from_document_top3(question: str, chunks: list[dict]):

    # Retrieve the three most relevant chunks
    top_chunks = find_top_relevant_chunks(
        question,
        chunks,
        top_k=3,
        min_score=0.50

    )
    # Check whether any relevant chunks were found
    if not top_chunks:
        return {
            "answer": "I couldn't find sufficiently relevant information in the uploaded medical document to answer your question. Please check the document or rephrase your question.",
            "sources": [],
            "source_pages": []
        }

    # Combine the retrieved text for the AI prompt
    document_context = "\n\n".join(
        [
            f"Page {chunk['page_number']}: {chunk['text']}"
            for chunk in top_chunks
        ]
    )

    
    prompt = f"""
    You are MediAssist AI, a responsible medical document assistant.

    Answer the user's question using only the information
    provided in the retrieved medical document chunks.

    MEDICAL DOCUMENT INFORMATION:
    {document_context}

    USER QUESTION:
    {question}

    STRICT INSTRUCTIONS:

    1. Use only information explicitly available in the document.
    2. Never invent medical values or missing information.
    3. Do not assume whether a test was fasting or non-fasting.
    4. Do not classify results as normal, abnormal, high, or low unless the document explicitly provides supporting reference ranges or interpretations.
    5. Do not diagnose diseases or prescribe medicines.
    6. If the requested information is unavailable, clearly say so.
    7. Explain the available information in simple language.
    8. Mention the relevant source page when appropriate.
    9. Encourage users to consult qualified healthcare professionals for medical interpretation.
    10. Clearly distinguish reported facts from missing information.
"""
    
    # Generate the AI answer
    answer = generate_response(prompt)

    # Return the answer and retrieved source information
    return {
        "answer": answer,
        "sources": top_chunks,
        "source_pages": list(
            dict.fromkeys(
                chunk["page_number"] for chunk in top_chunks
            )
        )
    }

