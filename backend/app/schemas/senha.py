"""Regra para senhas novas. Senhas antigas continuam entrando."""
from typing import Annotated

from pydantic import AfterValidator

from ..core.seguranca import TAMANHO_MAXIMO_SENHA

TAMANHO_MINIMO_SENHA = 8


def validar_senha_nova(senha: str) -> str:
    if len(senha) < TAMANHO_MINIMO_SENHA:
        raise ValueError(f"A senha deve ter pelo menos {TAMANHO_MINIMO_SENHA} caracteres")
    if len(senha.encode()) > TAMANHO_MAXIMO_SENHA:
        raise ValueError(f"A senha deve ter no máximo {TAMANHO_MAXIMO_SENHA} bytes")
    return senha


SenhaNova = Annotated[str, AfterValidator(validar_senha_nova)]
