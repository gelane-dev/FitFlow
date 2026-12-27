from pydantic import BaseModel, EmailStr

from .senha import SenhaNova

class ProfessorCriar(BaseModel):
    email: EmailStr
    senha: SenhaNova
    nome: str
    telefone: str

