from sqlalchemy import String, Integer, ForeignKey, Boolean, Index, text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .base import Base

class Treino(Base):
    __tablename__ = "treino"
    # TD-23: ordem única entre os treinos ATIVOS da ficha (inativos podem repetir ordem)
    __table_args__ = (
        Index("uq_treino_ficha_ordem_ativo", "ficha_id", "ordem", unique=True,
              postgresql_where=text("ativo = true"), sqlite_where=text("ativo = 1")),
    )
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    ficha_id: Mapped[int] = mapped_column(ForeignKey("fichas.id"))
    nome: Mapped[str] = mapped_column(String(150))
    dia_semana: Mapped[str | None] = mapped_column(String(20), nullable=True)
    ordem: Mapped[int] = mapped_column(Integer)
    ativo: Mapped[bool] = mapped_column(Boolean, default=True)
    ficha: Mapped["Ficha"] = relationship(back_populates="treinos")
    itens: Mapped[list["ItemFicha"]] = relationship(back_populates="treino")
   