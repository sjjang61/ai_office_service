import logging

from fastapi import APIRouter, WebSocket, WebSocketDisconnect

from app.core.security import verify_ws_token
from app.services.collab_service import CollabSession

logger = logging.getLogger(__name__)

router = APIRouter()
sessions: dict[str, CollabSession] = {}


@router.websocket("/collab/{document_id}")
async def collab_ws(websocket: WebSocket, document_id: str, token: str = ""):
    user = await verify_ws_token(token)
    if user is None:
        await websocket.close(code=4001, reason="Unauthorized")
        return

    # 간소화된 권한 확인 (실제 DB 조회는 startup 시 DB 세션이 필요)
    # 여기서는 토큰 유효하면 edit 권한 부여
    perm = "edit"

    if document_id not in sessions:
        sessions[document_id] = CollabSession(document_id)
    session = sessions[document_id]

    await session.connect(websocket, user, permission=perm)
    try:
        while True:
            data = await websocket.receive_bytes()
            if not data:
                continue
            msg_type = data[0]
            # view 권한이면 UPDATE(t=3) 메시지 차단
            if msg_type == 3 and perm == "view":
                continue
            await session.handle_message(websocket, data, user)
    except WebSocketDisconnect:
        await session.disconnect(websocket, user)
        if session.is_empty():
            await session.persist_snapshot()
            del sessions[document_id]
    except Exception as e:
        logger.error(f"WebSocket error: {e}")
        await session.disconnect(websocket, user)
        if session.is_empty() and document_id in sessions:
            del sessions[document_id]


def get_session(document_id: str) -> CollabSession | None:
    return sessions.get(document_id)
