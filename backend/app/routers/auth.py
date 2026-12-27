from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..database import get_db
from ..schemas.usuario import (
    CredenciaisEmail, LoginGoogle, UsuarioCriar, UsuarioLogin, UsuarioResposta, VerificarEmail,
)
from ..models import User, Aluno
from ..core import config
from ..core.seguranca import criar_hash, verificar_senha, abrir_sessao, apagar_cookie_sessao
from ..core.tempo import agora_naive
from ..services import google, verificacao_email
from ..services.acesso_aluno import exigir_conta_liberada
from ..services.contas import buscar_por_email, falta_confirmar, nasce_verificado
from ..services.equipe import flush_unico

router = APIRouter()

REENVIO_GENERICO = "Se os dados estiverem corretos, enviamos um novo código"


def _conta_com_senha(db: Session, email: str, senha: str) -> User | None:
    usuario = buscar_por_email(db, email)
    return usuario if usuario and verificar_senha(senha, usuario.senha) else None


@router.post("/login")
def logar(dados: UsuarioLogin, response: Response, db: Session = Depends(get_db)):

    usuario = _conta_com_senha(db, dados.email, dados.senha)

    if not usuario:
        raise HTTPException(
            status_code=401,
            detail="E-mail ou senha inválidos"
        )

    if usuario.ativo and falta_confirmar(usuario):
        raise HTTPException(status_code=403, detail="E-mail não verificado")

    exigir_conta_liberada(db, usuario)

    return abrir_sessao(response, usuario)


@router.post("/login/google")
def logar_com_google(dados: LoginGoogle, response: Response, db: Session = Depends(get_db)):

    claims = google.validar_token(dados.id_token)
    status, usuario, extras = google.entrar(db, claims, dados.telefone, dados.data_nascimento, dados.nome)

    if status != "ok":
        return {"status": status, **extras}

    return {"status": status, **abrir_sessao(response, usuario)}


@router.post("/logout")
def sair(response: Response):

    apagar_cookie_sessao(response)

    return {"mensagem": "Sessão encerrada"}


@router.post("/cadastro", response_model=UsuarioResposta)
def criar_usuario(dados: UsuarioCriar, db: Session = Depends(get_db)):

    usuario = buscar_por_email(db, dados.email)

    if usuario:
        # Cadastro ainda sem posse comprovada pode ser refeito (senha e dados são substituídos).
        # A conta é relida sob trava: o dono pode tê-la confirmado neste intervalo
        verificacao_email.reler_sob_trava(db, usuario)
        aluno = db.scalar(select(Aluno).where(Aluno.user_id == usuario.id))
        pode_refazer = (
            falta_confirmar(usuario) and usuario.tipo == "aluno" and usuario.ativo
            and aluno and aluno.status_cadastro == "pendente"
        )
        if not pode_refazer:
            raise HTTPException(
                status_code=400,
                detail="E-mail já cadastrado"
            )

        usuario.senha = criar_hash(dados.senha)
        aluno.nome = dados.nome
        aluno.telefone = dados.telefone
        aluno.data_nascimento = dados.data_nascimento
    else:
        usuario = User(
            email=dados.email,
            senha=criar_hash(dados.senha),
            email_verificado=nasce_verificado(),
            criado_em=agora_naive()
        )
        db.add(usuario)
        flush_unico(db)

        db.add(Aluno(
            user_id=usuario.id,
            nome=dados.nome,
            telefone=dados.telefone,
            data_nascimento=dados.data_nascimento,
            status_cadastro="pendente"
        ))

    if config.EMAIL_VERIFICACAO:
        verificacao_email.emitir_codigo(db, usuario, verificacao_email.CADASTRO)

    db.commit()
    db.refresh(usuario)

    return usuario


@router.post("/cadastro/verificar")
def verificar_email(dados: VerificarEmail, db: Session = Depends(get_db)):

    usuario = _conta_com_senha(db, dados.email, dados.senha)

    if not usuario:
        raise HTTPException(status_code=400, detail=verificacao_email.CODIGO_INVALIDO)

    verificacao_email.conferir_codigo(db, usuario, verificacao_email.CADASTRO, dados.codigo)
    usuario.email_verificado = True
    status_cadastro = db.scalar(select(Aluno.status_cadastro).where(Aluno.user_id == usuario.id))
    db.commit()

    return {"mensagem": "E-mail confirmado", "status_cadastro": status_cadastro}


@router.post("/cadastro/reenviar-codigo")
def reenviar_codigo(dados: CredenciaisEmail, db: Session = Depends(get_db)):

    usuario = _conta_com_senha(db, dados.email, dados.senha)

    if usuario and usuario.ativo and falta_confirmar(usuario):
        verificacao_email.emitir_codigo(db, usuario, verificacao_email.CADASTRO)
        db.commit()

    return {"mensagem": REENVIO_GENERICO}
