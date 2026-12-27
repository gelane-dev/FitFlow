"""E-mail verificado e login com Google (ADR-042). Sem rede."""
import importlib.util
import logging
from datetime import timedelta
from pathlib import Path

import pytest
import requests
from alembic.operations import Operations
from alembic.runtime.migration import MigrationContext
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric import rsa
from google.auth import crypt, jwt as google_jwt
from google.auth.exceptions import TransportError
from google.oauth2 import id_token as google_id_token
from sqlalchemy import create_engine, inspect, select, text, update

from app.core import config
from app.core.tempo import agora_naive
from app.models import Aluno, CodigoEmail, User
from app.services import email as servico_email

import gestao_fabrica as fab

GENERICA = "Se os dados estiverem corretos, enviamos um novo código"
INVALIDO = "Código inválido ou expirado"
AUDIENCIA = "cliente-web.apps.googleusercontent.com"

CADASTRO = {
    "email": "novo@example.com", "senha": "senha123", "nome": "Novo Aluno",
    "telefone": "11999990000", "data_nascimento": "2000-02-03",
}
SENHA_ATUAL = {"senha_atual": "senha123"}
EXTRAS = {"telefone": "11988880000", "data_nascimento": "1999-01-02"}


@pytest.fixture
def enviados(monkeypatch):
    """Liga a verificação e guarda (destinatário, código) no lugar de enviar."""
    lista = []
    monkeypatch.setattr(config, "EMAIL_VERIFICACAO", True)
    monkeypatch.setattr(servico_email, "enviar_codigo", lambda para, codigo: lista.append((para, codigo)))
    return lista


def _usuario(db, email) -> User:
    db.expire_all()
    return db.scalar(select(User).where(User.email == email))


def _envelhecer(db, **delta):
    """Recua os códigos no tempo para passar do intervalo entre envios ou expirar."""
    db.expire_all()
    for c in db.scalars(select(CodigoEmail)).all():
        c.criado_em -= timedelta(**delta)
        c.expira_em -= timedelta(**delta)
    db.commit()


def _errado(codigo: str) -> str:
    return f"{(int(codigo) + 1) % 1_000_000:06d}"


def _verificar(client, codigo, email=CADASTRO["email"], senha="senha123"):
    return client.post("/cadastro/verificar", json={"email": email, "senha": senha, "codigo": codigo})


def _login(client, email=CADASTRO["email"], senha="senha123"):
    return client.post("/login", json={"email": email, "senha": senha})


def _reenviar(client, email=CADASTRO["email"], senha="senha123"):
    return client.post("/cadastro/reenviar-codigo", json={"email": email, "senha": senha})


# ---------- cadastro e verificação ----------

def test_verificacao_desligada_cria_conta_confirmada(client, db, monkeypatch):
    monkeypatch.setattr(servico_email, "enviar_codigo", lambda *a: pytest.fail("não deveria enviar"))
    r = client.post("/cadastro", json=CADASTRO)
    assert r.status_code == 200 and r.json()["email_verificado"] is True
    assert db.scalars(select(CodigoEmail)).all() == []
    assert client.post("/cadastro", json=CADASTRO).status_code == 400


def test_cadastro_verificacao_e_login(client, db, enviados):
    r = client.post("/cadastro", json={**CADASTRO, "email": "Novo@Example.COM"})
    assert r.status_code == 200
    assert r.json()["email_verificado"] is False and r.json()["email"] == CADASTRO["email"]
    (para, codigo), = enviados
    assert para == CADASTRO["email"] and len(codigo) == 6 and codigo.isdigit()

    registro = db.scalar(select(CodigoEmail))
    assert codigo not in registro.codigo_hash and len(registro.codigo_hash) == 64
    assert registro.expira_em - registro.criado_em == timedelta(minutes=15)

    r = _login(client, "NOVO@example.com")
    assert (r.status_code, r.json()["detail"]) == (403, "E-mail não verificado")
    assert _login(client, senha="errada").status_code == 401

    r = _verificar(client, codigo, email="NOVO@EXAMPLE.COM")
    assert r.status_code == 200
    assert r.json() == {"mensagem": "E-mail confirmado", "status_cadastro": "pendente"}
    assert _usuario(db, CADASTRO["email"]).email_verificado is True
    assert _login(client).json()["detail"] == "Cadastro aguardando aprovação da recepção"
    # uso único
    assert _verificar(client, codigo).json()["detail"] == INVALIDO


def test_tentativas_persistem_e_esgotam(client, db, enviados):
    client.post("/cadastro", json=CADASTRO)
    codigo = enviados[0][1]
    for esperado in range(1, 6):
        r = _verificar(client, _errado(codigo))
        assert (r.status_code, r.json()["detail"]) == (400, INVALIDO)
        db.expire_all()
        assert db.scalar(select(CodigoEmail.tentativas)) == esperado
    assert _verificar(client, codigo).json()["detail"] == INVALIDO
    assert _usuario(db, CADASTRO["email"]).email_verificado is False


def test_senha_errada_nao_gasta_tentativa(client, db, enviados):
    client.post("/cadastro", json=CADASTRO)
    codigo = enviados[0][1]
    assert _verificar(client, codigo, senha="outra").json()["detail"] == INVALIDO
    assert _verificar(client, codigo, email="ninguem@example.com").json()["detail"] == INVALIDO
    assert db.scalar(select(CodigoEmail.tentativas)) == 0
    assert _verificar(client, codigo).status_code == 200


def test_codigo_expirado(client, db, enviados):
    client.post("/cadastro", json=CADASTRO)
    _envelhecer(db, minutes=15, seconds=1)
    assert _verificar(client, enviados[0][1]).json()["detail"] == INVALIDO


def test_reenvio_invalida_o_anterior_e_respeita_limites(client, db, enviados):
    client.post("/cadastro", json=CADASTRO)
    r = _reenviar(client)
    assert (r.status_code, r.json()["detail"]) == (429, "Aguarde para pedir um novo código")

    for _ in range(4):
        _envelhecer(db, seconds=61)
        r = _reenviar(client)
        assert r.status_code == 200 and r.json() == {"mensagem": GENERICA}
    assert len(enviados) == 5

    _envelhecer(db, seconds=61)
    assert _reenviar(client).status_code == 429  # quinto envio na hora já usado

    if enviados[0][1] != enviados[-1][1]:
        assert _verificar(client, enviados[0][1]).json()["detail"] == INVALIDO
    assert _verificar(client, enviados[-1][1]).status_code == 200

    _envelhecer(db, hours=1)
    assert _reenviar(client).json() == {"mensagem": GENERICA}  # conta já confirmada
    assert len(enviados) == 5


def test_reenvio_generico_sem_enviar(client, enviados):
    client.post("/cadastro", json=CADASTRO)
    for r in (_reenviar(client, senha="errada"), _reenviar(client, email="ninguem@example.com")):
        assert r.status_code == 200 and r.json() == {"mensagem": GENERICA}
    assert len(enviados) == 1


def test_recadastro_substitui_dados_e_nao_aproveita_codigo(client, db, enviados):
    client.post("/cadastro", json=CADASTRO)
    antigo = enviados[0][1]
    outro = {**CADASTRO, "senha": "outra456", "nome": "Outra Pessoa"}

    assert client.post("/cadastro", json=outro).status_code == 429
    assert _login(client).status_code == 403  # 429 não alterou a senha

    _envelhecer(db, seconds=61)
    assert client.post("/cadastro", json={**outro, "email": "NOVO@example.com"}).status_code == 200
    novo = enviados[-1][1]
    assert db.scalar(select(Aluno.nome)) == "Outra Pessoa"
    assert _login(client).status_code == 401

    # o dono da senha antiga não confirma nada, nem o código antigo serve com a senha nova
    assert _verificar(client, novo, senha="senha123").json()["detail"] == INVALIDO
    if antigo != novo:
        assert _verificar(client, antigo, senha="outra456").json()["detail"] == INVALIDO
    assert _verificar(client, novo, senha="outra456").status_code == 200


@pytest.mark.parametrize("status", ["aprovado", "recusado"])
def test_recadastro_recusado_fora_de_pendente(client, db, enviados, status):
    fab.criar_aluno(db, email=CADASTRO["email"], status=status)
    r = client.post("/cadastro", json=CADASTRO)
    assert (r.status_code, r.json()["detail"]) == (400, "E-mail já cadastrado")
    assert enviados == []


def test_recadastro_nao_toma_conta_da_equipe(client, db, enviados):
    fab.criar_professor(db, email=CADASTRO["email"])
    assert client.post("/cadastro", json=CADASTRO).status_code == 400


def test_conta_antiga_com_maiusculas(client, db, enviados):
    aluno = fab.criar_aluno(db, email="legado@example.com")
    db.execute(update(User).where(User.id == aluno.user_id).values(email="Legado@Example.com", email_verificado=True))
    db.commit()
    assert _login(client, "legado@example.com").status_code == 200
    r = client.post("/cadastro", json={**CADASTRO, "email": "LEGADO@example.com"})
    assert r.status_code == 400


def test_duas_contas_antigas_prefere_a_grafia_exata(client, db):
    a = fab.criar_aluno(db, nome="Um", email="dup@example.com")
    b = fab.criar_aluno(db, nome="Dois", email="dup2@example.com")
    db.execute(update(User).where(User.id == b.user_id).values(email="Dup@example.com"))
    db.commit()
    for email, user_id in (("dup@example.com", a.user_id), ("Dup@example.com", b.user_id)):
        token = _login(client, email).json()["access_token"]
        r = client.get("/perfil", headers={"Authorization": f"Bearer {token}"})
        assert r.json()["id"] == user_id


def test_falha_no_envio_desfaz_o_cadastro(client, db, monkeypatch):
    monkeypatch.setattr(config, "EMAIL_VERIFICACAO", True)  # sem chave da Brevo
    r = client.post("/cadastro", json=CADASTRO)
    assert r.status_code == 503
    assert r.json()["detail"] == "Não foi possível enviar o e-mail. Tente novamente em instantes"
    assert db.scalars(select(User)).all() == []
    assert db.scalars(select(Aluno)).all() == []
    assert db.scalars(select(CodigoEmail)).all() == []


class _Resposta:
    def __init__(self, status_code):
        self.status_code = status_code


def test_envio_pela_brevo(monkeypatch):
    chamadas = []
    monkeypatch.setattr(config, "BREVO_API_KEY", "chave")
    monkeypatch.setattr(config, "EMAIL_REMETENTE", "academia@example.com")
    monkeypatch.setattr(requests, "post", lambda url, **kw: chamadas.append((url, kw)) or _Resposta(201))
    servico_email.enviar_codigo("a@example.com", "123456")
    url, kw = chamadas[0]
    assert url == "https://api.brevo.com/v3/smtp/email"
    assert kw["headers"] == {"api-key": "chave"} and kw["timeout"] <= 10
    assert kw["json"]["to"] == [{"email": "a@example.com"}]
    assert kw["json"]["sender"] == {"email": "academia@example.com", "name": "FitFlow"}
    assert "123456" in kw["json"]["htmlContent"]


@pytest.mark.parametrize("resultado", [_Resposta(400), requests.Timeout()])
def test_falha_da_brevo_vira_503_sem_codigo_no_log(monkeypatch, caplog, resultado):
    def _post(*a, **kw):
        if isinstance(resultado, Exception):
            raise resultado
        return resultado

    monkeypatch.setattr(config, "BREVO_API_KEY", "chave")
    monkeypatch.setattr(config, "EMAIL_REMETENTE", "academia@example.com")
    monkeypatch.setattr(requests, "post", _post)
    with caplog.at_level(logging.DEBUG), pytest.raises(Exception) as erro:
        servico_email.enviar_codigo("a@example.com", "987654")
    assert erro.value.status_code == 503
    assert caplog.records and "987654" not in caplog.text


# ---------- troca de e-mail no perfil ----------

def test_trocar_email_sem_verificacao(client, db):
    usuario = fab.criar_admin(db)
    r = client.put("/perfil/email", json={"email": "Outro@Example.com", **SENHA_ATUAL}, headers=fab.headers(usuario))
    assert r.json()["verificacao_pendente"] is False
    assert _usuario(db, "outro@example.com") is not None


def test_trocar_email_exige_codigo(client, db, enviados):
    aluno = fab.criar_aluno(db, email="antigo@example.com")
    db.execute(update(User).where(User.id == aluno.user_id).values(email_verificado=True))
    db.commit()
    h = fab.headers(aluno.user)

    r = client.put("/perfil/email", json={"email": "Novo@Example.com", **SENHA_ATUAL}, headers=h)
    assert r.status_code == 200 and r.json()["verificacao_pendente"] is True
    (para, codigo), = enviados
    assert para == "novo@example.com"
    assert _usuario(db, "antigo@example.com") is not None

    r = client.post("/perfil/email/confirmar", json={"codigo": _errado(codigo)}, headers=h)
    assert (r.status_code, r.json()["detail"]) == (400, INVALIDO)
    db.expire_all()
    assert db.scalar(select(CodigoEmail.tentativas)) == 1

    assert client.post("/perfil/email/confirmar", json={"codigo": codigo}, headers=h).status_code == 200
    usuario = _usuario(db, "novo@example.com")
    assert usuario.email_verificado is True
    assert client.post("/perfil/email/confirmar", json={"codigo": codigo}, headers=h).status_code == 401


def test_confirmar_troca_confere_unicidade_de_novo(client, db, enviados):
    usuario = fab.criar_admin(db)
    db.execute(update(User).where(User.id == usuario.id).values(email_verificado=True))
    db.commit()
    h = fab.headers(usuario)
    client.put("/perfil/email", json={"email": "disputado@example.com", **SENHA_ATUAL}, headers=h)
    fab.criar_aluno(db, email="disputado@example.com")
    r = client.post("/perfil/email/confirmar", json={"codigo": enviados[0][1]}, headers=h)
    assert (r.status_code, r.json()["detail"]) == (400, "E-mail já cadastrado")


def test_codigo_de_cadastro_nao_confirma_troca(client, db, enviados):
    client.post("/cadastro", json=CADASTRO)
    usuario = _usuario(db, CADASTRO["email"])
    r = client.post("/perfil/email/confirmar", json={"codigo": enviados[0][1]}, headers=fab.headers(usuario))
    assert r.status_code == 400


# ---------- gestão ----------

def test_aprovar_exige_email_confirmado(client, db, enviados):
    admin = fab.headers(fab.criar_admin(db))
    client.post("/cadastro", json=CADASTRO)
    aluno_id = db.scalar(select(Aluno.id))

    assert client.get(f"/gestao/alunos/{aluno_id}", headers=admin).json()["email_verificado"] is False
    assert client.get("/gestao/alunos", headers=admin).json()["itens"][0]["email_verificado"] is False
    r = client.post(f"/gestao/alunos/{aluno_id}/aprovar", headers=admin)
    assert (r.status_code, r.json()["detail"]) == (409, "O aluno ainda não confirmou o e-mail")

    _verificar(client, enviados[0][1])
    r = client.post(f"/gestao/alunos/{aluno_id}/aprovar", headers=admin)
    assert r.status_code == 200 and r.json()["email_verificado"] is True
    assert _login(client).status_code == 200


def test_corrigir_email_do_aluno(client, db, enviados):
    admin = fab.headers(fab.criar_admin(db))
    client.post("/cadastro", json=CADASTRO)
    codigo = enviados[0][1]
    aluno_id = db.scalar(select(Aluno.id))
    url = f"/gestao/alunos/{aluno_id}/email"

    sem_permissao, _ = fab.criar_recepcao(db, ["aprovar_aluno"])
    assert client.put(url, json={"email": "x@example.com"}, headers=fab.headers(sem_permissao)).status_code == 403
    assert client.put(url, json={"email": "admin@gestao.com"}, headers=admin).status_code == 400

    r = client.put(url, json={"email": "Certo@Example.com"}, headers=admin)
    assert r.status_code == 200 and r.json()["email"] == "certo@example.com"
    auditoria = client.get("/admin/auditoria", params={"entidade": "aluno"}, headers=admin).json()
    assert auditoria["itens"][0]["acao"] == "aluno.corrigir_email"
    assert _verificar(client, codigo, email="certo@example.com").json()["detail"] == INVALIDO

    db.execute(update(User).where(User.email == "certo@example.com").values(email_verificado=True))
    db.commit()
    r = client.put(url, json={"email": "outro@example.com"}, headers=admin)
    assert (r.status_code, r.json()["detail"]) == (409, "O e-mail já foi confirmado pelo aluno")


def test_conta_criada_pela_equipe_confirma_no_primeiro_acesso(client, db, enviados):
    admin = fab.headers(fab.criar_admin(db))
    r = client.post("/gestao/alunos", json=CADASTRO, headers=admin)
    assert r.status_code == 200 and r.json()["email_verificado"] is False
    client.post("/admin/professores", headers=admin,
                json={"email": "Prof@Example.com", "senha": "senha123", "nome": "P", "telefone": "1"})
    client.post("/admin/recepcionistas", headers=admin,
                json={"email": "rec@example.com", "senha": "senha123", "nome": "R", "telefone": "1"})
    assert enviados == []

    for email, status in ((CADASTRO["email"], None), ("prof@example.com", None), ("rec@example.com", None)):
        assert _login(client, email).json()["detail"] == "E-mail não verificado"
        assert _reenviar(client, email).status_code == 200
        r = _verificar(client, enviados[-1][1], email=email)
        assert r.status_code == 200
        assert r.json()["status_cadastro"] == ("aprovado" if email == CADASTRO["email"] else status)
        assert _login(client, email).status_code == 200


def test_email_de_equipe_trocado_pelo_admin_perde_a_confirmacao(client, db, enviados):
    admin = fab.headers(fab.criar_admin(db))
    usuario, professor = fab.criar_professor(db, email="prof@example.com")
    db.execute(update(User).where(User.id == usuario.id).values(email_verificado=True, google_sub="s"))
    db.commit()
    dados = {"email": "PROF@example.com", "nome": "P", "telefone": "1"}
    assert client.put(f"/admin/professores/{professor.id}", json=dados, headers=admin).status_code == 200
    assert _usuario(db, "prof@example.com").email_verificado is True

    client.put(f"/admin/professores/{professor.id}", json={**dados, "email": "p2@example.com"}, headers=admin)
    trocado = _usuario(db, "p2@example.com")
    assert trocado.email_verificado is False and trocado.google_sub is None


def test_criar_admin_nasce_confirmado(db, enviados):
    from app.scripts.criar_admin import criar_admin

    assert criar_admin(db, "Chefe@Example.com", "senha123").email_verificado is True
    with pytest.raises(ValueError):
        criar_admin(db, "chefe@example.com", "senha123")


# ---------- Google ----------

def _par_de_chaves():
    chave = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    privada = chave.private_bytes(
        serialization.Encoding.PEM, serialization.PrivateFormat.PKCS8, serialization.NoEncryption()
    )
    publica = chave.public_key().public_bytes(
        serialization.Encoding.PEM, serialization.PublicFormat.SubjectPublicKeyInfo
    )
    return privada, publica


PRIVADA, PUBLICA = _par_de_chaves()
PRIVADA_FALSA, _ = _par_de_chaves()


@pytest.fixture
def google(monkeypatch):
    """Validação real do google-auth com uma chave local no lugar das chaves do Google."""
    monkeypatch.setattr(config, "GOOGLE_CLIENT_IDS", ["outro-cliente", AUDIENCIA])
    monkeypatch.setattr(google_id_token, "_fetch_certs", lambda request, url: {"k1": PUBLICA})

    def _token(chave=PRIVADA, **claims):
        agora = int(__import__("time").time())
        base = {
            "iss": "https://accounts.google.com", "aud": AUDIENCIA, "sub": "sub-1",
            "email": "pessoa@gmail.com", "email_verified": True, "name": "Pessoa Google",
            "iat": agora, "exp": agora + 600,
        }
        base.update(claims)
        base = {k: v for k, v in base.items() if v is not None}
        return google_jwt.encode(crypt.RSASigner.from_string(chave, "k1"), base).decode()

    return _token


def _entrar(client, token, **extras):
    return client.post("/login/google", json={"id_token": token, **extras})


def test_google_indisponivel_sem_client_id(client):
    r = _entrar(client, "qualquer")
    assert (r.status_code, r.json()["detail"]) == (503, "Login com Google indisponível")


@pytest.mark.parametrize("claims", [
    {"aud": "aplicativo-de-outra-pessoa"}, {"iss": "https://malicioso.example"}, {"exp": 1, "iat": 0},
    {"email_verified": False}, {"email_verified": None}, {"sub": None}, {"email": None}, {"chave": PRIVADA_FALSA},
])
def test_google_token_invalido(client, db, google, claims):
    r = _entrar(client, google(**claims), **EXTRAS)
    assert (r.status_code, r.json()["detail"]) == (401, "Não foi possível validar a conta Google")
    assert db.scalars(select(User)).all() == []


def test_google_lixo_e_falha_de_rede(client, google, monkeypatch):
    assert _entrar(client, "nao-e-um-token").status_code == 401

    def _sem_rede(*a):
        raise TransportError("sem rede")

    monkeypatch.setattr(google_id_token, "_fetch_certs", _sem_rede)
    assert _entrar(client, google()).status_code == 503


def test_google_conta_nova(client, db, google, enviados):
    r = _entrar(client, google(email="Pessoa@Gmail.com"))
    assert r.json() == {"status": "cadastro_incompleto", "nome": "Pessoa Google", "email": "pessoa@gmail.com"}
    assert db.scalars(select(User)).all() == []

    r = _entrar(client, google(), nome="Nome Escolhido", **EXTRAS)
    assert r.json() == {"status": "cadastro_pendente"}
    usuario = _usuario(db, "pessoa@gmail.com")
    assert usuario.email_verificado is True and usuario.google_sub == "sub-1"
    assert db.scalar(select(Aluno.nome)) == "Nome Escolhido"
    assert enviados == []

    r = _entrar(client, google())
    assert (r.status_code, r.json()["detail"]) == (403, "Cadastro aguardando aprovação da recepção")

    db.execute(update(Aluno).values(status_cadastro="aprovado"))
    db.commit()
    r = _entrar(client, google(email="mudou@gmail.com"))  # reconhecido pelo sub
    assert r.status_code == 200 and r.json()["status"] == "ok"
    assert r.json()["token_type"] == "bearer" and r.json()["access_token"]
    assert "fitflow_sessao" in r.headers["set-cookie"]


def test_google_vincula_conta_confirmada_sem_mexer_na_senha(client, db, google):
    aluno = fab.criar_aluno(db, email="pessoa@gmail.com")
    db.execute(update(User).where(User.id == aluno.user_id).values(email="Pessoa@Gmail.com", email_verificado=True))
    db.commit()
    assert _entrar(client, google()).json()["status"] == "ok"
    db.expire_all()
    assert db.get(User, aluno.user_id).google_sub == "sub-1"
    assert _login(client, "pessoa@gmail.com").status_code == 200


def test_google_em_conta_nao_confirmada_invalida_a_senha_e_os_codigos(client, db, google, enviados):
    aluno = fab.criar_aluno(db, email="pessoa@gmail.com")
    assert _reenviar(client, "pessoa@gmail.com").status_code == 200
    assert _entrar(client, google()).json()["status"] == "ok"
    usuario = _usuario(db, "pessoa@gmail.com")
    assert usuario.email_verificado is True and usuario.google_sub == "sub-1"
    assert _login(client, "pessoa@gmail.com").status_code == 401
    assert db.scalar(select(CodigoEmail.usado_em)) is not None
    assert aluno.user_id == usuario.id


def test_google_autocadastro_pendente_nao_confirmado_e_tratado_como_novo(client, db, google, enviados):
    client.post("/cadastro", json={**CADASTRO, "email": "pessoa@gmail.com"})
    r = _entrar(client, google())
    assert r.json()["status"] == "cadastro_incompleto"
    assert _usuario(db, "pessoa@gmail.com").google_sub is None
    assert _login(client, "pessoa@gmail.com").status_code == 403  # nada gravado

    assert _entrar(client, google(), **EXTRAS).json() == {"status": "cadastro_pendente"}
    db.expire_all()
    aluno = db.scalar(select(Aluno))
    assert (aluno.nome, aluno.telefone, str(aluno.data_nascimento)) == ("Pessoa Google", "11988880000", "1999-01-02")
    assert _login(client, "pessoa@gmail.com").status_code == 401
    assert _verificar(client, enviados[0][1], email="pessoa@gmail.com").status_code == 400


def test_google_email_nao_autoritativo(client, db, google):
    fab.criar_aluno(db, email="pessoa@empresa.com")
    r = _entrar(client, google(email="pessoa@empresa.com"))
    assert (r.status_code, r.json()["detail"]) == (409, "Entre com e-mail e senha")
    assert _usuario(db, "pessoa@empresa.com").google_sub is None
    assert _login(client, "pessoa@empresa.com").status_code == 200

    db.execute(update(User).values(email_verificado=True))
    db.commit()
    assert _entrar(client, google(email="pessoa@empresa.com", hd="empresa.com")).json()["status"] == "ok"


def test_google_conta_ligada_a_outro_sub(client, db, google):
    aluno = fab.criar_aluno(db, email="pessoa@gmail.com")
    db.execute(update(User).where(User.id == aluno.user_id).values(google_sub="outro", email_verificado=True))
    db.commit()
    r = _entrar(client, google())
    assert (r.status_code, r.json()["detail"]) == (409, "Entre com e-mail e senha")


@pytest.mark.parametrize("ativo, status, detalhe", [
    (False, "aprovado", "Conta desativada"),
    (False, "pendente", "Conta desativada"),
    (True, "recusado", "Cadastro não aprovado. Procure a recepção"),
])
def test_google_conta_bloqueada_nao_e_alterada(client, db, google, ativo, status, detalhe):
    aluno = fab.criar_aluno(db, email="pessoa@gmail.com", ativo=ativo, status=status)
    r = _entrar(client, google(), **EXTRAS)
    assert (r.status_code, r.json()["detail"]) == (403, detalhe)
    db.expire_all()
    assert db.get(User, aluno.user_id).google_sub is None
    assert db.get(User, aluno.user_id).email_verificado is False


def _equipe(db, tipo):
    if tipo == "admin":
        return fab.criar_admin(db, "pessoa@gmail.com")
    if tipo == "professor":
        return fab.criar_professor(db, email="pessoa@gmail.com")[0]
    return fab.criar_recepcao(db, [], email="pessoa@gmail.com")[0]


@pytest.mark.parametrize("tipo", ["admin", "professor", "recepcao"])
@pytest.mark.parametrize("verificado", [True, False])
@pytest.mark.parametrize("sub", [None, "sub-1"], ids=["por-email", "por-sub"])
def test_google_nunca_entra_nem_vincula_a_equipe(client, db, google, tipo, verificado, sub):
    usuario_id = _equipe(db, tipo).id
    db.execute(update(User).where(User.id == usuario_id).values(email_verificado=verificado, google_sub=sub))
    db.commit()
    senha = db.scalar(select(User.senha).where(User.id == usuario_id))

    r = _entrar(client, google(hd="gmail.com"), **EXTRAS)

    assert (r.status_code, r.json()["detail"]) == (409, "Entre com e-mail e senha")
    assert "set-cookie" not in r.headers
    db.expire_all()
    usuario = db.get(User, usuario_id)
    assert (usuario.senha, usuario.google_sub, usuario.email_verificado) == (senha, sub, verificado)


def test_google_colisao_de_email_concorrente_vira_409(client, db, google, monkeypatch):
    from app.services import google as servico

    fab.criar_aluno(db, email="pessoa@gmail.com")
    # a conta foi criada por outra requisição depois da consulta
    monkeypatch.setattr(servico, "buscar_por_email", lambda *a: None)
    r = _entrar(client, google(), **EXTRAS)
    assert (r.status_code, r.json()["detail"]) == (409, "Entre com e-mail e senha")
    db.expire_all()
    assert len(db.scalars(select(User)).all()) == 1


def test_google_colisao_de_sub_concorrente_vira_409(client, db, google, monkeypatch):
    from app.services import google as servico

    aluno = fab.criar_aluno(db, email="pessoa@gmail.com")
    outro = fab.criar_aluno(db, nome="Outro", email="outro@gmail.com")
    ids = aluno.user_id, outro.user_id
    original = servico.buscar_por_email

    def _com_concorrente(sessao, email):
        # outra requisição liga o mesmo sub entre a consulta e o commit
        db.execute(update(User).where(User.id == ids[1]).values(google_sub="sub-1"))
        db.commit()
        return original(sessao, email)

    monkeypatch.setattr(servico, "buscar_por_email", _com_concorrente)
    r = _entrar(client, google())
    assert (r.status_code, r.json()["detail"]) == (409, "Entre com e-mail e senha")
    db.expire_all()
    assert db.get(User, ids[0]).google_sub is None


# ---------- migração ----------

def test_migracao_marca_equipe_como_confirmada_e_aluno_nao():
    arquivo = Path(__file__).resolve().parent.parent / "alembic" / "versions" / \
        "d9e0f1a2b3c4_email_verificado_e_login_google.py"
    spec = importlib.util.spec_from_file_location("migracao_login", arquivo)
    migracao = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(migracao)

    engine = create_engine("sqlite://")

    def _rodar(funcao):
        with engine.begin() as conexao:
            with Operations.context(MigrationContext.configure(conexao)):
                funcao()

    with engine.begin() as c:
        c.execute(text("CREATE TABLE users (id INTEGER PRIMARY KEY, email VARCHAR(150), tipo VARCHAR(50))"))
        c.execute(text(
            "INSERT INTO users VALUES (1,'a','aluno'),(2,'p','professor'),(3,'d','admin'),(4,'r','recepcao')"
        ))
    _rodar(migracao.upgrade)
    with engine.connect() as c:
        linhas = c.execute(text("SELECT tipo, email_verificado FROM users ORDER BY id")).all()
    assert [(t, bool(v)) for t, v in linhas] == [("aluno", False), ("professor", True), ("admin", True), ("recepcao", True)]
    assert "codigos_email" in inspect(engine).get_table_names()

    _rodar(migracao.downgrade)
    assert "codigos_email" not in inspect(engine).get_table_names()
    assert {c["name"] for c in inspect(engine).get_columns("users")} == {"id", "email", "tipo"}


# ---------- sessão, senha e troca de e-mail (adendo de segurança) ----------

def _bearer(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


def _token(client, email, senha="senha123") -> str:
    return _login(client, email, senha).json()["access_token"]


def _perfil(client, token) -> int:
    client.cookies.clear()
    return client.get("/perfil", headers=_bearer(token)).status_code


def test_token_antigo_cai_apos_troca_de_senha(client, db):
    fab.criar_admin(db, "a@example.com")
    antigo, outro = _token(client, "a@example.com"), _token(client, "a@example.com")
    r = client.put("/perfil/senha", json={"senha_atual": "senha123", "nova_senha": "nova-senha-1"},
                   headers=_bearer(antigo))
    assert r.status_code == 200 and r.json()["token_type"] == "bearer"
    assert "fitflow_sessao" in r.headers["set-cookie"]
    client.cookies.clear()
    r401 = client.get("/perfil", headers=_bearer(outro))
    assert (r401.status_code, r401.json()["detail"]) == (401, "Token inválido ou expirado")
    assert _perfil(client, antigo) == 401
    assert _perfil(client, r.json()["access_token"]) == 200


def test_token_sem_versao_continua_valendo(client, db):
    from jose import jwt as jose_jwt

    usuario = fab.criar_admin(db)
    token = jose_jwt.encode(
        {"sub": str(usuario.id), "exp": agora_naive() + timedelta(days=1)}, "chave-de-teste", algorithm="HS256"
    )
    assert _perfil(client, token) == 200


def test_desativar_e_reativar_nao_ressuscita_o_token(client, db):
    admin = fab.headers(fab.criar_admin(db))
    aluno = fab.criar_aluno(db, email="al@example.com")
    usuario, professor = fab.criar_professor(db, email="pr@example.com")
    casos = [("al@example.com", f"/admin/alunos/{aluno.id}/status"),
             ("pr@example.com", f"/admin/professores/{professor.id}/status")]
    for email, url in casos:
        antigo = _token(client, email)
        assert client.put(url, json={"ativo": False}, headers=admin).status_code == 200
        assert client.put(url, json={"ativo": True}, headers=admin).status_code == 200
        assert _perfil(client, antigo) == 401
        assert _perfil(client, _token(client, email)) == 200


def test_email_trocado_pela_equipe_derruba_sessoes(client, db):
    admin = fab.headers(fab.criar_admin(db))
    _, professor = fab.criar_professor(db, email="pr@example.com")
    antigo = _token(client, "pr@example.com")
    dados = {"email": "pr2@example.com", "nome": "P", "telefone": "1"}
    client.put(f"/admin/professores/{professor.id}", json=dados, headers=admin)
    assert _perfil(client, antigo) == 401


def test_vinculo_com_google_derruba_sessao_de_quem_criou_a_conta(client, db, google):
    fab.criar_aluno(db, email="pessoa@gmail.com")
    antigo = _token(client, "pessoa@gmail.com")  # verificação desligada ao criar a sessão
    r = _entrar(client, google())
    assert r.status_code == 200
    assert _perfil(client, antigo) == 401
    assert _perfil(client, r.json()["access_token"]) == 200


@pytest.mark.parametrize("ligada", [True, False])
def test_troca_de_email_exige_a_senha_atual(client, db, monkeypatch, enviados, ligada):
    monkeypatch.setattr(config, "EMAIL_VERIFICACAO", ligada)
    aluno = fab.criar_aluno(db, email="al@example.com")
    db.execute(update(User).where(User.id == aluno.user_id).values(email_verificado=True))
    db.commit()
    h = fab.headers(aluno.user)

    assert client.put("/perfil/email", json={"email": "ladrao@gmail.com"}, headers=h).status_code == 422
    r = client.put("/perfil/email", json={"email": "ladrao@gmail.com", "senha_atual": "chute"}, headers=h)
    assert (r.status_code, r.json()["detail"]) == (400, "Senha atual incorreta")
    assert enviados == [] and _usuario(db, "al@example.com") is not None


@pytest.mark.parametrize("ligada", [True, False])
def test_conta_google_nao_troca_de_email(client, db, monkeypatch, enviados, ligada):
    monkeypatch.setattr(config, "EMAIL_VERIFICACAO", ligada)
    aluno = fab.criar_aluno(db, email="al@gmail.com")
    db.execute(update(User).where(User.id == aluno.user_id).values(email_verificado=True, google_sub="s"))
    db.commit()
    h = fab.headers(aluno.user)
    assert client.get("/perfil", headers=h).json()["google_vinculado"] is True

    for r in (client.put("/perfil/email", json={"email": "x@gmail.com", **SENHA_ATUAL}, headers=h),
              client.post("/perfil/email/confirmar", json={"codigo": "000000"}, headers=h)):
        assert r.status_code == 409
        assert r.json()["detail"] == "Sua conta entra pelo Google. O e-mail não pode ser alterado aqui"
    assert enviados == []


def test_troca_de_senha_cancela_codigo_pendente(client, db, enviados):
    aluno = fab.criar_aluno(db, email="al@example.com")
    db.execute(update(User).where(User.id == aluno.user_id).values(email_verificado=True))
    db.commit()
    h = fab.headers(aluno.user)
    client.put("/perfil/email", json={"email": "x@example.com", **SENHA_ATUAL}, headers=h)
    r = client.put("/perfil/senha", json={"senha_atual": "senha123", "nova_senha": "nova-senha-1"}, headers=h)
    r = client.post("/perfil/email/confirmar", json={"codigo": enviados[0][1]},
                    headers=_bearer(r.json()["access_token"]))
    assert (r.status_code, r.json()["detail"]) == (400, INVALIDO)


@pytest.mark.parametrize("uso", ["ficha", "sessao", "historico", "avaliacao"])
def test_recepcao_nao_corrige_email_de_aluno_com_historico(client, db, enviados, uso):
    from app.core.tempo import hoje
    from app.models import AvaliacaoFisica, Exercicio, Ficha, HistoricoExecucao, ItemFicha, SessaoTreino, Treino

    admin = fab.headers(fab.criar_admin(db))
    recepcao, _ = fab.criar_recepcao(db, ["editar_aluno"])
    _, professor = fab.criar_professor(db)
    aluno = fab.criar_aluno(db, email="al@example.com")
    if uso == "avaliacao":
        db.add(AvaliacaoFisica(aluno_id=aluno.id, professor_id=professor.id, data_avaliacao=hoje(),
                               peso=70, altura=1.7))
    else:
        ficha = Ficha(aluno_id=aluno.id, professor_id=professor.id, nome="F", data_criacao=hoje())
        db.add(ficha)
        db.flush()
        if uso != "ficha":
            # sessão e histórico apontam para a ficha de outro aluno, para provar a checagem de cada um
            ficha.aluno_id = fab.criar_aluno(db, nome="Dono da ficha", email="dono@example.com").id
            treino = Treino(ficha_id=ficha.id, nome="T", dia_semana=None, ordem=1)
            exercicio = Exercicio(nome="E", descricao="d", grupo_muscular="g")
            db.add_all([treino, exercicio])
            db.flush()
        if uso == "sessao":
            db.add(SessaoTreino(aluno_id=aluno.id, treino_id=treino.id, iniciada_em=agora_naive()))
        if uso == "historico":
            item = ItemFicha(ficha_id=ficha.id, treino_id=treino.id, exercicio_id=exercicio.id,
                             series=1, repeticoes=1, carga=1, descanso=1, ordem=1)
            db.add(item)
            db.flush()
            db.add(HistoricoExecucao(aluno_id=aluno.id, item_ficha_id=item.id, data_execucao=agora_naive(),
                                     series_realizadas=1, repeticoes_realizadas=1, carga_utilizada=1))
    db.commit()
    url = f"/gestao/alunos/{aluno.id}/email"

    r = client.put(url, json={"email": "recepcao@gmail.com"}, headers=fab.headers(recepcao))
    assert (r.status_code, r.json()["detail"]) == (403, "Só o administrador pode corrigir o e-mail de aluno com histórico")
    assert _usuario(db, "al@example.com") is not None
    assert client.put(url, json={"email": "certo@example.com"}, headers=admin).status_code == 200


def test_recepcao_corrige_email_de_aluno_sem_uso(client, db, enviados):
    recepcao, _ = fab.criar_recepcao(db, ["editar_aluno"])
    aluno = fab.criar_aluno(db, email="al@example.com")
    r = client.put(f"/gestao/alunos/{aluno.id}/email", json={"email": "certo@example.com"},
                   headers=fab.headers(recepcao))
    assert r.status_code == 200


@pytest.mark.parametrize("senha", ["curta12", "á" * 37, "x" * 73])
def test_senha_nova_fora_da_regra_422(client, db, senha):
    admin_user = fab.criar_admin(db)
    admin = fab.headers(admin_user)
    pessoa = {"email": "n@example.com", "senha": senha, "nome": "N", "telefone": "1", "data_nascimento": "2000-01-01"}
    for url, h in (("/cadastro", {}), ("/gestao/alunos", admin), ("/admin/professores", admin),
                   ("/admin/recepcionistas", admin)):
        assert client.post(url, json=pessoa, headers=h).status_code == 422, url
    r = client.put("/perfil/senha", json={"senha_atual": "senha123", "nova_senha": senha}, headers=admin)
    assert r.status_code == 422

    from app.scripts.criar_admin import criar_admin

    with pytest.raises(ValueError):
        criar_admin(db, "outro@example.com", senha)


def test_limites_da_senha_e_login_com_senha_enorme(client, db):
    for n, senha in enumerate(("12345678", "x" * 72, "á" * 36)):
        email = f"ok{n}@example.com"
        assert client.post("/cadastro", json={**CADASTRO, "email": email, "senha": senha}).status_code == 200
    r = _login(client, "ok0@example.com", "x" * 200)
    assert (r.status_code, r.json()["detail"]) == (401, "E-mail ou senha inválidos")
    assert _verificar(client, "000000", "ok0@example.com", "x" * 200).status_code == 400
    assert _reenviar(client, "ok0@example.com", "x" * 200).status_code == 200


def test_senha_antiga_curta_continua_entrando(client, db):
    from app.core.seguranca import criar_hash

    fab.criar_admin(db, "a@example.com")
    db.execute(update(User).values(senha=criar_hash("abc")))
    db.commit()
    assert _login(client, "a@example.com", "abc").status_code == 200


def _trocar_senha_no_intervalo(monkeypatch, db, user_id):
    """Outra requisição troca a senha entre a conferência e a trava."""
    from app.core.seguranca import criar_hash
    from app.services import verificacao_email as servico

    original = servico._travar_usuario

    def _travar(sessao, uid):
        db.execute(update(User).where(User.id == user_id).values(senha=criar_hash("de-outra-pessoa")))
        db.commit()
        original(sessao, uid)

    monkeypatch.setattr(servico, "_travar_usuario", _travar)


def test_senha_trocada_durante_a_verificacao(client, db, enviados, monkeypatch):
    client.post("/cadastro", json=CADASTRO)
    user_id = _usuario(db, CADASTRO["email"]).id
    _trocar_senha_no_intervalo(monkeypatch, db, user_id)
    r = _verificar(client, enviados[0][1])
    assert (r.status_code, r.json()["detail"]) == (400, INVALIDO)
    assert _usuario(db, CADASTRO["email"]).email_verificado is False


def test_senha_trocada_durante_o_recadastro(client, db, enviados, monkeypatch):
    client.post("/cadastro", json=CADASTRO)
    user_id = _usuario(db, CADASTRO["email"]).id
    _envelhecer(db, seconds=61)
    _trocar_senha_no_intervalo(monkeypatch, db, user_id)
    r = client.post("/cadastro", json={**CADASTRO, "nome": "Intruso"})
    assert (r.status_code, r.json()["detail"]) == (400, INVALIDO)
    assert db.scalar(select(Aluno.nome)) == CADASTRO["nome"] and len(enviados) == 1


# ---------- demonstração ----------

@pytest.mark.parametrize("url, local", [
    ("sqlite://", True), ("postgresql://u:s@localhost:5432/x", True), ("postgresql://u:s@127.0.0.1/x", True),
    ("postgresql://u:s@ep-abc.neon.tech/x?sslmode=require", False), ("postgresql://u:s@/x?host=db.remoto.com", False),
])
def test_criar_demo_so_em_banco_local(monkeypatch, url, local):
    from app.scripts import criar_demo

    assert criar_demo.banco_local(url) is local
    if not local:
        monkeypatch.setattr(criar_demo, "DATABASE_URL", url)
        monkeypatch.setattr(criar_demo, "SessionLocal", lambda: pytest.fail("não deveria abrir o banco"))
        assert criar_demo.main() == 1
