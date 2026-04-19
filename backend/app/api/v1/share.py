import secrets
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.api.v1.deps import get_current_user
from app.core.database import get_db
from app.models.document import Document
from app.models.share import Share
from app.models.user import User
from app.schemas.share import ShareCreate, ShareResponse, ShareUpdate
from app.services.notify_service import push_notification

router = APIRouter()


@router.get("/documents/{doc_id}/shares", response_model=list[ShareResponse])
async def list_shares(
    doc_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(Share)
        .options(selectinload(Share.user))
        .where(Share.document_id == doc_id, Share.del_yn == "N")
    )
    return [ShareResponse.model_validate(s) for s in result.scalars().all()]


@router.post(
    "/documents/{doc_id}/shares",
    response_model=ShareResponse,
    status_code=status.HTTP_201_CREATED,
)
async def create_share(
    doc_id: int,
    data: ShareCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    # 문서 소유자만 공유 가능
    doc_result = await db.execute(
        select(Document).where(Document.id == doc_id, Document.del_yn == "N")
    )
    doc = doc_result.scalar_one_or_none()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")
    if doc.owner_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not owner")

    target_user_id: int | None = None
    share_token: str | None = None

    if data.is_link_share:
        share_token = secrets.token_urlsafe(32)
    elif data.email:
        user_result = await db.execute(
            select(User).where(User.email == data.email, User.del_yn == "N")
        )
        target_user = user_result.scalar_one_or_none()
        if not target_user:
            raise HTTPException(status_code=404, detail="User not found")
        target_user_id = target_user.id

        # 이미 공유된 경우 확인
        existing = await db.execute(
            select(Share).where(
                Share.document_id == doc_id,
                Share.user_id == target_user_id,
                Share.del_yn == "N",
            )
        )
        if existing.scalar_one_or_none():
            raise HTTPException(status_code=400, detail="Already shared with this user")

        # 알림 발송
        await push_notification(
            db=db,
            user_id=target_user_id,
            actor_id=current_user.id,
            type="share_invite",
            document_id=doc_id,
            payload={"permission": data.permission, "doc_title": doc.title},
        )
    else:
        raise HTTPException(status_code=400, detail="email or is_link_share required")

    share = Share(
        document_id=doc_id,
        user_id=target_user_id,
        share_token=share_token,
        permission=data.permission,
        expires_at=data.expires_at,
    )
    db.add(share)
    await db.flush()
    await db.refresh(share, ["user"])
    return ShareResponse.model_validate(share)


@router.patch("/shares/{share_id}", response_model=ShareResponse)
async def update_share(
    share_id: int,
    data: ShareUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(Share).where(Share.id == share_id, Share.del_yn == "N")
    )
    share = result.scalar_one_or_none()
    if not share:
        raise HTTPException(status_code=404, detail="Share not found")
    share.permission = data.permission
    await db.flush()
    await db.refresh(share)
    return ShareResponse.model_validate(share)


@router.delete("/shares/{share_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_share(
    share_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(Share).where(Share.id == share_id, Share.del_yn == "N")
    )
    share = result.scalar_one_or_none()
    if not share:
        raise HTTPException(status_code=404, detail="Share not found")
    share.del_yn = "Y"
    await db.flush()
    return None


@router.get("/link/{token}")
async def get_by_link_token(
    token: str,
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Share)
        .options(selectinload(Share.document))
        .where(Share.share_token == token, Share.del_yn == "N")
    )
    share = result.scalar_one_or_none()
    if not share:
        raise HTTPException(status_code=404, detail="Invalid or expired link")
    return {
        "document_id": share.document_id,
        "permission": share.permission,
        "expires_at": share.expires_at,
    }
