import uuid
from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from pydantic import BaseModel

from app.api.v1.deps import get_current_user
from app.config import settings
from app.models.user import User
from app.services.file_service import generate_presigned_url, upload_file

router = APIRouter()


class UploadResponse(BaseModel):
    key: str
    bucket: str
    url: str


@router.post("/upload", response_model=UploadResponse)
async def upload(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
):
    data = await file.read()
    ext = ""
    if file.filename:
        parts = file.filename.rsplit(".", 1)
        if len(parts) == 2:
            ext = f".{parts[1]}"
    key = f"uploads/{current_user.id}/{uuid.uuid4()}{ext}"
    content_type = file.content_type or "application/octet-stream"
    bucket = settings.minio_bucket_media

    await upload_file(data, bucket, key, content_type)
    url = await generate_presigned_url(bucket, key)
    return UploadResponse(key=key, bucket=bucket, url=url)


@router.get("/presigned/{key:path}")
async def presigned_url(
    key: str,
    current_user: User = Depends(get_current_user),
):
    try:
        url = await generate_presigned_url(settings.minio_bucket_media, key)
        return {"url": url}
    except Exception as e:
        raise HTTPException(status_code=404, detail="File not found") from e
