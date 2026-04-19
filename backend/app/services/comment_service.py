import re
import logging
from typing import Any

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.comment import Comment
from app.services.notify_service import push_notification

logger = logging.getLogger(__name__)

MENTION_RE = re.compile(r"@\[([^\]]+)\]\(([^)]+)\)")


async def create_comment(
    db: AsyncSession,
    document_id: int,
    user_id: int,
    body: str,
    parent_id: int | None = None,
    anchor_json: dict | None = None,
) -> Comment:
    comment = Comment(
        document_id=document_id,
        user_id=user_id,
        parent_id=parent_id,
        body=body,
        anchor_json=anchor_json,
    )
    db.add(comment)
    await db.flush()
    await db.refresh(comment, ["user"])

    # 멘션 파싱 및 알림
    for match in MENTION_RE.finditer(body):
        mentioned_name, mentioned_id_str = match.group(1), match.group(2)
        try:
            mentioned_id = int(mentioned_id_str)
            if mentioned_id != user_id:
                await push_notification(
                    db=db,
                    user_id=mentioned_id,
                    actor_id=user_id,
                    type="mention",
                    document_id=document_id,
                    comment_id=comment.id,
                    payload={"preview": body[:100], "mentioned_name": mentioned_name},
                )
        except (ValueError, TypeError):
            logger.warning(f"Invalid mention user id: {mentioned_id_str}")

    # 대댓글이면 원댓글 작성자에게 알림
    if parent_id:
        parent_result = await db.execute(select(Comment).where(Comment.id == parent_id))
        parent = parent_result.scalar_one_or_none()
        if parent and parent.user_id != user_id:
            await push_notification(
                db=db,
                user_id=parent.user_id,
                actor_id=user_id,
                type="comment_reply",
                document_id=document_id,
                comment_id=comment.id,
                payload={"preview": body[:100]},
            )

    return comment


async def list_comments(db: AsyncSession, document_id: int) -> list[Comment]:
    result = await db.execute(
        select(Comment)
        .options(selectinload(Comment.user), selectinload(Comment.replies))
        .where(
            Comment.document_id == document_id,
            Comment.del_yn == "N",
            Comment.parent_id.is_(None),
        )
        .order_by(Comment.created_at.asc())
    )
    return list(result.scalars().all())


async def get_comment(db: AsyncSession, comment_id: int) -> Comment | None:
    result = await db.execute(
        select(Comment).where(Comment.id == comment_id, Comment.del_yn == "N")
    )
    return result.scalar_one_or_none()


async def update_comment(db: AsyncSession, comment_id: int, body: str) -> Comment | None:
    comment = await get_comment(db, comment_id)
    if not comment:
        return None
    comment.body = body
    await db.flush()
    return comment


async def delete_comment(db: AsyncSession, comment_id: int) -> bool:
    comment = await get_comment(db, comment_id)
    if not comment:
        return False
    comment.del_yn = "Y"
    await db.flush()
    return True


async def resolve_comment(db: AsyncSession, comment_id: int) -> Comment | None:
    comment = await get_comment(db, comment_id)
    if not comment:
        return None
    comment.resolved = True
    await db.flush()
    return comment
