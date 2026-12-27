from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, Integer, String
from sqlalchemy.orm import Mapped, mapped_column

from .base import Base


class CodigoEmail(Base):
    """Código de confirmação enviado por e-mail. Só o HMAC é gravado (ADR-042)."""

    __tablename__ = "codigos_email"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    email: Mapped[str] = mapped_column(String(150))
    codigo_hash: Mapped[str] = mapped_column(String(64))
    finalidade: Mapped[str] = mapped_column(String(20))
    criado_em: Mapped[datetime] = mapped_column(DateTime)
    expira_em: Mapped[datetime] = mapped_column(DateTime)
    tentativas: Mapped[int] = mapped_column(Integer, default=0, server_default="0")
    usado_em: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
