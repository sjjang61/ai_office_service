from datetime import datetime
from sqlalchemy import BigInteger, Boolean, DateTime, Enum, ForeignKey, JSON, func
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.core.database import Base


class Notification(Base):
    __tablename__ = "notifications"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("users.id"), nullable=False, index=True
    )
    actor_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("users.id"), nullable=False
    )
    type: Mapped[str] = mapped_column(
        Enum("mention", "share_invite", "comment_reply", "doc_shared"), nullable=False
    )
    document_id: Mapped[int | None] = mapped_column(BigInteger, ForeignKey("documents.id"))
    comment_id: Mapped[int | None] = mapped_column(BigInteger, ForeignKey("comments.id"))
    payload: Mapped[dict | None] = mapped_column(JSON)
    is_read: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())

    # Relationships
    user: Mapped["User"] = relationship(  # type: ignore[name-defined]
        "User", foreign_keys=[user_id]
    )
    actor: Mapped["User"] = relationship(  # type: ignore[name-defined]
        "User", foreign_keys=[actor_id]
    )
    document: Mapped["Document | None"] = relationship("Document")  # type: ignore[name-defined]
