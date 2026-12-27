from datetime import datetime

from sqlalchemy import String, Integer, Boolean, DateTime, UniqueConstraint, false, true
from sqlalchemy.orm import Mapped, mapped_column, relationship, validates

from .base import Base


def normalizar_email(email: str) -> str:
    return email.strip().lower()

class User(Base):
    __tablename__ = "users"
    __table_args__ = (UniqueConstraint("google_sub", name="uq_users_google_sub"),)
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    email: Mapped[str] = mapped_column(String(150), unique=True)
    senha: Mapped[str] = mapped_column(String(255))
    tipo: Mapped[str] = mapped_column(String(50), default="aluno")
    professor: Mapped["Professor"] = relationship(back_populates="user", uselist=False)
    aluno: Mapped["Aluno"] = relationship(back_populates="user", uselist=False, foreign_keys="Aluno.user_id")
    foto: Mapped[str | None] = mapped_column(String(255), nullable=True)

    foto_public_id: Mapped[str | None] = mapped_column(String(255), nullable=True)
    ativo: Mapped[bool] = mapped_column(Boolean, default=True, server_default=true())
    criado_em: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    email_verificado: Mapped[bool] = mapped_column(Boolean, default=False, server_default=false())
    google_sub: Mapped[str | None] = mapped_column(String(255), nullable=True)
    # vai no JWT: ao mudar, os tokens anteriores deixam de valer
    versao_sessao: Mapped[int] = mapped_column(Integer, default=0, server_default="0")

    @property
    def google_vinculado(self) -> bool:
        return self.google_sub is not None

    def encerrar_sessoes(self) -> None:
        self.versao_sessao = (self.versao_sessao or 0) + 1

    @validates("email")
    def _normalizar_email(self, _chave, valor: str) -> str:
        return normalizar_email(valor)
