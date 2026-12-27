from .base import Base
from .user import User
from .professor import Professor
from .aluno import Aluno
from .exercicio import Exercicio
from .ficha import Ficha
from .item_ficha import ItemFicha
from .historico_execucao import HistoricoExecucao
from .avaliacao_fisica import AvaliacaoFisica
from .treino import Treino
from .sessao_treino import SessaoTreino
from .recepcionista import Recepcionista
from .configuracao_academia import ConfiguracaoAcademia
from .plano import Plano
from .matricula import Matricula
from .pagamento import Pagamento
from .acesso import Acesso
from .auditoria import Auditoria
from .ficha_versao import FichaVersao
from .codigo_email import CodigoEmail

__all__ = [
    "Base",
    "User",
    "Professor",
    "Aluno",
    "Exercicio",
    "Ficha",
    "ItemFicha",
    "HistoricoExecucao",
    "AvaliacaoFisica",
    "Treino",
    "SessaoTreino",
    "Recepcionista",
    "ConfiguracaoAcademia",
    "Plano",
    "Matricula",
    "Pagamento",
    "Acesso",
    "Auditoria",
    "FichaVersao",
    "CodigoEmail",
]
