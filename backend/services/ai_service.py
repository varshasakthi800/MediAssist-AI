
# Import required libraries
import os
from pathlib import Path

from dotenv import load_dotenv
from groq import Groq


# Find the main project folder
BASE_DIR = Path(__file__).resolve().parents[2]

# Load the API key from the .env file
load_dotenv(BASE_DIR / ".env")


# Get the API key securely
api_key = os.getenv("GROQ_API_KEY")


# Create the Groq client
client = Groq(api_key=api_key) if api_key else None


# Function to generate AI responses
def generate_response(message: str, language: str = "English") -> str:

    # Check whether the API key is available
    if client is None:
        raise RuntimeError("Groq API key is missing. Check your .env file.")

    # Healthcare assistant instructions
    system_prompt = (
        "You are MediAssist AI, a healthcare information assistant. "
        "Provide clear, simple and responsible general health information. "
        "Do not diagnose diseases or prescribe medicines. "
        "Encourage users to consult qualified healthcare professionals. "
        "For emergencies, advise them to seek immediate medical help. "
        f"Respond entirely in {language}. "
        "Use simple, understandable language. "
        "Preserve important medical terms in English in parentheses "
        "when that helps the user understand them. "
        "Keep medical measurements, numbers and units accurate. "
        "Do not change the meaning of medical information."
    )

    # Send the question to the AI model
    completion = client.chat.completions.create(
        model="openai/gpt-oss-20b",

        messages=[
            {
                "role": "system",
                "content": system_prompt
            },
            {
                "role": "user",
                "content": message
            }
        ],

        temperature=0.3,
        max_completion_tokens=500
    )

    # Extract the AI-generated response
    ai_response = completion.choices[0].message.content

    # Check whether the AI generated a valid response
    if not ai_response or not ai_response.strip():
        raise RuntimeError("The AI model returned an empty response.")

    # Return the cleaned response
    return ai_response.strip()
