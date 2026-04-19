from sqlalchemy import select, and_, or_, func
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.document import Document
from app.models.share import Share
from app.models.revision import Revision
from app.schemas.document import DocumentCreate, DocumentUpdate


async def create_document(db: AsyncSession, owner_id: int, data: DocumentCreate) -> Document:
    doc = Document(
        owner_id=owner_id,
        title=data.title,
        doc_type=data.doc_type,
    )
    db.add(doc)
    await db.flush()
    await db.refresh(doc)
    return doc


async def get_document(db: AsyncSession, doc_id: int) -> Document | None:
    result = await db.execute(
        select(Document)
        .options(selectinload(Document.owner))
        .where(Document.id == doc_id, Document.del_yn == "N")
    )
    return result.scalar_one_or_none()


async def list_documents(
    db: AsyncSession,
    user_id: int,
    doc_type: str | None = None,
    page: int = 1,
    size: int = 20,
    tab: str = "mine",
) -> tuple[list[Document], int]:
    base_query = select(Document).options(selectinload(Document.owner))

    if tab == "mine":
        query = base_query.where(
            Document.owner_id == user_id, Document.del_yn == "N"
        )
    elif tab == "shared":
        query = (
            base_query.join(Share, Share.document_id == Document.id)
            .where(
                Share.user_id == user_id,
                Share.del_yn == "N",
                Document.del_yn == "N",
            )
        )
    else:  # recent (all accessible)
        query = base_query.where(
            or_(
                Document.owner_id == user_id,
                Document.id.in_(
                    select(Share.document_id).where(
                        Share.user_id == user_id, Share.del_yn == "N"
                    )
                ),
            ),
            Document.del_yn == "N",
        )

    if doc_type:
        query = query.where(Document.doc_type == doc_type)

    count_query = select(func.count()).select_from(query.subquery())
    total_result = await db.execute(count_query)
    total = total_result.scalar_one()

    query = query.order_by(Document.updated_at.desc())
    query = query.offset((page - 1) * size).limit(size)
    result = await db.execute(query)
    return list(result.scalars().all()), total


async def update_document(
    db: AsyncSession, doc_id: int, data: DocumentUpdate
) -> Document | None:
    doc = await get_document(db, doc_id)
    if not doc:
        return None
    if data.title is not None:
        doc.title = data.title
    if data.is_public is not None:
        doc.is_public = data.is_public
    await db.flush()
    await db.refresh(doc)
    return doc


async def delete_document(db: AsyncSession, doc_id: int) -> bool:
    doc = await get_document(db, doc_id)
    if not doc:
        return False
    doc.del_yn = "Y"
    await db.flush()
    return True


async def get_user_permission(
    db: AsyncSession, user_id: int, document_id: int
) -> str | None:
    doc = await get_document(db, document_id)
    if not doc:
        return None
    if doc.owner_id == user_id:
        return "edit"
    if doc.is_public:
        return "view"
    share_result = await db.execute(
        select(Share).where(
            Share.document_id == document_id,
            Share.user_id == user_id,
            Share.del_yn == "N",
        )
    )
    share = share_result.scalar_one_or_none()
    if share:
        return share.permission
    return None


async def create_revision(
    db: AsyncSession,
    document_id: int,
    user_id: int,
    snapshot_key: str | None,
    message: str | None,
) -> Revision:
    revision = Revision(
        document_id=document_id,
        user_id=user_id,
        snapshot_key=snapshot_key,
        message=message,
    )
    db.add(revision)
    await db.flush()
    await db.refresh(revision)
    return revision


async def list_revisions(db: AsyncSession, document_id: int) -> list[Revision]:
    result = await db.execute(
        select(Revision)
        .options(selectinload(Revision.user))
        .where(Revision.document_id == document_id)
        .order_by(Revision.created_at.desc())
    )
    return list(result.scalars().all())
