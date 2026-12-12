# Escopo do MVP

Decisão da equipe em 05/10/2026, após a comparação entre a versão de redesenho
(commits locais de 27–29/09) e a versão integrada ao Supabase (`origin/main`,
PRs #1 e #2). A primeira documentação não deixava claro o que compunha o MVP;
este documento passa a ser a referência de escopo. Requisitos (RF/RNF), backlog
(B01–B34) e cronograma estão na documentação de software entregue à disciplina; a situação
oficial de cada item é a registrada lá. Os relatórios em `docs/mvp/` continuam como
registro histórico de cada implementação.

## Base de integração

O código de `origin/main` é a base, porque o banco remoto já segue seu contrato
(RPCs, RLS e reconciliações de 30/09). Funcionalidades do redesenho são trazidas
por cima, adaptadas às RPCs, na branch `integracao/mvp` (já integrada à `main`). O estilo visual é o atual
de `origin/main`: o posicionamento pode mudar e elementos faltantes podem ser
adicionados.

## Dentro do MVP

| Área | Conteúdo | Requisitos | Backlog | Referência |
| --- | --- | --- | --- | --- |
| Autenticação e acesso | Cadastro simples, sessão persistida, navegação por perfil | RF0001, RF0003, RNF0011 | B01–B05, B09 | [VOLUNTARIADO.md](VOLUNTARIADO.md), [CORRECOES_MVP.md](CORRECOES_MVP.md) |
| Perfil do voluntário | Hub em seções: dados pessoais, cadastro, endereço com ViaCEP, disponibilidade e habilidades; elegibilidade calculada pelo banco | RF0002, RF0003 | B06–B09, B31 | [VOLUNTARIADO.md](VOLUNTARIADO.md) |
| Tarefas e candidatura | Publicação pela gestão com áreas, lista e detalhe, candidatura com vagas, "Minhas candidaturas" | RF0004, RF0005 | B10–B14 | [VOLUNTARIADO.md](VOLUNTARIADO.md) |
| Triagem e presença | Aprovação/recusa com motivo; check-in por QR | RF0007 | B16, B17 | [VOLUNTARIADO.md](VOLUNTARIADO.md) |
| Histórico | Participações com carga **prevista** registrada no check-in e mensagem de impacto | RF0008 | B32 | [VOLUNTARIADO.md](VOLUNTARIADO.md) |
| Contato e compartilhamento | WhatsApp da instituição no detalhe da atividade e da meta; botão "Compartilhar" em metas abertas e publicações | RF0009 | B18 | Abaixo |
| Contribuições (apadrinhamento) | Metas em dinheiro (PIX) e de materiais; voluntário informa a doação e a gestão confere, ou a gestão registra o que recebeu | RF0010, RF0011, RF0012, RNF0004 | B19–B24, B33 | [CONTRIBUICOES.md](CONTRIBUICOES.md) |
| Diário de Transparência | Publicações com revisão, feed paginado, autoria, imagens privadas comprimidas no aparelho e declaração de autorização para imagens com menores | RF0013, RNF0003, RNF0005 | B25–B27 | [DIARIO.md](DIARIO.md) |
| Dados da instituição | Perfil da gestão em seções (nome e logotipo, conta, institucional, WhatsApp, PIX); textos e contatos de `configuracao_instituicao` | RF0015, RNF0008 | B28, B30 | Abaixo |
| Sugestões no Início | Tarefas que cabem na disponibilidade e nas áreas do voluntário | RF0005 | — | Abaixo |
| Dados pessoais (LGPD) | Voluntário pede a exclusão dos seus dados no perfil | RNF0004 | B34 | [Pendências](../INDICE.md#pendências-conhecidas) |

## Funcionalidades trazidas do redesenho

Adaptadas ao contrato atual do banco. Só o PIX da instituição dependia de migration
nova (`20261005150000_contribuicoes_metas_pix.sql`, aplicada em 23/10/2026).

- **Perfil em seções.** Voluntário: dados pessoais, cadastro, endereço,
  disponibilidade e habilidades. Cada seção envia só suas chaves para
  `voluntariado_salvar_perfil` (que preserva as omitidas) e sempre reenvia as
  habilidades atuais, porque a RPC substitui esse conjunto. A elegibilidade
  exibida vem do banco. Gestão: conta e dados institucionais, por
  `gestao_salvar_perfil`; WhatsApp e PIX, no registro da instituição.
- **CEP.** Consulta ao ViaCEP (público, sem chave) quando o CEP tem 8 dígitos.
  CEP inexistente ou falha de rede mantêm o preenchimento manual.
- **WhatsApp.** A RLS `ongs_privacidade_mvp` impede voluntários de lerem `ongs`,
  então o número vem de `configuracao_instituicao.whatsapp`, que é público. A
  seção "WhatsApp para voluntários" grava nesse registro (policy "só a gestão
  atualiza"). Sem número cadastrado, o botão não aparece.
- **Áreas e sugestões.** O formulário de tarefa grava `atividade_habilidades`
  (policy da migration `20260927230000_areas_da_atividade`, já aplicada no
  remoto). A sugestão exige que a tarefa caiba na disponibilidade do
  voluntário; quando a tarefa tem área, a categoria precisa coincidir com a de
  alguma habilidade dele. Não sugere tarefas lotadas, passadas ou já pedidas.
  **É recomendação, não matching:** ninguém é inscrito ou escalado
  automaticamente.

## Fora do MVP por enquanto

| Recurso | Requisitos / backlog | Situação |
| --- | --- | --- |
| Propostas de oficinas | RF0006, B15 (e oficinas no B16) | Implementado em 24/09 ([OFICINAS.md](OFICINAS.md)). Oculto no app; código, testes, tabela e RPCs preservados. Retirado desta versão em 10/12/2026: a instituição não vai usar no momento. |
| Certificados de participação | Complemento do RF0008 | Implementado em 24/09 ([CERTIFICADOS.md](CERTIFICADOS.md)). Oculto no app; código, testes, tabela e RPCs preservados. PDF fora de escopo. |
| Solicitações de materiais (24/09) | — | Removidas: duplicavam metas/contribuições. Ver histórico em [CONTRIBUICOES.md](CONTRIBUICOES.md). |

A ocultação é feita por `src/compartilhado/escopoMvp.ts` (`recursosPosMvp`). Com a flag em
`false`, as rotas não são registradas e os atalhos das telas de Início não
aparecem. O banco não foi alterado. Para reativar um recurso, basta mudar a
flag para `true` e revisar os textos de interface.

As horas exibidas no Início continuam sendo a carga **prevista** registrada no
check-in. Sem certificados, o indicador leva ao histórico de participação.

O tipo legado `OFICINA_AUTORAL` em `atividades` continua no banco e ainda pode
aparecer no Início, com o rótulo "Oficina", caso exista uma atividade desse tipo.

## Pendências do MVP (atualizado em 09/12/2026)

As pendências de 05/10/2026 (reconciliação do PIX, comprovante, compressão de imagens, imagens
de menores, parametrização, compartilhamento, foto, histórico, notificações no app e política
de `contribuicoes`) foram resolvidas e integradas à `main`. O que continua em aberto:

| Pendência | Backlog | Detalhe |
| --- | --- | --- |
| Homologação | — | Android, login/JWT reais, Storage real (foto, comprovante, Diário), check-in por QR e concorrência entre aparelhos. |
| Push com o app fechado | B29 (RF0014) | Servidor no ar desde 02/11/2026; falta o teste em Android real com o development build. E-mail e WhatsApp: só estrutura. Ver [NOTIFICACOES.md](NOTIFICACOES.md). |
| Parametrização completa | B28 (RF0015, RNF0008) | Nome e logotipo são editados pelo app. Cores, chamada, "sobre", site e demais contatos continuam direto no banco, e `cor_primaria`/`cor_acento` ainda não são lidas pelo app: evolução futura, por decisão de 09/12/2026. |
| Pedidos de exclusão | B34 | Tela da gestão com anonimização pronta em 09/12/2026 (`20261209130000_exclusao_dados.sql`), aplicada em 10/12/2026. Falta testar em aparelho. |
| Auditoria de contribuições | RNF0007 | Corrigida em `20261209120000_contribuicoes_auditoria.sql` (sem exclusão de contribuição conferida; horários do servidor). Aplicada em 10/12/2026. |
| Lacunas de 10/12/2026 | RF0013, RNF0005, RNF0007, UC02 | Comprovante comprimido no aparelho, listas paginadas, campos de auditoria, vínculo do Diário com atividade e Diário do convidado só com textos. As reconciliações `20261210120000` e `20261210130000` foram aplicadas em 10/12/2026; falta testar em aparelho. |
| Distribuição | — | Sem Google Play (decisão de 10/12/2026, custo); APK `preview` pela conta de distribuição limitada do Android Developer Console, com as variáveis `EXPO_PUBLIC_*` no EAS. Ver [EXECUTAR_APP.md](../EXECUTAR_APP.md#apk-para-distribuição-perfil-preview). |
| Contas de convidado | — | Limpeza diária de contas anônimas sem uso há 7 dias pronta em `20261209140000_convidados_limpeza.sql`, aplicada em 10/12/2026. |
| Áreas da atividade | — | As policies de `atividade_habilidades` (migration `20260927230000_areas_da_atividade`, que não estava no repositório) foram versionadas em `20261209150000_atividade_habilidades_policies.sql`, sem efeito no remoto atual. |
| Apresentação da instituição | — | Não será feita no app: a instituição já tem site próprio (decisão de 09/12/2026). |
| Proposta de oficina autoral | B15 (RF0006) | Fora desta versão (decisão de 10/12/2026). Código pronto e oculto; para reativar, ver [OFICINAS.md](OFICINAS.md). |

Lista completa e atualizada em [INDICE.md](../INDICE.md#pendências-conhecidas).
