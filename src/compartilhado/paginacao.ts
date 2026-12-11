/**
 * Paginação das listas longas (RNF0005). Cada página pede uma linha a mais que o
 * tamanho para saber se há outra, sem contar o total no servidor.
 */
export const TAMANHO_PAGINA = 20;

export type Pagina<T> = { itens: T[]; temMais: boolean };

/** Intervalo inclusivo para `.range()` do PostgREST: TAMANHO_PAGINA + 1 linhas. */
export function intervaloPagina(desde: number): [number, number] {
  const inicio = Math.max(0, Math.floor(desde));
  return [inicio, inicio + TAMANHO_PAGINA];
}

/** Separa a linha extra pedida por `intervaloPagina`. */
export function cortarPagina<T>(linhas: T[]): Pagina<T> {
  return { itens: linhas.slice(0, TAMANHO_PAGINA), temMais: linhas.length > TAMANHO_PAGINA };
}

/** Acrescenta uma página à lista sem repetir item já exibido. */
export function juntarPaginas<T extends { id: number }>(atual: T[], nova: T[]): T[] {
  const vistos = new Set(atual.map(p => p.id));
  return [...atual, ...nova.filter(p => !vistos.has(p.id))];
}
