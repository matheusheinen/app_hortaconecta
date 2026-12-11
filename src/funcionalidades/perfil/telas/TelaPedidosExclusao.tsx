import React, { useCallback } from 'react';
import { Text } from 'react-native';
import { Aviso, Botao } from '@/compartilhado/componentes/Ui';
import { CartaoFluxo, TelaFluxo } from '@/compartilhado/componentes/TelaFluxo';
import { useAcao } from '@/compartilhado/hooks/useAcao';
import { useConsulta } from '@/compartilhado/hooks/useConsulta';
import { confirmarAcao } from '@/compartilhado/utils/confirmar';
import { tipo } from '@/compartilhado/tema';
import { concluirPedidoExclusao, listarPedidosExclusao, type PedidoExclusao } from '../apiExclusao';

const explicacao =
  'Ao concluir, o nome vira "Usuário removido" e saem CPF, endereço, telefone, foto, habilidades, candidaturas sem presença, notificações e o acesso à conta. Presenças confirmadas e doações continuam nos totais, sem identificação. Não dá para desfazer.';

/** Pedidos de exclusão de dados dos voluntários (B34, LGPD), concluídos pela gestão. */
export function TelaPedidosExclusao({ voltar }: { voltar: () => void }) {
  const { dados, erro, carregando, carregar } = useConsulta(
    useCallback(() => listarPedidosExclusao(), []),
  );
  const acao = useAcao();

  function concluir(pedido: PedidoExclusao) {
    confirmarAcao(
      `Remover os dados de ${pedido.nome}?`,
      explicacao,
      'Remover dados',
      () => {
        void acao.executar(async () => {
          await concluirPedidoExclusao(pedido.id);
          await carregar();
        });
      },
      true,
    );
  }

  return (
    <TelaFluxo
      titulo="Pedidos de exclusão"
      voltar={voltar}
      erro={erro}
      carregando={carregando && !dados}
      atualizar={() => void carregar()}
    >
      <Text style={tipo.apoio}>
        Voluntários que pediram a exclusão dos seus dados (LGPD). Avise a pessoa pelo contato
        combinado depois de concluir.
      </Text>
      {acao.erro ? <Aviso mensagem={acao.erro} /> : null}
      {dados && !dados.length ? (
        <CartaoFluxo>
          <Text style={tipo.corpo}>Nenhum pedido em aberto.</Text>
        </CartaoFluxo>
      ) : null}
      {dados?.map(pedido => (
        <CartaoFluxo key={pedido.id}>
          <Text style={tipo.secao}>{pedido.nome}</Text>
          <Text style={tipo.apoio}>
            Pedido em {new Date(pedido.exclusao_solicitada_em).toLocaleDateString('pt-BR')}
          </Text>
          <Botao
            titulo="Remover dados"
            variante="destrutivo"
            carregando={acao.ocupado}
            onPress={() => concluir(pedido)}
          />
        </CartaoFluxo>
      ))}
    </TelaFluxo>
  );
}
