"""Consulta de contas por e-mail e regras de confirmação do e-mail (ADR-042)."""
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..core import config
from ..models import User
from ..models.user import normalizar_email
from .verificacao_email import invalidar_codigos


def buscar_por_email(db: Session, email: str) -> User | None:
    """Sem diferenciar maiúsculas (contas antigas). Com mais de uma, prefere a grafia exata."""
    contas = db.scalars(
        select(User).where(func.lower(func.trim(User.email)) == normalizar_email(email)).order_by(User.id)
    ).all()
    exata = next((c for c in contas if c.email == email), None)
    return exata or (contas[0] if contas else None)


def nasce_verificado() -> bool:
    """Valor de `email_verificado` para contas criadas sem prova de posse."""
    return not config.EMAIL_VERIFICACAO


def falta_confirmar(usuario: User) -> bool:
    """Com a verificação desligada não há como enviar código, então nada é bloqueado."""
    return config.EMAIL_VERIFICACAO and not usuario.email_verificado


def alterar_email_pela_equipe(db: Session, usuario: User, email: str) -> None:
    """E-mail trocado por terceiro perde a confirmação, o vínculo com o Google e os códigos."""
    if normalizar_email(email) == normalizar_email(usuario.email):
        return
    usuario.email = email
    usuario.email_verificado = nasce_verificado()
    usuario.google_sub = None
    usuario.encerrar_sessoes()
    invalidar_codigos(db, usuario.id)
