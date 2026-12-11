import { supabase } from '@/servicos/supabase';
import { cortarPagina, intervaloPagina, type Pagina } from '@/compartilhado/paginacao';
import { declararComComprovante, imagemComprovante } from './comprovante';
import type { Contribuicao, Meta, MetaFormulario, TipoMeta } from './tipos';
import type { FiltroContribuicoes } from './regras';

export type ContribuicaoComDoador = Contribuicao & { usuarios: { nome: string } | null };
export type MinhaContribuicaoMeta = Contribuicao & {
  metas_demandas: Pick<Meta, 'id' | 'titulo' | 'tipo' | 'unidade_medida' | 'status'> | null;
};
export type ContribuicaoPendente = ContribuicaoComDoador & {
  metas_demandas: Pick<Meta, 'id' | 'titulo' | 'tipo' | 'unidade_medida'> | null;
};
export const BUCKET_COMPROVANTES = 'comprovantes';
export type Pix = { chave_pix: string | null; nome_beneficiario_pix: string | null };

const colunasMeta =
  'id, titulo, descricao, tipo, unidade_medida, quantidade_meta, quantidade_arrecadada, data_limite, status, criado_em';

function comoMeta(linha: Record<string, unknown>): Meta {
  // numeric chega como número pelo PostgREST; Number() protege contra string.
  return {
    ...(linha as Meta),
    quantidade_meta: Number(linha.quantidade_meta),
    quantidade_arrecadada: Number(linha.quantidade_arrecadada),
  };
}

export type AbaMetas = 'abertas' | 'finalizadas';

function consultaMetas(aba: AbaMetas, contar: boolean) {
  const base = supabase
    .from('metas_demandas')
    .select(contar ? 'id' : colunasMeta, contar ? { count: 'exact', head: true } : {});
  return aba === 'abertas' ? base.eq('status', 'ABERTA') : base.neq('status', 'ABERTA');
}

/** Uma página da aba de metas (RNF0005), das mais novas para as mais antigas. */
export async function listarMetasPagina(aba: AbaMetas, desde: number): Promise<Pagina<Meta>> {
  const { data, error } = await consultaMetas(aba, false)
    .order('criado_em', { ascending: false })
    .order('id', { ascending: false })
    .range(...intervaloPagina(desde));
  if (error) throw error;
  if (!Array.isArray(data)) throw new Error('Não foi possível carregar as metas.');
  return cortarPagina((data as unknown as Record<string, unknown>[]).map(comoMeta));
}

/** Quantidade de metas em cada aba, sem baixar as linhas. */
export async function contarMetasPorAba(): Promise<Record<AbaMetas, number>> {
  const [abertas, finalizadas] = await Promise.all([
    consultaMetas('abertas', true),
    consultaMetas('finalizadas', true),
  ]);
  if (abertas.error) throw abertas.error;
  if (finalizadas.error) throw finalizadas.error;
  return { abertas: abertas.count ?? 0, finalizadas: finalizadas.count ?? 0 };
}

/**
 * Metas candidatas ao destaque do Início (RNF0005): abertas, com prazo vigente, das mais
 * novas para as mais antigas, no máximo `limite`. A comparação entre arrecadado e meta fica
 * no app (o PostgREST não compara duas colunas); com o limite, uma meta já atingida não
 * esconde a seguinte, salvo se as `limite` mais novas estiverem todas atingidas.
 */
export async function listarMetasEmDestaque(hoje: string, limite = 20): Promise<Meta[]> {
  const { data, error } = await supabase
    .from('metas_demandas')
    .select(colunasMeta)
    .eq('status', 'ABERTA')
    .or(`data_limite.is.null,data_limite.gte.${hoje}`)
    .order('criado_em', { ascending: false })
    .order('id', { ascending: false })
    .limit(limite);
  if (error) throw error;
  if (!Array.isArray(data)) throw new Error('Não foi possível carregar as metas.');
  return data.map(comoMeta);
}

// contribuicoes aponta duas vezes para usuarios (doador e validador): a FK define o embed.
// A RLS já limita: a gestão vê todas; o voluntário, só as próprias.
const colunasContribuicaoDoador = '*, usuarios!contribuicoes_usuario_id_fkey(nome)';

function comoContribuicoes(linhas: unknown): ContribuicaoComDoador[] {
  return ((linhas ?? []) as ContribuicaoComDoador[]).map(c => ({
    ...c,
    quantidade_oferecida: Number(c.quantidade_oferecida),
  }));
}

/** Uma página das contribuições já conferidas de uma meta, das mais novas (RNF0005). */
export async function listarConferidasMeta(
  id: number,
  desde: number,
): Promise<Pagina<ContribuicaoComDoador>> {
  const { data, error } = await supabase
    .from('contribuicoes')
    .select(colunasContribuicaoDoador)
    .eq('meta_id', id)
    .neq('status_validacao', 'PENDENTE')
    .order('data_envio', { ascending: false })
    .order('id', { ascending: false })
    .range(...intervaloPagina(desde));
  if (error) throw error;
  return cortarPagina(comoContribuicoes(data));
}

/**
 * Meta e contribuições para o detalhe: todas as pendentes (precisam ser conferidas) e a
 * primeira página das conferidas; `maisConferidas` indica que há outras (RNF0005).
 */
export async function carregarMeta(id: number): Promise<{
  meta: Meta;
  contribuicoes: ContribuicaoComDoador[];
  maisConferidas: boolean;
}> {
  const [meta, pendentes, conferidas] = await Promise.all([
    supabase.from('metas_demandas').select(colunasMeta).eq('id', id).single(),
    supabase
      .from('contribuicoes')
      .select(colunasContribuicaoDoador)
      .eq('meta_id', id)
      .eq('status_validacao', 'PENDENTE')
      .order('data_envio', { ascending: false }),
    listarConferidasMeta(id, 0),
  ]);
  if (meta.error) throw meta.error;
  if (pendentes.error) throw pendentes.error;
  return {
    meta: comoMeta(meta.data),
    contribuicoes: [...comoContribuicoes(pendentes.data), ...conferidas.itens],
    maisConferidas: conferidas.temMais,
  };
}

/**
 * Fila da gestão: contribuições PENDENTE de todas as metas, das mais antigas às mais
 * novas, uma página por vez (RNF0005).
 */
export async function listarPendentes(desde = 0): Promise<Pagina<ContribuicaoPendente>> {
  const { data, error } = await supabase
    .from('contribuicoes')
    .select(
      '*, usuarios!contribuicoes_usuario_id_fkey(nome), metas_demandas(id, titulo, tipo, unidade_medida)',
    )
    .eq('status_validacao', 'PENDENTE')
    .order('data_envio', { ascending: true })
    .order('id', { ascending: true })
    .range(...intervaloPagina(desde));
  if (error) throw error;
  if (!Array.isArray(data)) throw new Error('Não foi possível carregar a fila de conferência.');
  return cortarPagina(
    data.map(c => ({
      ...c,
      quantidade_oferecida: Number(c.quantidade_oferecida),
    })) as ContribuicaoPendente[],
  );
}

export async function contarPendentes(): Promise<number> {
  const { count, error } = await supabase
    .from('contribuicoes')
    .select('id', { count: 'exact', head: true })
    .eq('status_validacao', 'PENDENTE');
  if (error) throw error;
  return count ?? 0;
}

function consultaMinhas(usuarioId: string, filtro: FiltroContribuicoes, contar: boolean) {
  const base = supabase
    .from('contribuicoes')
    .select(
      contar ? 'id' : '*, metas_demandas(id, titulo, tipo, unidade_medida, status)',
      contar ? { count: 'exact', head: true } : {},
    )
    .eq('usuario_id', usuarioId);
  return filtro === 'TODAS' ? base : base.eq('status_validacao', filtro);
}

/** Uma página das contribuições do usuário na situação escolhida (RF0011, RNF0005). */
export async function minhasContribuicoesMetas(
  usuarioId: string,
  filtro: FiltroContribuicoes,
  desde: number,
): Promise<Pagina<MinhaContribuicaoMeta>> {
  const { data, error } = await consultaMinhas(usuarioId, filtro, false)
    .order('data_envio', { ascending: false })
    .order('id', { ascending: false })
    .range(...intervaloPagina(desde));
  if (error) throw error;
  if (!Array.isArray(data)) throw new Error('Não foi possível carregar suas contribuições.');
  return cortarPagina(
    (data as unknown as MinhaContribuicaoMeta[]).map(c => ({
      ...c,
      quantidade_oferecida: Number(c.quantidade_oferecida),
    })),
  );
}

/** Quantidade das contribuições do usuário em cada situação, sem baixar as linhas. */
export async function contarMinhasContribuicoes(
  usuarioId: string,
): Promise<Record<FiltroContribuicoes, number>> {
  const filtros: FiltroContribuicoes[] = ['TODAS', 'PENDENTE', 'APROVADA', 'RECUSADA'];
  const respostas = await Promise.all(filtros.map(f => consultaMinhas(usuarioId, f, true)));
  const contagem = { TODAS: 0, PENDENTE: 0, APROVADA: 0, RECUSADA: 0 };
  respostas.forEach((r, i) => {
    if (r.error) throw r.error;
    contagem[filtros[i]] = r.count ?? 0;
  });
  return contagem;
}

export async function salvarMeta(id: number | null, campos: MetaFormulario): Promise<void> {
  const { data, error } =
    id === null
      ? await supabase.from('metas_demandas').insert(campos).select('id')
      : await supabase.from('metas_demandas').update(campos).eq('id', id).select('id');
  if (error) throw error;
  if (!data?.length) throw new Error('A meta não foi salva. Confira se sua conta é da gestão.');
}

export async function alterarStatusMeta(id: number, status: Meta['status']): Promise<void> {
  const { data, error } = await supabase
    .from('metas_demandas')
    .update({ status })
    .eq('id', id)
    .select('id');
  if (error) throw error;
  if (!data?.length) throw new Error('A meta não foi atualizada.');
}

/**
 * Envia o comprovante (JPEG, PNG ou WebP em base64) ao bucket privado e devolve
 * o caminho; o registro da contribuição usa esse caminho. Sem imagem, não envia nada.
 */
async function comComprovante(
  base64: string | null,
  inserir: (caminho: string | null) => Promise<void>,
): Promise<void> {
  await declararComComprovante(
    base64 === null ? null : imagemComprovante(base64),
    async imagem => {
      const { data: caminho, error: erroCaminho } = await supabase.rpc('comprovante_caminho', {
        p_ext: imagem.extensao,
      });
      if (erroCaminho) throw erroCaminho;
      if (!caminho) throw new Error('Não foi possível preparar o envio do comprovante.');
      const { error } = await supabase.storage
        .from(BUCKET_COMPROVANTES)
        .upload(caminho, imagem.arquivo, {
          contentType: imagem.tipo,
          upsert: false,
          cacheControl: '60',
        });
      if (error) throw new Error('Falha no envio do comprovante: ' + error.message);
      return caminho;
    },
    async caminho => {
      await supabase.storage.from(BUCKET_COMPROVANTES).remove([caminho]);
    },
    inserir,
  );
}

/** Voluntário declara o que enviou; fica PENDENTE até a gestão conferir. */
export async function declararContribuicao(
  metaId: number,
  usuarioId: string,
  quantidade: number,
  comprovanteBase64: string | null = null,
): Promise<void> {
  await comComprovante(comprovanteBase64, async caminho => {
    const { error } = await supabase.from('contribuicoes').insert({
      meta_id: metaId,
      usuario_id: usuarioId,
      quantidade_oferecida: quantidade,
      ...(caminho ? { url_comprovante: caminho } : {}),
    });
    if (error) throw error;
  });
}

/** URL assinada de curta duração; o bucket é privado. */
export async function urlComprovante(caminho: string): Promise<string> {
  const { data, error } = await supabase.storage
    .from(BUCKET_COMPROVANTES)
    .createSignedUrl(caminho, 60);
  if (error) throw error;
  if (!data?.signedUrl) throw new Error('Comprovante indisponível.');
  return data.signedUrl;
}

/** Gestão registra o que recebeu em mãos; entra APROVADA com ela como validadora. */
export async function registrarRecebimento(params: {
  metaId: number;
  doadorId: string;
  gestaoId: string;
  quantidade: number;
  observacao: string | null;
  comprovanteBase64?: string | null;
}): Promise<void> {
  await comComprovante(params.comprovanteBase64 ?? null, async caminho => {
    const { error } = await supabase.from('contribuicoes').insert({
      meta_id: params.metaId,
      usuario_id: params.doadorId,
      quantidade_oferecida: params.quantidade,
      status_validacao: 'APROVADA',
      validado_por: params.gestaoId,
      // A restrição de coerência exige o campo; o gatilho contribuicoes_carimbo
      // (20261209120000) troca pelo horário do servidor.
      validado_em: new Date().toISOString(),
      observacao_validacao: params.observacao,
      ...(caminho ? { url_comprovante: caminho } : {}),
    });
    if (error) throw error;
  });
}

export async function validarContribuicao(
  id: number,
  gestaoId: string,
  aprovada: boolean,
  observacao: string | null,
): Promise<void> {
  const { data, error } = await supabase
    .from('contribuicoes')
    .update({
      status_validacao: aprovada ? 'APROVADA' : 'RECUSADA',
      validado_por: gestaoId,
      // A restrição de coerência exige o campo; o gatilho contribuicoes_carimbo
      // (20261209120000) troca pelo horário do servidor.
      validado_em: new Date().toISOString(),
      observacao_validacao: observacao,
    })
    .eq('id', id)
    .eq('status_validacao', 'PENDENTE')
    .select('id');
  if (error) throw error;
  if (!data?.length) throw new Error('Esta contribuição já foi conferida. Atualize a tela.');
}

export async function listarVoluntarios(): Promise<{ id: string; nome: string }[]> {
  const { data, error } = await supabase
    .from('usuarios')
    .select('id, nome')
    .eq('tipo_perfil', 'VOLUNTARIO')
    .is('exclusao_concluida_em', null)
    .order('nome');
  if (error) throw error;
  return data ?? [];
}

export async function carregarPix(): Promise<Pix> {
  const { data, error } = await supabase
    .from('configuracao_instituicao')
    .select('chave_pix, nome_beneficiario_pix')
    .maybeSingle();
  if (error) throw error;
  return {
    chave_pix: data?.chave_pix ?? null,
    nome_beneficiario_pix: data?.nome_beneficiario_pix ?? null,
  };
}

export const rotuloTipoMeta: Record<TipoMeta, string> = {
  FINANCEIRA: 'Em dinheiro (PIX)',
  MATERIAL: 'Material',
};
