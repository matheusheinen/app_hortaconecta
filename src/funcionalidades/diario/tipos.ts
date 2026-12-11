export type Publicacao = {
  revisao: number;
  id: number;
  titulo: string;
  texto: string | null;
  descricao_curta: string | null;
  status: 'PUBLICADA' | 'OCULTA';
  imagem_caminho: string | null;
  /** B26: a imagem mostra crianças ou adolescentes. */
  imagem_com_menores: boolean;
  /** B26: a gestão declarou ter a autorização dos responsáveis. */
  autorizacao_responsaveis: boolean;
  data_publicacao: string;
  autor_id: string;
  atualizado_em: string;
  /** Atividade a que a publicação se refere (opcional, RF0013). */
  atividade_id: number | null;
};

/** Publicação vista pelo convidado: só o texto, sem imagem nem autor (UC02). */
export type TextoDiario = {
  id: number;
  titulo: string;
  texto: string | null;
  data_publicacao: string;
  atividade_id: number | null;
  atividade_titulo: string | null;
  tem_imagem: boolean;
};

/** Atividade que a gestão pode vincular a uma publicação. */
export type AtividadeVinculavel = { id: number; titulo: string; data_hora_prevista: string };

/** Identidade mínima exibida na assinatura de uma publicação pública. */
export type AutorPublicacao = {
  id: string;
  nome: string;
  foto_perfil: string | null;
  foto_url: string | null;
};
