# Deploy: API na nuvem + APK Android

Decisão: [ADR-039 Deploy: Render + Neon e APK](Decisions.md#adr-039-deploy-render--neon-e-apk)

Tudo no plano gratuito: API no **Render**, PostgreSQL no **Neon**, mídia no **Cloudinary** (opcional) e
o APK gerado pelo **EAS Build** (nuvem da Expo) ou localmente. O deploy sobe a API com o banco
**vazio**: nenhum dado fictício é criado. O único usuário inicial é o admin (passo 3).

## 1. Banco (Neon), uma vez

1. Crie a conta em https://neon.tech e um projeto (região `US East`, perto do Render `virginia`).
2. Copie a **connection string** (`postgresql://usuario:senha@host/neondb?sslmode=require`).

## 2. API (Render), uma vez

1. Faça push do repositório para o GitHub (o `render.yaml` está na raiz).
2. Em https://dashboard.render.com → **New → Blueprint** → escolha o repositório.
3. O Render define a URL do serviço (a atual é `https://fitflow-api-h0zc.onrender.com`). Ao criar outro
   serviço, copie a URL mostrada no painel para o `frontend/eas.json`.
4. Preencha `DATABASE_URL` com a string do Neon. `SECRET_KEY` é gerada pelo Render.
   `CLOUDINARY_*` são opcionais: sem elas o upload de imagem/vídeo de exercício e de foto falha; o resto funciona.
5. A cada deploy o serviço roda `alembic upgrade head` e sobe o `uvicorn`.
6. Teste: abra `https://fitflow-api-h0zc.onrender.com/docs`.

Variáveis definidas no `render.yaml`: `APP_TIMEZONE=America/Sao_Paulo`, `JWT_EXPIRA_MINUTOS=720`,
`CORS_ORIGINS=*` (o APK usa `Bearer`; se publicar o app web, troque pela origem exata),
`COOKIE_SECURE=true`, `COOKIE_SAMESITE=lax`.

## 3. Admin inicial, uma vez (localmente)

O plano grátis do Render não tem terminal, então o admin é criado localmente, apontando para o Neon.
Dentro de `backend/`, com o venv ativo:

```powershell
$env:DATABASE_URL = "postgresql://usuario:senha@host/neondb?sslmode=require"
$env:SECRET_KEY = "qualquer-valor"   # só para o script carregar a configuração
python -m app.scripts.criar_admin --email seu-email@exemplo.com   # pede a senha sem eco (8 caracteres ou mais)
Remove-Item Env:DATABASE_URL, Env:SECRET_KEY
```

Depois, no app: o admin cria professores e recepcionistas, os planos e a configuração da academia.
Alunos se cadastram pelo app (ficam pendentes até a recepção aprovar) ou são cadastrados pela recepção.

> `python -m app.scripts.criar_demo` cria dados fictícios e existe **só para desenvolvimento local**.
> Não rode no banco de produção.

## 4. E-mail e login com Google (antes de publicar)

**Faça os passos 4.1 a 4.3 antes do push** da versão com confirmação de e-mail. Sem as chaves, cadastro e
confirmação respondem "Não foi possível enviar o e-mail". Alunos já cadastrados passam a confirmar o e-mail no
próximo acesso, e isso só funciona no app 1.2.0 ou mais novo: gere o APK novo (passo 5) e avise os alunos.

### 4.1 Brevo (envia os códigos)

1. Crie uma conta gratuita em https://www.brevo.com e confirme o seu e-mail.
2. No menu da conta, abra **Senders, domains & dedicated IPs → Senders → Add a sender**. Informe o nome
   (`FitFlow`) e um e-mail seu. A Brevo manda uma confirmação para esse endereço: confirme.
   Esse é o valor de `EMAIL_REMETENTE`.
3. Abra **SMTP & API → API Keys → Generate a new API key**. Copie a chave na hora (ela não aparece de novo).
   Esse é o valor de `BREVO_API_KEY`. Use uma **API key**, não a senha de SMTP.
4. Em **Security → Authorised IPs**, deixe o bloqueio de IPs desconhecidos desativado para as chaves de API
   (o Render não tem IP fixo).

Remetente de endereço gratuito (Gmail, Outlook) pode cair no spam; um domínio próprio autenticado na Brevo
melhora a entrega.

### 4.2 Google Cloud (botão "Entrar com Google")

Opcional: sem isso o botão não aparece e o resto funciona. O login com Google é só para **alunos**; admin,
professores e recepção entram com e-mail e senha.

1. Entre em https://console.cloud.google.com e crie um projeto (`FitFlow`).
2. Abra **APIs e serviços → Tela de consentimento OAuth** (no painel novo: **Google Auth Platform**).
   Preencha nome do app, e-mail de suporte e e-mail de contato; público **Externo**. No fim, em
   **Público-alvo**, clique em **Publicar app** (em modo de teste só entram os e-mails listados).
3. **Clientes → Criar cliente → Aplicativo da Web**. Nome: `FitFlow Web`. Em **Origens JavaScript autorizadas**,
   coloque o endereço do app web, se houver (ex.: `http://localhost:8081` para testar). Copie o
   **ID do cliente** (termina em `.apps.googleusercontent.com`). É o único valor que você vai colar.
4. Descubra a impressão digital (SHA-1) da chave que assina o APK. Se ainda não fez nenhum build, faça o
   passo 5 uma vez antes, para a chave existir.

   ```powershell
   cd frontend
   npx eas-cli@latest credentials      # Android → perfil apk → copie "SHA1 Fingerprint"
   ```

5. **Clientes → Criar cliente → Android**. Nome do pacote: `com.fitflow.app`; SHA-1: o do passo 4.
   Não precisa copiar o ID desse cliente. APK gerado localmente (opção B) tem outra chave: crie outro cliente
   Android com o SHA-1 dele.

### 4.3 Onde colar cada valor

No Render: serviço `fitflow-api` → **Environment** → adicione e salve. Em serviço que já existe, o Render não
pergunta pelas variáveis novas do `render.yaml`: precisa incluir à mão.

| Variável no Render | Valor |
|---|---|
| `EMAIL_VERIFICACAO` | `true` |
| `BREVO_API_KEY` | a chave do 4.1 |
| `EMAIL_REMETENTE` | o e-mail confirmado no 4.1 |
| `EMAIL_REMETENTE_NOME` | `FitFlow` |
| `GOOGLE_CLIENT_IDS` | o ID do cliente **Web** do 4.2 |

No app, **antes de gerar o APK 1.2.0**: em `frontend/eas.json`, dentro de `build.apk.env`, adicione a linha
`EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` com o **mesmo ID do cliente Web** (o EAS rejeita variável vazia, por isso a
linha não vem no arquivo). Não esqueça a vírgula no fim da linha anterior:

```json
"env": {
  "EXPO_PUBLIC_API_URL": "https://fitflow-api-h0zc.onrender.com",
  "EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID": "SEU-ID.apps.googleusercontent.com"
}
```

Faça o commit dessa mudança: as atualizações pela internet leem o mesmo bloco. Para desenvolvimento, coloque a
mesma linha (`EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID=...`) em `frontend/.env`. O ID não é segredo. A chave da Brevo
nunca vai para o repositório nem para o app.

Depois de publicar, teste: cadastre um aluno com um e-mail seu, confirme o código e entre.

## 5. APK

O endereço da API fica em `frontend/eas.json` e é gravado no APK durante o build. Ao gerar um APK novo,
aumente `expo.version` e `android.versionCode` em `frontend/app.json`.

### Opção A: EAS Build (nuvem da Expo, grátis, recomendado)

Não precisa de Android SDK nem JDK. Precisa de uma conta gratuita em https://expo.dev (o plano grátis
tem uma cota mensal de builds e fila mais lenta). O perfil `apk` do `frontend/eas.json` gera um `.apk`
instalável com `EXPO_PUBLIC_API_URL=https://fitflow-api-h0zc.onrender.com` (ajuste se a URL for outra).

```powershell
cd frontend
npx eas-cli@latest login                              # conta do expo.dev
npx eas-cli@latest init                               # só na 1ª vez: grava o projectId no app.json
npx eas-cli@latest build -p android --profile apk     # aceite gerar a keystore quando perguntar
```

No fim o terminal mostra um link e um QR code: abra no celular e baixe o `.apk`.

### Opção B: build local (sem conta, mais trabalhoso)

Pré-requisitos: Android SDK (`%LOCALAPPDATA%\Android\Sdk`) e **JDK 17** (o JDK 25 do Android Studio
quebra o CMake do build nativo com "A restricted method in java.lang.System has been called").
O build usa bastante RAM: feche Docker, navegador e emulador antes.

```powershell
cd frontend
$env:EXPO_PUBLIC_API_URL = "https://fitflow-api-h0zc.onrender.com"
npx expo prebuild --platform android --no-install   # gera frontend/android (ignorado no git)
git checkout -- package.json                         # o prebuild troca os scripts android/ios

# Copie para um caminho curto sem espaços, ex.: C:\build (o CMake falha com caminhos longos ou com espaços).
# Não use `subst`: o codegen mistura os dois caminhos e falha ("different roots").
robocopy . C:\build\frontend /E /MT:16 /XD android\build android\app\build android\.gradle .expo

$env:JAVA_HOME = "C:\caminho\do\jdk-17"
$env:NODE_ENV = "production"
cd C:\build\frontend\android
.\gradlew.bat assembleRelease
```

Saída: `C:\build\frontend\android\app\build\outputs\apk\release\app-release.apk`. Para um APK menor,
limite `reactNativeArchitectures=armeabi-v7a,arm64-v8a` em `android/gradle.properties`. O APK local
é assinado com a chave de debug: serve para instalar direto, não para a Play Store.

## 6. Instalar no celular

Envie o `.apk` (link do EAS, WhatsApp, Drive, cabo USB) → abra no Android → permita "instalar apps
desconhecidos" para o app usado. Com cabo: `adb install -r app-release.apk`.

## 7. Atualizar o que já está publicado

- **Backend:** push na `main` → o Render publica sozinho.
- **Telas e código do app:** push na `main` → o workflow `app-update.yml` testa e publica pelo EAS Update.
  O aparelho baixa ao abrir o app e aplica na abertura seguinte.
- **Mudança nativa** (biblioteca nativa, permissão, ícone, splash, plugin ou SDK do Expo): aumente
  `expo.version` e `android.versionCode`, gere um APK novo e instale por cima. Sem mudar `expo.version`,
  os APKs antigos receberiam código incompatível.

Configuração única: crie um token em expo.dev (**Account settings → Access tokens**) e salve no GitHub em
**Settings → Secrets and variables → Actions** com o nome `EXPO_TOKEN`. Sem ele, a publicação é pulada com aviso.

## Limitações do plano grátis

- O Render **hiberna após 15 min** sem uso: a primeira requisição depois disso leva ~1 min.
  Antes de usar, abra `/docs` e espere carregar.
- Disco efêmero: arquivos gravados em `uploads/` somem a cada deploy. Configure o Cloudinary.
- Neon grátis: armazenamento limitado e o banco suspende quando ocioso (acorda sozinho em segundos);
  o engine usa `pool_pre_ping` para descartar conexões encerradas.
