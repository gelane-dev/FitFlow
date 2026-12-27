"""e-mail verificado, login com Google e codigos de confirmacao (ADR-042)

Revision ID: d9e0f1a2b3c4
Revises: c8d9e0f1a2b3
Create Date: 2026-12-26 10:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'd9e0f1a2b3c4'
down_revision: Union[str, Sequence[str], None] = 'c8d9e0f1a2b3'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema (somente aditiva)."""
    # batch: o SQLite nao aceita ADD CONSTRAINT; no PostgreSQL vira ALTER TABLE comum
    with op.batch_alter_table('users') as users:
        users.add_column(sa.Column('email_verificado', sa.Boolean(), server_default=sa.false(), nullable=False))
        users.add_column(sa.Column('google_sub', sa.String(length=255), nullable=True))
        users.create_unique_constraint('uq_users_google_sub', ['google_sub'])
        users.add_column(sa.Column('versao_sessao', sa.Integer(), server_default='0', nullable=False))

    # Dados existentes: alunos precisam confirmar o e-mail; equipe ja e considerada confirmada
    op.execute(sa.text(
        "UPDATE users SET email_verificado = :verificado WHERE tipo <> 'aluno'"
    ).bindparams(sa.bindparam('verificado', True, sa.Boolean())))

    op.create_table(
        'codigos_email',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('user_id', sa.Integer(), nullable=False),
        sa.Column('email', sa.String(length=150), nullable=False),
        sa.Column('codigo_hash', sa.String(length=64), nullable=False),
        sa.Column('finalidade', sa.String(length=20), nullable=False),
        sa.Column('criado_em', sa.DateTime(), nullable=False),
        sa.Column('expira_em', sa.DateTime(), nullable=False),
        sa.Column('tentativas', sa.Integer(), server_default='0', nullable=False),
        sa.Column('usado_em', sa.DateTime(), nullable=True),
        sa.ForeignKeyConstraint(['user_id'], ['users.id']),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index('ix_codigos_email_user_id', 'codigos_email', ['user_id'])


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_index('ix_codigos_email_user_id', table_name='codigos_email')
    op.drop_table('codigos_email')
    with op.batch_alter_table('users') as users:
        users.drop_constraint('uq_users_google_sub', type_='unique')
        users.drop_column('versao_sessao')
        users.drop_column('google_sub')
        users.drop_column('email_verificado')
