# FitFlow

[![CI](https://github.com/gelane-dev/FitFlow/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/gelane-dev/FitFlow/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/gelane-dev/FitFlow)](https://github.com/gelane-dev/FitFlow/releases/latest)

Sistema de gestão de academia: aplicativo (Android, iOS e web) para treinos, alunos, matrículas, pagamentos e controle de entrada, com uma API REST.

O projeto conecta um backend em **Python/FastAPI** a um aplicativo desenvolvido com **React Native e Expo**. O foco é construir fluxos reais de gerenciamento de treinos, com autenticação, permissões por perfil e persistência em banco de dados relacional.

## Em produção

| Parte | Onde | Acesso |
|---|---|---|
| App Android | APK gerado no Expo EAS | [Baixar APK](https://github.com/gelane-dev/FitFlow/releases/latest/download/fitflow.apk) |
| API | Render | [Documentação Swagger](https://fitflow-api-h0zc.onrender.com/docs) |
| Banco de dados | PostgreSQL no Neon | acesso privado |

> A hospedagem é gratuita: depois de um tempo sem uso, o primeiro acesso pode levar cerca de 1 minuto.

O deploy da API e a atualização do app são automáticos a cada push na `main`. O passo a passo está em [`docs/Deploy.md`](docs/Deploy.md).

## Telas

**Aluno (celular)**

| Login | Treino de hoje | Ficha de treinos | Evolução de carga |
|---|---|---|---|
| ![Tela de login](docs/imagens/login.png) | ![Início do aluno com o treino de hoje](docs/imagens/aluno-inicio.png) | ![Treinos da ficha por dia da semana](docs/imagens/aluno-treinos.png) | ![Gráfico de evolução de carga do supino](docs/imagens/aluno-evolucao.png) |

**Administração e recepção (tela larga)**

![Painel do administrador](docs/imagens/admin-painel.png)

![Financeiro com recebido, a receber e em atraso](docs/imagens/admin-financeiro.png)

![Controle de entrada com aluno bloqueado e os motivos](docs/imagens/recepcao-entrada.png)

Capturas do mesmo aplicativo no navegador, com dados fictícios.

## Visão geral

O FitFlow está sendo desenvolvido como uma aplicação para apoiar a rotina de professores e alunos de academia. O backend fornece as operações de negócio e o aplicativo mobile consome a API para apresentar e gerenciar os dados.

### O que já está implementado

#### Backend e API
- Cadastro de alunos e autenticação por e-mail e senha.
- Emissão e validação de tokens JWT.
- Hash e verificação de senhas.
- Confirmação de e-mail por código de 6 dígitos e login com Google para alunos.
- Perfis de aluno, professor e administrador, com verificações de acesso nas rotas protegidas.
- Consulta e atualização de informações de perfil.
- Criação de professores por rota administrativa protegida.
- Cadastro, consulta, edição e remoção de exercícios.
- Listagem de exercícios com paginação, busca por nome e filtro por grupo muscular.
- Upload e gerenciamento de imagens e vídeos de exercícios com Cloudinary.
- Criação e gerenciamento de fichas de treino vinculadas a alunos e professores.
- Organização de treinos por ficha, dia da semana e ordem.
- Inclusão e gerenciamento dos exercícios de cada treino, com séries, repetições, carga e descanso.
- Registro de execução de exercícios pelo aluno, incluindo carga utilizada, séries, repetições, data e observações.
- Consulta ao histórico de execução do aluno.
- Vigência de fichas (`data_inicio`/`data_fim`), edição de ficha, treino e item e reordenação atômica dos itens.
- Sessões de treino: execução série a série, finalização com esforço percebido (1–10) e comentário.
- Evolução de carga e volume por exercício, visível ao aluno e ao professor vinculado a ele.
- Avaliação física (peso, altura, IMC, gordura, massa muscular) criada e editada pelo professor autor.
- Visão do professor sobre os alunos (fichas, sessões, evolução, avaliações).
- Foto de perfil no Cloudinary, CORS e fuso horário configuráveis, comando para criar o admin inicial.
- Gestão da academia: papéis `admin`, `recepcao`, `professor` e `aluno`, com permissões da recepção ajustáveis pelo admin e professor restrito aos alunos vinculados.
- Cadastro de aluno com aprovação pela recepção, planos, matrículas (situação vigente/vencendo/vencida calculada), pagamentos com estorno e comprovante, e controle de entrada com liberação manual.
- Painéis do admin, da recepção e do professor; financeiro; configuração da academia; auditoria de todas as operações de gestão.
- Fichas com rascunho, publicação em versões numeradas e duplicação.
- Sessão web por cookie `HttpOnly` com proteção CSRF; no celular, token no SecureStore.
- Migrações do banco de dados com Alembic.

#### Aplicativo mobile
- Fluxo de login com tratamento de erros e estado de carregamento.
- Fluxo de cadastro de conta.
- Navegação com Expo Router.
- Contexto e hooks para autenticação e comunicação com a API.
- Biblioteca de exercícios com paginação.
- Visualização de detalhes e edição de exercícios.
- Fluxos para criação de exercícios.
- Listagem, criação, visualização e remoção de fichas de treino.
- Componentes reutilizáveis para botões, campos de entrada e cartões.
- Sessão persistente (Expo SecureStore), navegação separada por perfil (professor, aluno, admin) e retorno ao login quando o token expira.
- Telas do professor: alunos, detalhe do aluno, edição de ficha/treino/item, avaliações e evolução.
- Telas do aluno: home com ficha vigente e treino de hoje, execução do treino com cronômetro de descanso, histórico, evolução (gráficos simples), avaliações e lembrete diário local.
- Perfil: dados, e-mail, senha e foto.
- Áreas do admin (alunos, equipe, planos, matrículas, financeiro, configurações, auditoria) e da recepção (entrada, alunos, pagamentos), com barra lateral e tabelas em telas largas.
- Montador de fichas do professor na web (rascunho, publicar, versões).

> O projeto continua em evolução. A disponibilidade de cada fluxo depende da integração atual com a API e deve ser validada no ambiente local.

## Tecnologias

| Área | Tecnologias |
|---|---|
| Backend | Python, FastAPI |
| Persistência | PostgreSQL, SQLAlchemy |
| Migrações | Alembic |
| Validação de dados | Pydantic |
| Autenticação | JWT, pwdlib |
| Mídia | Cloudinary |
| Mobile | React Native, Expo, TypeScript |
| Navegação mobile | Expo Router |
| Comunicação HTTP | Axios |
| Armazenamento seguro mobile | Expo SecureStore |
| Notificações | Expo Notifications (lembrete local) |
| Testes | pytest, jest-expo + Testing Library, Playwright (E2E) |
| Qualidade | ESLint, GitHub Actions |
| Ferramentas | Git, GitHub |

As versões das dependências estão declaradas em `backend/requirements.txt` e `frontend/package.json`.

## Organização do repositório

```text
FitFlow/
├── backend/
│   ├── app/
│   │   ├── core/          # Segurança e dependências comuns
│   │   ├── enums/         # Enumerações do domínio
│   │   ├── models/        # Modelos SQLAlchemy
│   │   ├── routers/       # Endpoints da API
│   │   ├── schemas/       # Schemas Pydantic
│   │   ├── services/      # Integrações e regras reutilizadas
│   │   ├── scripts/       # criar_admin, criar_demo (só local)
│   │   └── ...            # Banco de dados e configuração
│   ├── alembic/           # Migrações do banco
│   ├── tests/             # Testes (pytest)
│   ├── alembic.ini
│   ├── requirements.txt
│   └── requirements-dev.txt
├── frontend/
│   ├── src/
│   │   ├── app/           # Telas e rotas mobile
│   │   ├── components/    # Componentes reutilizáveis
│   │   ├── contexts/      # Contextos da aplicação
│   │   ├── hooks/         # Hooks de domínio e integração
│   │   ├── utils/         # Lógica pura testável
│   │   └── ...            # Serviços, tipos e storage
│   └── package.json
├── e2e/                   # Testes ponta a ponta (Playwright)
├── docs/                  # Documentação técnica (arquitetura, API, banco, decisões, deploy)
├── .github/workflows/     # CI
├── render.yaml            # Deploy da API no Render
└── README.md
```

## Como executar localmente

### Pré-requisitos

- Python 3.13.
- PostgreSQL em execução.
- Node.js 20 ou superior e npm (o CI usa Node 24).
- Expo Go ou um emulador Android/iOS para executar o aplicativo.

### 1. Clonar o projeto

```bash
git clone https://github.com/gelane-dev/FitFlow.git
cd FitFlow
```

### 2. Configurar o backend

Entre na pasta do backend e crie/ative um ambiente virtual:

```bash
cd backend
```

**Windows PowerShell:**

```powershell
python -m venv venv
.\venv\Scripts\Activate.ps1
```

**Linux/macOS:**

```bash
python3 -m venv venv
source venv/bin/activate
```

Instale as dependências (`requirements-dev.txt` traz pytest e httpx, necessários para os testes):

```bash
pip install -r requirements.txt -r requirements-dev.txt
```

Crie o arquivo `backend/.env` a partir do modelo e preencha os valores:

```bash
cp .env.exemplo .env     # PowerShell: Copy-Item .env.exemplo .env
```

`DATABASE_URL` (PostgreSQL) e `SECRET_KEY` são **obrigatórias**: sem elas a API e o Alembic recusam iniciar com uma mensagem clara. As três variáveis `CLOUDINARY_*` são necessárias apenas para enviar imagens e vídeos de exercícios e fotos de perfil (os testes não precisam delas).

> Não envie arquivos `.env`, senhas, tokens ou credenciais para o repositório.

Variáveis opcionais: `SQL_ECHO` (padrão `false`), `JWT_EXPIRA_MINUTOS` (padrão 30), `CORS_ORIGINS` (vazio ou `*` libera tudo sem credenciais; lista separada por vírgula restringe), `APP_TIMEZONE` (padrão `America/Sao_Paulo`), `COOKIE_SECURE` (padrão `false`; `true` em HTTPS) e `COOKIE_SAMESITE` (`lax`, `strict` ou `none`).

### 3. Aplicar as migrações

Crie um banco PostgreSQL vazio (por exemplo `createdb fitflow`) e aponte `DATABASE_URL` para ele. Dentro de `backend/`:

```bash
alembic upgrade head
```

Para criar o admin inicial (dentro de `backend/`, depois das migrações; o admin cria professores pela API, `POST /admin/professores`):

```bash
python -m app.scripts.criar_admin --email admin@exemplo.com
```

Sem `--senha`, a senha é pedida no terminal. O comando recusa e-mails já cadastrados.

#### Dados de demonstração (só desenvolvimento local)

Para ver o app com conteúdo num banco local, rode dentro de `backend/`:

```bash
python -m app.scripts.criar_demo
```

O script usa o `DATABASE_URL` do `.env`, é **idempotente** (pode rodar várias vezes) e **nunca apaga dados**. Cria o professor `prof.demo@fitflow.com` e o aluno `aluno.demo@fitflow.com` (senha dos dois: `Demo@1234`), 8 exercícios, uma ficha vigente com 4 treinos (um deles cai no dia de hoje), 8 sessões finalizadas nas últimas 3 semanas com evolução de carga e 2 avaliações físicas. **Não use em produção**: o deploy não cria dados fictícios (ver [`docs/Deploy.md`](docs/Deploy.md)).

### 4. Iniciar a API

O ponto de entrada atual da aplicação FastAPI está em `backend/app/main.py` (execute dentro de `backend/`):

```bash
uvicorn app.main:app --reload
```

A API estará disponível localmente em `http://localhost:8000`. A documentação interativa fica em:

- Swagger UI: http://localhost:8000/docs
- ReDoc: http://localhost:8000/redoc

### 5. Iniciar o aplicativo mobile

Em outro terminal:

```bash
cd frontend
npm install
npx expo start
```

Informe a URL da API em `frontend/.env` (o app não tem valor padrão; sem ela, as chamadas falham):

```bash
EXPO_PUBLIC_API_URL=http://localhost:8000
```

Para testar em um celular físico, use o endereço IP local do computador (por exemplo `http://192.168.0.10:8000`) em vez de `localhost`; os dois dispositivos precisam estar na mesma rede e o firewall deve permitir a conexão. Se restringir `CORS_ORIGINS`, inclua a origem usada na web. Reinicie o `expo start` (com `--clear`) depois de mudar o `.env`. Lembretes de treino usam notificações locais e só funcionam no aparelho, não no navegador.

## Testes e CI

Backend (dentro de `backend/`, com o venv ativo):

```bash
pip install -r requirements.txt -r requirements-dev.txt
pytest -q                      # SQLite em memória, sem Postgres nem Cloudinary
```

Para rodar a suíte inteira contra PostgreSQL, suba um banco descartável e defina `TEST_POSTGRES_URL`:

```bash
docker run -d --name fitflow-pg-teste -e POSTGRES_PASSWORD=teste -e POSTGRES_DB=fitflow_teste -p 15432:5432 postgres:16
export TEST_POSTGRES_URL=postgresql+psycopg2://postgres:teste@localhost:15432/fitflow_teste   # PowerShell: $env:TEST_POSTGRES_URL="..."
pytest -q -rs
docker rm -f fitflow-pg-teste
```

Com a variável definida, as tabelas são criadas com `create_all` e esvaziadas com `TRUNCATE ... RESTART IDENTITY CASCADE` a cada teste. `tests/test_migracoes.py` só executa com `TEST_POSTGRES_URL` (senão é pulado): ele **zera o schema `public`** do banco apontado e roda `upgrade head → downgrade base → upgrade head` e `alembic check`. Use sempre um banco descartável.

Frontend (dentro de `frontend/`):

```bash
npm run typecheck
npm run lint       # 0 erros; 33 avisos conhecidos
npm test           # 962 testes (jest-expo); `npm run test:ci` no CI
```

E2E no navegador (Playwright sobre o build web; usa `backend/venv` e `frontend/node_modules`, então faça as etapas 2 e 5 antes):

```bash
cd e2e
npm install
npx playwright install chromium   # primeira vez
npm test                          # leva alguns minutos; ver e2e/README.md
```

O CI (`.github/workflows/ci.yml`, em todo `push` e `pull_request`) tem três jobs: **backend** (Python 3.13, `pytest` em SQLite), **backend-postgres** (serviço `postgres:16`, `pytest` completo e o teste de migrações) e **frontend** (Node 24, `npm ci`, typecheck, lint e jest). O E2E fica fora do CI (ADR-027).

## Deploy e APK

API no Render e PostgreSQL no Neon (planos gratuitos, `render.yaml` na raiz) e APK Android pelo EAS Build (`frontend/eas.json`) ou build local. Passo a passo, criação do admin inicial e limitações em [`docs/Deploy.md`](docs/Deploy.md).

## Segurança e acesso

O backend utiliza JWT para autenticação, hash de senhas e dependências de autorização para restringir operações conforme o perfil. Algumas operações de gerenciamento são exclusivas de professores ou administradores, enquanto o registro do histórico é restrito ao aluno autenticado.

Em produção, a API roda em HTTPS e os segredos ficam nas variáveis de ambiente do Render, fora do repositório. No celular, o token fica no SecureStore; na web, em cookie `HttpOnly` com proteção CSRF.

## Próximos passos

O desenvolvimento segue em evolução. Entre as áreas que podem receber melhorias estão:

- Validar os fluxos no APK em dispositivo físico.
- Resolver os avisos de lint conhecidos do frontend, o que inclui religar a regra `react-hooks/set-state-in-effect`.
- Funcionalidades deixadas de fora de propósito: gateway de pagamento, push notifications, refresh token, várias academias.

## Objetivo técnico

O FitFlow é um projeto prático para desenvolver uma aplicação full stack com separação entre API e cliente mobile. Ele reúne conceitos de modelagem relacional, autenticação, autorização, validação de dados, operações CRUD, integração com serviços externos e consumo de API em React Native.

## Licença

Consulte o arquivo [LICENSE](LICENSE) para os termos de uso e distribuição.

---

Desenvolvido por [Leonardo Gelane](https://github.com/gelane-dev).
