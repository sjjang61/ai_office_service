import logging

from fastapi import APIRouter, WebSocket, WebSocketDisconnect

from app.core.security import verify_ws_token
from app.core.redis import redis_client

logger = logging.getLogger(__name__)

router = APIRouter()


@router.websocket("/notify")
async def notify_ws(websocket: WebSocket, token: str = ""):
    user = await verify_ws_token(token)
    if not user:
        await websocket.close(code=4001, reason="Unauthorized")
        return

    await websocket.accept()
    user_id = user.get("sub", "")
    channel = f"notify:{user_id}"

    pubsub = redis_client.pubsub()
    await pubsub.subscribe(channel)

    try:
        async for message in pubsub.listen():
            if message["type"] == "message":
                data = message["data"]
                if isinstance(data, bytes):
                    data = data.decode("utf-8")
                await websocket.send_text(data)
    except WebSocketDisconnect:
        logger.info(f"Notify WS disconnected for user {user_id}")
    except Exception as e:
        logger.error(f"Notify WS error: {e}")
    finally:
        await pubsub.unsubscribe(channel)
