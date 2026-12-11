import React, { useCallback } from 'react';
import { useConsulta } from '@/compartilhado/hooks/useConsulta';
import { listarPedidosExclusao } from '../apiExclusao';
import { CartaoSecao } from './PerfilSecoes';

/** Atalho do perfil da gestão para os pedidos de exclusão de dados (B34). */
export function AtalhoPedidosExclusao({ abrir }: { abrir: () => void }) {
  const { dados } = useConsulta(useCallback(() => listarPedidosExclusao(), []));
  if (!dados) return null;
  const total = dados.length;
  return (
    <CartaoSecao
      titulo="Pedidos de exclusão de dados"
      resumo={
        total === 0
          ? 'Nenhum pedido em aberto.'
          : `${total} ${total === 1 ? 'pedido aguarda' : 'pedidos aguardam'} a gestão.`
      }
      simbolo="🗂"
      completa={total === 0}
      onPress={abrir}
    />
  );
}
