# Documentação — HortaConecta

Visão do projeto, requisitos (RF0001–RF0015, RNF0001–RNF0011), backlog (B01–B34),
cronograma e convenções ficam no [DOCUMENTACAO.md](../DOCUMENTACAO.md), que é a referência
principal. Esta pasta reúne o guia de execução, o escopo do MVP e os relatórios
de cada etapa. Os relatórios são **registros datados**: cada um abre com um bloco
"Situação em 05/10/2026" que diz o que mudou depois de escrito. Quando um
relatório divergir do DOCUMENTACAO.md, vale o DOCUMENTACAO.md.

## Estado atual (09/12/2026)

- **MVP:** voluntariado, contribuições por metas (dinheiro e materiais) e Diário.
  Oficinas e certificados estão implementados, mas ocultos no app ([escopo](mvp/ESCOPO_MVP.md)).
- **Código:** branch `main`, com os PRs #16 a #25 integrados, mais as lacunas fechadas em 10/12/2026; 371 testes. Situação de cada item no
  [backlog](../DOCUMENTACAO.md#backlog-e-situação-atual) e o que falta em
  [pendências conhecidas](../DOCUMENTACAO.md#pendências-conhecidas).
- **Supabase:** reconciliações aplicadas (conferidas em 07/11/2026; autoria do Diário
  em 09/11/2026); as quatro criadas em 09/12/2026 (auditoria das contribuições, exclusão de dados,
  limpeza de convidados e policies das áreas) foram aplicadas em 10/12/2026. As duas de 10/12/2026
  (campos de auditoria; Diário com atividade e textos para convidado) também foram aplicadas. Ordem e
  detalhes no [README da reconciliação](../supabase/reconciliacao/README.md).
- **Distribuição:** sem Google Play; APK pela conta de distribuição limitada
  ([EXECUTAR_APP.md](EXECUTAR_APP.md#apk-para-distribuição-perfil-preview)).

## Executar o app

- [Guia de instalação (Windows, macOS e Linux; código-fonte ou APK)](INSTALACAO.md)
- [Detalhes no Windows: `.env`, Expo Go, LAN, túnel Cloudflare e problemas comuns](EXECUTAR_APP.md)

## Escopo e fluxos do MVP

| Documento | Requisitos | Backlog |
| --- | --- | --- |
| [Escopo do MVP (decisão de 05/10/2026)](mvp/ESCOPO_MVP.md) | Todos | Todos |
| [Voluntariado](mvp/VOLUNTARIADO.md) | RF0001–RF0005, RF0007–RF0009 | B01–B14, B16–B18, B31, B32, B34 |
| [Contribuições: metas em dinheiro e de materiais](mvp/CONTRIBUICOES.md) | RF0010–RF0012, RF0015, RNF0004 | B19–B24, B30, B33 |
| [Diário de Transparência](mvp/DIARIO.md) | RF0013, RNF0003, RNF0005 | B25–B27 |
| Nome e logotipo da instituição ([DOCUMENTACAO.md](../DOCUMENTACAO.md#configuração)) | RF0015, RNF0008 | B28 |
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
