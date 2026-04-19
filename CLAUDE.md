# CLAUDE.md — Online Office Service (Google Docs 클론)

> 이 파일은 Claude Code가 프로젝트 전체를 이해하고 구현하기 위한 단일 진실 소스(Single Source of Truth)입니다.
> 워드, 스프레드시트, 프레젠테이션을 온라인에서 실시간 공동 편집·공유할 수 있는 서비스입니다.

---

## 1. 프로젝트 개요

| 항목 | 내용 |
|------|------|
| 서비스명 | **CloudOffice** |
| 목표 | Google Docs/Sheets/Slides와 동등한 온라인 오피스 편집·공유 서비스 |
| 지원 문서 유형 | 워드(`.docx`), 스프레드시트(`.xlsx`), 프레젠테이션(`.pptx`) |
| 실시간 협업 | WebSocket + CRDT(Yjs) 기반 다중 사용자 동시 편집 |
| 패키지 관리 | `uv` (Python), `pnpm` (Node.js) |
| 환경 설정 | 루트 `.env` + `pyproject.toml` 공유 (모든 서브 프로젝트 공통) |

---

## 2. 모노레포 디렉토리 구조

```
cloudoffice/                         ← 프로젝트 루트
├── .env                             ← 전체 공유 환경변수 (절대 커밋 금지)
├── .env.example                     ← 환경변수 샘플 (커밋 가능)
├── pyproject.toml                   ← uv 루트 설정 (워크스페이스 정의)
├── uv.lock                          ← uv 의존성 잠금 파일
├── .python-version                  ← Python 버전 고정 (예: 3.12)
├── docker-compose.yml               ← 전체 인프라 (MySQL, Redis, MinIO)
├── docker-compose.dev.yml           ← 개발용 오버라이드
├── CLAUDE.md                        ← 이 파일
│
├── backend/                         ← FastAPI 백엔드
│   ├── pyproject.toml               ← uv 워크스페이스 멤버 설정
│   ├── app/
│   │   ├── main.py
│   │   ├── config.py                ← 루트 .env 로딩
│   │   ├── api/
│   │   │   ├── v1/
│   │   │   │   ├── auth.py
│   │   │   │   ├── documents.py
│   │   │   │   ├── files.py
│   │   │   │   ├── share.py
│   │   │   │   └── users.py
│   │   ├── core/
│   │   │   ├── security.py          ← JWT, 비밀번호 해싱
│   │   │   ├── database.py          ← SQLAlchemy async 설정
│   │   │   └── redis.py             ← Redis 클라이언트
│   │   ├── models/                  ← SQLAlchemy ORM 모델
│   │   │   ├── user.py
│   │   │   ├── document.py
│   │   │   ├── share.py
│   │   │   └── revision.py
│   │   ├── schemas/                 ← Pydantic 스키마
│   │   ├── services/
│   │   │   ├── document_service.py
│   │   │   ├── file_service.py       ← MinIO 업로드/다운로드
│   │   │   ├── collab_service.py     ← WebSocket 세션 관리 (방 입장/퇴장)
│   │   │   ├── awareness_service.py  ← Presence / 커서 / 선택영역 관리
│   │   │   ├── comment_service.py    ← 댓글 CRUD + 멘션 알림
│   │   │   ├── notify_service.py     ← 실시간 알림 (Redis Pub/Sub → WS 푸시)
│   │   │   └── convert_service.py   ← 파일 형식 변환 (LibreOffice)
│   │   ├── ws/
│   │   │   ├── collab.py            ← WebSocket 엔드포인트 (Yjs 연동)
│   │   │   └── notify.py            ← 알림 전용 WebSocket 엔드포인트
│   │   └── tasks/
│   │       ├── snapshot.py          ← 주기적 Yjs 스냅샷 → MinIO
│   │       ├── thumbnail.py         ← 문서 썸네일 생성
│   │       └── export.py            ← 파일 내보내기 비동기 처리
│   └── tests/
│
├── frontend/                        ← React + TypeScript 프론트엔드
│   ├── package.json
│   ├── pnpm-lock.yaml
│   ├── vite.config.ts
│   ├── tsconfig.json
│   ├── index.html
│   └── src/
│       ├── main.tsx
│       ├── App.tsx
│       ├── env.ts                   ← 루트 .env 에서 VITE_ 변수 읽기
│       ├── pages/
│       │   ├── Dashboard.tsx        ← 문서 목록 / 최근 문서
│       │   ├── Editor.tsx           ← 편집기 라우트 (문서 타입별 분기)
│       │   ├── Login.tsx
│       │   └── Register.tsx
│       ├── editors/
│       │   ├── DocEditor.tsx        ← 워드 편집기 (TipTap 기반)
│       │   ├── SheetEditor.tsx      ← 스프레드시트 편집기 (HyperFormula + 커스텀)
│       │   └── SlideEditor.tsx      ← 프레젠테이션 편집기 (커스텀 캔버스)
│       ├── components/
│       │   ├── layout/
│       │   │   ├── Topbar.tsx
│       │   │   ├── Sidebar.tsx
│       │   │   └── Toolbar.tsx
│       │   ├── collab/
│       │   │   ├── CursorOverlay.tsx      ← 다른 사용자 커서 실시간 표시
│       │   │   ├── SelectionOverlay.tsx   ← 다른 사용자 선택 영역 하이라이트
│       │   │   ├── UserAvatars.tsx        ← 접속 중인 사용자 아바타 목록
│       │   │   ├── PresenceBadge.tsx      ← 온라인/오프라인 상태 배지
│       │   │   ├── CommentThread.tsx      ← 댓글 스레드 패널
│       │   │   ├── CommentBubble.tsx      ← 인라인 댓글 말풍선
│       │   │   ├── MentionSuggest.tsx     ← @멘션 자동완성 드롭다운
│       │   │   ├── ResolvedComments.tsx   ← 해결된 댓글 보기
│       │   │   ├── CollabToast.tsx        ← "홍길동이 편집 중" 알림 토스트
│       │   │   └── SyncStatus.tsx         ← 동기화 상태 인디케이터
│       │   ├── share/
│       │   │   ├── ShareModal.tsx
│       │   │   ├── InviteByEmail.tsx      ← 이메일 초대 입력 + 권한 선택
│       │   │   ├── LinkShare.tsx          ← 링크 공유 토큰 생성/복사
│       │   │   ├── PermissionSelector.tsx
│       │   │   └── SharedUserList.tsx     ← 현재 공유된 사용자 목록
│       │   └── common/
│       │       ├── FileIcon.tsx
│       │       └── AutosaveIndicator.tsx
│       ├── hooks/
│       │   ├── useYjs.ts              ← Yjs 문서 초기화 & WebSocket 연결
│       │   ├── useAwareness.ts        ← Presence / 커서 / 선택영역 구독
│       │   ├── useCollaborators.ts    ← 현재 접속자 목록 관리
│       │   ├── useComments.ts         ← 댓글 CRUD + 실시간 구독
│       │   ├── useOfflineSync.ts      ← 오프라인 감지 & 재연결 처리
│       │   ├── useDocument.ts
│       │   └── useAuth.ts
│       ├── stores/                  ← Zustand 상태 관리
│       │   ├── authStore.ts
│       │   ├── documentStore.ts
│       │   └── uiStore.ts
│       ├── api/                     ← API 클라이언트 (axios)
│       │   ├── client.ts
│       │   ├── documents.ts
│       │   ├── auth.ts
│       │   └── share.ts
│       └── types/
│           ├── document.ts
│           ├── user.ts
│           └── collab.ts
│
└── infra/
    ├── nginx/
    │   └── nginx.conf
    └── scripts/
        ├── init_db.sql
        └── seed.py
```

---

## 3. 루트 공유 설정

### 3-1. `pyproject.toml` (루트 — uv 워크스페이스)

```toml
[tool.uv.workspace]
members = ["backend"]

[tool.uv]
dev-dependencies = [
    "pytest>=8.0",
    "pytest-asyncio>=0.23",
    "httpx>=0.27",
    "ruff>=0.4",
    "mypy>=1.10",
]

[tool.ruff]
line-length = 100
target-version = "py312"

[tool.ruff.lint]
select = ["E", "F", "I", "UP"]

[tool.mypy]
python_version = "3.12"
strict = true
```

### 3-2. `backend/pyproject.toml` (uv 워크스페이스 멤버)

```toml
[project]
name = "cloudoffice-backend"
version = "0.1.0"
requires-python = ">=3.12"
dependencies = [
    "fastapi>=0.111",
    "uvicorn[standard]>=0.30",
    "sqlalchemy[asyncio]>=2.0",
    "aiomysql>=0.2",
    "pydantic>=2.7",
    "pydantic-settings>=2.3",
    "python-jose[cryptography]>=3.3",
    "passlib[bcrypt]>=1.7",
    "python-multipart>=0.0.9",
    "redis[hiredis]>=5.0",
    "aioboto3>=13.0",              # MinIO / S3 호환
    "websockets>=12.0",
    "ypy-websocket>=0.12",         # Yjs Python WebSocket 서버
    "y-py>=0.6",                   # Yjs Python 바인딩
    "python-docx>=1.1",            # .docx 읽기/쓰기
    "openpyxl>=3.1",               # .xlsx 읽기/쓰기
    "python-pptx>=0.6",            # .pptx 읽기/쓰기
    "celery[redis]>=5.4",          # 비동기 작업 (썸네일 생성, 변환)
]

[build-system]
requires = ["hatchling"]
build-backend = "hatchling.build"
```

### 3-3. `.env` (루트 — 전체 프로젝트 공유)

```dotenv
# ─── App ───────────────────────────────────────────────
APP_ENV=development
SECRET_KEY=your-super-secret-key-change-in-production
ACCESS_TOKEN_EXPIRE_MINUTES=60
REFRESH_TOKEN_EXPIRE_DAYS=30

# ─── Database (MySQL 8.0) ───────────────────────────────
DB_HOST=localhost
DB_PORT=3306
DB_USER=cloudoffice
DB_PASSWORD=cloudoffice_pw
DB_NAME=cloudoffice

# ─── Redis ─────────────────────────────────────────────
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_DB=0

# ─── MinIO (Object Storage) ────────────────────────────
MINIO_ENDPOINT=localhost:9000
MINIO_ACCESS_KEY=minioadmin
MINIO_SECRET_KEY=minioadmin
MINIO_BUCKET_DOCS=cloudoffice-docs
MINIO_BUCKET_MEDIA=cloudoffice-media
MINIO_SECURE=false

# ─── Celery ────────────────────────────────────────────
CELERY_BROKER_URL=redis://localhost:6379/1
CELERY_RESULT_BACKEND=redis://localhost:6379/2

# ─── Frontend (Vite — VITE_ prefix 필수) ───────────────
VITE_API_BASE_URL=http://localhost:8000/api/v1
VITE_WS_BASE_URL=ws://localhost:8000/ws
VITE_APP_NAME=CloudOffice
```

### 3-4. `backend/app/config.py` (루트 `.env` 읽기)

```python
from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict

ROOT_DIR = Path(__file__).resolve().parents[3]  # 루트 디렉토리

class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=ROOT_DIR / ".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
    )

    app_env: str = "development"
    secret_key: str
    access_token_expire_minutes: int = 60
    refresh_token_expire_days: int = 30

    db_host: str
    db_port: int = 3306
    db_user: str
    db_password: str
    db_name: str

    redis_host: str
    redis_port: int = 6379
    redis_db: int = 0

    minio_endpoint: str
    minio_access_key: str
    minio_secret_key: str
    minio_bucket_docs: str = "cloudoffice-docs"
    minio_bucket_media: str = "cloudoffice-media"
    minio_secure: bool = False

    celery_broker_url: str
    celery_result_backend: str

    @property
    def database_url(self) -> str:
        return (
            f"mysql+aiomysql://{self.db_user}:{self.db_password}"
            f"@{self.db_host}:{self.db_port}/{self.db_name}"
        )

settings = Settings()
```

---

## 4. 데이터베이스 스키마 (MySQL 8.0)

```sql
-- 사용자
CREATE TABLE users (
    id          BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    email       VARCHAR(255) NOT NULL UNIQUE,
    name        VARCHAR(100) NOT NULL,
    avatar_url  VARCHAR(512),
    password_hash VARCHAR(255) NOT NULL,
    is_active   BOOLEAN DEFAULT TRUE,
    created_at  DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at  DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    del_yn      CHAR(1) DEFAULT 'N'
);

-- 문서 (워드 / 스프레드시트 / 프레젠테이션 통합)
CREATE TABLE documents (
    id          BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    owner_id    BIGINT UNSIGNED NOT NULL,
    title       VARCHAR(500) NOT NULL DEFAULT '제목 없음',
    doc_type    ENUM('doc','sheet','slide') NOT NULL,
    content_key VARCHAR(512),            -- MinIO 객체 키 (Yjs 스냅샷)
    thumb_key   VARCHAR(512),            -- 썸네일 MinIO 키
    size_bytes  BIGINT DEFAULT 0,
    is_public   BOOLEAN DEFAULT FALSE,
    created_at  DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at  DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    del_yn      CHAR(1) DEFAULT 'N',
    FOREIGN KEY (owner_id) REFERENCES users(id)
);

-- 공유 권한
CREATE TABLE shares (
    id          BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    document_id BIGINT UNSIGNED NOT NULL,
    user_id     BIGINT UNSIGNED,           -- NULL이면 링크 공유
    share_token VARCHAR(128) UNIQUE,        -- 링크 공유 토큰
    permission  ENUM('view','comment','edit') NOT NULL DEFAULT 'view',
    expires_at  DATETIME,
    created_at  DATETIME DEFAULT CURRENT_TIMESTAMP,
    del_yn      CHAR(1) DEFAULT 'N',
    FOREIGN KEY (document_id) REFERENCES documents(id),
    FOREIGN KEY (user_id) REFERENCES users(id)
);

-- 리비전 (버전 이력)
CREATE TABLE revisions (
    id          BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    document_id BIGINT UNSIGNED NOT NULL,
    user_id     BIGINT UNSIGNED NOT NULL,
    snapshot_key VARCHAR(512),             -- MinIO Yjs 스냅샷 키
    message     VARCHAR(255),
    created_at  DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (document_id) REFERENCES documents(id),
    FOREIGN KEY (user_id) REFERENCES users(id)
);

-- 댓글
CREATE TABLE comments (
    id          BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    document_id BIGINT UNSIGNED NOT NULL,
    user_id     BIGINT UNSIGNED NOT NULL,
    parent_id   BIGINT UNSIGNED,           -- 대댓글
    anchor_json JSON,                      -- 편집기 내 앵커 위치 (Yjs 범위)
    body        TEXT NOT NULL,
    resolved    BOOLEAN DEFAULT FALSE,
    created_at  DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at  DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    del_yn      CHAR(1) DEFAULT 'N',
    FOREIGN KEY (document_id) REFERENCES documents(id),
    FOREIGN KEY (user_id) REFERENCES users(id)
);

-- 알림 (멘션, 공유 초대, 댓글 답글)
CREATE TABLE notifications (
    id          BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id     BIGINT UNSIGNED NOT NULL,          -- 수신자
    actor_id    BIGINT UNSIGNED NOT NULL,          -- 발신자
    type        ENUM('mention','share_invite','comment_reply','doc_shared') NOT NULL,
    document_id BIGINT UNSIGNED,
    comment_id  BIGINT UNSIGNED,
    payload     JSON,                              -- 추가 컨텍스트
    is_read     BOOLEAN DEFAULT FALSE,
    created_at  DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id)     REFERENCES users(id),
    FOREIGN KEY (actor_id)    REFERENCES users(id),
    FOREIGN KEY (document_id) REFERENCES documents(id)
);

-- 인덱스
CREATE INDEX idx_documents_owner    ON documents(owner_id, del_yn);
CREATE INDEX idx_documents_type     ON documents(doc_type, del_yn);
CREATE INDEX idx_shares_document    ON shares(document_id, del_yn);
CREATE INDEX idx_shares_token       ON shares(share_token);
CREATE INDEX idx_revisions_document ON revisions(document_id, created_at);
CREATE INDEX idx_comments_document  ON comments(document_id, del_yn);
CREATE INDEX idx_notifications_user ON notifications(user_id, is_read, created_at);
```

---

## 5. 백엔드 상세

### 5-1. `app/main.py`

```python
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.api.v1 import auth, documents, files, share, users, comments, notifications
from app.ws.collab import router as ws_collab_router
from app.ws.notify import router as ws_notify_router

app = FastAPI(title="CloudOffice API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router,          prefix="/api/v1/auth",          tags=["auth"])
app.include_router(users.router,         prefix="/api/v1/users",         tags=["users"])
app.include_router(documents.router,     prefix="/api/v1/documents",     tags=["documents"])
app.include_router(files.router,         prefix="/api/v1/files",         tags=["files"])
app.include_router(share.router,         prefix="/api/v1/share",         tags=["share"])
app.include_router(comments.router,      prefix="/api/v1/comments",      tags=["comments"])
app.include_router(notifications.router, prefix="/api/v1/notifications", tags=["notifications"])
app.include_router(ws_collab_router,     prefix="/ws")
app.include_router(ws_notify_router,     prefix="/ws")
```

### 5-2. REST API 엔드포인트 명세

#### Auth (`/api/v1/auth`)

| Method | Path | 설명 |
|--------|------|------|
| POST | `/register` | 회원가입 |
| POST | `/login` | 로그인 → access_token + refresh_token 반환 |
| POST | `/refresh` | access_token 갱신 |
| POST | `/logout` | refresh_token 무효화 |

#### Documents (`/api/v1/documents`)

| Method | Path | 설명 |
|--------|------|------|
| GET | `/` | 내 문서 목록 (페이지네이션, 타입 필터) |
| POST | `/` | 새 문서 생성 (`doc_type` 필수) |
| GET | `/{id}` | 문서 메타데이터 조회 |
| PATCH | `/{id}` | 제목 등 메타데이터 수정 |
| DELETE | `/{id}` | 문서 삭제 (soft delete) |
| GET | `/{id}/revisions` | 버전 이력 목록 |
| POST | `/{id}/revisions` | 수동 버전 저장 |
| GET | `/{id}/revisions/{rev_id}` | 특정 버전 복원 |
| GET | `/{id}/export` | `.docx/.xlsx/.pptx` 다운로드 |

#### Files (`/api/v1/files`)

| Method | Path | 설명 |
|--------|------|------|
| POST | `/upload` | 파일 업로드 → MinIO 저장 후 문서 ID 반환 |
| GET | `/presigned/{key}` | MinIO Presigned URL 발급 (미디어 접근) |

#### Share (`/api/v1/share`)

| Method | Path | 설명 |
|--------|------|------|
| GET | `/documents/{id}/shares` | 공유 목록 조회 |
| POST | `/documents/{id}/shares` | 사용자/링크 공유 추가 |
| PATCH | `/shares/{share_id}` | 권한 변경 |
| DELETE | `/shares/{share_id}` | 공유 제거 |
| GET | `/link/{token}` | 링크 공유 토큰으로 문서 접근 |

#### Comments (`/api/v1/comments`) — 상세는 §7-7 참조

| Method | Path | 설명 |
|--------|------|------|
| GET | `/` | 문서 댓글 목록 (`?document_id=`) |
| POST | `/` | 댓글 작성 (멘션 자동 파싱·알림) |
| PATCH | `/{id}` | 댓글 수정 |
| DELETE | `/{id}` | 댓글 삭제 |
| POST | `/{id}/resolve` | 댓글 해결 처리 |

#### Notifications (`/api/v1/notifications`) — 상세는 §7-8 참조

| Method | Path | 설명 |
|--------|------|------|
| GET | `/` | 알림 목록 (미읽음 우선, 최대 50건) |
| PATCH | `/{id}/read` | 단건 읽음 처리 |
| PATCH | `/read-all` | 전체 읽음 처리 |
| GET | `/unread-count` | 미읽음 카운트 (뱃지용) |

### 5-3. WebSocket 엔드포인트

| 경로 | 설명 |
|------|------|
| `/ws/collab/{document_id}?token=` | 문서 실시간 협업 (Yjs CRDT) |
| `/ws/notify?token=` | 개인 알림 채널 (멘션·공유 초대) |

> 프로토콜 상세, 메시지 타입, Awareness, 오프라인 처리, 스케일아웃은 **§7 실시간 협업 아키텍처** 참조

### 5-4. `app/ws/collab.py` 핵심 로직

```python
from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from app.core.security import verify_ws_token
from app.services.collab_service import CollabSession
from app.services.document_service import get_user_permission

router = APIRouter()
sessions: dict[str, CollabSession] = {}

@router.websocket("/collab/{document_id}")
async def collab_ws(websocket: WebSocket, document_id: str, token: str):
    user = await verify_ws_token(token)
    if user is None:
        await websocket.close(code=4001, reason="Unauthorized"); return

    # 문서 권한 확인 (owner / share 테이블 조회)
    perm = await get_user_permission(user.id, document_id)
    if perm is None:
        await websocket.close(code=4003, reason="Forbidden"); return

    if document_id not in sessions:
        sessions[document_id] = CollabSession(document_id)
    session = sessions[document_id]

    await session.connect(websocket, user, permission=perm)
    try:
        while True:
            data = await websocket.receive_bytes()
            msg_type = data[0]
            # edit 권한 없으면 UPDATE(t=3) 메시지 차단
            if msg_type == 3 and perm == 'view':
                continue
            await session.handle_message(websocket, data, user)
    except WebSocketDisconnect:
        await session.disconnect(websocket, user)
        if session.is_empty():
            await session.persist_snapshot()   # MinIO 스냅샷 저장
            del sessions[document_id]
```

### 5-5. Celery 비동기 작업

```python
# app/tasks/thumbnail.py
@celery_app.task
def generate_thumbnail(document_id: int, doc_type: str, content_key: str):
    """LibreOffice headless로 첫 페이지 PNG 썸네일 생성 후 MinIO 저장"""
    ...

# app/tasks/export.py
@celery_app.task
def export_to_native(document_id: int, doc_type: str) -> str:
    """Yjs 스냅샷 → python-docx/openpyxl/python-pptx 변환 후 MinIO 저장, 다운로드 URL 반환"""
    ...

# app/tasks/snapshot.py
@celery_app.task
def periodic_snapshot(document_id: int):
    """5분마다 Yjs 전체 상태를 MinIO에 스냅샷 저장 후 Redis snapshot_key 갱신"""
    ...

# Celery Beat 스케줄 (celery 설정)
beat_schedule = {
    'snapshot-active-docs': {
        'task': 'app.tasks.snapshot.periodic_snapshot',
        'schedule': 300.0,   # 5분
    },
}
```

---

## 6. 프론트엔드 상세

### 6-1. 기술 스택

| 역할 | 라이브러리 |
|------|-----------|
| 번들러 | Vite 5 + SWC |
| UI 프레임워크 | React 18 + TypeScript |
| 상태 관리 | Zustand |
| 서버 상태 | TanStack Query v5 |
| HTTP | Axios |
| 라우팅 | React Router v6 |
| 실시간 협업 CRDT | **Yjs** |
| WebSocket Provider | **y-websocket** |
| 워드 편집기 | **TipTap v2** + `@tiptap/extension-collaboration` |
| 스프레드시트 | **HyperFormula** + 커스텀 가상 그리드 |
| 슬라이드 | **Fabric.js** 기반 커스텀 캔버스 |
| 스타일 | Tailwind CSS v3 |
| 아이콘 | Lucide React |
| 협업 커서 색상 | 접속 사용자마다 랜덤 색상 해시 |

### 6-2. Yjs 통합 (`src/hooks/useYjs.ts`)

```typescript
import * as Y from 'yjs'
import { WebsocketProvider } from 'y-websocket'
import { useEffect, useRef, useState } from 'react'
import { useAuthStore } from '@/stores/authStore'

export function useYjs(documentId: string) {
  const token = useAuthStore(s => s.accessToken)
  const ydocRef = useRef<Y.Doc>(new Y.Doc())
  const providerRef = useRef<WebsocketProvider | null>(null)
  const [synced, setSynced] = useState(false)

  useEffect(() => {
    const ydoc = ydocRef.current
    const wsUrl = `${import.meta.env.VITE_WS_BASE_URL}/collab/${documentId}?token=${token}`
    const provider = new WebsocketProvider(wsUrl, documentId, ydoc)
    providerRef.current = provider

    provider.on('sync', (isSynced: boolean) => setSynced(isSynced))

    // 자신의 awareness (커서 색상, 이름)
    provider.awareness.setLocalStateField('user', {
      name: useAuthStore.getState().user?.name ?? 'Guest',
      color: generateColor(documentId + token),
    })

    return () => {
      provider.destroy()
      ydoc.destroy()
    }
  }, [documentId, token])

  return { ydoc: ydocRef.current, provider: providerRef.current, synced }
}

function generateColor(seed: string): string {
  let hash = 0
  for (const c of seed) hash = (hash << 5) - hash + c.charCodeAt(0)
  return `hsl(${Math.abs(hash) % 360}, 70%, 55%)`
}
```

### 6-3. 워드 편집기 (`src/editors/DocEditor.tsx`)

```typescript
import { useEditor, EditorContent } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Collaboration from '@tiptap/extension-collaboration'
import CollaborationCursor from '@tiptap/extension-collaboration-cursor'
import { useYjs } from '@/hooks/useYjs'

export function DocEditor({ documentId }: { documentId: string }) {
  const { ydoc, provider, synced } = useYjs(documentId)

  const editor = useEditor({
    extensions: [
      StarterKit.configure({ history: false }),
      Collaboration.configure({ document: ydoc, field: 'content' }),
      CollaborationCursor.configure({
        provider,
        user: { name: '나', color: '#5c7cfa' },
      }),
    ],
  }, [synced])

  return (
    <div className="doc-editor prose max-w-4xl mx-auto px-16 py-12">
      {!synced && <div className="syncing-indicator">동기화 중...</div>}
      <EditorContent editor={editor} />
    </div>
  )
}
```

**지원 서식 기능:**
- 제목 H1~H6, 단락, 굵게/기울임/밑줄/취소선
- 정렬 (좌/중/우/양쪽), 들여쓰기
- 글머리 기호·번호 목록
- 표 삽입 (행/열 추가·삭제)
- 이미지 삽입 (MinIO 업로드)
- 댓글 (comment extension)
- 페이지 나누기 표시 (가상)

### 6-4. 스프레드시트 편집기 (`src/editors/SheetEditor.tsx`)

```typescript
// HyperFormula: 수식 계산 엔진
// Yjs Y.Array<Y.Map>: 셀 데이터 CRDT 동기화
// 가상 캔버스 렌더링: 대용량 셀(100만+) 지원

import HyperFormula from 'hyperformula'
import * as Y from 'yjs'
import { useYjs } from '@/hooks/useYjs'
import { VirtualGrid } from '@/components/sheet/VirtualGrid'

export function SheetEditor({ documentId }: { documentId: string }) {
  const { ydoc, synced } = useYjs(documentId)
  // ydoc.getArray('sheets') → 시트 배열
  // ydoc.getMap('sheet:0:cells') → 셀 맵 { "A1": { v: "값", f: "=SUM(A1:A3)", s: {...} } }

  const hf = HyperFormula.buildEmpty({ licenseKey: 'gpl-v3' })

  return <VirtualGrid ydoc={ydoc} hf={hf} synced={synced} />
}
```

**지원 기능:**
- 셀 입력, 수식 (`=SUM`, `=VLOOKUP`, `=IF` 등 HyperFormula 지원)
- 행/열 추가·삭제·숨기기·고정
- 셀 서식 (배경색, 글꼴, 테두리, 숫자 형식)
- 복수 시트 탭
- 셀 병합
- 데이터 정렬·필터
- 차트 삽입 (Chart.js 기반)

### 6-5. 프레젠테이션 편집기 (`src/editors/SlideEditor.tsx`)

```typescript
// Fabric.js: 캔버스 기반 슬라이드 편집
// Yjs Y.Array<Y.Map>: 슬라이드·오브젝트 CRDT 동기화

import { fabric } from 'fabric'
import { useYjs } from '@/hooks/useYjs'

export function SlideEditor({ documentId }: { documentId: string }) {
  const { ydoc, synced } = useYjs(documentId)
  // ydoc.getArray('slides') → 슬라이드 배열
  // 각 슬라이드: Y.Map { objects: Y.Array, background: string, ... }

  return (
    <div className="slide-editor flex h-full">
      <SlideThumbnailPanel ydoc={ydoc} />       {/* 왼쪽 슬라이드 목록 */}
      <SlideCanvas ydoc={ydoc} synced={synced} /> {/* 중앙 편집 캔버스 */}
      <SlidePropertiesPanel />                   {/* 오른쪽 속성 패널 */}
    </div>
  )
}
```

**지원 기능:**
- 텍스트 박스, 도형, 이미지, 표, 차트 오브젝트
- 드래그&드롭, 리사이즈, 회전
- 슬라이드 추가·삭제·순서 변경·복제
- 배경색·배경 이미지
- 애니메이션 설정 (진입/퇴장 효과)
- 슬라이드 쇼 프레젠테이션 모드

### 6-6. 공유 모달 (`src/components/share/ShareModal.tsx`)

```typescript
// 기능: 이메일로 사용자 초대, 권한 설정 (보기/댓글/편집)
//       링크 공유 토큰 생성, 만료일 설정
//       공개 문서 설정

interface ShareModalProps {
  documentId: string
  isOpen: boolean
  onClose: () => void
}
```

### 6-7. Dashboard (`src/pages/Dashboard.tsx`)

```typescript
// 문서 목록: 최근 열람 / 내 문서 / 공유된 문서 탭
// 탭별 필터: 전체 / 문서(doc) / 스프레드시트(sheet) / 프레젠테이션(slide)
// 표시: 그리드뷰(썸네일) / 리스트뷰 전환
// 새 문서 생성 버튼 (타입 선택 드롭다운)
// 우클릭 컨텍스트 메뉴: 이름 변경, 공유, 삭제, 다운로드
```

---

## 7. 실시간 협업 아키텍처

### 7-1. 전체 데이터 흐름

```
┌──────────────┐     Yjs update (binary)      ┌─────────────────────────┐
│  사용자 A    │ ──── WebSocket ────────────▶  │  FastAPI WS             │
│  (편집 중)   │ ◀─── broadcast ─────────────  │  /ws/collab/{doc_id}    │
└──────────────┘                               └────────┬────────────────┘
                                                        │ Redis Pub/Sub
┌──────────────┐     Yjs update (binary)      ┌────────▼────────────────┐
│  사용자 B    │ ◀─── WebSocket ──────────────  │  Redis                  │
│  (동시 편집) │ ──── WebSocket ────────────▶  │  ch: collab:{doc_id}    │
└──────────────┘                               └────────┬────────────────┘
                                                        │ 5분마다
┌──────────────┐                               ┌────────▼────────────────┐
│  사용자 C    │ ──── WebSocket ────────────▶  │  Celery Worker          │
│  (읽기 전용) │                               │  Yjs 스냅샷 → MinIO     │
└──────────────┘                               └─────────────────────────┘

CRDT 보장: 어느 순서로 update가 도착해도 모든 클라이언트 최종 상태 동일
```

### 7-2. CRDT (Yjs) 데이터 모델 — 문서 타입별 Y.Doc 구조

#### 워드 문서 (`doc_type = 'doc'`)

```typescript
const ydoc = new Y.Doc()

// 본문 — TipTap이 직접 바인딩
const content   = ydoc.getXmlFragment('content')

// 문서 메타 (제목 등)
const meta      = ydoc.getMap('meta')
// meta.set('title', '제목')

// 댓글 앵커 (Yjs 범위 → 텍스트 위치 추적)
const comments  = ydoc.getArray('comments')
// [{ id, userId, body, anchor: RelativePosition, resolved }]

// 현재 접속자 awareness → WebsocketProvider가 자동 관리
```

#### 스프레드시트 (`doc_type = 'sheet'`)

```typescript
const ydoc = new Y.Doc()

// 시트 목록 (순서 포함)
const sheets    = ydoc.getArray('sheets')
// [{ id: 'sheet-0', name: '시트1', hidden: false }]

// 각 시트 셀 데이터
// key 형식: "sheet:{sheetId}:cells"
const cells0    = ydoc.getMap('sheet:sheet-0:cells')
// cells0.set('A1', { v: 100, f: '=SUM(B1:B3)', s: { bold: true, bg: '#fff' } })

// 열 너비 / 행 높이
const colWidths = ydoc.getMap('sheet:sheet-0:colWidths')  // { A: 120, B: 80 }
const rowHeights= ydoc.getMap('sheet:sheet-0:rowHeights') // { 1: 30, 2: 24 }

// 병합 셀 목록
const merges    = ydoc.getArray('sheet:sheet-0:merges')
// [{ from: 'A1', to: 'C3' }]
```

#### 프레젠테이션 (`doc_type = 'slide'`)

```typescript
const ydoc = new Y.Doc()

// 슬라이드 배열 (순서 = 발표 순서)
const slides    = ydoc.getArray('slides')
// 각 슬라이드: Y.Map

// 각 슬라이드 오브젝트
// key: "slide:{slideId}:objects"
const objects0  = ydoc.getArray('slide:slide-0:objects')
// [{ id, type: 'text'|'shape'|'image'|'table'|'chart',
//    x, y, w, h, rotate, props: {...} }]

// 슬라이드 배경
const bg0       = ydoc.getMap('slide:slide-0:bg')
// { type: 'color'|'image', value: '#ffffff'|'minio-key' }
```

### 7-3. WebSocket 프로토콜 상세

#### 연결 및 인증

```
ws://host/ws/collab/{document_id}?token={access_token}

1. 클라이언트 연결 시도
2. 서버: JWT 검증 → 문서 권한 확인 (view/comment/edit)
3. 권한 없음 → close(4001, "Unauthorized")
4. 문서 없음 → close(4004, "Not Found")
5. 인증 성공 → 연결 수락 후 sync 메시지 전송
```

#### 메시지 타입 명세

```
── 서버 → 클라이언트 ──────────────────────────────────────────────────

{ "t": 1, "d": "<Yjs_state_vector_base64>" }
  // SYNC STEP 1: 서버의 현재 상태 벡터 전송 (최초 연결 시)

{ "t": 2, "d": "<Yjs_diff_base64>" }
  // SYNC STEP 2: 클라이언트가 모르는 update 전송

{ "t": 3, "d": "<Yjs_update_base64>", "uid": "user_id" }
  // UPDATE: 다른 사용자의 편집 브로드캐스트

{ "t": 4, "d": "<Yjs_awareness_base64>" }
  // AWARENESS: 커서 위치 / Presence 정보 브로드캐스트

{ "t": 5, "users": [{ "id","name","color","avatar","perm" }] }
  // PRESENCE: 현재 접속자 전체 목록 (입장/퇴장 시 재전송)

{ "t": 6, "event": "comment_added"|"comment_resolved",
          "payload": { comment object } }
  // COMMENT EVENT: 댓글 추가/해결 실시간 알림

{ "t": 99, "code": 403, "msg": "편집 권한이 없습니다" }
  // ERROR

── 클라이언트 → 서버 ──────────────────────────────────────────────────

{ "t": 1, "d": "<Yjs_state_vector_base64>" }
  // SYNC STEP 1: 클라이언트 상태 벡터 전송

{ "t": 3, "d": "<Yjs_update_base64>" }
  // UPDATE: 로컬 편집 내용 전송 (edit 권한 있을 때만)

{ "t": 4, "d": "<Yjs_awareness_base64>" }
  // AWARENESS: 내 커서/선택영역 갱신
```

### 7-4. Awareness (Presence) 시스템

#### Awareness 상태 구조

```typescript
// 각 사용자의 awareness 상태 (y-websocket이 자동 전파)
interface AwarenessState {
  user: {
    id: string
    name: string
    color: string        // hsl(N, 70%, 55%) — userId 해시로 결정
    avatar: string | null
    permission: 'view' | 'comment' | 'edit'
  }
  // 워드 편집기 커서
  cursor?: {
    anchor: RelativePosition  // Yjs 상대 위치
    head: RelativePosition
  }
  // 스프레드시트 선택 셀
  cell?: {
    sheetId: string
    range: string   // "A1:C3"
  }
  // 프레젠테이션 선택 슬라이드
  slide?: {
    slideId: string
    objectId: string | null
  }
}
```

#### `src/hooks/useAwareness.ts`

```typescript
import { useEffect, useState } from 'react'
import type { WebsocketProvider } from 'y-websocket'
import type { AwarenessState } from '@/types/collab'

export function useAwareness(provider: WebsocketProvider | null) {
  const [collaborators, setCollaborators] = useState<Map<number, AwarenessState>>(new Map())

  useEffect(() => {
    if (!provider) return
    const awareness = provider.awareness

    const onChange = () => {
      const states = new Map<number, AwarenessState>()
      awareness.getStates().forEach((state, clientId) => {
        if (clientId !== awareness.clientID && state.user) {
          states.set(clientId, state as AwarenessState)
        }
      })
      setCollaborators(states)
    }

    awareness.on('change', onChange)
    return () => awareness.off('change', onChange)
  }, [provider])

  // 내 커서 위치 업데이트
  const updateCursor = (cursor: AwarenessState['cursor']) => {
    provider?.awareness.setLocalStateField('cursor', cursor)
  }

  const updateCell = (cell: AwarenessState['cell']) => {
    provider?.awareness.setLocalStateField('cell', cell)
  }

  return { collaborators, updateCursor, updateCell }
}
```

#### `src/components/collab/CursorOverlay.tsx` (워드 편집기용)

```typescript
import { useAwareness } from '@/hooks/useAwareness'
import { absolutePositionToDOM } from '@/utils/yjs'

export function CursorOverlay({ provider, editor }: Props) {
  const { collaborators } = useAwareness(provider)

  return (
    <>
      {[...collaborators.values()].map(state => {
        if (!state.cursor) return null
        const domPos = absolutePositionToDOM(editor, state.cursor)
        if (!domPos) return null
        return (
          <div key={state.user.id} style={{ position: 'absolute', ...domPos }}>
            {/* 커서 라인 */}
            <div style={{ width: 2, height: '1.2em', background: state.user.color }} />
            {/* 사용자 이름 말풍선 */}
            <div style={{
              background: state.user.color, color: '#fff',
              fontSize: 11, padding: '1px 6px', borderRadius: 4,
              whiteSpace: 'nowrap', transform: 'translateY(-100%)'
            }}>
              {state.user.name}
            </div>
          </div>
        )
      })}
    </>
  )
}
```

#### `src/components/collab/UserAvatars.tsx`

```typescript
// 상단 툴바 우측에 표시되는 협업자 아바타 목록
// - 최대 5명 표시, 초과 시 "+N명" 뱃지
// - 호버 시 이름 툴팁
// - 클릭 시 해당 사용자 커서 위치로 뷰포트 이동

export function UserAvatars({ provider }: { provider: WebsocketProvider }) {
  const { collaborators } = useAwareness(provider)
  const users = [...collaborators.values()].map(s => s.user)

  return (
    <div className="flex items-center -space-x-2">
      {users.slice(0, 5).map(u => (
        <Avatar key={u.id} name={u.name} color={u.color} avatar={u.avatar} />
      ))}
      {users.length > 5 && (
        <span className="text-xs text-gray-500 ml-3">+{users.length - 5}명</span>
      )}
    </div>
  )
}
```

### 7-5. 충돌 없는 동시 편집 — CRDT 보장

```
시나리오: 사용자 A와 B가 동시에 같은 위치 편집

사용자 A (네트워크 지연 200ms):   "Hello" → "Hello World"
사용자 B (네트워크 지연 50ms):    "Hello" → "Hello Korea"

──────────────────────────────────────────────────────────────
Yjs Operational Transform 없이 CRDT로 해결:

1. A의 update → 서버 도착 → B에게 전달
   B의 Y.Doc: "Hello World" 와 "Hello Korea" 자동 병합
   결과: "Hello World Korea" (삽입 위치 기준 정렬)

2. B의 update → 서버 도착 → A에게 전달
   A의 Y.Doc: 동일한 병합 결과

최종: 모든 클라이언트 동일 상태 보장 (Eventual Consistency)
──────────────────────────────────────────────────────────────

스프레드시트 셀 충돌:
  A: A1 = 100 / B: A1 = 200 동시 입력
  → Last-Write-Wins (타임스탬프 기준)
  → 덮어쓰기 알림 토스트: "홍길동이 A1을 수정했습니다"
```

### 7-6. 오프라인 편집 & 재연결

#### `src/hooks/useOfflineSync.ts`

```typescript
import * as Y from 'yjs'
import { IndexeddbPersistence } from 'y-indexeddb'
import { WebsocketProvider } from 'y-websocket'
import { useState, useEffect } from 'react'

export function useOfflineSync(ydoc: Y.Doc, documentId: string) {
  const [isOnline, setIsOnline] = useState(navigator.onLine)
  const [pendingUpdates, setPendingUpdates] = useState(0)

  useEffect(() => {
    // IndexedDB 로컬 영속화 — 오프라인 편집 내용 저장
    const idb = new IndexeddbPersistence(`cloudoffice-${documentId}`, ydoc)

    idb.on('synced', () => {
      console.log('로컬 IndexedDB 동기화 완료')
    })

    // 오프라인 감지
    const handleOnline = () => {
      setIsOnline(true)
      // 재연결 시 y-websocket이 자동으로 pending update 전송
    }
    const handleOffline = () => setIsOnline(false)

    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)

    // pending update 카운트 추적
    ydoc.on('update', (_update, origin) => {
      if (origin !== 'remote') {
        setPendingUpdates(n => n + 1)
      }
    })

    return () => {
      idb.destroy()
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
    }
  }, [ydoc, documentId])

  return { isOnline, pendingUpdates }
}
```

#### 재연결 전략 (`y-websocket` 내장)

```
연결 끊김 감지 → 즉시 재연결 시도
  └─ 1초 후 재시도 → 2초 → 4초 → 8초 → ... 최대 30초 (지수 백오프)

재연결 성공 시:
  1. 로컬 IndexedDB 상태 벡터 전송 (SYNC STEP 1)
  2. 서버가 오프라인 동안 누적된 update diff 전송 (SYNC STEP 2)
  3. 로컬 오프라인 변경사항 → 서버 전송 → 브로드캐스트
  4. CRDT 자동 병합 → 충돌 없음
```

#### `src/components/collab/SyncStatus.tsx`

```typescript
export function SyncStatus({ isOnline, pendingUpdates, synced }: Props) {
  if (!isOnline) {
    return (
      <div className="flex items-center gap-1 text-amber-600 text-sm">
        <WifiOff size={14} />
        <span>오프라인 — 변경사항이 로컬에 저장됩니다</span>
      </div>
    )
  }
  if (!synced) {
    return (
      <div className="flex items-center gap-1 text-blue-500 text-sm">
        <Loader2 size={14} className="animate-spin" />
        <span>동기화 중...</span>
      </div>
    )
  }
  return (
    <div className="flex items-center gap-1 text-green-600 text-sm">
      <Check size={14} />
      <span>저장됨</span>
    </div>
  )
}
```

### 7-7. 댓글 & @멘션 시스템

#### 댓글 흐름

```
1. 사용자가 텍스트 선택 → "댓글 추가" 버튼
2. 선택 범위를 Yjs RelativePosition으로 변환 (텍스트 이동에도 앵커 유지)
3. POST /api/v1/comments { document_id, body, anchor_json }
4. 서버 저장 후 WebSocket으로 comment_added 이벤트 브로드캐스트
5. 모든 접속자 실시간으로 댓글 말풍선 표시
```

#### `src/hooks/useComments.ts`

```typescript
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { commentsApi } from '@/api/comments'
import { useYjs } from './useYjs'

export function useComments(documentId: string) {
  const queryClient = useQueryClient()
  const { provider } = useYjs(documentId)

  // 초기 댓글 목록 로딩
  const { data: comments } = useQuery({
    queryKey: ['comments', documentId],
    queryFn: () => commentsApi.list(documentId),
  })

  // WebSocket으로 실시간 댓글 수신
  useEffect(() => {
    if (!provider) return
    // t=6 comment_added / comment_resolved 이벤트 수신
    // → queryClient.invalidateQueries(['comments', documentId])
  }, [provider])

  const addComment = useMutation({
    mutationFn: (body: { body: string; anchor: RelativePosition }) =>
      commentsApi.create(documentId, body),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['comments', documentId] }),
  })

  const resolveComment = useMutation({
    mutationFn: (commentId: string) => commentsApi.resolve(commentId),
  })

  return { comments, addComment, resolveComment }
}
```

#### @멘션 API 엔드포인트

| Method | Path | 설명 |
|--------|------|------|
| GET | `/api/v1/comments?document_id={id}` | 댓글 목록 (트리 구조) |
| POST | `/api/v1/comments` | 댓글 작성 (멘션 자동 파싱) |
| PATCH | `/api/v1/comments/{id}` | 댓글 수정 |
| DELETE | `/api/v1/comments/{id}` | 댓글 삭제 (soft) |
| POST | `/api/v1/comments/{id}/resolve` | 댓글 해결 |
| GET | `/api/v1/users/search?q={name}` | @멘션 사용자 검색 |

#### 백엔드 멘션 처리 (`app/services/comment_service.py`)

```python
import re
from app.services.notify_service import push_notification

MENTION_RE = re.compile(r'@\[([^\]]+)\]\(([^)]+)\)')
# 형식: @[홍길동](user-uuid)

async def create_comment(doc_id: int, user_id: int, body: str, anchor: dict):
    comment = await Comment.create(
        document_id=doc_id, user_id=user_id, body=body, anchor_json=anchor
    )

    # 멘션된 사용자에게 알림 발송
    for match in MENTION_RE.finditer(body):
        mentioned_name, mentioned_id = match.group(1), match.group(2)
        await push_notification(
            user_id=mentioned_id,
            actor_id=user_id,
            type='mention',
            document_id=doc_id,
            comment_id=comment.id,
        )

    # WebSocket으로 같은 문서 접속자에게 comment_added 브로드캐스트
    await broadcast_comment_event('comment_added', doc_id, comment)
    return comment
```

### 7-8. 실시간 알림 시스템

#### 알림 WebSocket (`/ws/notify/{user_id}`)

```
각 사용자는 로그인 후 개인 알림 채널 WebSocket 연결 유지

── 서버 → 클라이언트 ────────────────────────────────────
{
  "type": "mention",
  "actor": { "name": "홍길동", "avatar": "..." },
  "document": { "id": "...", "title": "Q3 보고서" },
  "preview": "내용 일부...",
  "url": "/docs/{id}",
  "created_at": "2026-03-23T12:00:00Z"
}

{
  "type": "share_invite",
  "actor": { "name": "김철수" },
  "document": { "id": "...", "title": "기획서" },
  "permission": "edit"
}

{
  "type": "comment_reply",
  "actor": { "name": "이영희" },
  "document": { "id": "...", "title": "..." },
  "preview": "답글 내용 미리보기..."
}
```

#### Redis Pub/Sub 알림 전달

```python
# app/services/notify_service.py
import json
import redis.asyncio as aioredis
from app.core.redis import redis_client

NOTIFY_CHANNEL = "notify:{user_id}"

async def push_notification(user_id: str, **payload):
    """DB 저장 + Redis Pub/Sub 푸시 → WS로 즉시 전달"""
    await Notification.create(user_id=user_id, **payload)
    await redis_client.publish(
        NOTIFY_CHANNEL.format(user_id=user_id),
        json.dumps({"type": payload["type"], **payload})
    )

# app/ws/notify.py
@router.websocket("/notify")
async def notify_ws(websocket: WebSocket, token: str):
    user = await verify_ws_token(token)
    if not user:
        await websocket.close(code=4001); return

    await websocket.accept()
    pubsub = redis_client.pubsub()
    await pubsub.subscribe(f"notify:{user.id}")

    async for message in pubsub.listen():
        if message["type"] == "message":
            await websocket.send_text(message["data"])
```

#### 알림 REST API

| Method | Path | 설명 |
|--------|------|------|
| GET | `/api/v1/notifications` | 알림 목록 (미읽음 우선) |
| PATCH | `/api/v1/notifications/{id}/read` | 단건 읽음 처리 |
| PATCH | `/api/v1/notifications/read-all` | 전체 읽음 처리 |
| GET | `/api/v1/notifications/unread-count` | 미읽음 카운트 |

### 7-9. 협업 세션 관리 (Redis 키 설계)

```
collab:{doc_id}:users
  └─ Hash { client_id → JSON(awareness_state) }
  └─ TTL: 24시간

collab:{doc_id}:updates
  └─ List [ Yjs_update_binary, ... ]  (RPUSH, 최대 2000개)
  └─ 이 목록으로 신규 접속자에게 최근 변경사항 재전송

collab:{doc_id}:snapshot_key
  └─ String — MinIO의 최신 Yjs 전체 스냅샷 키
  └─ TTL: 없음 (Celery가 갱신)

collab:{doc_id}:channel
  └─ Redis Pub/Sub 채널 (같은 문서 멀티 서버 인스턴스 간 브로드캐스트)

notify:{user_id}
  └─ Redis Pub/Sub 채널 (개인 알림)

session:{access_token_jti}
  └─ String "valid" | "revoked"
  └─ TTL: ACCESS_TOKEN_EXPIRE_MINUTES
```

### 7-10. 다중 서버 스케일아웃

```
                    ┌──────────────┐
                    │  Nginx L/B   │
                    └──┬───────┬───┘
                       │       │
          ┌────────────▼──┐  ┌─▼────────────┐
          │  FastAPI #1   │  │  FastAPI #2   │
          │  (WS 세션 A)  │  │  (WS 세션 B)  │
          └───────┬────────┘  └────┬──────────┘
                  │  Pub/Sub       │  Pub/Sub
                  └──────┬─────────┘
                         │
                  ┌──────▼──────┐
                  │    Redis    │
                  │  ch: collab │
                  │  :{doc_id}  │
                  └─────────────┘

서버 #1의 사용자 A가 편집 → Redis ch 발행
→ 서버 #2 구독 → 서버 #2 연결 사용자 B에게 전달
→ CRDT 자동 병합
```

---

## 8. 파일 가져오기 / 내보내기

### 가져오기 (Import)

| 형식 | 처리 방법 |
|------|----------|
| `.docx` | `python-docx` → TipTap JSON 변환 → Yjs Y.XmlFragment 초기화 |
| `.xlsx` | `openpyxl` → 셀 데이터 JSON → Yjs Y.Map 초기화 |
| `.pptx` | `python-pptx` → Fabric.js 오브젝트 JSON → Yjs Y.Array 초기화 |

### 내보내기 (Export)

| 형식 | 처리 방법 |
|------|----------|
| `.docx` | Yjs 스냅샷 → `python-docx` 재구성 → MinIO 임시 저장 → Presigned URL |
| `.xlsx` | Yjs 스냅샷 → `openpyxl` 재구성 → MinIO 임시 저장 → Presigned URL |
| `.pptx` | Yjs 스냅샷 → `python-pptx` 재구성 → MinIO 임시 저장 → Presigned URL |
| `.pdf` | LibreOffice headless 변환 (Celery 비동기) |

---

## 9. Docker Compose

```yaml
# docker-compose.yml
version: '3.9'
services:
  mysql:
    image: mysql:8.0
    environment:
      MYSQL_DATABASE: ${DB_NAME}
      MYSQL_USER: ${DB_USER}
      MYSQL_PASSWORD: ${DB_PASSWORD}
      MYSQL_ROOT_PASSWORD: rootpassword
    ports: ["3306:3306"]
    volumes: [mysql_data:/var/lib/mysql]

  redis:
    image: redis:7-alpine
    ports: ["6379:6379"]

  minio:
    image: minio/minio:latest
    command: server /data --console-address ":9001"
    environment:
      MINIO_ROOT_USER: ${MINIO_ACCESS_KEY}
      MINIO_ROOT_PASSWORD: ${MINIO_SECRET_KEY}
    ports: ["9000:9000", "9001:9001"]
    volumes: [minio_data:/data]

  backend:
    build: ./backend
    command: uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
    env_file: .env                  # 루트 .env 공유
    ports: ["8000:8000"]
    depends_on: [mysql, redis, minio]
    volumes: [./backend:/app]

  celery:
    build: ./backend
    command: celery -A app.tasks worker --loglevel=info
    env_file: .env
    depends_on: [redis, mysql, minio]

  frontend:
    build: ./frontend
    command: pnpm dev --host
    ports: ["5173:5173"]
    volumes: [./frontend:/app, /app/node_modules]
    env_file: .env                  # VITE_ 변수 공유

volumes:
  mysql_data:
  minio_data:
```

---

## 10. 개발 환경 셋업

```bash
# 1. 루트에서 uv 초기화
uv sync

# 2. 백엔드 실행
cd backend
uv run uvicorn app.main:app --reload --port 8000

# 3. 프론트엔드 실행
cd frontend
pnpm install
pnpm dev

# 4. 인프라 (MySQL, Redis, MinIO)
docker compose up mysql redis minio -d

# 5. DB 마이그레이션
cd backend
uv run python -m app.core.database init

# 6. Celery 워커
uv run celery -A app.tasks worker --loglevel=info
```

---

## 11. 구현 우선순위 (Phase)

### Phase 1 — 기본 편집 (MVP)
- [ ] 회원가입 / 로그인 (JWT)
- [ ] 문서 생성 / 목록 / 삭제 Dashboard
- [ ] 워드 편집기 (TipTap, 단독 편집)
- [ ] 스프레드시트 편집기 (HyperFormula, 단독 편집)
- [ ] 프레젠테이션 편집기 (Fabric.js, 단독 편집)
- [ ] 자동 저장 (30초 debounce → MinIO)

### Phase 2 — 실시간 협업 (핵심)
- [ ] Yjs Y.Doc 데이터 모델 정의 (doc/sheet/slide 타입별)
- [ ] y-websocket Provider 연결 + JWT 인증
- [ ] WebSocket 메시지 타입 핸들러 (t=1~6)
- [ ] Redis Pub/Sub 멀티 서버 브로드캐스트
- [ ] Awareness 시스템 — 커서·선택영역·Presence
- [ ] `CursorOverlay` — 워드 실시간 커서 표시
- [ ] `SelectionOverlay` — 스프레드시트 선택 셀 하이라이트
- [ ] `UserAvatars` — 접속자 아바타 + 뷰포트 이동
- [ ] `SyncStatus` — 동기화 상태 인디케이터
- [ ] 오프라인 편집 (y-indexeddb) + 재연결 자동 병합
- [ ] 권한별 WebSocket 제어 (view: 편집 UPDATE 차단)
- [ ] Celery Beat 5분 주기 스냅샷
- [ ] 댓글 & @멘션 (RelativePosition 앵커)
- [ ] 알림 WebSocket `/ws/notify` + Redis Pub/Sub
- [ ] `CollabToast` — "홍길동이 편집 중" 실시간 알림

### Phase 3 — 공유 & 권한
- [ ] 이메일 초대 / 링크 공유
- [ ] 보기/댓글/편집 권한 분리
- [ ] 댓글 스레드

### Phase 4 — 파일 호환
- [ ] .docx / .xlsx / .pptx 가져오기
- [ ] .docx / .xlsx / .pptx / .pdf 내보내기
- [ ] 썸네일 자동 생성

### Phase 5 — 고급 기능
- [ ] 버전 이력 / 복원
- [ ] 오프라인 편집 (IndexedDB + y-indexeddb)
- [ ] AI 자동 완성 / 요약 (Claude API 연동)
- [ ] 모바일 반응형

---

## 12. 환경변수 주입 규칙

| 위치 | 파일 | 접근 방법 |
|------|------|----------|
| 백엔드 | 루트 `.env` | `pydantic_settings` `env_file=ROOT_DIR/.env` |
| 프론트엔드 | 루트 `.env` | Vite `VITE_` prefix → `import.meta.env.VITE_*` |
| Docker | 루트 `.env` | `env_file: .env` 지시자 |
| Celery | 루트 `.env` | 백엔드 `config.py` 공유 |

> ⚠️ `.env`는 절대 Git에 커밋하지 않습니다. `.env.example`만 커밋합니다.
> ⚠️ `uv.lock`은 반드시 커밋합니다 (재현 가능한 빌드).

---

## 13. 협업 기능 섹션 빠른 참조

| 주제 | 섹션 |
|------|------|
| Yjs Y.Doc 구조 (doc/sheet/slide) | §7-2 |
| WebSocket 메시지 프로토콜 전체 | §7-3 |
| Awareness / 커서 / 선택영역 | §7-4 |
| CRDT 충돌 없는 병합 원리 | §7-5 |
| 오프라인 편집 & 재연결 전략 | §7-6 |
| 댓글 & @멘션 시스템 | §7-7 |
| 실시간 알림 (멘션·공유·답글) | §7-8 |
| Redis 키 설계 전체 | §7-9 |
| 다중 서버 스케일아웃 구조 | §7-10 |

---

*Last updated: 2026-03-23 | Maintainer: Claude Code*