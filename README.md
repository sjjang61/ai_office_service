# CloudOffice

Google Docs/Sheets/Slides와 동등한 온라인 오피스 편집·공유 서비스.
Yjs CRDT 기반 실시간 다중 사용자 공동 편집을 지원합니다.

---

## 목차

1. [아키텍처 개요](#1-아키텍처-개요)
2. [기술 스택](#2-기술-스택)
3. [디렉토리 구조](#3-디렉토리-구조)
4. [개발 환경 요구사항](#4-개발-환경-요구사항)
5. [환경변수 설정](#5-환경변수-설정)
6. [로컬 개발 실행](#6-로컬-개발-실행)
7. [Docker Compose 실행](#7-docker-compose-실행)
8. [API 엔드포인트](#8-api-엔드포인트)
9. [실시간 협업 구조](#9-실시간-협업-구조)

---

## 1. 아키텍처 개요

```
┌─────────────────────────────────────────────────────────────┐
│  Browser (React + Yjs)                                      │
│  ┌──────────┐  ┌────────────┐  ┌────────────────────────┐  │
│  │ TipTap   │  │ HyperForm  │  │ Fabric.js Canvas       │  │
│  │ DocEditor│  │ SheetEditor│  │ SlideEditor            │  │
│  └────┬─────┘  └─────┬──────┘  └──────────┬─────────────┘  │
│       └──────────────┴───────────────────┘                 │
│                  y-websocket (Yjs CRDT)                     │
└───────────────────────────┬─────────────────────────────────┘
                            │ WebSocket / REST
┌───────────────────────────▼─────────────────────────────────┐
│  FastAPI Backend                                            │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌───────────┐  │
│  │ REST API │  │ WS/collab│  │ WS/notify│  │  Celery   │  │
│  │ /api/v1  │  │  (Yjs)   │  │ (알림)   │  │  Worker   │  │
│  └────┬─────┘  └────┬─────┘  └────┬─────┘  └─────┬─────┘  │
└───────┼─────────────┼─────────────┼───────────────┼─────────┘
        │             │  Pub/Sub    │               │
┌───────▼─────────────▼─────────────▼───────────────▼─────────┐
│  Infra                                                      │
│  ┌──────────┐  ┌──────────────────────┐  ┌───────────────┐  │
│  │ MySQL 8  │  │ Redis 7              │  │ MinIO (S3)    │  │
│  │ (영속화) │  │ (Pub/Sub · 세션캐시) │  │ (파일 스토리지│  │
│  └──────────┘  └──────────────────────┘  └───────────────┘  │
└─────────────────────────────────────────────────────────────┘
```

**데이터 흐름 (실시간 편집)**

1. 사용자 A가 편집 → Yjs update 생성 → WebSocket `/ws/collab/{doc_id}` 전송
2. 서버가 Redis `collab:{doc_id}` 채널로 Pub/Sub 발행
3. 같은 문서에 접속한 모든 서버 인스턴스가 구독 → 연결된 클라이언트에 브로드캐스트
4. CRDT 자동 병합 → 충돌 없이 최종 일관성 보장
5. Celery Beat가 5분마다 Yjs 스냅샷을 MinIO에 저장

---

## 2. 기술 스택

### Backend

| 역할 | 기술 |
|------|------|
| 웹 프레임워크 | FastAPI 0.111+ |
| 비동기 런타임 | Python 3.12 + uvicorn |
| ORM | SQLAlchemy 2.0 (asyncio) |
| DB | MySQL 8.0 (aiomysql 드라이버) |
| 캐시 / Pub·Sub | Redis 7 (redis-py asyncio) |
| 오브젝트 스토리지 | MinIO (aioboto3 / S3 호환) |
| 실시간 협업 | Yjs (y-py · ypy-websocket) |
| 인증 | JWT (python-jose · passlib bcrypt) |
| 비동기 작업 | Celery 5 + Redis Broker |
| 패키지 관리 | uv |

### Frontend

| 역할 | 기술 |
|------|------|
| 프레임워크 | React 18 + TypeScript |
| 번들러 | Vite 5 + SWC |
| 상태 관리 | Zustand |
| 서버 상태 | TanStack Query v5 |
| 라우팅 | React Router v6 |
| CRDT 클라이언트 | Yjs + y-websocket + y-indexeddb |
| 워드 편집기 | TipTap v2 + Collaboration/Cursor 확장 |
| 스프레드시트 | HyperFormula (수식 엔진) + 커스텀 가상 그리드 |
| 슬라이드 | 커스텀 캔버스 (Fabric.js 기반) |
| 스타일 | Tailwind CSS v3 |
| 패키지 관리 | pnpm |

---

## 3. 디렉토리 구조

```
cloudoffice/
├── .env                        # 환경변수 (커밋 금지)
├── .env.example                # 환경변수 샘플
├── pyproject.toml              # uv 루트 워크스페이스
├── docker-compose.yml
├── README.md
│
├── backend/
│   ├── Dockerfile
│   ├── pyproject.toml
│   └── app/
│       ├── main.py             # FastAPI 앱 엔트리포인트
│       ├── config.py           # 설정 (루트 .env 로딩)
│       ├── api/v1/             # REST 라우터
│       │   ├── auth.py
│       │   ├── users.py
│       │   ├── documents.py
│       │   ├── files.py
│       │   ├── share.py
│       │   ├── comments.py
│       │   └── notifications.py
│       ├── core/               # 공통 유틸
│       │   ├── database.py     # SQLAlchemy async 엔진
│       │   ├── redis.py        # Redis 클라이언트
│       │   └── security.py     # JWT · bcrypt
│       ├── models/             # SQLAlchemy ORM
│       ├── schemas/            # Pydantic 입출력 스키마
│       ├── services/           # 비즈니스 로직
│       │   ├── document_service.py
│       │   ├── file_service.py      # MinIO 연동
│       │   ├── collab_service.py    # WebSocket 세션 관리
│       │   ├── comment_service.py   # 댓글 + @멘션 알림
│       │   ├── notify_service.py    # Redis Pub/Sub 알림
│       │   └── convert_service.py   # LibreOffice 변환
│       ├── ws/
│       │   ├── collab.py       # /ws/collab/{doc_id}
│       │   └── notify.py       # /ws/notify
│       └── tasks/              # Celery 비동기 작업
│           ├── snapshot.py     # 5분 주기 Yjs 스냅샷
│           ├── thumbnail.py    # 썸네일 생성
│           └── export.py       # 파일 내보내기
│
├── frontend/
│   ├── Dockerfile
│   ├── package.json
│   ├── vite.config.ts
│   └── src/
│       ├── main.tsx
│       ├── App.tsx
│       ├── env.ts              # VITE_ 환경변수
│       ├── api/                # Axios 클라이언트
│       ├── stores/             # Zustand 스토어
│       ├── hooks/              # 커스텀 훅
│       │   ├── useYjs.ts       # Yjs Doc + WS Provider
│       │   ├── useAwareness.ts # 커서·Presence 구독
│       │   └── useOfflineSync.ts # IndexedDB 오프라인
│       ├── pages/
│       │   ├── Login.tsx
│       │   ├── Register.tsx
│       │   ├── Dashboard.tsx
│       │   └── Editor.tsx
│       ├── editors/
│       │   ├── DocEditor.tsx   # 워드 (TipTap)
│       │   ├── SheetEditor.tsx # 스프레드시트
│       │   └── SlideEditor.tsx # 프레젠테이션
│       └── components/
│           ├── layout/Topbar.tsx
│           ├── collab/         # 협업 UI
│           └── share/          # 공유 모달
│
└── infra/
    ├── nginx/nginx.conf
    └── scripts/
        ├── init_db.sql         # DB 스키마
        └── seed.py             # 초기 데이터
```

---

## 4. 개발 환경 요구사항

| 도구 | 버전 | 설치 |
|------|------|------|
| Python | 3.12+ | [python.org](https://www.python.org) |
| uv | 최신 | `curl -LsSf https://astral.sh/uv/install.sh \| sh` |
| Node.js | 20+ | [nodejs.org](https://nodejs.org) |
| pnpm | 9+ | `npm install -g pnpm` |
| Docker & Compose | 24+ | [docker.com](https://www.docker.com) |

---

## 5. 환경변수 설정

루트의 `.env.example`을 복사하여 `.env`를 만든 뒤 값을 채웁니다.

```bash
cp .env.example .env
```

### 주요 설정 항목

```dotenv
# ─── App ───────────────────────────────────────────────
APP_ENV=development
SECRET_KEY=your-super-secret-key-change-in-production
ACCESS_TOKEN_EXPIRE_MINUTES=60
REFRESH_TOKEN_EXPIRE_DAYS=30

# ─── Database (MySQL 8.0) ───────────────────────────────
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=password
DB_NAME=cloud_office

# ─── Redis ─────────────────────────────────────────────
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_USER=           # ACL 사용 시 입력 (비어 있으면 "default")
REDIS_PASSWORD=       # 비밀번호 없으면 빈 값 유지
REDIS_DB=0

# ─── MinIO (Object Storage) ────────────────────────────
MINIO_ENDPOINT=localhost:9090
MINIO_ACCESS_KEY=minioadmin
MINIO_SECRET_KEY=minioadmin
MINIO_BUCKET_DOCS=cloudoffice-docs
MINIO_BUCKET_MEDIA=cloudoffice-media
MINIO_SECURE=false

# ─── Frontend (Vite — VITE_ prefix 필수) ───────────────
VITE_API_BASE_URL=http://localhost:19000/api/v1
VITE_WS_BASE_URL=ws://localhost:19000/ws
VITE_APP_NAME=CloudOffice
```

> **Celery URL은 별도 설정 불필요** — `REDIS_*` 값에서 `config.py`가 자동으로 생성합니다.
>
> | 설정 | 자동 생성 값 |
> |------|-------------|
> | `celery_broker_url` | `redis://[auth@]host:port/1` |
> | `celery_result_backend` | `redis://[auth@]host:port/2` |

---

## 6. 로컬 개발 실행

### 6-1. 인프라 (MySQL · Redis · MinIO) 시작

```bash
docker compose up mysql redis minio -d
```

컨테이너 상태 확인:

```bash
docker compose ps
```

### 6-2. 백엔드

```bash
# 의존성 설치
uv sync

# DB 테이블 자동 생성 + MinIO 버킷 생성은 앱 시작 시 자동 실행됨
cd backend
uv run uvicorn app.main:app --reload --port 19000
```

개발 서버 주소: `http://localhost:19000`
API 문서 (Swagger): `http://localhost:19000/docs`

### 6-3. Celery 워커 (비동기 작업)

```bash
# 별도 터미널에서 실행
cd backend
uv run celery -A app.tasks worker --loglevel=info
```

Celery Beat (주기적 스냅샷):

```bash
uv run celery -A app.tasks beat --loglevel=info
```

### 6-4. 프론트엔드

```bash
cd frontend
pnpm install
pnpm dev
```

개발 서버 주소: `http://localhost:5173`

### 6-5. 초기 데이터 (선택)

```bash
cd backend
uv run python ../../infra/scripts/seed.py
```

기본 계정:

| 이메일 | 비밀번호 | 이름 |
|--------|----------|------|
| `admin@cloudoffice.io` | `password123` | 관리자 |
| `user1@cloudoffice.io` | `password123` | 홍길동 |
| `user2@cloudoffice.io` | `password123` | 김철수 |

---

## 7. Docker Compose 실행

전체 서비스를 한 번에 실행합니다.

```bash
# 전체 빌드 및 시작
docker compose up --build

# 백그라운드 실행
docker compose up --build -d

# 로그 확인
docker compose logs -f backend
docker compose logs -f frontend

# 종료
docker compose down

# 볼륨(데이터)까지 삭제
docker compose down -v
```

실행 후 접속 주소:

| 서비스 | 주소 |
|--------|------|
| 프론트엔드 | `http://localhost:5173` |
| 백엔드 API | `http://localhost:19000` |
| API 문서 | `http://localhost:19000/docs` |
| MinIO 콘솔 | `http://localhost:9091` |

---

## 8. API 엔드포인트

### 인증 (`/api/v1/auth`)

| Method | Path | 설명 |
|--------|------|------|
| POST | `/register` | 회원가입 |
| POST | `/login` | 로그인 → `access_token` + `refresh_token` |
| POST | `/refresh` | 액세스 토큰 갱신 |
| POST | `/logout` | 로그아웃 |

### 문서 (`/api/v1/documents`)

| Method | Path | 설명 |
|--------|------|------|
| GET | `/` | 문서 목록 (`?tab=mine\|shared\|recent&doc_type=doc\|sheet\|slide`) |
| POST | `/` | 새 문서 생성 |
| GET | `/{id}` | 문서 조회 |
| PATCH | `/{id}` | 제목·공개 여부 수정 |
| DELETE | `/{id}` | 문서 삭제 (soft delete) |
| GET | `/{id}/revisions` | 버전 이력 목록 |
| POST | `/{id}/revisions` | 수동 버전 저장 |

### 공유 (`/api/v1/share`)

| Method | Path | 설명 |
|--------|------|------|
| GET | `/documents/{id}/shares` | 공유 목록 |
| POST | `/documents/{id}/shares` | 이메일 초대 / 링크 공유 생성 |
| PATCH | `/shares/{share_id}` | 권한 변경 |
| DELETE | `/shares/{share_id}` | 공유 제거 |
| GET | `/link/{token}` | 링크 토큰으로 문서 접근 |

### 댓글 (`/api/v1/comments`)

| Method | Path | 설명 |
|--------|------|------|
| GET | `/` | 댓글 목록 (`?document_id=`) |
| POST | `/` | 댓글 작성 (`@[이름](user_id)` 멘션 자동 파싱) |
| PATCH | `/{id}` | 댓글 수정 |
| DELETE | `/{id}` | 댓글 삭제 |
| POST | `/{id}/resolve` | 댓글 해결 처리 |

### 알림 (`/api/v1/notifications`)

| Method | Path | 설명 |
|--------|------|------|
| GET | `/` | 알림 목록 (미읽음 우선, 최대 50건) |
| PATCH | `/{id}/read` | 단건 읽음 처리 |
| PATCH | `/read-all` | 전체 읽음 처리 |
| GET | `/unread-count` | 미읽음 카운트 |

### WebSocket

| 경로 | 설명 |
|------|------|
| `ws://host/ws/collab/{doc_id}?token=` | 문서 실시간 협업 (Yjs CRDT) |
| `ws://host/ws/notify?token=` | 개인 알림 채널 |

---

## 9. 실시간 협업 구조

### Yjs 데이터 모델

**워드 문서 (`doc`)**
```
ydoc.getXmlFragment('content')   ← TipTap 본문
ydoc.getMap('meta')              ← 제목 등 메타
ydoc.getArray('comments')        ← 댓글 앵커
```

**스프레드시트 (`sheet`)**
```
ydoc.getArray('sheets')                      ← 시트 목록
ydoc.getMap('sheet:sheet-0:cells')           ← 셀 데이터 { A1: {v, f, s} }
ydoc.getMap('sheet:sheet-0:colWidths')       ← 열 너비
ydoc.getMap('sheet:sheet-0:rowHeights')      ← 행 높이
```

**프레젠테이션 (`slide`)**
```
ydoc.getArray('slides')                      ← 슬라이드 배열
ydoc.getArray('slide:slide-0:objects')       ← 슬라이드 오브젝트
ydoc.getMap('slide:slide-0:bg')              ← 배경
```

### WebSocket 메시지 타입

| t | 방향 | 설명 |
|---|------|------|
| 1 | 양방향 | SYNC STEP 1 — 상태 벡터 교환 |
| 2 | 서버→클라이언트 | SYNC STEP 2 — 누락 update 전달 |
| 3 | 양방향 | UPDATE — 편집 내용 전파 (view 권한 차단) |
| 4 | 양방향 | AWARENESS — 커서·Presence 갱신 |
| 5 | 서버→클라이언트 | PRESENCE — 접속자 전체 목록 |
| 6 | 서버→클라이언트 | COMMENT EVENT — 댓글 추가·해결 |
| 99 | 서버→클라이언트 | ERROR |

### Redis 키 설계

```
collab:{doc_id}:users        Hash  — 접속 중인 클라이언트 awareness 상태
collab:{doc_id}:snapshot_key String — 최신 Yjs 스냅샷 MinIO 키
collab:{doc_id}              Pub/Sub 채널 — 멀티 서버 브로드캐스트
notify:{user_id}             Pub/Sub 채널 — 개인 알림
```

### 오프라인 편집

- `y-indexeddb`로 로컬 브라우저 IndexedDB에 Yjs 상태 영속화
- 연결 끊김 → 지수 백오프 재연결 (1s → 2s → 4s → ... 최대 30s)
- 재연결 시 상태 벡터 교환으로 오프라인 변경사항 자동 병합 (CRDT 보장)
