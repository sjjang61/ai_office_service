from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.v1.deps import get_current_user
from app.core.database import get_db
from app.models.user import User
from app.schemas.document import (
    DocumentCreate,
    DocumentListResponse,
    DocumentResponse,
    DocumentUpdate,
    RevisionCreate,
    RevisionResponse,
)
from app.services import document_service

router = APIRouter()


@router.get("/", response_model=DocumentListResponse)
async def list_documents(
    doc_type: str | None = Query(None),
    page: int = Query(1, ge=1),
    size: int = Query(20, ge=1, le=100),
    tab: str = Query("mine", pattern="^(mine|shared|recent)$"),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    docs, total = await document_service.list_documents(
        db, current_user.id, doc_type, page, size, tab
    )
    return DocumentListResponse(
        items=[DocumentResponse.model_validate(d) for d in docs],
        total=total,
        page=page,
        size=size,
    )


@router.post("/", response_model=DocumentResponse, status_code=status.HTTP_201_CREATED)
async def create_document(
    data: DocumentCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    doc = await document_service.create_document(db, current_user.id, data)
    return DocumentResponse.model_validate(doc)


@router.get("/{doc_id}", response_model=DocumentResponse)
async def get_document(
    doc_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    perm = await document_service.get_user_permission(db, current_user.id, doc_id)
    if perm is None:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")
    doc = await document_service.get_document(db, doc_id)
    if not doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found")
    return DocumentResponse.model_validate(doc)


@router.patch("/{doc_id}", response_model=DocumentResponse)
async def update_document(
    doc_id: int,
    data: DocumentUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    doc = await document_service.get_document(db, doc_id)
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")
    if doc.owner_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not owner")
    updated = await document_service.update_document(db, doc_id, data)
    return DocumentResponse.model_validate(updated)


@router.delete("/{doc_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_document(
    doc_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    doc = await document_service.get_document(db, doc_id)
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")
    if doc.owner_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not owner")
    await document_service.delete_document(db, doc_id)
    return None


@router.get("/{doc_id}/revisions", response_model=list[RevisionResponse])
async def list_revisions(
    doc_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    perm = await document_service.get_user_permission(db, current_user.id, doc_id)
    if perm is None:
        raise HTTPException(status_code=403, detail="Access denied")
    revisions = await document_service.list_revisions(db, doc_id)
    return [RevisionResponse.model_validate(r) for r in revisions]


@router.post("/{doc_id}/revisions", response_model=RevisionResponse, status_code=201)
async def create_revision(
    doc_id: int,
    data: RevisionCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    perm = await document_service.get_user_permission(db, current_user.id, doc_id)
    if perm not in ("edit",):
        raise HTTPException(status_code=403, detail="Edit permission required")
    revision = await document_service.create_revision(
        db, doc_id, current_user.id, None, data.message
    )
    return RevisionResponse.model_validate(revision)
