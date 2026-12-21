
from datetime import datetime
from typing import Literal, Optional

from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from backend.services.ai_service import generate_response
from backend.services.auth_service import get_current_user
from backend.database.database import get_db
from backend.database.crud import (
    create_conversation,
    get_conversation_by_id,
    get_user_conversations,
    get_conversation_messages,
    create_message,
)


router = APIRouter()

SupportedLanguage = Literal[
    "English",
    "Tamil",
    "Hindi",
    "Telugu",
    "Kannada",
    "Malayalam"
]


# -------------------- CHAT MODELS --------------------

class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=500)
    language: SupportedLanguage = "English"
    conversation_id: Optional[int] = None


class ChatResponse(BaseModel):
    response: str
    status: str
    conversation_id: int


# -------------------- HISTORY MODELS --------------------

class ConversationSummary(BaseModel):
    id: int
    title: str
    created_at: datetime
    updated_at: datetime
    message_count: int


class ConversationMessageResponse(BaseModel):
    id: int
    role: Literal["user", "assistant"]
    content: str
    created_at: datetime


# -------------------- CREATE / CONTINUE CHAT --------------------

@router.post("/chat", response_model=ChatResponse)
def chat(
    request: ChatRequest,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db)
):
    try:
        # Continue an existing conversation if an ID is provided.
        if request.conversation_id is not None:
            conversation = get_conversation_by_id(
                db,
                request.conversation_id,
                current_user.id
            )

            if conversation is None:
                raise HTTPException(
                    status_code=404,
                    detail="Conversation not found."
                )

        # Otherwise, create a new conversation.
        else:
            conversation = create_conversation(
                db,
                current_user.id,
                title=request.message[:50]
            )

        # Generate the AI response in the selected language.
        ai_response = generate_response(
            request.message,
            request.language
        )

        # Save both messages in the database.
        create_message(
            db,
            conversation.id,
            "user",
            request.message
        )

        create_message(
            db,
            conversation.id,
            "assistant",
            ai_response
        )

        return {
            "response": ai_response,
            "status": "success",
            "conversation_id": conversation.id
        }

    except HTTPException:
        raise

    except Exception as e:
        print("AI Service / Chat Persistence Error:", repr(e))

        raise HTTPException(
            status_code=502,
            detail="Unable to generate or save the chat response."
        )


# -------------------- GET USER CONVERSATION HISTORY --------------------

@router.get(
    "/conversations",
    response_model=list[ConversationSummary]
)
def get_conversations(
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db)
):
    try:
        # Retrieve only conversations belonging to the logged-in user.
        conversations = get_user_conversations(
            db,
            current_user.id
        )

        result = []

        for conversation in conversations:
            result.append({
                "id": conversation.id,
                "title": conversation.title,
                "created_at": conversation.created_at,
                "updated_at": conversation.updated_at,
                "message_count": len(conversation.messages)
            })

        return result

    except Exception as e:
        print("Conversation History Error:", repr(e))

        raise HTTPException(
            status_code=500,
            detail="Unable to retrieve conversation history."
        )


# -------------------- GET MESSAGES FROM A CONVERSATION --------------------

@router.get(
    "/conversations/{conversation_id}/messages",
    response_model=list[ConversationMessageResponse]
)
def get_conversation_history(
    conversation_id: int,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db)
):
    try:
        # Verify that the conversation belongs to the logged-in user.
        conversation = get_conversation_by_id(
            db,
            conversation_id,
            current_user.id
        )

        if conversation is None:
            raise HTTPException(
                status_code=404,
                detail="Conversation not found."
            )

        # Retrieve messages in chronological order.
        messages = get_conversation_messages(
            db,
            conversation.id
        )

        return [
            {
                "id": message.id,
                "role": message.role,
                "content": message.content,
                "created_at": message.created_at
            }
            for message in messages
        ]

    except HTTPException:
        raise

    except Exception as e:
        print("Conversation Messages Error:", repr(e))

        raise HTTPException(
            status_code=500,
            detail="Unable to retrieve conversation messages."
        )
