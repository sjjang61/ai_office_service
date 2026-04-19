import io
import uuid
from typing import AsyncIterator

import aioboto3
from botocore.exceptions import ClientError

from app.config import settings

_session = aioboto3.Session()


def _s3_kwargs() -> dict:
    return {
        "endpoint_url": f"{'https' if settings.minio_secure else 'http'}://{settings.minio_endpoint}",
        "aws_access_key_id": settings.minio_access_key,
        "aws_secret_access_key": settings.minio_secret_key,
    }


async def upload_file(
    data: bytes,
    bucket: str,
    key: str | None = None,
    content_type: str = "application/octet-stream",
) -> str:
    if key is None:
        key = str(uuid.uuid4())

    async with _session.client("s3", **_s3_kwargs()) as s3:
        await s3.put_object(
            Bucket=bucket,
            Key=key,
            Body=data,
            ContentType=content_type,
        )
    return key


async def download_file(bucket: str, key: str) -> bytes:
    async with _session.client("s3", **_s3_kwargs()) as s3:
        response = await s3.get_object(Bucket=bucket, Key=key)
        body = response["Body"]
        return await body.read()


async def generate_presigned_url(bucket: str, key: str, expires: int = 3600) -> str:
    async with _session.client("s3", **_s3_kwargs()) as s3:
        url = await s3.generate_presigned_url(
            "get_object",
            Params={"Bucket": bucket, "Key": key},
            ExpiresIn=expires,
        )
    return url


async def ensure_buckets() -> None:
    async with _session.client("s3", **_s3_kwargs()) as s3:
        for bucket in [settings.minio_bucket_docs, settings.minio_bucket_media]:
            try:
                await s3.head_bucket(Bucket=bucket)
            except ClientError:
                await s3.create_bucket(Bucket=bucket)
