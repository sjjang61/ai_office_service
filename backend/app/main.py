import logging
from contextlib import asynccontextmanager
from typing import AsyncIterator

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.v1 import auth, comments, documents, files, notifications, share, users
from app.ws.collab import router as ws_collab_router
from app.ws.notify import router as ws_notify_router

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    # 시작 시 초기화
    try:
        from app.core.database import init_db
        await init_db()
        logger.info("Database initialized")
    except Exception as e:
        logger.warning(f"Database init failed (may already exist): {e}")

    try:
        from app.services.file_service import ensure_buckets
        await ensure_buckets()
        logger.info("MinIO buckets ensured")
    except Exception as e:
        logger.warning(f"MinIO bucket init failed: {e}")

    yield

    # 종료 시 정리
    from app.core.database import engine
    await engine.dispose()


app = FastAPI(
    title="CloudOffice API",
    version="1.0.0",
    description="Google Docs 클론 — 온라인 오피스 편집 서비스",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# REST API 라우터
app.include_router(auth.router, prefix="/api/v1/auth", tags=["auth"])
app.include_router(users.router, prefix="/api/v1/users", tags=["users"])
app.include_router(documents.router, prefix="/api/v1/documents", tags=["documents"])
app.include_router(files.router, prefix="/api/v1/files", tags=["files"])
app.include_router(share.router, prefix="/api/v1/share", tags=["share"])
app.include_router(comments.router, prefix="/api/v1/comments", tags=["comments"])
app.include_router(notifications.router, prefix="/api/v1/notifications", tags=["notifications"])

# WebSocket 라우터
app.include_router(ws_collab_router, prefix="/ws")
app.include_router(ws_notify_router, prefix="/ws")


@app.get("/health")
async def health_check():
    return {"status": "ok", "service": "CloudOffice API"}
