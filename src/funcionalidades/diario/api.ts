import { supabase } from '@/servicos/supabase';
import { validarResposta } from '@/compartilhado/esquemas';
import type { AtividadeVinculavel, AutorPublicacao, Publicacao, TextoDiario } from './tipos';
import {
  esquemaAutoresPublicacao,
  esquemaListaPublicacoes,
  esquemaPublicacao,
  esquemaTextosDiario,
} from './esquemas';
import { salvarDiarioComImagem, validarMenores, validarPublicacao } from './regras';
export const BUCKET_DIARIO = 'diario-imagens';
export async function listarDiario(): Promise<Publicacao[]> {
  const { data, error } = await supabase.rpc('diario_listar');
  if (error) throw error;
  return validarResposta(
    esquemaListaPublicacoes,
    data,
    'Não foi possível carregar as publicações.',
  );
}
/** Publicações por página no feed do Diário (RF0013). */
export const TAMANHO_PAGINA_DIARIO = 20;

/**
 * Uma página do feed, da mais nova para a mais antiga (RF0013). Pede uma
 * publicação a mais para saber se há outra página. Sem a RPC no banco
 * (PGRST202, migration 20261108130000 ainda não aplicada), cai para a lista inteira.
 */
export async function listarDiarioPagina(
  antes: { data: string; id: number } | null,
): Promise<{ itens: Publicacao[]; temMais: boolean }> {
  const { data, error } = await supabase.rpc('diario_listar_pagina', {
    p_antes_data: antes?.data ?? null,
    p_antes_id: antes?.id ?? null,
    p_limite: TAMANHO_PAGINA_DIARIO + 1,
  });
  if (error?.code === 'PGRST202') {
    return antes ? { itens: [], temMais: false } : { itens: await listarDiario(), temMais: false };
  }
  if (error) throw error;
  const lista = validarResposta(
    esquemaListaPublicacoes,
    data,
    'Não foi possível carregar as publicações.',
  );
  return {
    itens: lista.slice(0, TAMANHO_PAGINA_DIARIO),
    temMais: lista.length > TAMANHO_PAGINA_DIARIO,
  };
}
/**
 * As publicações mais recentes visíveis ao usuário, para o resumo do Início (RNF0005).
 * Pede poucas: a RLS já esconde as ocultas de quem não é gestão.
 */
export async function ultimasPublicacoes(limite = 5): Promise<Publicacao[]> {
  const { data, error } = await supabase.rpc('diario_listar_pagina', {
    p_antes_data: null,
    p_antes_id: null,
    p_limite: limite,
  });
  if (error) throw error;
  return validarResposta(
    esquemaListaPublicacoes,
    data,
    'Não foi possível carregar as publicações.',
  );
}

/** Uma página só com os textos publicados, para o convidado (UC02). Mesmo cursor do feed. */
export async function listarTextosDiario(
  antes: { data: string; id: number } | null,
): Promise<{ itens: TextoDiario[]; temMais: boolean }> {
  const { data, error } = await supabase.rpc('diario_listar_textos', {
    p_antes_data: antes?.data ?? null,
    p_antes_id: antes?.id ?? null,
    p_limite: TAMANHO_PAGINA_DIARIO + 1,
  });
  if (error) throw error;
  const lista = validarResposta(
    esquemaTextosDiario,
    data,
    'Não foi possível carregar as publicações.',
  );
  return {
    itens: lista.slice(0, TAMANHO_PAGINA_DIARIO),
    temMais: lista.length > TAMANHO_PAGINA_DIARIO,
  };
}

/**
 * Atividades que a gestão pode vincular a uma publicação: as não arquivadas, das mais
 * recentes para as mais antigas, e a já vinculada, mesmo que tenha sido arquivada.
 */
export async function listarAtividadesVinculaveis(
  vinculada: number | null,
): Promise<AtividadeVinculavel[]> {
  const { data, error } = await supabase
    .from('atividades')
    .select('id, titulo, data_hora_prevista')
    .is('arquivada_em', null)
    .order('data_hora_prevista', { ascending: false })
    .limit(30);
  if (error) throw error;
  const lista = data ?? [];
  if (vinculada === null || lista.some(a => a.id === vinculada)) return lista;
  const extra = await supabase
    .from('atividades')
    .select('id, titulo, data_hora_prevista')
    .eq('id', vinculada)
    .maybeSingle();
  if (extra.error) throw extra.error;
  return extra.data ? [extra.data, ...lista] : lista;
}

/** Título da atividade vinculada, ou null se ela não estiver visível. */
export async function tituloAtividade(id: number): Promise<string | null> {
  const { data, error } = await supabase
    .from('atividades')
    .select('titulo')
    .eq('id', id)
    .maybeSingle();
  if (error) throw error;
  return data?.titulo ?? null;
}

export async function detalheDiario(id: number): Promise<Publicacao> {
  const { data, error } = await supabase.rpc('diario_detalhe', { p_id: id });
  if (error) throw error;
  return validarResposta(esquemaPublicacao, data, 'Publicação não encontrada ou indisponível.');
}

/** Dados mínimos dos autores visíveis no Diário, com URLs temporárias para suas fotos. */
export async function listarAutoresDiario(ids: string[]): Promise<AutorPublicacao[]> {
  if (!ids.length) return [];
  const { data, error } = await supabase.rpc('diario_autores', { p_autores: ids });
  if (error) throw error;
  const autores = validarResposta(
    esquemaAutoresPublicacao,
    data,
    'Não foi possível carregar os autores das publicações.',
  );
  return Promise.all(
    autores.map(async autor => {
      if (!autor.foto_perfil) return { ...autor, foto_url: null };
      try {
        const { data: imagem, error: erroImagem } = await supabase.storage
          .from('perfil-fotos')
          .createSignedUrl(autor.foto_perfil, 300);
        return { ...autor, foto_url: erroImagem ? null : (imagem?.signedUrl ?? null) };
      } catch {
        return { ...autor, foto_url: null };
      }
    }),
  );
}

export async function salvarDiario(dados: {
  revisao?: number | null;
  id: number | null;
  titulo: string;
  texto: string;
  status: 'PUBLICADA' | 'OCULTA';
  imagem: string | null;
  base64: string | null;
  comMenores: boolean;
  autorizacao: boolean;
  atividade: number | null;
}): Promise<number> {
  validarPublicacao(dados.titulo, dados.texto);
  const temImagem = dados.base64 !== null || dados.imagem !== null;
  validarMenores(temImagem, dados.comMenores, dados.autorizacao);
  return salvarDiarioComImagem(
    dados.base64,
    dados.imagem,
    async arquivo => {
      const { data: caminho, error: erroCaminho } = await supabase.rpc('diario_caminho', {
        p_ext: 'jpg',
      });
      if (erroCaminho) throw erroCaminho;
      if (!caminho) throw new Error('Não foi possível preparar o envio da imagem.');
      const { error } = await supabase.storage.from(BUCKET_DIARIO).upload(caminho, arquivo, {
        contentType: 'image/jpeg',
        upsert: false,
        cacheControl: '60',
      });
      if (error) throw new Error('Falha no envio da imagem: ' + error.message);
      return caminho;
    },
    async caminho => {
      const { data, error } = await supabase.rpc('diario_salvar_revisao', {
        p_revisao: dados.revisao ?? null,
        p_id: dados.id,
        p_titulo: dados.titulo.trim(),
        p_texto: dados.texto.trim(),
        p_status: dados.status,
        p_imagem: caminho,
        p_imagem_com_menores: caminho !== null && dados.comMenores,
        p_autorizacao_responsaveis: caminho !== null && dados.comMenores && dados.autorizacao,
        p_atividade: dados.atividade,
      });
      if (error) throw error;
      if (data === null)
        throw new Error('Não foi possível confirmar o salvamento. Recarregue o Diário.');
      return data;
    },
  );
}
export async function statusDiario(id: number, status: 'PUBLICADA' | 'OCULTA', revisao: number) {
  const { error } = await supabase.rpc('diario_status_revisao', {
    p_id: id,
    p_status: status,
    p_revisao: revisao,
  });
  if (error) throw error;
}
/**
 * A publicação sai do banco primeiro; só então a imagem fica sem vínculo e o
 * Storage aceita apagá-la. Se a remoção do arquivo falhar, ele fica solto
 * (invisível à comunidade) sem desfazer a exclusão já confirmada.
 */
export async function excluirDiario(id: number, revisao: number) {
  const { data: caminho, error } = await supabase.rpc('diario_excluir_revisao', {
    p_id: id,
    p_revisao: revisao,
  });
  if (error) throw error;
  if (!caminho) return;
  try {
    await supabase.storage.from(BUCKET_DIARIO).remove([caminho]);
  } catch {
    /* arquivo fica sem vínculo */
  }
}
/**
 * Validade do link assinado da imagem (bucket privado). Cobre a rolagem de um feed
 * paginado; se vencer mesmo assim, `ImagemDiario` pede um link novo uma vez.
 */
export const VALIDADE_URL_DIARIO = 600;
export async function urlImagemDiario(caminho: string) {
  const { data, error } = await supabase.storage
    .from(BUCKET_DIARIO)
    .createSignedUrl(caminho, VALIDADE_URL_DIARIO);
  if (error) throw error;
  if (!data?.signedUrl) throw new Error('Imagem indisponível.');
  return data.signedUrl;
}
