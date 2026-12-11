import { supabase } from '@/servicos/supabase';

/** Data em que o usuário pediu a exclusão dos dados (RNF0004), ou null. */
export async function carregarSolicitacaoExclusao(usuarioId: string): Promise<string | null> {
  const { data, error } = await supabase
    .from('usuarios')
    .select('exclusao_solicitada_em')
    .eq('id', usuarioId)
    .single();
  if (error) throw error;
  return data.exclusao_solicitada_em;
}

/**
 * Só registra o pedido em `usuarios.exclusao_solicitada_em`; a remoção dos
 * dados é feita pela gestão, que guarda o que a lei exige manter.
 */
export async function solicitarExclusaoConta(): Promise<void> {
  const { error } = await supabase.rpc('solicitar_exclusao_conta');
  if (error) throw error;
}

export type PedidoExclusao = { id: string; nome: string; exclusao_solicitada_em: string };

/** Pedidos em aberto, do mais antigo ao mais novo. A RLS só mostra outros usuários à gestão. */
export async function listarPedidosExclusao(): Promise<PedidoExclusao[]> {
  const { data, error } = await supabase
    .from('usuarios')
    .select('id, nome, exclusao_solicitada_em')
    .not('exclusao_solicitada_em', 'is', null)
    .is('exclusao_concluida_em', null)
    .order('exclusao_solicitada_em', { ascending: true });
  if (error) throw error;
  return (data ?? []).flatMap(({ id, nome, exclusao_solicitada_em }) =>
    exclusao_solicitada_em ? [{ id, nome, exclusao_solicitada_em }] : [],
  );
}

/**
 * Conclui o pedido anonimizando a conta (RPC `gestao_anonimizar_usuario`). Depois apaga a
 * foto do bucket privado; se o Storage falhar, o arquivo fica sem vínculo e não é mais
 * exibido a ninguém, então o pedido continua concluído.
 */
export async function concluirPedidoExclusao(usuarioId: string): Promise<void> {
  const { data: foto, error } = await supabase.rpc('gestao_anonimizar_usuario', {
    p_usuario: usuarioId,
  });
  if (error) throw error;
  if (!foto) return;
  try {
    await supabase.storage.from('perfil-fotos').remove([foto]);
  } catch {
    /* arquivo fica sem vínculo */
  }
}
