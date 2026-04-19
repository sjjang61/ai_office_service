from datetime import datetime
from typing import Literal
from pydantic import BaseModel
from app.schemas.user import UserBrief

DocType = Literal["doc", "sheet", "slide"]


class DocumentCreate(BaseModel):
    title: str = "제목 없음"
    doc_type: DocType


class DocumentUpdate(BaseModel):
    title: str | None = None
    is_public: bool | None = None


class DocumentResponse(BaseModel):
    id: int
    owner_id: int
    title: str
    doc_type: str
    content_key: str | None = None
    thumb_key: str | None = None
    size_bytes: int
    is_public: bool
    created_at: datetime
    updated_at: datetime
    owner: UserBrief | None = None

    model_config = {"from_attributes": True}


class DocumentListResponse(BaseModel):
    items: list[DocumentResponse]
    total: int
    page: int
    size: int


class RevisionCreate(BaseModel):
    message: str | None = None


class RevisionResponse(BaseModel):
    id: int
    document_id: int
    user_id: int
    snapshot_key: str | None = None
    message: str | None = None
    created_at: datetime
    user: UserBrief | None = None

    model_config = {"from_attributes": True}
