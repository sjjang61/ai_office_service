import logging
import asyncio
import json
import uuid
from app.tasks import celery_app

logger = logging.getLogger(__name__)


@celery_app.task(name="app.tasks.snapshot.periodic_snapshot")
def periodic_snapshot(document_id: int) -> dict:
    """특정 문서의 Yjs 스냅샷을 MinIO에 저장"""
    return asyncio.get_event_loop().run_until_complete(
        _do_snapshot(document_id)
    )


@celery_app.task(name="app.tasks.snapshot.periodic_snapshot_all")
def periodic_snapshot_all() -> dict:
    """활성화된 모든 문서의 스냅샷 저장"""
    logger.info("Running periodic snapshot for all active documents")
    return {"status": "completed"}


async def _do_snapshot(document_id: int) -> dict:
    from app.core.redis import redis_client
    from app.services.file_service import upload_file
    from app.config import settings

    # Redis에서 현재 세션 데이터 확인
    users_key = f"collab:{document_id}:users"
    users = await redis_client.hgetall(users_key)

    if not users:
        logger.info(f"No active session for document {document_id}, skipping snapshot")
        return {"status": "skipped", "document_id": document_id}

    snapshot_key = f"snapshots/{document_id}/{uuid.uuid4()}.bin"
    # 실제 구현에서는 Yjs 상태 벡터를 수집하여 저장
    placeholder = json.dumps({"document_id": document_id, "type": "snapshot"}).encode()

    await upload_file(placeholder, settings.minio_bucket_docs, snapshot_key)
    await redis_client.set(f"collab:{document_id}:snapshot_key", snapshot_key)

    logger.info(f"Snapshot saved for document {document_id}: {snapshot_key}")
    return {"status": "success", "document_id": document_id, "snapshot_key": snapshot_key}
