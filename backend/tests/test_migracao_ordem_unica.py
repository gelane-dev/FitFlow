"""Migração c8d9e0f1a2b3 (TD-23) em SQLite sobre tabelas mínimas (a cadeia completa só roda em PostgreSQL)."""
import importlib.util
from pathlib import Path

import pytest
from alembic.operations import Operations
from alembic.runtime.migration import MigrationContext
from sqlalchemy import create_engine, inspect, text

ARQUIVO = Path(__file__).resolve().parent.parent / "alembic" / "versions" / "c8d9e0f1a2b3_indices_unicos_ordem.py"

SCHEMA = """
CREATE TABLE treino (id INTEGER PRIMARY KEY, ficha_id INTEGER NOT NULL, ordem INTEGER NOT NULL, ativo BOOLEAN NOT NULL);
CREATE TABLE itens_ficha (id INTEGER PRIMARY KEY, treino_id INTEGER NOT NULL, ordem INTEGER NOT NULL,
    ativo BOOLEAN NOT NULL);
"""


def _migracao():
    spec = importlib.util.spec_from_file_location("migracao_ordem_unica", ARQUIVO)
    modulo = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(modulo)
    return modulo


def _rodar(engine, funcao):
    with engine.begin() as conexao:
        contexto = MigrationContext.configure(conexao)
        with Operations.context(contexto):
            funcao()


@pytest.fixture
def engine():
    eng = create_engine("sqlite://")
    with eng.begin() as conexao:
        for comando in SCHEMA.strip().split(";"):
            if comando.strip():
                conexao.execute(text(comando))
    return eng


def _indices(engine, tabela):
    return {i["name"] for i in inspect(engine).get_indexes(tabela)}


def test_upgrade_cria_e_downgrade_remove_os_indices(engine):
    migracao = _migracao()
    with engine.begin() as c:  # inativos repetidos não atrapalham
        c.execute(text("INSERT INTO treino VALUES (1, 1, 1, 1), (2, 1, 1, 0), (3, 1, 1, 0)"))
        c.execute(text("INSERT INTO itens_ficha VALUES (1, 1, 1, 1), (2, 1, 1, 0)"))
    _rodar(engine, migracao.upgrade)
    assert "uq_treino_ficha_ordem_ativo" in _indices(engine, "treino")
    assert "uq_itens_ficha_treino_ordem_ativo" in _indices(engine, "itens_ficha")
    _rodar(engine, migracao.downgrade)
    assert "uq_treino_ficha_ordem_ativo" not in _indices(engine, "treino")
    assert "uq_itens_ficha_treino_ordem_ativo" not in _indices(engine, "itens_ficha")


@pytest.mark.parametrize("tabela, linhas", [
    ("treino", "INSERT INTO treino VALUES (1, 7, 2, 1), (2, 7, 2, 1)"),
    ("itens_ficha", "INSERT INTO itens_ficha VALUES (1, 9, 3, 1), (2, 9, 3, 1)"),
])
def test_upgrade_aborta_com_duplicata_ativa_sem_alterar_dados(engine, tabela, linhas):
    with engine.begin() as c:
        c.execute(text(linhas))
    with pytest.raises(RuntimeError, match="ordens repetidas"):
        _rodar(engine, _migracao().upgrade)
    assert _indices(engine, tabela) == set()
    with engine.connect() as c:
        assert c.execute(text(f"SELECT COUNT(*) FROM {tabela}")).scalar() == 2
