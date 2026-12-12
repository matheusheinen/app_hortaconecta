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

- [Funcionalidades](#funcionalidades)
- [Tecnologias](#tecnologias)
- [Arquitetura](#arquitetura)
- [Guia de instalação](#guia-de-instalação)
- [Testes e qualidade](#testes-e-qualidade)
- [Permissões de acesso](#permissões-de-acesso)
- [Como contribuir](#como-contribuir)
- [Estrutura do repositório](#estrutura-do-repositório)
- [Documentação](#documentação)
- [Equipe](#equipe)
- [Licença](#licença)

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

## Guia de instalação

O passo a passo completo, para Windows, macOS e Linux, está em
**[docs/INSTALACAO.md](docs/INSTALACAO.md)**. Resumo:

**Pré-requisitos:** Git, Node.js 22.13 ou superior (o CI usa o Node 24) e um celular Android com o
app **Expo Go** compatível com o SDK 58 (ou um emulador Android).

```sh
git clone https://github.com/matheusheinen/app_hortaconecta.git
cd app_hortaconecta
npm ci
cp .env.example .env      # no Windows: Copy-Item .env.example .env
```

Preencha o `.env` com a URL e a chave **publicável** do Supabase. Esses valores não ficam no
repositório: a equipe os envia junto com a entrega (ou por pedido a um dos integrantes). Depois:

```sh
npm run start:lan         # celular e computador no mesmo Wi-Fi
```

Leia o QR Code com o Expo Go. Se a rede bloquear a conexão, use `npm run start:cloudflare` (Windows)
ou `npm run start:tunnel`. Para só instalar o app, sem rodar o código, use o APK distribuído pela
equipe ([como instalar](docs/INSTALACAO.md#opção-b-instalar-o-apk)).

## Testes e qualidade

| Comando | O que faz |
| --- | --- |
| `npm start` | Inicia o Expo (há também `start:lan`, `start:local`, `start:cloudflare` e `start:tunnel`) |
| `npm run typecheck` | Verifica os tipos (`tsc --noEmit`) |
| `npm run lint` | ESLint (`eslint-config-expo` + Prettier) |
| `npm run format` | Formata o código com o Prettier |
| `npm test` | 371 testes das regras e do banco (`node --test` + PGlite), cerca de 40 s |

Os testes de banco sobem um PostgreSQL em memória (PGlite) com o catálogo do Supabase e executam as
RPCs, as políticas de RLS e os triggers de verdade; não precisam de internet nem de `.env`. O
[CI](.github/workflows/ci.yml) roda formatação, lint, tipos e testes em todo pull request e em todo
push na `main`.

## Permissões de acesso

| Quem | Acesso |
| --- | --- |
| Qualquer pessoa | Leitura: o repositório é público, então dá para clonar, ver o código e abrir issues. |
| Equipe (Lucas, Matheus e Roberto) | Escrita, como colaboradores: criam branches e abrem pull requests. O dono do repositório é o @matheusheinen. |
| Professor orientador | Leitura (repositório público); pode ser convidado como colaborador com papel _Read_ ou _Triage_ para comentar em PRs e issues. |

A `main` é protegida no GitHub: toda mudança entra por pull request, com uma aprovação e o CI
verde, e não aceita push forçado. Localmente, o hook `scripts/git-hooks/pre-push` (ativado pelo
`npm ci`) recusa push direto na `main`. O [CODEOWNERS](.github/CODEOWNERS) sugere os revisores.

Segredos não ficam no repositório: o `.env` é ignorado pelo Git (o modelo é o
[.env.example](.env.example)) e a chave `service_role` do Supabase nunca vai para o app.

## Como contribuir

1. Combine com a equipe o item do backlog que vai pegar (ex.: "peguei o B21").
2. Crie uma branch a partir da `main` atualizada, no formato `tipo/descricao-curta`
   (`feat/`, `fix/`, `refactor/`, `docs/`, `chore/`), por exemplo `feat/b21-chave-pix`.
3. Faça commits pequenos, em português, com o mesmo prefixo: `feat: copia a chave PIX no detalhe da meta`.
4. Antes de abrir o PR, traga a `main` (`git fetch origin && git rebase origin/main`) e rode
   `npm run format`, `npm run typecheck`, `npm run lint` e `npm test`.
5. Abra o PR; o modelo de descrição pede o que muda e como testar. Depois da aprovação e do CI
   verde, o merge é feito com **Squash and merge**.

Convenções principais:

- Antes de escrever código, consulte a documentação versionada do Expo:
  <https://docs.expo.dev/versions/v58.0.0/>.
- Tabelas e colunas do banco em português, `snake_case`; textos da interface sempre em português.
- As telas não importam o Supabase: cada funcionalidade acessa o banco pelo seu `api.ts`, e as regras
  puras ficam em `regras.ts`, testáveis sem o aparelho. Respostas `jsonb` das RPCs passam por um
  esquema Zod (`esquemas.ts`).
- Mudanças no banco remoto vão em um arquivo novo de `supabase/reconciliacao/`, testado em PGlite
  antes de ser aplicado; as migrations de `supabase/migrations/` são histórico e não devem ser
  reaplicadas. Toda tabela nova tem política de RLS.
- Não versionar dados reais (CPF, CNPJ, chave PIX de produção, fotos de crianças e adolescentes).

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
| [docs/INSTALACAO.md](docs/INSTALACAO.md) | Guia de instalação e execução |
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
