"""indices unicos parciais de ordem: itens por treino e treinos por ficha (TD-23)

Revision ID: c8d9e0f1a2b3
Revises: b7c8d9e0f1a2
Create Date: 2026-12-20 10:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'c8d9e0f1a2b3'
down_revision: Union[str, Sequence[str], None] = 'b7c8d9e0f1a2'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def _verificar_duplicatas() -> None:
    """Aborta sem alterar dados se ja existir ordem repetida entre registros ativos."""
    conexao = op.get_bind()
    consultas = {
        'itens_ficha (treino_id, ordem)': (
            "SELECT treino_id, ordem, COUNT(*) FROM itens_ficha WHERE ativo = :ativo "
            "GROUP BY treino_id, ordem HAVING COUNT(*) > 1"),
        'treino (ficha_id, ordem)': (
            "SELECT ficha_id, ordem, COUNT(*) FROM treino WHERE ativo = :ativo "
            "GROUP BY ficha_id, ordem HAVING COUNT(*) > 1"),
    }
    problemas = []
    for rotulo, consulta in consultas.items():
        for a, b, total in conexao.execute(sa.text(consulta), {'ativo': True}).fetchall():
            problemas.append(f'{rotulo} = ({a}, {b}) em {total} registros ativos')
    if problemas:
        raise RuntimeError(
            'Nao e possivel criar os indices unicos de ordem: ha ordens repetidas entre registros ativos. '
            'Corrija os dados (ou desative os duplicados) e rode a migracao de novo. Nenhum dado foi alterado. '
            'Duplicatas: ' + '; '.join(problemas[:20]))


def upgrade() -> None:
    """Upgrade schema."""
    _verificar_duplicatas()
    op.create_index(
        'uq_itens_ficha_treino_ordem_ativo', 'itens_ficha', ['treino_id', 'ordem'], unique=True,
        sqlite_where=sa.text('ativo = 1'),
        postgresql_where=sa.text('ativo = true'),
    )
    op.create_index(
        'uq_treino_ficha_ordem_ativo', 'treino', ['ficha_id', 'ordem'], unique=True,
        sqlite_where=sa.text('ativo = 1'),
        postgresql_where=sa.text('ativo = true'),
    )


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_index('uq_treino_ficha_ordem_ativo', table_name='treino')
    op.drop_index('uq_itens_ficha_treino_ordem_ativo', table_name='itens_ficha')
