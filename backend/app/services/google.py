"""Login com Google: validação do id_token e regras de vínculo de conta (ADR-042)."""
import secrets

from fastapi import HTTPException
from google.auth import exceptions as google_exceptions
from google.auth.transport import requests as google_requests
from google.oauth2 import id_token as google_id_token
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from ..core import config
from ..core.seguranca import criar_hash
from ..core.tempo import agora_naive
from ..models import Aluno, User
from ..models.user import normalizar_email
from .acesso_aluno import exigir_conta_liberada
from .contas import buscar_por_email
from .verificacao_email import invalidar_codigos

TOKEN_INVALIDO = "Não foi possível validar a conta Google"
INDISPONIVEL = "Login com Google indisponível"
USE_SENHA = "Entre com e-mail e senha"


def validar_token(token: str) -> dict:
    """Assinatura, audiência, emissor e validade (google-auth) e e-mail confirmado pelo Google."""
    if not config.GOOGLE_CLIENT_IDS:
        raise HTTPException(status_code=503, detail=INDISPONIVEL)
    try:
        dados = google_id_token.verify_oauth2_token(
            token, google_requests.Request(), audience=config.GOOGLE_CLIENT_IDS
        )
    except google_exceptions.TransportError:
        # não deu para buscar as chaves públicas do Google
        raise HTTPException(status_code=503, detail=INDISPONIVEL)
    except (ValueError, google_exceptions.GoogleAuthError):
        raise HTTPException(status_code=401, detail=TOKEN_INVALIDO)

    email = dados.get("email")
    if dados.get("email_verified") is not True or not dados.get("sub") or not email or len(email) > 150:
        raise HTTPException(status_code=401, detail=TOKEN_INVALIDO)
    return dados


def _autoridade_sobre_o_email(dados: dict) -> bool:
    return normalizar_email(dados["email"]).endswith("@gmail.com") or bool(dados.get("hd"))


def _exigir_aluno(usuario: User) -> None:
    """Google é só para aluno: o e-mail da equipe é digitado por terceiros, sem prova de posse."""
    if usuario.tipo != "aluno":
        raise HTTPException(status_code=409, detail=USE_SENHA)


def _perfil_aluno(db: Session, usuario: User) -> Aluno | None:
    return db.scalar(select(Aluno).where(Aluno.user_id == usuario.id))


def _assumir_conta(db: Session, usuario: User) -> None:
    """Ninguém provou a posse deste e-mail: quem criou a senha não pode continuar entrando."""
    usuario.senha = criar_hash(secrets.token_urlsafe(32))
    usuario.email_verificado = True
    usuario.encerrar_sessoes()
    invalidar_codigos(db, usuario.id)


def entrar(db: Session, dados_google: dict, telefone: str | None, data_nascimento, nome: str | None):
    """Devolve (status, usuario, extras) e grava o que for preciso."""
    try:
        return _entrar(db, dados_google, telefone, data_nascimento, nome)
    except IntegrityError:
        # outra requisição gravou o mesmo e-mail ou a mesma conta Google ao mesmo tempo
        db.rollback()
        raise HTTPException(status_code=409, detail=USE_SENHA)


def _entrar(db: Session, dados_google: dict, telefone: str | None, data_nascimento, nome: str | None):
    sub = dados_google["sub"]
    email = normalizar_email(dados_google["email"])
    nome = (nome or dados_google.get("name") or email.split("@")[0]).strip()[:150]
    telefone = (telefone or "").strip()
    incompleto = ("cadastro_incompleto", None, {"nome": nome, "email": email})

    usuario = db.scalar(select(User).where(User.google_sub == sub))
    if usuario:
        _exigir_aluno(usuario)
        exigir_conta_liberada(db, usuario)
        return "ok", usuario, {}

    usuario = buscar_por_email(db, email)
    if usuario:
        _exigir_aluno(usuario)
        if not _autoridade_sobre_o_email(dados_google) or usuario.google_sub:
            raise HTTPException(status_code=409, detail=USE_SENHA)

        aluno = _perfil_aluno(db, usuario)
        autocadastro_sem_posse = (
            not usuario.email_verificado and usuario.ativo and aluno and aluno.status_cadastro == "pendente"
        )
        if autocadastro_sem_posse:
            # os dados podem ter sido preenchidos por outra pessoa: pede de novo e sobrescreve
            if not telefone or not data_nascimento:
                return incompleto
            aluno.nome, aluno.telefone, aluno.data_nascimento = nome, telefone, data_nascimento
            _assumir_conta(db, usuario)
            usuario.google_sub = sub
            db.commit()
            return "cadastro_pendente", usuario, {}

        exigir_conta_liberada(db, usuario)
        if not usuario.email_verificado:
            _assumir_conta(db, usuario)
        usuario.google_sub = sub
        db.commit()
        return "ok", usuario, {}

    if not telefone or not data_nascimento:
        return incompleto

    usuario = User(
        email=email, senha=criar_hash(secrets.token_urlsafe(32)), tipo="aluno",
        email_verificado=True, google_sub=sub, criado_em=agora_naive(),
    )
    db.add(usuario)
    db.flush()
    db.add(Aluno(
        user_id=usuario.id, nome=nome, telefone=telefone, data_nascimento=data_nascimento,
        status_cadastro="pendente",
    ))
    db.commit()
    return "cadastro_pendente", usuario, {}
