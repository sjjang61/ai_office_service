from datetime import datetime
from typing import Literal
from pydantic import BaseModel, EmailStr
from app.schemas.user import UserBrief

Permission = Literal["view", "comment", "edit"]


class ShareCreate(BaseModel):
    email: EmailStr | None = None  # 사용자 초대
    permission: Permission = "view"
    expires_at: datetime | None = None
    is_link_share: bool = False  # True면 링크 공유 토큰 생성


class ShareUpdate(BaseModel):
    permission: Permission


class ShareResponse(BaseModel):
    id: int
    document_id: int
    user_id: int | None = None
    share_token: str | None = None
    permission: str
    expires_at: datetime | None = None
    created_at: datetime
    user: UserBrief | None = None

    model_config = {"from_attributes": True}
