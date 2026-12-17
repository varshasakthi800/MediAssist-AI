
from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel, Field

from backend.services.ai_service import generate_response
from backend.services.auth_service import get_current_user


# Create a router for chat-related endpoints
router = APIRouter()


# Model for incoming chat requests
class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=500)


# Model for outgoing chat responses
class ChatResponse(BaseModel):
    response: str
    status: str


# Chat endpoint - requires authentication
@router.post("/chat", response_model=ChatResponse)
def chat(
    request: ChatRequest,
    current_user=Depends(get_current_user)
):

    try:
        # Generate response using the AI model
        ai_response = generate_response(request.message)

        return {
            "response": ai_response,
            "status": "success"
        }

    except Exception as e:
        print("AI Service Error:", e)

        raise HTTPException(
            status_code=502,
            detail="Unable to generate AI response. Check the server terminal."
        )
