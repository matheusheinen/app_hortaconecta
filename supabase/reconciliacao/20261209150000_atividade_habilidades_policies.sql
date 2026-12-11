-- Versiona as policies de atividade_habilidades (áreas da tarefa, usadas nas sugestões do
-- Início). Elas foram criadas no remoto pela migration 20260927230000_areas_da_atividade,
-- que nunca entrou no repositório; o texto abaixo é o do catálogo remoto
-- (tests/fixtures/reconciliacao-mvp-remoto.sql). No remoto atual este arquivo não muda
-- nada: cada policy só é criada se ainda não existir. Serve para que um banco novo tenha o
-- mesmo contrato. Não usar db push.
BEGIN;
SET LOCAL search_path = public, pg_catalog;
SET LOCAL lock_timeout = '5s';

DO $preflight$
BEGIN
  IF to_regclass('public.atividade_habilidades') IS NULL OR to_regclass('public.atividades') IS NULL
     OR to_regprocedure('public.e_ong(uuid)') IS NULL THEN
    RAISE EXCEPTION 'Pré-condição: atividades, atividade_habilidades ou e_ong() ausentes.';
  END IF;
END $preflight$;

ALTER TABLE public.atividade_habilidades ENABLE ROW LEVEL SECURITY;

DO $policies$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public'
      AND tablename = 'atividade_habilidades'
      AND policyname = 'atividade_habilidades: leitura por autenticados') THEN
    CREATE POLICY "atividade_habilidades: leitura por autenticados" ON public.atividade_habilidades
      AS PERMISSIVE FOR SELECT TO authenticated USING (true);
  END IF;

  -- A gestão marca e desmarca áreas; o autor também, enquanto a atividade aguarda aprovação.
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public'
      AND tablename = 'atividade_habilidades'
      AND policyname = 'atividade_habilidades: quem edita a atividade marca') THEN
    CREATE POLICY "atividade_habilidades: quem edita a atividade marca" ON public.atividade_habilidades
      AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (EXISTS (
        SELECT 1 FROM public.atividades a
         WHERE a.id = atividade_habilidades.atividade_id
           AND (public.e_ong() OR (a.autor_id = (SELECT auth.uid())
                AND a.status = 'PENDENTE_APROVACAO'::public.status_atividade))));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public'
      AND tablename = 'atividade_habilidades'
      AND policyname = 'atividade_habilidades: quem edita a atividade desmarca') THEN
    CREATE POLICY "atividade_habilidades: quem edita a atividade desmarca" ON public.atividade_habilidades
      AS PERMISSIVE FOR DELETE TO authenticated USING (EXISTS (
        SELECT 1 FROM public.atividades a
         WHERE a.id = atividade_habilidades.atividade_id
           AND (public.e_ong() OR (a.autor_id = (SELECT auth.uid())
                AND a.status = 'PENDENTE_APROVACAO'::public.status_atividade))));
  END IF;
END $policies$;

COMMIT;
