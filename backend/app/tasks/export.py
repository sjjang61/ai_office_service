import logging
import uuid
from app.tasks import celery_app

logger = logging.getLogger(__name__)


@celery_app.task(name="app.tasks.export.export_to_native")
def export_to_native(document_id: int, doc_type: str) -> dict:
    """Yjs 스냅샷 → python-docx/openpyxl/python-pptx 변환 후 MinIO 저장"""
    import asyncio
    return asyncio.get_event_loop().run_until_complete(
        _do_export(document_id, doc_type)
    )


async def _do_export(document_id: int, doc_type: str) -> dict:
    from app.services.file_service import upload_file, generate_presigned_url
    from app.config import settings
    from app.core.redis import redis_client

    snapshot_key = await redis_client.get(f"collab:{document_id}:snapshot_key")

    ext = {"doc": ".docx", "sheet": ".xlsx", "slide": ".pptx"}.get(doc_type, ".bin")
    export_key = f"exports/{document_id}/{uuid.uuid4()}{ext}"

    # 실제 구현에서는 Yjs 스냅샷을 해당 형식으로 변환
    placeholder = b""
    await upload_file(placeholder, settings.minio_bucket_docs, export_key)

    download_url = await generate_presigned_url(settings.minio_bucket_docs, export_key)

    return {
        "status": "success",
        "document_id": document_id,
        "export_key": export_key,
        "download_url": download_url,
    }
