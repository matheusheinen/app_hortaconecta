import { useCallback, useRef, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { mensagemErro } from '../utils/erros';
import { juntarPaginas, type Pagina } from '../paginacao';

/**
 * Lista paginada por posição (RNF0005): carrega a primeira página ao focar a tela, ou
 * quando `listar` muda (troca de aba), e as seguintes em "Ver mais". Respostas de uma
 * carga anterior são ignoradas, como em useConsulta. `listar` precisa ser estável
 * (useCallback com as dependências do filtro).
 */
export function useListaPaginada<T extends { id: number }>(
  listar: (desde: number) => Promise<Pagina<T>>,
) {
  const [itens, setItens] = useState<T[] | null>(null);
  const [temMais, setTemMais] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [carregandoMais, setCarregandoMais] = useState(false);
  const sequencia = useRef(0);
  const ocupado = useRef(false);

  const carregar = useCallback(async () => {
    const atual = ++sequencia.current;
    setCarregando(true);
    setErro(null);
    try {
      const pagina = await listar(0);
      if (atual !== sequencia.current) return;
      setItens(pagina.itens);
      setTemMais(pagina.temMais);
    } catch (falha) {
      if (atual !== sequencia.current) return;
      setItens(null);
      setErro(mensagemErro(falha));
    } finally {
      if (atual === sequencia.current) setCarregando(false);
    }
  }, [listar]);

  const carregarMais = useCallback(async () => {
    if (!itens || ocupado.current) return;
    const atual = sequencia.current;
    ocupado.current = true;
    setCarregandoMais(true);
    setErro(null);
    try {
      const pagina = await listar(itens.length);
      if (atual !== sequencia.current) return;
      setItens(anteriores => juntarPaginas(anteriores ?? [], pagina.itens));
      setTemMais(pagina.temMais);
    } catch (falha) {
      if (atual === sequencia.current) setErro(mensagemErro(falha));
    } finally {
      ocupado.current = false;
      setCarregandoMais(false);
    }
  }, [itens, listar]);

  useFocusEffect(
    useCallback(() => {
      void carregar();
      return () => {
        sequencia.current++;
      };
    }, [carregar]),
  );

  return { itens, temMais, erro, carregando, carregandoMais, carregar, carregarMais };
}
