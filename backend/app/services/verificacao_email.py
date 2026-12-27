"""Códigos de 6 dígitos para provar a posse do e-mail (ADR-042)."""
import hashlib
import hmac
import secrets
from datetime import timedelta

from fastapi import HTTPException
from sqlalchemy import func, select, update
from sqlalchemy.orm import Session

from ..core.seguranca import SECRET_KEY
from ..core.tempo import agora_naive
from ..models import CodigoEmail, User
from ..models.user import normalizar_email
from . import email as servico_email

CADASTRO = "cadastro"
TROCA_EMAIL = "troca_email"

VALIDADE = timedelta(minutes=15)
INTERVALO_ENTRE_ENVIOS = timedelta(seconds=60)
ENVIOS_POR_HORA = 5
MAXIMO_TENTATIVAS = 5
CODIGO_INVALIDO = "Código inválido ou expirado"
AGUARDE = "Aguarde para pedir um novo código"


def _hash(user_id: int, email: str, finalidade: str, codigo: str) -> str:
    mensagem = f"{user_id}:{email}:{finalidade}:{codigo}".encode()
    return hmac.new(SECRET_KEY.encode(), mensagem, hashlib.sha256).hexdigest()


def _travar_usuario(db: Session, user_id: int) -> None:
    """Serializa envios e conferências do mesmo usuário."""
    db.execute(select(User.id).where(User.id == user_id).with_for_update())


def reler_sob_trava(db: Session, usuario: User) -> None:
    """Trava e relê a conta. Se a senha mudou desde que foi conferida, a operação não vale mais.

    Chame antes de alterar o usuário: a releitura descarta o que não foi gravado.
    """
    senha_conferida = usuario.senha
    _travar_usuario(db, usuario.id)
    db.refresh(usuario)
    if usuario.senha != senha_conferida:
        raise HTTPException(status_code=400, detail=CODIGO_INVALIDO)


def invalidar_codigos(db: Session, user_id: int) -> None:
    db.execute(
        update(CodigoEmail)
        .where(CodigoEmail.user_id == user_id, CodigoEmail.usado_em.is_(None))
        .values(usado_em=agora_naive())
    )


def _exigir_dentro_do_limite(db: Session, user_id: int) -> None:
    agora = agora_naive()
    total, ultimo = db.execute(
        select(func.count(CodigoEmail.id), func.max(CodigoEmail.criado_em))
        .where(CodigoEmail.user_id == user_id, CodigoEmail.criado_em > agora - timedelta(hours=1))
    ).one()
    if total >= ENVIOS_POR_HORA or (ultimo and ultimo > agora - INTERVALO_ENTRE_ENVIOS):
        raise HTTPException(status_code=429, detail=AGUARDE)


def emitir_codigo(db: Session, usuario: User, finalidade: str, email: str | None = None) -> None:
    """Grava e envia um código novo, SEM commit. Se o envio falhar, desfaz a transação inteira."""
    destino = normalizar_email(email or usuario.email)
    _travar_usuario(db, usuario.id)
    _exigir_dentro_do_limite(db, usuario.id)
    invalidar_codigos(db, usuario.id)

    codigo = f"{secrets.randbelow(1_000_000):06d}"
    agora = agora_naive()
    db.add(CodigoEmail(
        user_id=usuario.id, email=destino, finalidade=finalidade,
        codigo_hash=_hash(usuario.id, destino, finalidade, codigo),
        criado_em=agora, expira_em=agora + VALIDADE,
    ))
    db.flush()

    try:
        servico_email.enviar_codigo(destino, codigo)
    except HTTPException:
        db.rollback()
        raise


def conferir_codigo(db: Session, usuario: User, finalidade: str, codigo: str) -> CodigoEmail:
    """Devolve o código já marcado como usado (sem commit). Cada erro conta uma tentativa, já persistida."""
    reler_sob_trava(db, usuario)
    registro = db.scalar(
        select(CodigoEmail)
        .where(
            CodigoEmail.user_id == usuario.id, CodigoEmail.finalidade == finalidade,
            CodigoEmail.usado_em.is_(None),
        )
        .order_by(CodigoEmail.id.desc())
        .limit(1)
        .with_for_update()
    )
    invalido = HTTPException(status_code=400, detail=CODIGO_INVALIDO)

    if (
        not registro
        or registro.expira_em <= agora_naive()
        or registro.tentativas >= MAXIMO_TENTATIVAS
        # no cadastro o código só vale para o e-mail atual da conta
        or (finalidade == CADASTRO and registro.email != normalizar_email(usuario.email))
    ):
        raise invalido

    esperado = _hash(usuario.id, registro.email, finalidade, codigo.strip())
    if not hmac.compare_digest(esperado, registro.codigo_hash):
        registro.tentativas += 1
        db.commit()
        raise invalido

    registro.usado_em = agora_naive()
    return registro
