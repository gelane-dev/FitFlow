"""TD-23 (índices únicos parciais de ordem) e TD-45 (lock da sessão ao escrever)."""
import pytest
from sqlalchemy.dialects import postgresql
from sqlalchemy.exc import IntegrityError

from app.models import Aluno, Exercicio, Ficha, ItemFicha, SessaoTreino, Treino
from app.services import fichas as servico_fichas
from app.services import sessoes as servico_sessoes


def _item(client, headers, ficha_id, treino_id, exercicio_id, ordem):
    r = client.post("/ficha/itens", json={
        "ficha_id": ficha_id, "treino_id": treino_id, "exercicio_id": exercicio_id,
        "series": 3, "repeticoes": 10, "carga": 20.0, "descanso": 60, "ordem": ordem}, headers=headers)
    assert r.status_code == 200, r.text
    return r.json()["id"]


def _exercicio(client, headers, nome):
    r = client.post("/exercicios", json={"nome": nome, "descricao": "d", "grupo_muscular": "peito"}, headers=headers)
    return r.json()["id"]


# ---------- TD-23: índices no banco ----------

def test_dois_itens_ativos_com_mesma_ordem_violam_o_indice(db, ficha_id, treino_id, exercicio_id):
    for _ in range(2):
        db.add(ItemFicha(ficha_id=ficha_id, treino_id=treino_id, exercicio_id=exercicio_id, series=1,
                         repeticoes=1, carga=1.0, descanso=1, ordem=5, ativo=True))
    with pytest.raises(IntegrityError):
        db.commit()


def test_dois_treinos_ativos_com_mesma_ordem_violam_o_indice(db, ficha_id):
    db.add(Treino(ficha_id=ficha_id, nome="A", ordem=7, ativo=True))
    db.add(Treino(ficha_id=ficha_id, nome="B", ordem=7, ativo=True))
    with pytest.raises(IntegrityError):
        db.commit()


def test_registros_inativos_podem_repetir_ordem(db, ficha_id, treino_id, exercicio_id):
    db.add(Treino(ficha_id=ficha_id, nome="Velho", ordem=1, ativo=False))
    for ativo in (False, False, True):
        db.add(ItemFicha(ficha_id=ficha_id, treino_id=treino_id, exercicio_id=exercicio_id, series=1,
                         repeticoes=1, carga=1.0, descanso=1, ordem=9, ativo=ativo))
    db.commit()


def test_mesma_ordem_em_treinos_ou_fichas_diferentes_e_permitida(client, professor_headers, ficha_id, treino_id,
                                                                 exercicio_id):
    r = client.post("/treino", json={"ficha_id": ficha_id, "nome": "B", "dia_semana": "segunda", "ordem": 2},
                    headers=professor_headers)
    outro = r.json()["id"]
    _item(client, professor_headers, ficha_id, treino_id, exercicio_id, 1)
    _item(client, professor_headers, ficha_id, outro, exercicio_id, 1)


def test_reordenar_trocando_posicoes(client, professor_headers, ficha_id, treino_id):
    ids = [_item(client, professor_headers, ficha_id, treino_id, _exercicio(client, professor_headers, f"E{i}"), i)
           for i in (1, 2, 3)]
    r = client.put(f"/treino/{treino_id}/itens/ordem", headers=professor_headers, json={
        "itens": [{"id": ids[0], "ordem": 2}, {"id": ids[1], "ordem": 1}]})
    assert r.status_code == 200, r.text
    assert [i["id"] for i in r.json()] == [ids[1], ids[0], ids[2]]
    # rotação completa 1→3, 2→1, 3→2
    r = client.put(f"/treino/{treino_id}/itens/ordem", headers=professor_headers, json={
        "itens": [{"id": ids[1], "ordem": 3}, {"id": ids[0], "ordem": 1}, {"id": ids[2], "ordem": 2}]})
    assert r.status_code == 200, r.text
    assert [i["id"] for i in r.json()] == [ids[0], ids[2], ids[1]]


def test_duplicar_item_empurra_os_seguintes(client, professor_headers, ficha_id, treino_id):
    ids = [_item(client, professor_headers, ficha_id, treino_id, _exercicio(client, professor_headers, f"E{i}"), i)
           for i in (1, 2, 3)]
    r = client.post(f"/ficha/item/{ids[0]}/duplicar", headers=professor_headers)
    assert r.status_code == 200, r.text
    r = client.get(f"/ficha/{ficha_id}/completa", headers=professor_headers)
    itens = r.json()["treinos"][0]["itens"]
    assert [i["ordem"] for i in itens] == [1, 2, 3, 4]
    assert itens[0]["id"] == ids[0]
    assert [i["id"] for i in itens][2:] == ids[1:]


def test_ordem_duplicada_continua_409_pelo_check(client, professor_headers, ficha_id, treino_id, exercicio_id):
    _item(client, professor_headers, ficha_id, treino_id, exercicio_id, 1)
    outro = _exercicio(client, professor_headers, "Outro")
    r = client.post("/ficha/itens", json={
        "ficha_id": ficha_id, "treino_id": treino_id, "exercicio_id": outro, "series": 1, "repeticoes": 1,
        "carga": 1.0, "descanso": 1, "ordem": 1}, headers=professor_headers)
    assert r.status_code == 409
    assert r.json()["detail"] == "Já existe um exercício com esta ordem neste treino"


def test_integrity_error_na_criacao_de_item_vira_409(client, professor_headers, ficha_id, treino_id, exercicio_id, db,
                                                     monkeypatch):
    """Corrida: o check passa (simulado ao esconder o item existente) e o índice barra no banco."""
    _item(client, professor_headers, ficha_id, treino_id, exercicio_id, 1)
    outro = _exercicio(client, professor_headers, "Outro")
    # Faz o check de ordem não achar nada (simula a corrida) e deixa o índice barrar
    from sqlalchemy.orm import Session
    real = Session.scalar

    def scalar_cego(self, stmt, *a, **k):
        resultado = real(self, stmt, *a, **k)
        if "itens_ficha.ordem = " in str(stmt) and "itens_ficha.exercicio_id" not in str(stmt):
            return None
        return resultado

    monkeypatch.setattr(Session, "scalar", scalar_cego)
    r = client.post("/ficha/itens", json={
        "ficha_id": ficha_id, "treino_id": treino_id, "exercicio_id": outro, "series": 1, "repeticoes": 1,
        "carga": 1.0, "descanso": 1, "ordem": 1}, headers=professor_headers)
    assert r.status_code == 409, r.text
    assert r.json()["detail"] == "Já existe um exercício com esta ordem neste treino"


def test_integrity_error_na_criacao_de_treino_vira_409(client, professor_headers, ficha_id, treino_id, monkeypatch):
    from sqlalchemy.orm import Session
    real = Session.scalar

    def scalar_cego(self, stmt, *a, **k):
        resultado = real(self, stmt, *a, **k)
        if "treino.ordem = " in str(stmt):
            return None
        return resultado

    monkeypatch.setattr(Session, "scalar", scalar_cego)
    r = client.post("/treino", json={"ficha_id": ficha_id, "nome": "Dup", "dia_semana": "segunda", "ordem": 1},
                    headers=professor_headers)
    assert r.status_code == 409, r.text
    assert r.json()["detail"] == "Já existe um treino com esta ordem nesta ficha"


def test_erro_ordem_duplicada_mapeia_postgres_e_sqlite():
    class _Orig(Exception):
        pass

    def erro(texto):
        return IntegrityError("x", {}, _Orig(texto))

    assert servico_fichas.erro_ordem_duplicada(
        erro('duplicate key value violates unique constraint "uq_itens_ficha_treino_ordem_ativo"')).detail \
        == servico_fichas.MENSAGEM_ORDEM_ITEM
    assert servico_fichas.erro_ordem_duplicada(
        erro('duplicate key value violates unique constraint "uq_treino_ficha_ordem_ativo"')).detail \
        == servico_fichas.MENSAGEM_ORDEM_TREINO
    assert servico_fichas.erro_ordem_duplicada(
        erro("UNIQUE constraint failed: itens_ficha.treino_id, itens_ficha.ordem")).detail \
        == servico_fichas.MENSAGEM_ORDEM_ITEM
    assert servico_fichas.erro_ordem_duplicada(
        erro("UNIQUE constraint failed: treino.ficha_id, treino.ordem")).detail \
        == servico_fichas.MENSAGEM_ORDEM_TREINO
    assert servico_fichas.erro_ordem_duplicada(erro("UNIQUE constraint failed: users.email")) is None


# ---------- TD-23: montador (PUT /ficha/{id}/completa) ----------

def _it(exercicio_id, ordem, id=None):
    return {"id": id, "exercicio_id": exercicio_id, "series": 3, "repeticoes": 10, "carga": 10.0,
            "descanso": 60, "ordem": ordem}


def _tr(itens, ordem, id=None, nome="T"):
    return {"id": id, "nome": nome, "dia_semana": "segunda", "ordem": ordem, "itens": itens}


def test_montador_reordena_treinos_e_itens(client, professor_headers, ficha_id, exercicio_id):
    e2 = _exercicio(client, professor_headers, "E2")
    corpo = {"nome": "Ficha A", "treinos": [
        _tr([_it(exercicio_id, 1), _it(e2, 2)], 1, nome="A"), _tr([_it(exercicio_id, 1)], 2, nome="B")]}
    r = client.put(f"/ficha/{ficha_id}/completa", json=corpo, headers=professor_headers)
    assert r.status_code == 200, r.text
    ta, tb = r.json()["treinos"]
    ia, ib = ta["itens"]

    # troca as posições dos treinos e dos itens de A, e cria um treino novo na ordem 1
    corpo = {"nome": "Ficha A", "treinos": [
        _tr([_it(exercicio_id, 2, ia["id"]), _it(e2, 1, ib["id"])], 2, ta["id"], "A"),
        _tr([_it(exercicio_id, 1, tb["itens"][0]["id"])], 3, tb["id"], "B"),
        _tr([], 1, nome="C")]}
    r = client.put(f"/ficha/{ficha_id}/completa", json=corpo, headers=professor_headers)
    assert r.status_code == 200, r.text
    treinos = r.json()["treinos"]
    assert [(t["nome"], t["ordem"]) for t in treinos] == [("C", 1), ("A", 2), ("B", 3)]
    assert [(i["id"], i["ordem"]) for i in treinos[1]["itens"]] == [(ib["id"], 1), (ia["id"], 2)]


def test_montador_reaproveita_ordem_de_item_removido(client, professor_headers, ficha_id, exercicio_id):
    e2 = _exercicio(client, professor_headers, "E2")
    r = client.put(f"/ficha/{ficha_id}/completa", headers=professor_headers, json={
        "nome": "Ficha A", "treinos": [_tr([_it(exercicio_id, 1), _it(e2, 2)], 1)]})
    t = r.json()["treinos"][0]
    primeiro, segundo = t["itens"]
    # remove o item 1 e põe um novo exercício na ordem 1; o segundo sobe para 3
    e3 = _exercicio(client, professor_headers, "E3")
    r = client.put(f"/ficha/{ficha_id}/completa", headers=professor_headers, json={
        "nome": "Ficha A", "treinos": [_tr([_it(e3, 1), _it(e2, 3, segundo["id"])], 1, t["id"])]})
    assert r.status_code == 200, r.text
    assert [i["ordem"] for i in r.json()["treinos"][0]["itens"]] == [1, 3]


def test_montador_integrity_error_vira_409(client, professor_headers, ficha_id, exercicio_id, monkeypatch):
    """Corrida entre dois montadores: a escrita estoura no flush e a resposta é a do check (409)."""
    def estoura(db, ator, ficha, dados):
        raise IntegrityError("x", {}, Exception("duplicate key value violates unique constraint "
                                                '"uq_treino_ficha_ordem_ativo"'))

    from app.routers import fichas as router_fichas
    monkeypatch.setattr(router_fichas, "aplicar_ficha_completa", estoura)
    r = client.put(f"/ficha/{ficha_id}/completa", json={"nome": "Ficha A", "treinos": []}, headers=professor_headers)
    assert r.status_code == 409
    assert r.json()["detail"] == servico_fichas.MENSAGEM_ORDEM_TREINO


# ---------- TD-45: lock da sessão ----------

def test_consulta_de_escrita_da_sessao_usa_for_update(db, monkeypatch):
    capturado = []
    from sqlalchemy.orm import Session
    real = Session.scalar

    def espia(self, stmt, *a, **k):
        capturado.append(stmt)
        return real(self, stmt, *a, **k)

    monkeypatch.setattr(Session, "scalar", espia)
    aluno = Aluno(id=1, nome="x")
    for bloquear in (False, True):
        capturado.clear()
        with pytest.raises(Exception):
            servico_sessoes.buscar_sessao_do_aluno(db, 1, aluno, bloquear=bloquear)
        sql = str(capturado[0].compile(dialect=postgresql.dialect()))
        assert ("FOR UPDATE" in sql) is bloquear


def test_endpoints_de_escrita_pedem_bloqueio(client, aluno_headers, monkeypatch, treino_id, item_id):
    chamadas = []
    real = servico_sessoes.buscar_sessao_do_aluno

    def espia(db_, sessao_id, aluno, bloquear=False):
        chamadas.append(bloquear)
        return real(db_, sessao_id, aluno, bloquear=bloquear)

    monkeypatch.setattr(servico_sessoes, "buscar_sessao_do_aluno", espia)
    from app.routers import historico
    monkeypatch.setattr(historico, "buscar_sessao_do_aluno", espia)

    sessao = client.post("/sessoes", json={"treino_id": treino_id}, headers=aluno_headers).json()
    corpo = {"item_ficha_id": item_id, "series_realizadas": 1, "repeticoes_realizadas": 5, "carga_utilizada": 1.0}
    assert client.post(f"/sessoes/{sessao['id']}/execucoes", json={"execucoes": [corpo]},
                       headers=aluno_headers).status_code == 200
    assert client.post("/ficha/treino", json={
        "item_ficha_id": item_id, "data_execucao": "2026-01-10T10:00:00", "series_realizadas": 3,
        "repeticoes_realizadas": 10, "carga_utilizada": 20, "observacao": None, "sessao_id": sessao["id"]}, headers=aluno_headers).status_code == 200
    assert client.get(f"/sessoes/{sessao['id']}", headers=aluno_headers).status_code == 200  # leitura: sem lock
    assert client.post(f"/sessoes/{sessao['id']}/finalizar", json={}, headers=aluno_headers).status_code == 200
    assert chamadas == [True, True, True]
