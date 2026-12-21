---
tags: [fitflow, testes]
atualizado: 2026-11-10
---

# Testes

Relacionados: [[Decisions#ADR-004 Testes de backend com SQLite em memória]]

## Estratégia

| Nível | Ferramenta | Onde | Contagem atual |
|---|---|---|---|
| Backend em SQLite | pytest + `TestClient` + SQLite em memória (`StaticPool`, `PRAGMA foreign_keys=ON`) | `backend/tests/` | 570 testes + 1 pulado |
| Backend em PostgreSQL | pytest com `TEST_POSTGRES_URL` (nome do banco com "test" — `banco_seguro.py`); inclui `test_migracoes` (upgrade → downgrade base → upgrade + `alembic check`) | `backend/tests/` | 571 testes |
| Frontend unidade/hooks/services | jest-expo + Testing Library (`npm test`) | `frontend/src/**/__tests__/` | 924 testes em 70 suítes |
| Lint frontend | ESLint via `expo lint` (`npm run lint`) | `frontend/` | 0 erros, 31 avisos conhecidos |
| Typecheck frontend | `tsc --noEmit` (`npm run typecheck`) | `frontend/` | sem erros |
| E2E no navegador | Playwright (Chromium) sobre API real em SQLite temporário + build web | `e2e/` | 14 cenários (E2E-01 a E2E-14) |

Princípios:
- Banco limpo por teste (`create_all`/`drop_all`), `get_db` sobrescrito, Cloudinary substituído por stub (sem rede).
- **Ids divergentes**: a fixture `ids_divergentes` cria usuários extras para que `users.id ≠ professores.id/alunos.id` e impede que ids de usuário sejam confundidos com ids de perfil.
- Todo endpoint novo ou corrigido ganha teste.

Limitações atuais: o `alembic upgrade head` não roda em SQLite (o E2E cai no `create_all`); o E2E fica fora do CI; não há teste automatizado em dispositivo físico.

## Como rodar

```bash
cd backend
pip install -r requirements.txt -r requirements-dev.txt
pytest -q

cd ../frontend
npm install
npm run typecheck
npm run lint
npm test

cd ../e2e
npm install
npx playwright install chromium   # só na primeira vez
npm test
```

Contagens esperadas: `pytest -q` → 570 passed + 1 skipped (sem `TEST_POSTGRES_URL`; 571 em PostgreSQL); `npm test` → 70 suítes, 924 testes; `npm run lint` → 0 erros, 31 avisos; `npm test` em `e2e/` → 14 cenários.

### Verificação completa e E2E

Roteiro antes de considerar uma mudança concluída:

1. `cd backend && pytest -q` (SQLite) e, quando houver mudança de model ou migração, o mesmo com `TEST_POSTGRES_URL` (abaixo), incluindo `alembic check`.
2. `cd frontend && npm run typecheck && npm run lint && npm test`.
3. `cd e2e && npm test` (14 cenários sobre o build web; leva alguns minutos). O `globalSetup` cria banco SQLite temporário, sobe a API com `CORS_ORIGINS` igual à origem do app web (o cookie `fitflow_sessao` exige origem explícita), cria admin, professor, uma recepcionista com `liberar_acesso_manual` e o plano mensal, gera o build web, serve tudo em portas livres e o teardown encerra só os processos que criou. Pré-requisitos: `npm install` em `frontend/`, venv do backend em `backend/venv` e `npx playwright install chromium` (uma vez). Relatório HTML em `%TEMP%/fitflow-e2e-resultados/relatorio-html`. Variáveis opcionais (`E2E_SAIDA`, `E2E_API_PORT`, `E2E_WEB_PORT`, `E2E_WEB_DIR`) em `e2e/README.md`.
4. Para a gestão: dados de demonstração com `python -m app.scripts.criar_demo` (só em banco local; idempotente; senha `Demo@1234`) e `python -m app.scripts.criar_admin --email ...`.

PostgreSQL (banco descartável; o nome precisa conter `test`):

```bash
docker run -d --name fitflow-qa-pg -e POSTGRES_PASSWORD=qa -e POSTGRES_DB=fitflow_test -p 15432:5432 postgres:16
cd backend
TEST_POSTGRES_URL=postgresql://postgres:qa@localhost:15432/fitflow_test venv/Scripts/python -m pytest -q
docker rm -f fitflow-qa-pg
```

## Arquivos de teste

### Backend (`backend/tests/`)

| Arquivo | Cobre |
|---|---|
| `conftest.py` | engine SQLite, FK ligada, fixtures de admin/professor/aluno com token, `ids_divergentes`, stub do Cloudinary |
| `test_auth.py` | cadastro, login, e-mail duplicado, senha errada, `/perfil` com/sem token, 403 por perfil, usuário removido → 401, perfil sem linha → 403, admin cria professor |
| `test_exercicios.py` | CRUD, paginação/busca, exclusão lógica, upload com stub |
| `test_fichas.py` | ficha → treino → item, conflitos 409, 403 de professor não dono, exclusões lógicas, histórico e progresso |
| `test_ids_perfil.py` | posse por id de perfil com ids divergentes; ordem e filtros de `GET /ficha/{id}` e `/treino/hoje` |
| `test_config.py` | `SQL_ECHO` padrão false, `RuntimeError` sem `DATABASE_URL`/`SECRET_KEY` (subprocesso), alembic sem `SECRET_KEY` |
| `test_fase2_backend.py` | `/perfil` e `/cadastro` com `tipo`/`foto`, `JWT_EXPIRA_MINUTOS`, token expirado/inválido → 401, `GET /exercicios` sem token, CORS, `criar_admin` (função, `main`, aviso de `--senha`), foto de perfil (Cloudinary, legada local, falha ao apagar), fuso `APP_TIMEZONE` em `treino/hoje` e `data_criacao` |
| `test_migracoes.py` | cadeia com uma única head; com `TEST_POSTGRES_URL`: upgrade head → downgrade base → upgrade head + `alembic check`. Em SQLite o teste de Postgres fica *skipped* (`ALTER ADD CONSTRAINT`) |
| `test_avaliacoes.py` | avaliação física: criar/listar/editar/excluir, autoria do professor, IMC, validações, visão do aluno |
| `test_sessoes.py` | sessões de treino: abrir (idempotente), execuções em lote, finalizar (esforço/comentário), 404/409, posse |
| `test_evolucao.py` | evolução de carga por exercício (aluno e professor), 404 sem registros |
| `test_vigencia.py` | `data_inicio`/`data_fim`/`vigente` da ficha, validação 400, ordenação das fichas do aluno |
| `test_visao_professor.py` | professor consulta aluno, histórico e sessões do aluno |
| `test_correcoes_revisao.py` | regressões de correções anteriores |
| `test_banco_seguro.py` + `banco_seguro.py` | trava que impede a suíte de rodar em banco cujo nome não contém `test` |
| `test_fluxo_fases_3_5.py` | fluxo ponta a ponta de sessão, evolução e avaliação |
| `test_fluxo_completo.py` | admin → professor → aluno → exercício/ficha/treino/item → aluno lê, registra e consulta progresso → exclusão do treino; sanidade da FK |
| `test_gestao_base.py` | autenticação por cookie (CSRF com `X-FitFlow-Client`, `POST /logout`), contas desativadas (401), cadastro pendente/aprovado/recusado, permissões, escopo do professor, configuração e auditoria |
| `test_gestao_permissoes.py` | `exigir_papeis` e `exigir_permissao` por rota: admin passa sempre, recepção só com a permissão, professor/aluno → 403 |
| `test_gestao_alunos.py` | `/gestao/alunos` (cadastro, edição, aprovação, listagem filtrada e paginada) e `/admin/alunos/{id}/...` (status, professor, restrição) |
| `test_gestao_equipe.py` | professores, recepcionistas, planos (admin) e auditoria: listagem com totais, detalhe, status, permissões, transferência de alunos |
| `test_gestao_matriculas.py` | matrículas: matricular, renovar, alterar plano, cancelar, listagem e pagamentos gerados |
| `test_gestao_pagamentos.py` | registrar, avulso, estorno, inadimplência, comprovante, validações |
| `test_gestao_acessos.py` | controle de entrada: `avaliar_acesso` (todos os motivos), verificar, registrar, forçar liberação, listagem |
| `test_gestao_paineis.py` | dashboards do admin e da recepção e financeiro, com números conferidos contra dados criados no teste |
| `test_perfil_recepcao.py` | `GET`/`PUT /perfil/recepcao` |
| `test_professor_web.py` | rascunho/publicação/versões e duplicação de fichas, admin em fichas, treino sem dia, observação do item, exercícios, circunferências, dashboard e frequência |
| `test_correcoes_ga05.py` | regressões da gestão (escopo do professor, ADR-038, CPF, concorrência) |
| `test_migracao_gestao.py` | migração `b7c8d9e0f1a2` aplicada sobre o schema anterior em SQLite |
| `test_ficha_completa.py` | `PUT /ficha/{id}/completa`: ficha inteira numa única transação |
| `test_td23_td45.py` | índices únicos parciais de ordem e lock na escrita da sessão |
| `test_migracao_ordem_unica.py` | migração `c8d9e0f1a2b3` em SQLite sobre tabelas mínimas |
| `test_contagens.py` | totais (`total_treinos`, `total_itens`) e número de consultas |
| `test_fuso_serializacao.py` | datetimes da API com o offset de `APP_TIMEZONE` |
| `test_criar_demo.py` | script de dados de demonstração |
| `gestao_fabrica.py` | funções auxiliares de criação de dados (não é um arquivo de teste) |

### Frontend (jest — `frontend/src/**/__tests__/`)

| Arquivo | Cobre |
|---|---|
| `hooks/__tests__/useCronometro.test.ts`, `useSessaoExecucao.test.ts` | cronômetro de descanso; hook da sessão de execução |
| `services/__tests__/api.test.ts`, `services.test.ts` | interceptor 401/sessão expirada; chamadas HTTP dos services |
| `utils/__tests__/` `alerta`, `avaliacaoForm`, `avaliacoes`, `busca`, `cronometro`, `datas`, `erroApi`, `evolucao`, `lembretes`, `ordem`, `params`, `sessao`, `vigencia` (`.test.ts`) | lógica pura de utilidades (13 arquivos) |

Os testes também cobrem, além dos listados: contextos (`AuthContext`, cookie na web), `storage/secureStorage`, hooks da gestão (`useAdmin*`, `useGestao*`, `useRecepcao*`, `useProfessor*`, `useMontadorFicha`), componentes de `components/ui` (inclusive `TabelaDados`, `Modal`, `Paginacao`, `GraficoBarras`/`GraficoLinha`), `components/gestao`, `components/professor` e utils novos (`moeda`, `situacao`, `rotas`, `paginacao`, `montadorFicha`, `horarios`, `painelAdmin`...).

Total atual: 70 suítes, 924 testes (`npm test`; `npm run test:ci` em CI).

### E2E (Playwright — `e2e/`)

| Arquivo | Cobre |
|---|---|
| `tests/fluxos.spec.ts` | E2E-01 a E2E-14: cadastro pendente → aprovação pela recepção → login, professor cria exercícios+ficha+treino+itens, aluno executa treino e vê histórico, avaliação física, guarda de rota, sessão por cookie/cookie inválido, perfil, novo exercício na lista sem recarregar, reordenação de itens, evolução, entrada liberada/bloqueada/liberação manual na recepção, montador de fichas (rascunho invisível, publicar visível), painel do admin |
| `global-setup.ts` + `scripts/preparar.js`, `scripts/criar_schema.py` | banco SQLite temporário, API, admin/professor, build web e servidor estático; teardown apaga tudo |
