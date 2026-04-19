from datetime import datetime
from pydantic import BaseModel
from app.schemas.user import UserBrief


class NotificationResponse(BaseModel):
    id: int
    user_id: int
    actor_id: int
    type: str
    document_id: int | None = None
    comment_id: int | None = None
    payload: dict | None = None
    is_read: bool
    created_at: datetime
    actor: UserBrief | None = None

    model_config = {"from_attributes": True}


class UnreadCountResponse(BaseModel):
    count: int
