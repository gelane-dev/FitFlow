from pydantic import BaseModel, ConfigDict, EmailStr, Field
from datetime import date

from .senha import SenhaNova

class UsuarioBase(BaseModel):
    email: EmailStr

class UsuarioCriar(UsuarioBase):
    senha: SenhaNova
    nome: str
    telefone: str
    data_nascimento: date

class UsuarioResposta(UsuarioBase):
    id: int
    tipo: str
    foto: str | None = None
    ativo: bool = True
    email_verificado: bool
    google_vinculado: bool

    model_config = ConfigDict(from_attributes=True)

class UsuarioLogin(BaseModel):
    email: EmailStr
    senha: str

class AlunoAtualizar(BaseModel):
    nome: str
    telefone: str
    data_nascimento: date

class AlunoResposta(BaseModel):
    id: int
    nome: str
    telefone: str
    data_nascimento: date

    model_config = ConfigDict(from_attributes=True)

class ProfessorAtualizar(BaseModel):
    nome: str
    telefone: str

class ProfessorResposta(BaseModel):
    id: int
    nome: str
    telefone: str

class EmailAtualizar(BaseModel):
    email: EmailStr

class TrocaEmail(EmailAtualizar):
    senha_atual: str

class SenhaAtualizar(BaseModel):
    senha_atual: str
    nova_senha: SenhaNova


class RecepcionistaPerfilAtualizar(BaseModel):
    nome: str = Field(min_length=1, max_length=150)
    telefone: str = Field(min_length=1, max_length=20)


class RecepcionistaPerfilResposta(BaseModel):
    id: int
    nome: str
    telefone: str
    permissoes: list[str] = []

    model_config = ConfigDict(from_attributes=True)


class CredenciaisEmail(BaseModel):
    email: EmailStr
    senha: str


class VerificarEmail(CredenciaisEmail):
    codigo: str = Field(max_length=20)


class CodigoConfirmar(BaseModel):
    codigo: str = Field(max_length=20)


class LoginGoogle(BaseModel):
    id_token: str = Field(max_length=8192)
    telefone: str | None = Field(default=None, max_length=20)
    data_nascimento: date | None = None
    nome: str | None = Field(default=None, max_length=150)
