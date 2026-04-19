from datetime import datetime
from sqlalchemy import BigInteger, Boolean, DateTime, Enum, ForeignKey, String, func
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.core.database import Base


class Document(Base):
    __tablename__ = "documents"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    owner_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("users.id"), nullable=False, index=True
    )
    title: Mapped[str] = mapped_column(String(500), nullable=False, default="제목 없음")
    doc_type: Mapped[str] = mapped_column(
        Enum("doc", "sheet", "slide"), nullable=False
    )
    content_key: Mapped[str | None] = mapped_column(String(512))
    thumb_key: Mapped[str | None] = mapped_column(String(512))
    size_bytes: Mapped[int] = mapped_column(BigInteger, default=0)
    is_public: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, server_default=func.now(), onupdate=func.now()
    )
    del_yn: Mapped[str] = mapped_column(String(1), default="N")

    # Relationships
    owner: Mapped["User"] = relationship(  # type: ignore[name-defined]
        "User", back_populates="documents", foreign_keys=[owner_id]
    )
    shares: Mapped[list["Share"]] = relationship(  # type: ignore[name-defined]
        "Share", back_populates="document"
    )
    revisions: Mapped[list["Revision"]] = relationship(  # type: ignore[name-defined]
        "Revision", back_populates="document"
    )
    comments: Mapped[list["Comment"]] = relationship(  # type: ignore[name-defined]
        "Comment", back_populates="document"
    )
