"""개발 초기 데이터 시드"""
import asyncio
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.database import AsyncSessionLocal, init_db
from app.core.security import hash_password
from app.models.user import User
from app.models.document import Document


async def seed():
    await init_db()

    async with AsyncSessionLocal() as db:
        # 테스트 사용자 생성
        users = [
            User(
                email="admin@cloudoffice.io",
                name="관리자",
                password_hash=hash_password("password123"),
            ),
            User(
                email="user1@cloudoffice.io",
                name="홍길동",
                password_hash=hash_password("password123"),
            ),
            User(
                email="user2@cloudoffice.io",
                name="김철수",
                password_hash=hash_password("password123"),
            ),
        ]

        for user in users:
            db.add(user)
        await db.flush()

        # 샘플 문서 생성
        docs = [
            Document(
                owner_id=users[0].id,
                title="Q3 사업 계획서",
                doc_type="doc",
            ),
            Document(
                owner_id=users[0].id,
                title="2024 매출 데이터",
                doc_type="sheet",
            ),
            Document(
                owner_id=users[1].id,
                title="제품 로드맵 발표",
                doc_type="slide",
            ),
        ]

        for doc in docs:
            db.add(doc)

        await db.commit()
        print("시드 데이터 생성 완료!")
        for user in users:
            print(f"  - {user.name} ({user.email})")


if __name__ == "__main__":
    asyncio.run(seed())
