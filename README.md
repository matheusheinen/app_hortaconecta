<p align="center">
  <img src="assets/icon.png" alt="Ícone do Horta Conecta" width="96" />
</p>

<h1 align="center">Horta Conecta</h1>

<p align="center">
  Voluntariado, apadrinhamento e transparência para a Horta Comunitária Guaporé (Guaporé/RS).
</p>

<p align="center">
  <a href="https://github.com/matheusheinen/app_hortaconecta/actions/workflows/ci.yml"><img src="https://github.com/matheusheinen/app_hortaconecta/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
  <img src="https://img.shields.io/badge/Expo-SDK%2058-000020?logo=expo" alt="Expo SDK 58" />
  <img src="https://img.shields.io/badge/React%20Native-0.88-61DAFB?logo=react" alt="React Native 0.88" />
  <img src="https://img.shields.io/badge/TypeScript-6.0-3178C6?logo=typescript&logoColor=white" alt="TypeScript 6.0" />
  <img src="https://img.shields.io/badge/Supabase-PostgreSQL-3ECF8E?logo=supabase&logoColor=white" alt="Supabase" />
  <img src="https://img.shields.io/badge/testes-371-brightgreen" alt="371 testes" />
  <a href="LICENSE"><img src="https://img.shields.io/badge/licen%C3%A7a-MIT-blue" alt="Licença MIT" /></a>
</p>

---

O Horta Conecta é um aplicativo Android, feito com React Native e Expo, para o **Centro Ocupacional
Bruno José Campos – Horta Comunitária**. A instituição atende cerca de 100 crianças e adolescentes em
Guaporé/RS e depende de voluntários e doações da comunidade. O app trata três problemas que ela
enfrenta:

| Problema | O que o app oferece |
| --- | --- |
| Falta de um canal para reunir e organizar voluntários | **Banco de talentos**: o voluntário cadastra habilidades e horários, se candidata a tarefas e tem a presença confirmada por QR Code, com histórico de horas. |
| Dificuldade de comunicar necessidades e receber doações | **Mural de apadrinhamento**: metas em dinheiro (PIX estático, copia e cola) ou em materiais, com comprovante opcional, conferência pela gestão e progresso atualizado sozinho. |
| Pouca visibilidade do trabalho realizado | **Diário de transparência**: fotos e relatos das atividades, com proteção de imagens de crianças e adolescentes. |

Projeto de extensão da disciplina **Laboratório de Programação para Dispositivos Móveis** (UNIVATES,
Engenharia de Software, 2026/2), orientado pelo prof. Juliano Dertzbacher.

## Sumário

- [Guia de instalação](#guia-de-instalação)
- [Funcionalidades](#funcionalidades)
- [Tecnologias](#tecnologias)
- [Arquitetura](#arquitetura)
- [Permissões de acesso](#permissões-de-acesso)
- [Estrutura do repositório](#estrutura-do-repositório)
- [Documentação](#documentação)
- [Equipe](#equipe)
- [Licença](#licença)

## Guia de instalação

Há dois jeitos de usar o app:

- **[Opção A](#opção-a-rodar-pelo-código-fonte):** rodar o código do repositório e abrir no
  celular com o Expo Go. É o caminho para avaliar ou desenvolver.
- **[Opção B](#opção-b-instalar-o-apk):** instalar o APK gerado pela equipe, sem precisar do código.

As duas usam o mesmo banco no Supabase, mantido pela equipe.

### Opção A: rodar pelo código-fonte

#### 1. Pré-requisitos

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

#### 2. Clonar e instalar as dependências

```sh
git clone https://github.com/matheusheinen/app_hortaconecta.git
cd app_hortaconecta
npm ci
```

`npm ci` instala exatamente as versões do `package-lock.json` e ativa o hook de Git que impede push
direto na `main`. Leva alguns minutos na primeira vez.

> **Windows (PowerShell):** se aparecer erro de "execução de scripts desabilitada" ao rodar `npm`,
> use `npm.cmd` no lugar de `npm` em todos os comandos (por exemplo, `npm.cmd ci`).

#### 3. Configurar o acesso ao Supabase (`.env`)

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
junto com a entrega do projeto; quem não as recebeu pode pedir a um dos integrantes (ver [Equipe](#equipe)). Use só a chave publicável: a chave `service_role` nunca vai no app.

Sem essas variáveis o app fecha ao abrir com a mensagem
"Faltam EXPO_PUBLIC_SUPABASE_URL e EXPO_PUBLIC_SUPABASE_KEY".

#### 4. Iniciar o app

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
compartilhada. Detalhes em [EXECUTAR_APP.md](docs/EXECUTAR_APP.md).

#### 5. Primeiro acesso

- **Sem cadastro:** na tela inicial, toque em **"Entrar como convidado"** para ver tarefas, metas e
  os textos do Diário (somente leitura).
- **Como voluntário:** toque em **"Não tem conta? Criar conta"** e informe nome, e-mail e senha
  (mínimo de 8 caracteres). Para se candidatar a uma tarefa, complete o perfil (CPF, data de
  nascimento, profissão, endereço, habilidades e disponibilidade). Para testar, use dados fictícios,
  com um CPF de teste válido.
- **Como gestão da ONG:** as telas de gestão aparecem só para contas com perfil de ONG. Peça à equipe
  uma conta de gestão de demonstração.

#### 6. Verificar o projeto (opcional)

```sh
npm run typecheck   # tipos
npm run lint        # ESLint + Prettier
npm test            # 371 testes, cerca de 40 s; não precisa de .env nem de internet
```

Os mesmos passos rodam no GitHub Actions em todo pull request.

### Opção B: instalar o APK

O APK é gerado pelo EAS Build (perfil `preview`) e publicado na página de
[Releases](https://github.com/matheusheinen/app_hortaconecta/releases) do repositório. O app não está
na Google Play.

1. No celular Android (Android 8.0 ou superior), abra a
   [release mais recente](https://github.com/matheusheinen/app_hortaconecta/releases/latest) e baixe o
   arquivo `.apk`.
2. Abra o arquivo baixado. Se o Android pedir, permita a instalação de apps dessa origem.
3. Abra o **Horta Conecta** e entre como convidado, crie uma conta ou use a conta de demonstração.

O APK já vem com a URL e a chave publicável embutidas; não há `.env` a configurar. Como a equipe gera
o APK: [EXECUTAR_APP.md](docs/EXECUTAR_APP.md#apk-para-distribuição-perfil-preview).

### Problemas comuns

| Sintoma | O que fazer |
| --- | --- |
| App fecha com "Faltam EXPO_PUBLIC_SUPABASE_URL…" | Conferir o `.env` (passo 3) e reiniciar o Expo. |
| "Failed to fetch" no login ou carregamento de ~30 s | Projeto Supabase pausado ou URL errada; avisar a equipe. |
| Celular não abre o QR Code no mesmo Wi-Fi | A rede isola os aparelhos: usar `start:cloudflare` ou `start:tunnel`. |
| `EADDRINUSE ... 8081` | Já há um Expo aberto: encerrá-lo ou usar `npm run start:lan -- --port 8083`. |
| Mudança no `.env` não aparece | Reiniciar com `npm run start:lan -- --clear`. |
| Expo Go diz que o projeto é incompatível | Atualizar o Expo Go para a versão que suporta o SDK 58. |

Mais casos, inclusive do EAS Build, em [EXECUTAR_APP.md](docs/EXECUTAR_APP.md#problemas-comuns).

## Funcionalidades

**Voluntário**

- Cadastro em etapas: começa com nome, e-mail e senha; CPF, endereço (com busca pelo CEP),
  habilidades e disponibilidade só são pedidos para se candidatar.
- Lista de tarefas, sugestões que combinam com o perfil, candidatura e "Minhas candidaturas".
- Check-in por QR Code, histórico de participação com total de horas e mensagem de impacto.
- Contribuição em metas abertas: copia a chave PIX, informa o valor, anexa o comprovante e acompanha
  a conferência em "Minhas contribuições".
- Diário de transparência, notificações (no app e push), contato por WhatsApp e compartilhamento.
- Foto de perfil e pedido de exclusão dos próprios dados (LGPD).

**Gestão da ONG**

- Publicação, edição, encerramento e arquivamento de tarefas; triagem de candidatos.
- QR Code temporário para confirmar a presença.
- Metas em dinheiro e em materiais; fila única de conferência das contribuições; registro de
  doações recebidas em mãos.
- Publicações no Diário, com vínculo opcional a uma atividade.
- Dados da instituição (nome, logotipo, dados cadastrais, PIX e WhatsApp) e conclusão dos pedidos
  de exclusão de dados, que anonimiza a conta.
- Modo gestor: alterna para a visão de voluntário com as permissões reais desse papel.

**Convidado** (sem cadastro, somente leitura): vê tarefas, metas e os textos do Diário, sem imagens.

Propostas de oficinas autorais (B15) e certificados estão implementados, mas **ficam fora desta
versão** e ocultos no app ([escopo do MVP](docs/mvp/ESCOPO_MVP.md)).

## Tecnologias

| Camada | Tecnologias |
| --- | --- |
| App | React Native 0.88, Expo SDK 58, TypeScript 6.0, React 19.3, React Navigation 7, Zod 4.6 |
| Recursos do aparelho | `expo-camera` (QR Code), `expo-image-picker` e `expo-image-manipulator` (imagens comprimidas no aparelho), `expo-notifications`, `expo-clipboard` |
| Backend (BaaS) | Supabase: Auth (e-mail, código de recuperação e sessão anônima), PostgreSQL com Row Level Security, RPCs e triggers, Storage privado, Realtime e Edge Functions |
| Integrações | Expo Push + Firebase Cloud Messaging, WhatsApp (deep link), ViaCEP, PIX estático (sem API bancária) |
| Qualidade | ESLint, Prettier, `node --test` com PGlite (PostgreSQL em memória), GitHub Actions |
| Build | Expo Go para desenvolvimento, EAS Build para o APK |

## Arquitetura

O app conversa direto com o Supabase. Não há servidor próprio: as regras que precisam de garantia
ficam no banco (RLS, RPCs e triggers), e o app usa só a chave pública do projeto.

```mermaid
flowchart LR
  subgraph Aparelho["Celular Android"]
    App["Horta Conecta<br/>(React Native + Expo)"]
  end
  subgraph Supabase
    Auth["Auth<br/>(JWT)"]
    DB[("PostgreSQL<br/>RLS, RPCs, triggers")]
    Storage["Storage<br/>buckets privados"]
    RT["Realtime"]
    EF["Edge Functions<br/>(push)"]
  end
  App -- HTTPS + JWT --> Auth
  App -- PostgREST / RPC --> DB
  App -- upload / URL assinada --> Storage
  RT -- WebSocket --> App
  DB -- fila de notificações --> EF
  EF --> Push["Expo Push / FCM"] --> App
  App -. deep link .-> WA["WhatsApp"]
  App -. HTTPS .-> CEP["ViaCEP"]
```

Requisitos, casos de uso, modelo do banco, backlog e sprints estão na documentação entregue à
disciplina. Os fluxos de cada funcionalidade e as mudanças no banco estão em [docs/](docs/INDICE.md).

## Permissões de acesso

| Quem | Acesso |
| --- | --- |
| Qualquer pessoa | Leitura: o repositório é público, então dá para clonar, ver o código e abrir issues. |
| Equipe (Lucas, Matheus e Roberto) | Escrita: o @matheusheinen é o dono do repositório, e o Lucas e o Roberto são colaboradores. Num repositório de conta pessoal, todo colaborador tem permissão de escrita. |
| Professor orientador | Leitura pelo link público, sem convite: vê o código, os pull requests e as issues, e pode comentar e abrir issues com a própria conta do GitHub. |

A `main` é protegida no GitHub: toda mudança entra por pull request, com uma aprovação e o CI
verde, e não aceita push forçado. Localmente, o hook `scripts/git-hooks/pre-push` (ativado pelo
`npm ci`) recusa push direto na `main`. O [CODEOWNERS](.github/CODEOWNERS) sugere os revisores.

Segredos não ficam no repositório: o `.env` é ignorado pelo Git (o modelo é o
[.env.example](.env.example)) e a chave `service_role` do Supabase nunca vai para o app.

## Estrutura do repositório

```text
app_hortaconecta/
├── src/
│   ├── app/                 App, abas principais e abas do convidado
│   ├── funcionalidades/     uma pasta por funcionalidade (voluntariado, metas, diario, perfil...)
│   │                        cada uma com api.ts, regras.ts, tipos.ts, telas/ e componentes/
│   ├── compartilhado/       componentes, hooks, utilitários e tema usados por várias telas
│   └── servicos/            cliente do Supabase e tipos gerados do banco
├── supabase/
│   ├── reconciliacao/       mudanças aplicadas no banco remoto, em ordem
│   ├── migrations/          histórico local (não reaplicar no remoto)
│   └── functions/           Edge Functions do push
├── tests/                   testes (node --test + PGlite)
├── docs/                    guias, escopo do MVP, auditorias e reconciliação
└── assets/                  ícones e splash
```

## Documentação

| Documento | Conteúdo |
| --- | --- |
| [docs/EXECUTAR_APP.md](docs/EXECUTAR_APP.md) | Detalhes de execução no Windows, túneis, development build, APK e problemas comuns |
| [docs/INDICE.md](docs/INDICE.md) | Estado atual, pendências, escopo do MVP, fluxos, auditorias e reconciliação do Supabase |

A documentação de software entregue à disciplina (introdução, requisitos, casos de uso, modelo do
banco, tecnologias, arquitetura, backlog e sprints), no modelo do professor, fica no Google Docs da
equipe.

## Equipe

| Integrante | Função | GitHub |
| --- | --- | --- |
| Lucas Mezzomo | Analista e desenvolvedor | [@mezzomolucas](https://github.com/mezzomolucas) |
| Matheus Augusto Heinen | Desenvolvedor e documentador | [@matheusheinen](https://github.com/matheusheinen) |
| Roberto Estevão Henz Junior | Desenvolvedor e testador | [@roberto-ehenz-univates](https://github.com/roberto-ehenz-univates) |

Instituição parceira: Centro Ocupacional Bruno José Campos – Horta Comunitária, Guaporé/RS.

## Licença

Distribuído sob a [licença MIT](LICENSE).
