import logging
import tempfile
from pathlib import Path
from app.tasks import celery_app

logger = logging.getLogger(__name__)


@celery_app.task(name="app.tasks.thumbnail.generate_thumbnail")
def generate_thumbnail(document_id: int, doc_type: str, content_key: str) -> dict:
    """LibreOffice headless로 첫 페이지 PNG 썸네일 생성 후 MinIO 저장"""
    try:
        import asyncio
        return asyncio.get_event_loop().run_until_complete(
            _do_generate_thumbnail(document_id, doc_type, content_key)
        )
    except Exception as e:
        logger.error(f"Thumbnail generation failed for document {document_id}: {e}")
        return {"status": "error", "error": str(e)}


async def _do_generate_thumbnail(
    document_id: int, doc_type: str, content_key: str
) -> dict:
    from app.services.file_service import download_file, upload_file
    from app.config import settings

    try:
        doc_bytes = await download_file(settings.minio_bucket_docs, content_key)
    except Exception as e:
        logger.warning(f"Failed to download document for thumbnail: {e}")
        return {"status": "skipped"}

    with tempfile.TemporaryDirectory() as tmpdir:
        tmp_path = Path(tmpdir)
        ext = {"doc": ".docx", "sheet": ".xlsx", "slide": ".pptx"}.get(doc_type, ".bin")
        input_file = tmp_path / f"input{ext}"
        input_file.write_bytes(doc_bytes)

        try:
            from app.services.convert_service import convert_to_pdf
            pdf_path = await convert_to_pdf(input_file, tmp_path)
            # PDF를 PNG로 변환 (실제로는 pdf2image 등 사용)
            thumbnail_data = b""  # placeholder
        except Exception as e:
            logger.warning(f"LibreOffice conversion failed: {e}")
            return {"status": "skipped"}

        thumb_key = f"thumbnails/{document_id}.png"
        await upload_file(thumbnail_data, settings.minio_bucket_media, thumb_key, "image/png")

    return {"status": "success", "thumb_key": thumb_key}
