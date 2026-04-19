import asyncio
import json
import logging
from typing import Any

from fastapi import WebSocket

from app.core.redis import redis_client

logger = logging.getLogger(__name__)

REDIS_CHANNEL_PREFIX = "collab:"
REDIS_USERS_KEY = "collab:{doc_id}:users"
REDIS_SNAPSHOT_KEY = "collab:{doc_id}:snapshot_key"


class CollabSession:
    def __init__(self, document_id: str) -> None:
        self.document_id = document_id
        self.connections: dict[str, tuple[WebSocket, dict[str, Any]]] = {}
        self._pubsub_task: asyncio.Task | None = None
        self._channel = f"{REDIS_CHANNEL_PREFIX}{document_id}"

    async def connect(
        self, websocket: WebSocket, user: dict[str, Any], permission: str
    ) -> None:
        await websocket.accept()
        client_id = str(id(websocket))
        user_info = {**user, "permission": permission, "client_id": client_id}
        self.connections[client_id] = (websocket, user_info)

        # Redis에 사용자 등록
        await redis_client.hset(
            REDIS_USERS_KEY.format(doc_id=self.document_id),
            client_id,
            json.dumps(user_info),
        )
        await redis_client.expire(
            REDIS_USERS_KEY.format(doc_id=self.document_id), 86400
        )

        # 현재 접속자 목록 브로드캐스트
        await self._broadcast_presence()

        # Redis Pub/Sub 구독 시작
        if self._pubsub_task is None or self._pubsub_task.done():
            self._pubsub_task = asyncio.create_task(self._redis_subscriber())

    async def disconnect(self, websocket: WebSocket, user: dict[str, Any]) -> None:
        client_id = str(id(websocket))
        self.connections.pop(client_id, None)
        await redis_client.hdel(
            REDIS_USERS_KEY.format(doc_id=self.document_id), client_id
        )
        await self._broadcast_presence()

    async def handle_message(
        self, websocket: WebSocket, data: bytes, user: dict[str, Any]
    ) -> None:
        if not data:
            return

        msg_type = data[0]
        client_id = str(id(websocket))

        if msg_type == 3:  # UPDATE — broadcast to others
            payload = {
                "t": 3,
                "d": list(data[1:]),
                "uid": user.get("sub", ""),
            }
            await self._publish_to_redis(json.dumps(payload))
        elif msg_type == 4:  # AWARENESS
            payload = {"t": 4, "d": list(data[1:])}
            await self._broadcast_except(json.dumps(payload), client_id)
        else:
            # SYNC messages — handle locally
            await self._handle_sync(websocket, data, msg_type)

    async def _handle_sync(
        self, websocket: WebSocket, data: bytes, msg_type: int
    ) -> None:
        # Simplified sync: forward to all clients
        if msg_type in (1, 2):
            await self._broadcast_to_all(data)

    async def _broadcast_presence(self) -> None:
        users_data = await redis_client.hgetall(
            REDIS_USERS_KEY.format(doc_id=self.document_id)
        )
        users = []
        for v in users_data.values():
            try:
                users.append(json.loads(v))
            except json.JSONDecodeError:
                pass

        msg = json.dumps({"t": 5, "users": users})
        await self._broadcast_to_all(msg.encode())

    async def _broadcast_to_all(self, data: bytes | str) -> None:
        if isinstance(data, str):
            data = data.encode()
        dead = []
        for client_id, (ws, _) in list(self.connections.items()):
            try:
                await ws.send_bytes(data)
            except Exception:
                dead.append(client_id)
        for c in dead:
            self.connections.pop(c, None)

    async def _broadcast_except(self, data: str, exclude_client_id: str) -> None:
        msg = data.encode()
        dead = []
        for client_id, (ws, _) in list(self.connections.items()):
            if client_id == exclude_client_id:
                continue
            try:
                await ws.send_bytes(msg)
            except Exception:
                dead.append(client_id)
        for c in dead:
            self.connections.pop(c, None)

    async def _publish_to_redis(self, payload: str) -> None:
        await redis_client.publish(self._channel, payload)

    async def _redis_subscriber(self) -> None:
        try:
            pubsub = redis_client.pubsub()
            await pubsub.subscribe(self._channel)
            async for message in pubsub.listen():
                if message["type"] != "message":
                    continue
                data = message["data"]
                if isinstance(data, str):
                    data = data.encode()
                await self._broadcast_to_all(data)
        except Exception as e:
            logger.error(f"Redis subscriber error: {e}")

    def is_empty(self) -> bool:
        return len(self.connections) == 0

    async def persist_snapshot(self) -> None:
        snapshot_key = await redis_client.get(
            REDIS_SNAPSHOT_KEY.format(doc_id=self.document_id)
        )
        logger.info(
            f"Persisting snapshot for doc {self.document_id}: {snapshot_key}"
        )

    async def broadcast_comment_event(self, event: str, payload: dict) -> None:
        msg = json.dumps({"t": 6, "event": event, "payload": payload})
        await self._broadcast_to_all(msg.encode())
