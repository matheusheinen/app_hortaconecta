# Documentação — HortaConecta

A apresentação do projeto, o guia rápido, as permissões de acesso e as convenções estão no
[README](../README.md). Requisitos (RF0001–RF0015, RNF0001–RNF0011), casos de uso, modelo do
banco, backlog (B01–B34) e sprints estão na documentação de software entregue à disciplina
(Google Docs da equipe).

Esta pasta reúne o guia de instalação, o escopo do MVP e os relatórios de cada etapa. Os
relatórios são **registros datados**: cada um abre com um bloco "Situação em …" que diz o que
mudou depois de escrito. Quando um relatório divergir deste índice ou do README, valem eles.

## Estado atual (12/12/2026)

- **MVP:** voluntariado, contribuições por metas (dinheiro e materiais) e Diário.
  Propostas de oficinas (B15) e certificados estão implementados, mas fora desta versão e ocultos
  no app ([escopo](mvp/ESCOPO_MVP.md)).
- **Código:** branch `main`, com os PRs até o #28 integrados (lacunas fechadas em 10/12/2026);
  371 testes. Backlog: 32 itens concluídos, 1 em andamento (B29, falta o teste do push em Android
  real) e 1 fora desta versão (B15).
- **Supabase:** todas as reconciliações de `supabase/reconciliacao/` estão aplicadas no projeto
  `hnawclapixopwjyrpxpq` (as últimas, de 09 e 10/12/2026, aplicadas e conferidas em 10/12/2026).
  Ordem e detalhes no [README da reconciliação](../supabase/reconciliacao/README.md).
- **Distribuição:** sem Google Play (decisão de 10/12/2026, por causa do custo); APK do perfil
  `preview` pela conta de distribuição limitada
  ([EXECUTAR_APP.md](EXECUTAR_APP.md#apk-para-distribuição-perfil-preview)).

## Pendências conhecidas

| Pendência | Detalhe |
| --- | --- |
| Homologação em Android | Login/JWT reais, Storage real (foto, comprovante, Diário), check-in por QR, push com o app fechado (B29) e concorrência entre aparelhos. |
| Conferir no aparelho as mudanças de 09 e 10/12/2026 | Reconciliações aplicadas e conferidas (linhas 18 a 23 de [VERIFICAR_RECONCILIACOES.sql](reconciliacao/VERIFICAR_RECONCILIACOES.sql)). Falta testar a tela "Pedidos de exclusão de dados" com uma conta de teste (a anonimização altera tabelas de `auth`), o vínculo do Diário com atividade, a aba Diário do convidado, o comprovante comprimido e o "Ver mais" das listas. |
| Distribuição do APK | Cadastrar antes as variáveis `EXPO_PUBLIC_*` no ambiente `preview` do EAS ([EXECUTAR_APP.md](EXECUTAR_APP.md#apk-para-distribuição-perfil-preview)). |
| Cores e chamada da instituição (RNF0008) | Evolução futura, por decisão da equipe (09/12/2026): `cor_primaria` e `cor_acento` ainda não são lidas pelo app, e a frase de chamada da tela de login está fixa em `TelaLogin.tsx`. |

A "apresentação da instituição", citada como "RF0016" em documentos de outubro, não será feita no
app: a instituição já tem site próprio (`configuracao_instituicao.site`).

## Executar o app

- [Guia de instalação (Windows, macOS e Linux; código-fonte ou APK)](../README.md#guia-de-instalação)
- [Detalhes no Windows: `.env`, Expo Go, LAN, túnel Cloudflare e problemas comuns](EXECUTAR_APP.md)

## Escopo e fluxos do MVP

| Documento | Requisitos | Backlog |
| --- | --- | --- |
| [Escopo do MVP (decisão de 05/10/2026)](mvp/ESCOPO_MVP.md) | Todos | Todos |
| [Voluntariado](mvp/VOLUNTARIADO.md) | RF0001–RF0005, RF0007–RF0009 | B01–B14, B16–B18, B31, B32, B34 |
| [Contribuições: metas em dinheiro e de materiais](mvp/CONTRIBUICOES.md) | RF0010–RF0012, RF0015, RNF0004 | B19–B24, B30, B33 |
| [Diário de Transparência](mvp/DIARIO.md) | RF0013, RNF0003, RNF0005 | B25–B27 |
| Nome e logotipo da instituição (perfil da gestão; dados em `configuracao_instituicao`) | RF0015, RNF0008 | B28 |
| [Correções do MVP](mvp/CORRECOES_MVP.md) | RNF0007, RNF0010, RNF0011 | — |
| [Foto do perfil (21/10/2026)](mvp/FOTO_PERFIL.md) | RF0002 | B31 |
| [Notificações: no app e push (01/11/2026)](mvp/NOTIFICACOES.md) | RF0014 | B29 |

## Implementado, fora do MVP por enquanto

Ocultos no app por `src/compartilhado/escopoMvp.ts`; código, testes e banco preservados.

| Documento | Requisitos | Backlog |
| --- | --- | --- |
| [Propostas de oficinas](mvp/OFICINAS.md) | RF0006, parte do RF0007 | B15, fora desta versão (decisão de 10/12/2026); código oculto |
| [Certificados](mvp/CERTIFICADOS.md) | Complemento do RF0008 | — |

## Auditorias e segurança

- [Auditoria final do MVP (24/09)](auditoria/AUDITORIA_FINAL_MVP.md)
- [Segurança da base original e checklist](auditoria/SEGURANCA_BASE.md)
- [Consultas de auditoria somente leitura](auditoria/AUDITORIA_SUPABASE_LEITURA.sql)

## Reconciliação do Supabase

- [Compatibilidade aplicada e validada em 30/09/2026](reconciliacao/COMPATIBILIDADE_SUPABASE_20260930.md) — estado do remoto
- [Arquivos de reconciliação e ordem de aplicação](../supabase/reconciliacao/README.md)
- [Plano técnico (29/09)](reconciliacao/PLANO_RECONCILIACAO_SUPABASE.md)
- [1A — estrutura](reconciliacao/RECONCILIACAO_1A_ESTRUTURA.md)
- [1B — diagnóstico](reconciliacao/RECONCILIACAO_1B_DIAGNOSTICO.md)
- [1C — definição da primeira migration](reconciliacao/RECONCILIACAO_1C_PRIMEIRA_MIGRATION.md)
- [Registro histórico dos bloqueios](reconciliacao/RECONCILIACAO_01_BLOQUEIOS.md)
- [Implementação local após aprovação das decisões](reconciliacao/RECONCILIACAO_01_IMPLEMENTACAO.md)
- [Roteiro do ensaio remoto de 30/09](reconciliacao/VALIDACAO_COMPATIBILIDADE_REMOTA.sql) — não reexecutar depois da reconciliação pendente

## Caminhos históricos preservados

Duas mensagens em migrations históricas ainda citam caminhos antigos, mantidos para não alterar essas migrations:

- `20260923120000_fluxo_voluntariado.sql`: `docs/VOLUNTARIADO.md` → [destino atual](mvp/VOLUNTARIADO.md).
- `20260924160000_diario_transparencia.sql`: `docs/DIARIO.md` → [destino atual](mvp/DIARIO.md).

`docs/mvp/MATERIAIS.md` foi renomeado para [CONTRIBUICOES.md](mvp/CONTRIBUICOES.md) em 05/10/2026;
o conteúdo original está preservado no fim do arquivo. Nenhum documento foi descartado.
