
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, HttpUrl


class PushSubscriptionKeys(BaseModel):
    p256dh: str = Field(min_length=1, max_length=255)
    auth: str = Field(min_length=1, max_length=255)


class PushSubscriptionCreate(BaseModel):
    endpoint: HttpUrl
    keys: PushSubscriptionKeys


class PushSubscriptionResponse(BaseModel):
    id: int
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)
