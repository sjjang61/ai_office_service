from datetime import datetime
from pydantic import BaseModel
from app.schemas.user import UserBrief


class CommentCreate(BaseModel):
    document_id: int
    body: str
    parent_id: int | None = None
    anchor_json: dict | None = None


class CommentUpdate(BaseModel):
    body: str


class CommentResponse(BaseModel):
    id: int
    document_id: int
    user_id: int
    parent_id: int | None = None
    anchor_json: dict | None = None
    body: str
    resolved: bool
    created_at: datetime
    updated_at: datetime
    user: UserBrief | None = None
    replies: list["CommentResponse"] = []

    model_config = {"from_attributes": True}


CommentResponse.model_rebuild()
