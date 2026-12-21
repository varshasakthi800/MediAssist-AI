
from backend.services.retrieval_service import find_most_relevant_chunk
from backend.services.retrieval_service import find_most_relevant_page_chunk
from backend.services.retrieval_service import find_top_relevant_chunks
from backend.services.ai_service import generate_response


# Existing RAG function for ordinary text chunks
def answer_from_document(
    question: str,
    chunks: list[str]
):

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


# Page-aware PDF answer function
def answer_from_pdf(question: str, chunks: list[dict]):

    relevant_chunk, similarity_score = find_most_relevant_page_chunk(
        question, chunks
    )

    source_text = relevant_chunk["text"]
    page_number = relevant_chunk["page_number"]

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

    answer = generate_response(prompt)

    return {
        "answer": answer,
        "source": source_text,
        "page_number": page_number,
        "similarity_score": round(similarity_score, 4)
    }


# Page-aware document answer function
def answer_from_document_pages(question: str, chunks: list[dict]):

    relevant_chunk, similarity_score = find_most_relevant_page_chunk(
        question, chunks
    )

    source_text = relevant_chunk["text"]
    page_number = relevant_chunk["page_number"]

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

    answer = generate_response(prompt)

    return {
        "answer": answer,
        "source": source_text,
        "page_number": page_number,
        "similarity_score": round(similarity_score, 4)
    }


# Localized message when relevant document information is unavailable
NO_RELEVANT_INFORMATION = {
    "English": (
        "I couldn't find sufficiently relevant information in the "
        "uploaded medical document to answer your question. "
        "Please check the document or rephrase your question."
    ),
    "Tamil": (
        "உங்கள் கேள்விக்குப் பதிலளிக்க, பதிவேற்றிய மருத்துவ "
        "ஆவணத்தில் போதுமான தொடர்புடைய தகவல் கிடைக்கவில்லை. "
        "ஆவணத்தைச் சரிபார்க்கவும் அல்லது கேள்வியை வேறு விதமாகக் கேட்கவும்."
    ),
    "Hindi": (
        "आपके प्रश्न का उत्तर देने के लिए अपलोड किए गए चिकित्सा "
        "दस्तावेज़ में पर्याप्त संबंधित जानकारी नहीं मिली। "
        "कृपया दस्तावेज़ जाँचें या अपना प्रश्न दोबारा पूछें।"
    ),
    "Telugu": (
        "మీ ప్రశ్నకు సమాధానం ఇవ్వడానికి అప్‌లోడ్ చేసిన వైద్య "
        "పత్రంలో తగిన సంబంధిత సమాచారం కనుగొనబడలేదు. "
        "దయచేసి పత్రాన్ని తనిఖీ చేయండి లేదా మీ ప్రశ్నను మళ్లీ అడగండి."
    ),
    "Kannada": (
        "ನಿಮ್ಮ ಪ್ರಶ್ನೆಗೆ ಉತ್ತರಿಸಲು ಅಪ್‌ಲೋಡ್ ಮಾಡಿದ ವೈದ್ಯಕೀಯ "
        "ದಾಖಲೆಯಲ್ಲಿ ಸಾಕಷ್ಟು ಸಂಬಂಧಿತ ಮಾಹಿತಿ ಕಂಡುಬಂದಿಲ್ಲ. "
        "ದಯವಿಟ್ಟು ದಾಖಲೆಯನ್ನು ಪರಿಶೀಲಿಸಿ ಅಥವಾ ಪ್ರಶ್ನೆಯನ್ನು ಮತ್ತೆ ಕೇಳಿ."
    ),
    "Malayalam": (
        "നിങ്ങളുടെ ചോദ്യത്തിന് ഉത്തരം നൽകാൻ അപ്‌ലോഡ് ചെയ്ത "
        "മെഡിക്കൽ രേഖയിൽ മതിയായ ബന്ധപ്പെട്ട വിവരങ്ങൾ കണ്ടെത്താനായില്ല. "
        "ദയവായി രേഖ പരിശോധിക്കുകയോ ചോദ്യം വീണ്ടും ചോദിക്കുകയോ ചെയ്യുക."
    )
}


# Top-3 document retrieval with multilingual answer generation
def answer_from_document_top3(
    question: str,
    chunks: list[dict],
    language: str = "English"
):

    # Retrieve the three most relevant chunks
    top_chunks = find_top_relevant_chunks(
        question,
        chunks,
        top_k=3,
        min_score=0.50
    )

    # Return a localized message if no relevant information is found
    if not top_chunks:
        return {
            "answer": NO_RELEVANT_INFORMATION.get(
                language,
                NO_RELEVANT_INFORMATION["English"]
            ),
            "sources": [],
            "source_pages": []
        }

    # Combine retrieved document text
    document_context = "\n\n".join(
        [
            f"Page {chunk['page_number']}: {chunk['text']}"
            for chunk in top_chunks
        ]
    )

    # Prepare the RAG prompt
    prompt = f"""
    You are MediAssist AI, a responsible medical document assistant.

    Answer the user's question using only the information
    provided in the retrieved medical document chunks.

    MEDICAL DOCUMENT INFORMATION:
    {document_context}

    USER QUESTION:
    {question}

    REQUIRED RESPONSE LANGUAGE:
    {language}

    STRICT INSTRUCTIONS:

    1. Write the complete answer in {language}.
    2. Use simple, easy-to-understand language.
    3. Preserve important medical terms in English in parentheses
       when helpful.
    4. Preserve all medical measurements, numbers, units,
       and values exactly as provided in the document.
    5. Use only information explicitly available in the document.
    6. Never invent medical values or missing information.
    7. Do not assume whether a test was fasting or non-fasting.
    8. Do not classify results as normal, abnormal, high, or low
       unless the document explicitly provides supporting
       reference ranges or interpretations.
    9. Do not diagnose diseases or prescribe medicines.
    10. If the requested information is unavailable, clearly
        say so in {language}.
    11. Mention the relevant source page when appropriate.
    12. Encourage users to consult qualified healthcare
        professionals for medical interpretation.
    13. Clearly distinguish reported facts from missing information.
    """

    # Generate the answer in the selected language
    answer = generate_response(prompt, language)

    # Return answer and original source information
    return {
        "answer": answer,
        "sources": top_chunks,
        "source_pages": list(
            dict.fromkeys(
                chunk["page_number"] for chunk in top_chunks
            )
        )
    }
