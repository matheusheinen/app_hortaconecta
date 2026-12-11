import { useCallback, useRef, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { mensagemErro } from '@/compartilhado/utils/erros';
import { juntarPaginas } from '@/compartilhado/paginacao';

type ItemPagina = { id: number; data_publicacao: string };
type CarregarPagina<T> = (
  antes: { data: string; id: number } | null,
) => Promise<{ itens: T[]; temMais: boolean }>;

/**
 * Feed paginado do Diário (RF0013): carrega a primeira página ao focar a tela
 * e as seguintes em "Carregar mais". Respostas de uma carga anterior são
 * ignoradas, como em useConsulta. O feed completo usa `listarDiarioPagina`; o
 * convidado, `listarTextosDiario`. A função precisa ser estável (definida fora do componente).
 */
export function usePaginasDiario<T extends ItemPagina>(listar: CarregarPagina<T>) {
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
      const pagina = await listar(null);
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
    const ultimo = itens?.at(-1);
    if (!ultimo || ocupado.current) return;
    const atual = sequencia.current;
    ocupado.current = true;
    setCarregandoMais(true);
    setErro(null);
    try {
      const pagina = await listar({ data: ultimo.data_publicacao, id: ultimo.id });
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
