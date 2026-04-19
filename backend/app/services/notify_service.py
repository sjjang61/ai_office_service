import json
import logging
from typing import Any

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.redis import redis_client
from app.models.notification import Notification

logger = logging.getLogger(__name__)

NOTIFY_CHANNEL = "notify:{user_id}"


async def push_notification(
    db: AsyncSession,
    user_id: int,
    actor_id: int,
    type: str,
    document_id: int | None = None,
    comment_id: int | None = None,
    payload: dict[str, Any] | None = None,
) -> Notification:
    notification = Notification(
        user_id=user_id,
        actor_id=actor_id,
        type=type,
        document_id=document_id,
        comment_id=comment_id,
        payload=payload,
    )
    db.add(notification)
    await db.flush()

    # Redis Pub/Sub으로 즉시 전달
    channel = NOTIFY_CHANNEL.format(user_id=user_id)
    message = json.dumps(
        {
            "type": type,
            "notification_id": notification.id,
            "actor_id": actor_id,
            "document_id": document_id,
            "comment_id": comment_id,
            "payload": payload or {},
        }
    )
    try:
        await redis_client.publish(channel, message)
    except Exception as e:
        logger.error(f"Failed to publish notification: {e}")

    return notification
