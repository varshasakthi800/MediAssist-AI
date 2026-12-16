
# Import Pydantic
from pydantic import BaseModel, Field


# Model for document question requests
class DocumentQuestionRequest(BaseModel):

    # User's question
    question: str = Field(
        min_length=1,
        max_length=500
    )

    # Text chunks extracted from the PDF
    chunks: list[str] = Field(
        min_length=1
    )
