# Guia de instalação — Horta Conecta

Há dois jeitos de usar o app:

- **[Opção A](#opção-a-rodar-pelo-código-fonte):** rodar o código do repositório e abrir no
  celular com o Expo Go. É o caminho para avaliar ou desenvolver.
- **[Opção B](#opção-b-instalar-o-apk):** instalar o APK gerado pela equipe, sem precisar do código.

As duas usam o mesmo banco no Supabase, mantido pela equipe.

## Opção A: rodar pelo código-fonte

### 1. Pré-requisitos

| Ferramenta | Versão | Onde obter |
| --- | --- | --- |
| Git | qualquer versão recente | <https://git-scm.com/downloads> |
| Node.js (com npm) | 22.13 ou superior; o CI usa o 24 | <https://nodejs.org> (versão LTS) |
| Expo Go no celular Android | compatível com o **SDK 58** | Google Play, "Expo Go" |
| Editor (opcional) | — | Visual Studio Code |

Confira no terminal:

```sh
git --version
node --version   # v22.13.0 ou maior
npm --version
```

Não é preciso instalar o Expo CLI globalmente: o projeto usa a versão do `node_modules` via `npm`.
O Android Studio só é necessário para usar um emulador.

### 2. Clonar e instalar as dependências

```sh
git clone https://github.com/matheusheinen/app_hortaconecta.git
cd app_hortaconecta
npm ci
```

`npm ci` instala exatamente as versões do `package-lock.json` e ativa o hook de Git que impede push
direto na `main`. Leva alguns minutos na primeira vez.

> **Windows (PowerShell):** se aparecer erro de "execução de scripts desabilitada" ao rodar `npm`,
> use `npm.cmd` no lugar de `npm` em todos os comandos (por exemplo, `npm.cmd ci`).

### 3. Configurar o acesso ao Supabase (`.env`)

Copie o modelo:

```sh
cp .env.example .env              # macOS e Linux
Copy-Item .env.example .env       # Windows (PowerShell)
```

Abra o `.env` e preencha:

| Variável | Valor |
| --- | --- |
| `EXPO_PUBLIC_SUPABASE_URL` | URL do projeto Supabase (`https://<id>.supabase.co`) |
| `EXPO_PUBLIC_SUPABASE_KEY` | Chave **publicável** (publishable/anon) do projeto |
| `EXPO_PUBLIC_PUSH_REMOTO` | Deixe `false` no Expo Go (push com o app fechado exige development build) |

**De onde vêm os valores:** o `.env` não é versionado. A equipe envia a URL e a chave publicável
junto com a entrega do projeto; quem não as recebeu pode pedir a um dos integrantes (ver
[README](../README.md#equipe)). Use só a chave publicável: a chave `service_role` nunca vai no app.

Sem essas variáveis o app fecha ao abrir com a mensagem
"Faltam EXPO_PUBLIC_SUPABASE_URL e EXPO_PUBLIC_SUPABASE_KEY".

### 4. Iniciar o app

Escolha o comando conforme a rede:

| Situação | Comando |
| --- | --- |
| Celular e computador no mesmo Wi-Fi | `npm run start:lan` |
| Redes diferentes ou Wi-Fi que isola os aparelhos (Windows x64) | `npm run start:cloudflare` |
| Redes diferentes (qualquer sistema) | `npm run start:tunnel` |
| Navegador ou emulador no próprio computador | `npm run start:local` |

O terminal mostra um QR Code. No Android, abra o **Expo Go** e toque em "Scan QR code".

- Se o terminal disser "Using development build", pressione **s** para trocar para o Expo Go antes
  de ler o QR Code (ou rode `npm run start:lan -- --go`).
- No modo `start:local`, pressione **a** para abrir no emulador Android ou **w** para abrir no
  navegador.
- Mantenha o terminal aberto enquanto usa o app; **Ctrl+C** encerra.

O `start:cloudflare` baixa e confere o `cloudflared` oficial na primeira execução e funciona só no
Windows x64; o `start:tunnel` usa o Ngrok integrado ao Expo, que às vezes falha por limite da conta
compartilhada. Detalhes em [EXECUTAR_APP.md](EXECUTAR_APP.md).

### 5. Primeiro acesso

- **Sem cadastro:** na tela inicial, toque em **"Entrar como convidado"** para ver tarefas, metas e
  os textos do Diário (somente leitura).
- **Como voluntário:** toque em **"Não tem conta? Criar conta"** e informe nome, e-mail e senha
  (mínimo de 8 caracteres). Para se candidatar a uma tarefa, complete o perfil (CPF, data de
  nascimento, profissão, endereço, habilidades e disponibilidade). Para testar, use dados fictícios,
  com um CPF de teste válido.
- **Como gestão da ONG:** as telas de gestão aparecem só para contas com perfil de ONG. Peça à equipe
  uma conta de gestão de demonstração.

### 6. Verificar o projeto (opcional)

```sh
npm run typecheck   # tipos
npm run lint        # ESLint + Prettier
npm test            # 371 testes, cerca de 40 s; não precisa de .env nem de internet
```

Os mesmos passos rodam no GitHub Actions em todo pull request.

## Opção B: instalar o APK

A equipe gera o APK pelo EAS Build (perfil `preview`) e o distribui pela conta de distribuição
limitada do Android Developer Console. O app não está na Google Play (decisão de 10/12/2026, por
causa do custo da conta).

1. Peça à equipe o convite de instalação e abra o link no celular Android (Android 8.0 ou superior).
2. Se o Android pedir, permita a instalação de apps dessa origem.
3. Abra o **Horta Conecta** e entre como convidado, crie uma conta ou use a conta de demonstração.

O APK já vem com a URL e a chave publicável embutidas; não há `.env` a configurar. Como a equipe gera
o APK: [EXECUTAR_APP.md](EXECUTAR_APP.md#apk-para-distribuição-perfil-preview).

## Problemas comuns

| Sintoma | O que fazer |
| --- | --- |
| App fecha com "Faltam EXPO_PUBLIC_SUPABASE_URL…" | Conferir o `.env` (passo 3) e reiniciar o Expo. |
| "Failed to fetch" no login ou carregamento de ~30 s | Projeto Supabase pausado ou URL errada; avisar a equipe. |
| Celular não abre o QR Code no mesmo Wi-Fi | A rede isola os aparelhos: usar `start:cloudflare` ou `start:tunnel`. |
| `EADDRINUSE ... 8081` | Já há um Expo aberto: encerrá-lo ou usar `npm run start:lan -- --port 8083`. |
| Mudança no `.env` não aparece | Reiniciar com `npm run start:lan -- --clear`. |
| Expo Go diz que o projeto é incompatível | Atualizar o Expo Go para a versão que suporta o SDK 58. |

Mais casos, inclusive do EAS Build, em [EXECUTAR_APP.md](EXECUTAR_APP.md#problemas-comuns).
