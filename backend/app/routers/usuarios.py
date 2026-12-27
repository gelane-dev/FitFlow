import logging
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException, Response, UploadFile, File
from fastapi.responses import FileResponse, RedirectResponse
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..database import get_db
from ..schemas.usuario import (
    UsuarioResposta,
    ProfessorAtualizar,
    AlunoAtualizar,
    AlunoResposta,
    ProfessorResposta,
    TrocaEmail,
    SenhaAtualizar,
    RecepcionistaPerfilAtualizar,
    RecepcionistaPerfilResposta,
    CodigoConfirmar,
)
from ..models import User, Professor, Aluno, Recepcionista
from ..services.cloudinary import upload_imagem, deletar_imagem
from ..services.acesso_aluno import obter_aluno_acessivel
from ..services import verificacao_email
from ..services.contas import buscar_por_email
from ..services.equipe import exigir_email_livre, flush_unico
from ..core import config
from ..core.seguranca import (
    criar_hash,
    verificar_senha,
    verificar_token,
    verificar_professor,
    verificar_professor_ou_admin,
    verificar_aluno,
    exigir_papeis,
    abrir_sessao,
)

router = APIRouter()
logger = logging.getLogger(__name__)


def _foto_atual(usuario: User) -> tuple[str | None, Path | None]:
    """Guarda o que apagar depois do commit: public_id do Cloudinary ou caminho local legado."""
    if usuario.foto_public_id:
        return usuario.foto_public_id, None
    if usuario.foto and not usuario.foto.startswith("http"):
        return None, Path(usuario.foto)
    return None, None


def _apagar_foto_antiga(public_id: str | None, caminho: Path | None):
    """Remove a foto antiga já substituída; falha aqui só é logada e não quebra a resposta."""
    try:
        if public_id:
            deletar_imagem(public_id)
        elif caminho and caminho.exists():
            caminho.unlink()
    except Exception:
        logger.exception("Falha ao apagar a foto antiga do perfil")


@router.get("/alunos", response_model=list[AlunoResposta])
def listar_alunos(ator=Depends(verificar_professor_ou_admin), db: Session = Depends(get_db)):
    consulta = select(Aluno).order_by(Aluno.nome)

    tipo, perfil = ator
    if tipo == "professor":
        # Escopo do professor: só os alunos vinculados a ele (ADR-033)
        consulta = consulta.where(Aluno.professor_id == perfil.id)

    return db.scalars(consulta).all()


@router.get("/alunos/{aluno_id}", response_model=AlunoResposta)
def obter_aluno(aluno_id: int, ator=Depends(verificar_professor_ou_admin), db: Session = Depends(get_db)):

    return obter_aluno_acessivel(db, ator, aluno_id)


@router.get("/perfil", response_model=UsuarioResposta)
def meu_perfil(verificar: dict = Depends(verificar_token), db: Session = Depends(get_db)):

    id_usuario = int(verificar["sub"])

    usuario = db.scalar(
        select(User).where(User.id == id_usuario))

    if not usuario:
        raise HTTPException(
            status_code=401,
            detail="Usuario não encontrado"
        )

    return usuario


@router.get("/perfil/professor", response_model=ProfessorResposta)
def meu_perfil_professor(professor=Depends(verificar_professor), verificar: dict = Depends(verificar_token), db: Session = Depends(get_db)):

    id_usuario = int(verificar["sub"])

    usuario = db.scalar(
        select(Professor).where(Professor.user_id == id_usuario))

    if not usuario:
        raise HTTPException(
            status_code=404,
            detail="Perfil de professor não encontrado"
        )

    return usuario


def _perfil_recepcionista(db: Session, usuario: User) -> Recepcionista:
    perfil = db.scalar(select(Recepcionista).where(Recepcionista.user_id == usuario.id))

    if not perfil:
        raise HTTPException(status_code=404, detail="Perfil de recepção não encontrado")

    return perfil


@router.get("/perfil/recepcao", response_model=RecepcionistaPerfilResposta)
def meu_perfil_recepcao(usuario: User = Depends(exigir_papeis("recepcao")), db: Session = Depends(get_db)):
    return _perfil_recepcionista(db, usuario)


@router.put("/perfil/recepcao", response_model=RecepcionistaPerfilResposta)
def atualizar_perfil_recepcao(
    dados: RecepcionistaPerfilAtualizar,
    usuario: User = Depends(exigir_papeis("recepcao")),
    db: Session = Depends(get_db),
):
    """Atualiza nome e telefone; as permissões só o admin altera."""
    perfil = _perfil_recepcionista(db, usuario)
    perfil.nome = dados.nome
    perfil.telefone = dados.telefone
    db.commit()
    db.refresh(perfil)

    return perfil


@router.get("/perfil/aluno", response_model=AlunoResposta)
def meu_perfil_aluno(aluno=Depends(verificar_aluno), verificar: dict = Depends(verificar_token), db: Session = Depends(get_db)):

    id_usuario = int(verificar["sub"])

    usuario = db.scalar(
        select(Aluno).where(Aluno.user_id == id_usuario))

    if not usuario:
        raise HTTPException(
            status_code=404,
            detail="Perfil de aluno não encontrado"
        )

    return usuario


@router.put("/perfil/professor")
def perfil_professor(dados: ProfessorAtualizar, verificar: dict = Depends(verificar_token), db: Session = Depends(get_db)):

    id_usuario = int(verificar["sub"])

    usuario = db.scalar(
        select(User).where(User.id == id_usuario))

    if not usuario:
        raise HTTPException(
            status_code=404,
            detail="Usuario não encontrado"
        )

    if usuario.tipo != "professor":
        raise HTTPException(
            status_code=403,
            detail="Acesso permitido apenas para professores"
        )

    professor = db.scalar(
        select(Professor).where(Professor.user_id == id_usuario))

    if not professor:
        raise HTTPException(
            status_code=404,
            detail="Perfil de professor não encontrado"
        )

    professor.nome = dados.nome
    professor.telefone = dados.telefone

    db.commit()

    return {"mensagem": "Alterações feitas"}


@router.put("/perfil/aluno")
def perfil_aluno(dados: AlunoAtualizar, verificar: dict = Depends(verificar_token), db: Session = Depends(get_db)):

    id_usuario = int(verificar["sub"])

    usuario = db.scalar(
        select(User).where(User.id == id_usuario))

    if not usuario:
        raise HTTPException(
            status_code=404,
            detail="Usuario não encontrado"
        )

    if usuario.tipo != "aluno":
        raise HTTPException(
            status_code=403,
            detail="Acesso permitido apenas para alunos"
        )

    aluno = db.scalar(
        select(Aluno).where(Aluno.user_id == id_usuario))

    if not aluno:
        raise HTTPException(
            status_code=404,
            detail="Perfil de aluno não encontrado"
        )

    aluno.nome = dados.nome
    aluno.telefone = dados.telefone
    aluno.data_nascimento = dados.data_nascimento

    db.commit()

    return {"mensagem": "Alterações feitas"}


def _exigir_email_alteravel(usuario: User) -> None:
    if usuario.google_sub:
        raise HTTPException(status_code=409, detail="Sua conta entra pelo Google. O e-mail não pode ser alterado aqui")


@router.put("/perfil/email")
def mudar_email(
    dados: TrocaEmail, response: Response,
    verificar: dict = Depends(verificar_token), db: Session = Depends(get_db),
):

    id_usuario = int(verificar["sub"])

    usuario = db.scalar(
        select(User).where(User.id == id_usuario))

    if not usuario:
        raise HTTPException(
            status_code=404,
            detail="Usuario não encontrado"
        )

    _exigir_email_alteravel(usuario)

    # uma sessão aberta não basta para levar a conta; 400 porque o app sai da conta em 401
    if not verificar_senha(dados.senha_atual, usuario.senha):
        raise HTTPException(status_code=400, detail="Senha atual incorreta")

    if buscar_por_email(db, dados.email):
        raise HTTPException(
            status_code=400,
            detail="E-mail já cadastrado"
        )

    if config.EMAIL_VERIFICACAO:
        # o e-mail só troca depois do código enviado ao endereço novo
        verificacao_email.emitir_codigo(db, usuario, verificacao_email.TROCA_EMAIL, dados.email)
        db.commit()
        return {"mensagem": "Enviamos um código para o novo e-mail", "verificacao_pendente": True}

    usuario.email = dados.email
    usuario.encerrar_sessoes()

    db.commit()

    return {"mensagem": "E-mail alterado com sucesso", "verificacao_pendente": False, **abrir_sessao(response, usuario)}


@router.post("/perfil/email/confirmar")
def confirmar_email(
    dados: CodigoConfirmar, response: Response,
    verificar: dict = Depends(verificar_token), db: Session = Depends(get_db),
):

    usuario = db.get(User, int(verificar["sub"]))

    if not usuario:
        raise HTTPException(status_code=404, detail="Usuario não encontrado")

    _exigir_email_alteravel(usuario)
    codigo = verificacao_email.conferir_codigo(db, usuario, verificacao_email.TROCA_EMAIL, dados.codigo)
    exigir_email_livre(db, codigo.email, usuario.id)

    usuario.email = codigo.email
    usuario.email_verificado = True
    usuario.encerrar_sessoes()
    flush_unico(db)
    db.commit()

    return {"mensagem": "E-mail alterado com sucesso", **abrir_sessao(response, usuario)}


@router.put("/perfil/senha")
def mudar_senha(
    dados: SenhaAtualizar, response: Response,
    verificar: dict = Depends(verificar_token), db: Session = Depends(get_db),
):

    id_usuario = int(verificar["sub"])

    usuario = db.scalar(
        select(User).where(User.id == id_usuario))

    if not usuario:
        raise HTTPException(
            status_code=404,
            detail="Usuario não encontrado"
        )

    if not verificar_senha(dados.senha_atual, usuario.senha):
        raise HTTPException(
            status_code=401,
            detail="Senha atual incorreta"
        )

    usuario.senha = criar_hash(dados.nova_senha)
    usuario.encerrar_sessoes()
    verificacao_email.invalidar_codigos(db, usuario.id)

    db.commit()

    return {"mensagem": "Senha alterada com sucesso", **abrir_sessao(response, usuario)}


@router.put("/perfil/foto")
async def mudar_foto(arquivo: UploadFile = File(), verificar: dict = Depends(verificar_token), db: Session = Depends(get_db)):

    id_usuario = int(verificar["sub"])

    usuario = db.scalar(
        select(User).where(User.id == id_usuario))

    if not usuario:
        raise HTTPException(
            status_code=404,
            detail="Usuario não encontrado"
        )

    extensao = Path(arquivo.filename).suffix.lower()

    extensoes_permitidas = [".jpg", ".jpeg", ".png"]

    if extensao not in extensoes_permitidas or arquivo.content_type not in ("image/jpeg", "image/png"):
        raise HTTPException(
            status_code=400,
            detail="Formato de imagem não permitido"
        )

    imagem_bytes = await arquivo.read()

    tamanho = len(imagem_bytes)

    if tamanho > 5 * 1024 * 1024:
        raise HTTPException(
            status_code=400,
            detail="A imagem deve ter no máximo 5 MB"
        )

    await arquivo.seek(0)
    url, public_id = upload_imagem(arquivo)

    antiga = _foto_atual(usuario)

    usuario.foto = url
    usuario.foto_public_id = public_id

    db.commit()

    _apagar_foto_antiga(*antiga)

    return {"mensagem": "Foto de perfil atualizada com sucesso"}


@router.get("/perfil/foto")
def exibir_foto(verificar: dict = Depends(verificar_token), db: Session = Depends(get_db)):

    id_usuario = int(verificar["sub"])

    usuario = db.scalar(
        select(User).where(User.id == id_usuario))

    if not usuario:
        raise HTTPException(
            status_code=404,
            detail="Usuário não encontrado"
        )

    if not usuario.foto:
        raise HTTPException(
            status_code=404,
            detail="Foto de perfil não encontrada"
        )

    if usuario.foto.startswith("http"):
        return RedirectResponse(usuario.foto, status_code=307)

    caminho = Path(usuario.foto)

    if not caminho.exists():
        raise HTTPException(
            status_code=404,
            detail="Arquivo da foto não encontrado"
        )

    return FileResponse(caminho)


@router.delete("/perfil/foto")
def remover_foto(verificar: dict = Depends(verificar_token), db: Session = Depends(get_db)):

    id_usuario = int(verificar["sub"])

    usuario = db.scalar(
        select(User).where(User.id == id_usuario))

    if not usuario:
        raise HTTPException(
            status_code=404,
            detail="Usuário não encontrado"
        )

    if not usuario.foto:
        raise HTTPException(
            status_code=404,
            detail="Foto de perfil não encontrada"
        )

    antiga = _foto_atual(usuario)

    usuario.foto = None
    usuario.foto_public_id = None

    db.commit()

    _apagar_foto_antiga(*antiga)

    return {"mensagem": "Foto de perfil removida com sucesso"}
