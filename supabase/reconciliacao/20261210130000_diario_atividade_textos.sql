-- RF0013: duas complementações do Diário.
--
-- 1. Vínculo opcional com uma atividade. A coluna atividade_id já existe (FK com
--    ON DELETE SET NULL); faltava a gestão poder gravá-la. A nova RPC de 9 parâmetros
--    reaproveita a de 8 (gestão, revisão e regra das imagens com menores) e grava o
--    vínculo, só quando ele muda, para não somar outra revisão à toa. A de 8 continua
--    chamável: versões antigas do app salvam sem mexer no vínculo.
--
-- 2. Textos para o convidado (UC02). A tabela e as imagens continuam fechadas a ele
--    (diario_sem_convidado e diario_storage_sem_convidado, da reconciliação do
--    convidado). `diario_listar_textos` devolve só o que já é público para qualquer
--    conta: título, texto, data e atividade das publicações PUBLICADAS, sem imagem,
--    sem autor e sem a marcação de menores. `tem_imagem` permite ao app avisar que a
--    publicação tem foto, visível com uma conta.
--
-- Depende de 20261108120000_diario_menores.sql. Idempotente. Não usar db push.
BEGIN;
SET LOCAL search_path = public, pg_catalog;
SET LOCAL lock_timeout = '5s';

DO $preflight$
BEGIN
  IF to_regprocedure('public.diario_salvar_revisao(bigint,text,text,text,text,integer,boolean,boolean)') IS NULL THEN
    RAISE EXCEPTION 'Pré-condição: aplique antes 20261108120000_diario_menores.sql.';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public'
      AND table_name = 'diario_transparencia' AND column_name = 'atividade_id') THEN
    RAISE EXCEPTION 'Pré-condição: coluna diario_transparencia.atividade_id ausente.';
  END IF;
END $preflight$;

CREATE OR REPLACE FUNCTION public.diario_salvar_revisao(
  p_id bigint, p_titulo text, p_texto text, p_status text, p_imagem text, p_revisao integer,
  p_imagem_com_menores boolean, p_autorizacao_responsaveis boolean, p_atividade bigint
) RETURNS bigint
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  salvo bigint;
BEGIN
  IF NOT voluntariado_privado.gestao() THEN RAISE EXCEPTION 'Somente a gestão pode publicar.'; END IF;
  IF p_atividade IS NOT NULL
     AND NOT EXISTS (SELECT 1 FROM public.atividades WHERE id = p_atividade) THEN
    RAISE EXCEPTION 'Atividade não encontrada. Escolha outra ou publique sem vínculo.';
  END IF;
  salvo := public.diario_salvar_revisao(p_id, p_titulo, p_texto, p_status, p_imagem, p_revisao,
    p_imagem_com_menores, p_autorizacao_responsaveis);
  UPDATE public.diario_transparencia SET atividade_id = p_atividade
   WHERE id = salvo AND atividade_id IS DISTINCT FROM p_atividade;
  RETURN salvo;
END $$;

REVOKE ALL ON FUNCTION public.diario_salvar_revisao(bigint,text,text,text,text,integer,boolean,boolean,bigint)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.diario_salvar_revisao(bigint,text,text,text,text,integer,boolean,boolean,bigint)
  TO authenticated;

-- Mesmo cursor de diario_listar_pagina: (data_publicacao, id), da mais nova para a mais antiga.
CREATE OR REPLACE FUNCTION public.diario_listar_textos(
  p_antes_data timestamptz DEFAULT NULL,
  p_antes_id bigint DEFAULT NULL,
  p_limite integer DEFAULT 20
) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT coalesce(jsonb_agg(jsonb_build_object(
      'id', d.id, 'titulo', d.titulo, 'texto', coalesce(d.texto, d.descricao_curta),
      'data_publicacao', d.data_publicacao, 'atividade_id', d.atividade_id,
      'atividade_titulo', a.titulo, 'tem_imagem', d.imagem_caminho IS NOT NULL)
    ORDER BY d.data_publicacao DESC, d.id DESC), '[]'::jsonb)
  FROM (
    SELECT * FROM public.diario_transparencia t
     WHERE t.status = 'PUBLICADA'
       AND (p_antes_data IS NULL
         OR (t.data_publicacao, t.id) < (p_antes_data, coalesce(p_antes_id, 9223372036854775807)))
     ORDER BY t.data_publicacao DESC, t.id DESC
     LIMIT least(greatest(coalesce(p_limite, 20), 1), 50)
  ) d
  LEFT JOIN public.atividades a ON a.id = d.atividade_id;
$$;

REVOKE ALL ON FUNCTION public.diario_listar_textos(timestamptz,bigint,integer)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.diario_listar_textos(timestamptz,bigint,integer) TO authenticated;

COMMIT;
