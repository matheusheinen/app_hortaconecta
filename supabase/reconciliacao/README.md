# Reconciliação do remoto com o MVP

O remoto já possui as tabelas-base, com endereço estruturado em `voluntarios`,
contador de vagas e regras próprias. As migrations históricas permanecem como
registro do desenvolvimento e **não devem ser reaplicadas nesse banco**.

Aplicados em 30/09/2026 ao projeto `hnawclapixopwjyrpxpq`, como `postgres`, nesta ordem:

1. `../migrations/reconciliacao_01_base_perfis_endereco.sql`: RPCs de perfil com
   endereço estruturado, sem alterar registros existentes.
2. `20260930141047_reconciliacao_02_fluxos_mvp.sql`: voluntariado, contribuição
   de materiais, Diário, propostas de oficinas e certificados.

Versões no histórico remoto: `20260930142505` e `20260930142520`, respectivamente.

> **Situação em 10/12/2026:** todos os arquivos desta pasta estão **aplicados** no remoto
> (conferidos em 07/11/2026 com `docs/reconciliacao/VERIFICAR_RECONCILIACOES.sql`; autoria do
> Diário aplicada em 09/11/2026; as quatro criadas em 09/12/2026, no fim deste arquivo,
> aplicadas pela equipe em 10/12/2026). Os avisos "até ser aplicada…" abaixo ficam como registro.

Aplicados depois dos dois acima (decisão de 05/10/2026 em diante):

3. `20261005150000_contribuicoes_metas_pix.sql` (**aplicada em 23/10/2026**; as tabelas de
   materiais já não existiam no remoto, então não houve perda de dados): PIX em `configuracao_instituicao`,
   voluntário só contribui em meta aberta e **exclusão** de `solicitacoes_materiais`,
   `contribuicoes_materiais` e funções `materiais_*`, com os dados. Ver
   [CONTRIBUICOES.md](../../docs/mvp/CONTRIBUICOES.md). Verificação local:
   `node --test tests/contribuicoes-metas.test.cjs`.
4. `20261005170000_diario_excluir.sql`: RPC `diario_excluir_revisao`, para a gestão
   excluir publicações do Diário (com checagem de revisão). DELETE direto segue
   bloqueado. Depende só da reconciliação 02. Verificação local:
   `node --test tests/diario-excluir.test.cjs`. Até ser aplicada, o botão
   "Excluir publicação" do app falha com erro de função inexistente.
5. `20261006120000_modo_gestor.sql`: RPC `gestor_alternar_modo` para a gestão
   alternar entre ONG e voluntário com as permissões reais de cada papel (troca
   `usuarios.tipo_perfil`; só quem já foi ONG consegue). Depende da reconciliação 02.
   Verificação local: `node --test tests/modo-gestor.test.cjs`. Até ser aplicada, o
   interruptor "Modo gestor" não aparece no perfil.
6. `20261006180000_convidado.sql`: convidado = sessão anônima do Supabase Auth, só leitura.
   Gatilho por instrução em toda tabela com escrita barra INSERT/UPDATE/DELETE quando o
   JWT tem `is_anonymous` (vale também dentro das RPCs SECURITY DEFINER), o Diário (tabela e
   imagens) fica fechado a convidado e `handle_new_user` aceita usuário sem e-mail e nome.
   Depende do modo gestor (tabela `voluntariado_privado.gestores`). **Pré-requisito fora do
   SQL:** ligar "Allow anonymous sign-ins" em Authentication > Sign In / Providers. Verificação
   local: `node --test tests/convidado.test.cjs`. Até ser aplicada, "Entrar como convidado"
   cria a sessão, mas o convidado não ficaria impedido de escrever pelo banco. Contas
   anônimas se acumulam em `auth.users`: ainda falta uma limpeza periódica (não há pg_cron).
7. `20261026120000_dispositivos_push.sql`: tabela privada `dispositivos_push` e RPCs
   `push_registrar_token` / `push_remover_token` (B29). Depende da reconciliação 02.
   Convidado não registra token. Verificação local:
   `node --test tests/dispositivos-push.test.cjs`. Até ser aplicada, o app só registra um
   aviso no console ao tentar salvar o token; nada quebra.
8. `20261026130000_notificacoes.sql`: tabela `notificacoes` com RLS, Realtime, RPCs de leitura
   e gatilhos (candidatura nova/cancelada, presença, contribuição nova para a gestão; candidatura
   decidida, atividade cancelada e contribuição conferida para o voluntário). Depende da
   reconciliação 02; inclui quem está em modo gestor se `gestores` existir. Verificação local:
   `node --test tests/notificacoes.test.cjs`. **Aplicada em 26/10/2026**: 5 gatilhos e a tabela na publicação `supabase_realtime` conferidos.
9. `20261026140000_notificacoes_cancelamento_pendentes.sql` (**aplicada em 26/10/2026**): troca só o corpo
   da função do gatilho de atividade cancelada, que passa a avisar também a candidatura PENDENTE. Depende
   do item 8. Verificação local: `node --test tests/notificacoes.test.cjs`.
10. `20261019120000_atividades_arquivar.sql`: coluna `atividades.arquivada_em` e RPC
   `voluntariado_arquivar_atividade`, para a gestão arquivar atividades finalizadas
   (realizada, cancelada ou recusada) e restaurá-las; nada é apagado. Depende da
   reconciliação 02. Verificação local: `node --test tests/atividades-arquivar.test.cjs`.
   Até ser aplicada, o botão "Arquivar" falha com erro de função inexistente e a aba
   "Arquivadas" fica vazia (sem a coluna, nenhuma atividade vem arquivada).
11. `20261101120000_notificacoes_entregues.sql` (B29, push remoto): catálogo de tipos e canais,
   preferências por categoria, fila `notificacoes_entregues` e RPCs das Edge Functions; o tipo de
   `notificacoes` passa a ser chave estrangeira do catálogo. Depende dos itens 7 e 9. Pré-requisitos:
   pg_net e pg_cron ligados e segredos no Vault (ver [NOTIFICACOES.md](../../docs/mvp/NOTIFICACOES.md)).
   Verificação local: `node --test tests/notificacoes-entregues.test.cjs`. **Itens 7 e 11 aplicados em 02/11/2026**,
   com segredos no Vault e Edge Functions publicadas; teste com token falso conferido.

Não reaplicar: as pré-condições rejeitam objetos já instalados. Ver
[resultado, verificação e limites](../../docs/reconciliacao/COMPATIBILIDADE_SUPABASE_20260930.md).

**Foto do perfil aplicada em 21/10/2026 (versão remota `20261021155604`):**
`20261021120000_foto_perfil.sql` adiciona o bucket privado `perfil-fotos` e as
RPCs de caminho/salvamento com controle de concorrência. Depende apenas das
reconciliações 01 e 02; pode ser aplicada independentemente das atualizações
3 a 6 acima. Não altera dados de perfil existentes nem converte fotos legadas.
Ver [contrato, aplicação e limites](../../docs/mvp/FOTO_PERFIL.md).
Verificação local: `node --test tests/foto-perfil-banco.test.cjs`.

O segundo arquivo foi criado por `supabase migration new` e movido para esta
pasta para separar a reconciliação do histórico incompatível. Cada arquivo tem
pré-condições e uma transação própria. Não execute `db push` usando o conjunto
histórico como se fosse o baseline desse remoto.

A capacidade usa apenas candidaturas aprovadas. Pendentes integram a fila de
triagem, que pode exceder o número de vagas; aprovações são serializadas pelo
bloqueio da atividade. A coluna e o trigger de contador existentes são
preservados. A função de contador muda e recalcula somente contadores divergentes
dentro da mesma transação. O legado financeiro, imagens antigas do Diário,
inscrições, presenças e vínculos de habilidades continuam armazenados.

Novas presenças usam check-in com código e carga horária prevista registrada.
Presenças antigas não recebem check-in/horas retroativos. Propostas aprovadas
continuam independentes do calendário.

12. `20261023170000_comprovantes_storage.sql` (**aplicada em 23/10/2026**, B22): bucket privado `comprovantes`, RPC
   `comprovante_caminho`, policies de Storage e restrição em `contribuicoes.url_comprovante`.
   Verificação local: `node --test tests/comprovantes-storage.test.cjs`. Não depende do PIX.
13. `20261023190000_comprovantes_formatos.sql` (**aplicada em 23/10/2026**, B22): o bucket passa a aceitar JPEG, PNG e
   WebP, `comprovante_caminho(p_ext)` recebe a extensão, a gestão anexa comprovante ao
   registrar doação e o doador lê o arquivo ligado à contribuição dele. Depende do item 12.
   Verificação local: `node --test tests/comprovantes-formatos.test.cjs`.
14. `20261023200000_arrecadacao_trigger.sql` (**aplicada; conferida em 07/11/2026**, B24): versiona o trigger que
   recalcula `quantidade_arrecadada` (soma das APROVADA) em INSERT, UPDATE e DELETE. O remoto já
   tem essa lógica; a migration é idempotente e só corrige totais divergentes. Verificação local:
   `node --test tests/contribuicoes-metas.test.cjs`.
15. `20261023210000_contribuicoes_conferencia.sql` (**aplicada; conferida em 07/11/2026**, B23): gatilho que só deixa
   conferir contribuição PENDENTE (aprovada ou recusada não volta atrás), impede trocar meta, doador, valor,
   comprovante e data de envio na conferência e exige motivo ao recusar. Depende do item 14. Verificação local:
   `node --test tests/contribuicoes-conferencia.test.cjs`.
16. `20261108120000_diario_menores.sql` (**aplicada; conferida em 07/11/2026**, B26): colunas
   `diario_transparencia.imagem_com_menores` e `autorizacao_responsaveis`, com a restrição
   `diario_menores_com_autorizacao`, e a RPC `diario_salvar_revisao` de 8 parâmetros, que só
   aceita imagem com crianças ou adolescentes quando a gestão declara a autorização dos
   responsáveis. A versão de 6 parâmetros deixa de ser chamável pelo app. Depende da
   reconciliação 02. Verificação local: `node --test tests/diario-menores.test.cjs`. A RPC antiga
   foi fechada ao cliente; o app usa a nova desde a integração do PR #20.

As novas tabelas recebem RLS e grants explícitos; funções privadas não ficam
acessíveis ao cliente. Contas autenticadas leem o próprio perfil, e a gestão
mantém acesso necessário à triagem. Privilégios de TRUNCATE, REFERENCES e TRIGGER
são retirados dos papéis do aplicativo.

Verificação local: `node --test tests/reconciliacao-mvp.test.cjs`.
O teste usa o catálogo PUBLIC auditado e dados sintéticos. Auth e Storage são
mocks: a aprovação local não confirma o serviço Storage, JWT/Data API nem Android.
O ensaio em `docs/reconciliacao/VALIDACAO_COMPATIBILIDADE_REMOTA.sql` exercita
as funções e a RLS reais com dados fictícios e reverte os registros no final;
sequências de identidade podem avançar.

**Feed do Diário paginado (RF0013, aplicada; conferida em 07/11/2026):**
`20261108130000_diario_paginacao.sql` cria a RPC `diario_listar_pagina(p_antes_data, p_antes_id, p_limite)`,
que devolve uma página do Diário a partir do cursor da última publicação carregada, com as mesmas
regras de leitura (RLS) de `diario_listar`, mantida para o resumo do Início. Depende da reconciliação 02.
Verificação local: `node --test tests/diario-paginacao.test.cjs`. Sem ela, o app carregaria o Diário
inteiro, como antes, sem erro.

**Autoria no Diário (aplicada em 09/11/2026):** `20261109131130_diario_autores_publicacao.sql`
expõe, somente para publicações visíveis, o nome e o caminho da foto do autor. A política do
bucket privado `perfil-fotos` permite assinar apenas fotos de usuários que publicaram no Diário;
as regras de leitura do restante do perfil permanecem restritas. Depende das reconciliações 02
e da migration `20261021120000_foto_perfil.sql`.

**Auditoria das contribuições (RNF0007, aplicada e conferida em 10/12/2026):**
`20261209120000_contribuicoes_auditoria.sql` acrescenta a policy RESTRICTIVE
`contribuicoes_conferida_sem_delete` (só contribuição PENDENTE pode ser excluída pelo app) e o
gatilho `contribuicoes_carimbo`, que grava `data_envio` em todo INSERT e `validado_em`, com
`validado_por` = usuário logado, quando a contribuição sai de PENDENTE, sempre com a hora do
servidor. Exclusões em cascata feitas pelo administrador (remoção de usuário pela LGPD) não passam
por RLS e continuam funcionando. Depende do item 15 (conferência). Idempotente: pode ser
reexecutada. O app atual funciona com ou sem ela. Verificação local:
`node --test tests/contribuicoes-auditoria.test.cjs`; no remoto, a linha 18 de
`docs/reconciliacao/VERIFICAR_RECONCILIACOES.sql`.

**Exclusão de dados (B34, aplicada em 10/12/2026):** `20261209130000_exclusao_dados.sql` cria a
coluna `usuarios.exclusao_concluida_em` e a RPC `gestao_anonimizar_usuario(p_usuario)`, com a
qual a gestão conclui um pedido de exclusão anonimizando a conta (nome "Usuário removido"; saem
dados pessoais, foto, habilidades, candidaturas sem presença, notificações, aparelhos de push e
e-mail, senha, identidades e sessões em `auth`). Presenças confirmadas, contribuições e
comprovantes ficam sem identificação. A RPC devolve o caminho da foto, e as policies de
`perfil-fotos` passam a deixar a gestão ler e apagar só fotos de contas já anonimizadas; as
restritivas recebem essa condição **somada** à definição atual, preservando a leitura das fotos
de autores do Diário. Depende do modo gestor, da foto do perfil e, se aplicada, da autoria do
Diário. Não reaplicar. Verificação local: `node --test tests/exclusao-dados-banco.test.cjs`.

**Limpeza de convidados (aplicada em 10/12/2026):** `20261209140000_convidados_limpeza.sql` cria
`voluntariado_privado.limpar_convidados(p_dias)` e agenda no pg_cron a rotina diária
`convidados-limpeza` (04:15 UTC), que apaga até 1000 contas anônimas por dia sem login nem
renovação de sessão há 7 dias. Contas com e-mail não são tocadas. Depende do convidado.
Idempotente. Verificação local: `node --test tests/convidados-limpeza.test.cjs`.

**Policies das áreas da atividade (versionamento, aplicada em 10/12/2026 sem efeito no remoto):**
`20261209150000_atividade_habilidades_policies.sql` registra as três policies de
`atividade_habilidades` criadas no remoto pela migration `20260927230000_areas_da_atividade`, que
nunca entrou no repositório. Cada policy só é criada se faltar, com o texto do catálogo remoto.
Idempotente. Verificação local: `node --test tests/atividade-habilidades-policies.test.cjs`.

Aplicadas nesta ordem: auditoria das contribuições, exclusão de dados, limpeza de convidados e
policies das áreas. Conferência: linhas 18 a 21 de `docs/reconciliacao/VERIFICAR_RECONCILIACOES.sql`.

**Campos de auditoria (RNF0007, aplicada e conferida em 10/12/2026):** `20261210120000_auditoria_registros.sql` acrescenta
`criado_em` e `atualizado_em` (timestamptz, obrigatórios) onde faltavam: `criado_em` em
`voluntarios`, `ongs`, `configuracao_instituicao` e `diario_transparencia`; os dois em
`inscricoes_atividades` e `contribuicoes`; `atualizado_em` em `notificacoes`; e só `criado_em` em
`usuario_habilidades` e `atividade_habilidades`, cujas linhas são inseridas e apagadas, nunca
alteradas. Os registros existentes recebem a melhor data disponível (por exemplo,
`data_inscricao`, `data_envio`, `data_publicacao` ou a criação do usuário). O gatilho
`auditoria_carimbo` grava a hora do servidor (o cliente não forja nenhum dos dois campos) e
substitui o antigo `set_atualizado_em` em `voluntarios`, `ongs` e `configuracao_instituicao`. A
carga roda com os gatilhos de usuário desligados só dentro da transação, porque a conferência
recusa UPDATE em contribuição já conferida. Idempotente. O app funciona com ou sem ela.
Verificação local: `node --test tests/auditoria-registros.test.cjs`.

**Diário: atividade e textos para convidado (RF0013, UC02, aplicada e conferida em 10/12/2026):**
`20261210130000_diario_atividade_textos.sql` cria a RPC `diario_salvar_revisao` de 9 parâmetros
(`p_atividade`), que grava o vínculo opcional da publicação com uma atividade, e
`diario_listar_textos(p_antes_data, p_antes_id, p_limite)`, que devolve ao convidado só título,
texto, data e atividade das publicações PUBLICADAS, sem imagem, autor nem marcação de menores. A
tabela e as imagens continuam fechadas ao convidado. A RPC de 8 parâmetros continua chamável.
Depende do item 16. Idempotente. O app a partir de 10/12/2026 depende dela: salva o Diário com 9
parâmetros e a aba Diário do convidado usa a RPC nova. Verificação local:
`node --test tests/diario-atividade-textos.test.cjs`.

Conferência das duas: linhas 22 e 23 de `docs/reconciliacao/VERIFICAR_RECONCILIACOES.sql`.
