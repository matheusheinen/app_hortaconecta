import React, { useCallback, useState } from 'react';
import { useSessaoAtual } from '@/funcionalidades/autenticacao/ContextoSessao';
import { Text } from 'react-native';
import { Botao } from '@/compartilhado/componentes/Ui';
import { CartaoFluxo, TelaFluxo } from '@/compartilhado/componentes/TelaFluxo';
import { useAcao } from '@/compartilhado/hooks/useAcao';
import { useConsulta } from '@/compartilhado/hooks/useConsulta';
import { BotaoVerMais } from '@/compartilhado/componentes/BotaoVerMais';
import { juntarPaginas } from '@/compartilhado/paginacao';
import { mensagemErro } from '@/compartilhado/utils/erros';
import { confirmarAcao } from '@/compartilhado/utils/confirmar';
import { formatarDataCurta, hojeIso } from '@/compartilhado/utils/datas';
import { tipo } from '@/compartilhado/tema';
import type { Meta } from '../tipos';
import {
  alterarStatusMeta,
  carregarMeta,
  listarConferidasMeta,
  type ContribuicaoComDoador,
} from '../api';
import { compartilharTexto } from '@/compartilhado/utils/compartilhar';
import { prazoVencido, recebendoContribuicoes, textoCompartilharMeta } from '../regras';
import { useConferencia } from '../useConferencia';
import { EtiquetaMeta, ProgressoMeta } from '../componentes/IndicadoresMeta';
import { PainelGestaoMeta } from '../componentes/PainelGestaoMeta';
import { PainelVoluntarioMeta } from '../componentes/PainelVoluntarioMeta';

export function TelaDetalheMeta({
  id,
  voltar,
  editar,
  registrar,
  minhas,
}: {
  id: number;
  voltar: () => void;
  editar: () => void;
  registrar: () => void;
  minhas: () => void;
}) {
  const { ehGestao, usuarioId, convidado, sair: criarConta } = useSessaoAtual();
  const consulta = useCallback(() => carregarMeta(id), [id]);
  const { dados, erro, carregando, carregar } = useConsulta(consulta);
  const acao = useAcao();
  const meta = dados?.meta;
  const hoje = hojeIso();
  // Páginas extras do histórico; valem só para a carga atual (somem ao recarregar).
  const [extras, setExtras] = useState<{
    de: typeof dados;
    itens: ContribuicaoComDoador[];
    temMais: boolean;
  } | null>(null);
  const [carregandoMais, setCarregandoMais] = useState(false);
  const [erroMais, setErroMais] = useState<string | null>(null);
  const extrasAtuais = extras && extras.de === dados ? extras : null;
  const contribuicoes = juntarPaginas(dados?.contribuicoes ?? [], extrasAtuais?.itens ?? []);
  const temMais = extrasAtuais ? extrasAtuais.temMais : (dados?.maisConferidas ?? false);
  async function verMais() {
    if (carregandoMais || !dados) return;
    setCarregandoMais(true);
    setErroMais(null);
    try {
      const conferidas = contribuicoes.filter(c => c.status_validacao !== 'PENDENTE').length;
      const pagina = await listarConferidasMeta(id, conferidas);
      setExtras({
        de: dados,
        itens: [...(extrasAtuais?.itens ?? []), ...pagina.itens],
        temMais: pagina.temMais,
      });
    } catch (falha) {
      setErroMais(mensagemErro(falha));
    } finally {
      setCarregandoMais(false);
    }
  }
  const rodapeHistorico = (
    <>
      {erroMais ? <Text style={tipo.apoio}>{erroMais}</Text> : null}
      <BotaoVerMais
        temMais={temMais}
        carregando={carregandoMais}
        onPress={() => void verMais()}
        rotulo="Ver contribuições anteriores"
      />
    </>
  );

  function mudarStatus(status: Meta['status'], titulo: string, texto: string) {
    confirmarAcao(titulo, texto, 'Confirmar', () => {
      void acao.executar(async () => {
        await alterarStatusMeta(id, status);
        await carregar();
      });
    });
  }
  const conferirContribuicao = useConferencia(acao, usuarioId, carregar);

  return (
    <TelaFluxo
      titulo="Detalhes da meta"
      voltar={voltar}
      erro={acao.erro ?? erro}
      carregando={carregando && !dados}
      atualizar={carregar}
    >
      {meta ? (
        <>
          <CartaoFluxo>
            <EtiquetaMeta meta={meta} />
            <Text style={tipo.secao}>{meta.titulo}</Text>
            <Text style={tipo.corpo}>{meta.descricao}</Text>
            <ProgressoMeta meta={meta} />
            <Text style={tipo.apoio}>
              {meta.data_limite
                ? `Prazo: ${formatarDataCurta(meta.data_limite)}`
                : 'Sem prazo definido'}{' '}
              · só contam doações confirmadas pela gestão.
            </Text>
            {meta.status === 'ABERTA' ? (
              <Botao
                titulo="Compartilhar meta"
                variante="contorno"
                onPress={() => {
                  void compartilharTexto(meta.titulo, textoCompartilharMeta(meta));
                }}
              />
            ) : null}
          </CartaoFluxo>
          {ehGestao ? (
            <PainelGestaoMeta
              meta={meta}
              contribuicoes={contribuicoes}
              rodapeHistorico={rodapeHistorico}
              ocupado={acao.ocupado}
              editar={editar}
              registrar={registrar}
              conferir={(c, aprovada, observacao) =>
                conferirContribuicao(c, meta, aprovada, observacao)
              }
              mudarStatus={mudarStatus}
            />
          ) : convidado ? (
            <CartaoFluxo>
              <Text style={tipo.secao}>Você está como convidado</Text>
              <Text style={tipo.corpo}>Crie uma conta para contribuir com esta meta.</Text>
              {criarConta ? <Botao titulo="Criar conta ou entrar" onPress={criarConta} /> : null}
            </CartaoFluxo>
          ) : (
            <PainelVoluntarioMeta
              meta={meta}
              contribuicoes={contribuicoes}
              rodapeHistorico={rodapeHistorico}
              recebendo={recebendoContribuicoes(meta, hoje)}
              vencido={prazoVencido(meta, hoje)}
              aoDeclarar={carregar}
              minhas={minhas}
            />
          )}
        </>
      ) : null}
    </TelaFluxo>
  );
}
