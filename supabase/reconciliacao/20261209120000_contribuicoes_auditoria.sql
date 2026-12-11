-- RNF0007: auditoria das contribuições. Fecha duas brechas que sobraram depois do B23:
--   * a policy "contribuicoes: só a gestão exclui" deixava a gestão apagar uma
--     contribuição já conferida, desfazendo o total arrecadado sem deixar rastro.
--     Uma policy RESTRICTIVE passa a permitir DELETE só de contribuição PENDENTE.
--     Exclusões em cascata (remoção de usuário pela LGPD, feita pelo administrador)
--     não passam por RLS e continuam funcionando;
--   * `validado_em` e `data_envio` vinham do relógio do aparelho. O gatilho
--     `contribuicoes_carimbo` grava a hora do servidor: `data_envio` em todo INSERT e
--     `validado_em` (com `validado_por` = quem está logado) quando a contribuição
--     sai de PENDENTE, seja na conferência ou no registro de doação recebida.
-- O app continua enviando `validado_em`; o valor é sobrescrito aqui, então a ordem
-- de implantação (app ou banco primeiro) não importa.
-- Depende da conferência (20261023210000). Idempotente. Não usar db push.
BEGIN;
SET LOCAL search_path = public, pg_catalog;
SET LOCAL lock_timeout = '5s';

DO $preflight$
BEGIN
  IF to_regclass('public.contribuicoes') IS NULL THEN
    RAISE EXCEPTION 'Pré-condição: tabela public.contribuicoes ausente.';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_trigger
      WHERE tgrelid = 'public.contribuicoes'::regclass
        AND tgname = 'trg_contribuicoes_conferencia' AND NOT tgisinternal) THEN
    RAISE EXCEPTION 'Pré-condição: aplique antes 20261023210000_contribuicoes_conferencia.sql.';
  END IF;
END $preflight$;

CREATE OR REPLACE FUNCTION public.contribuicoes_carimbo() RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $$
declare
  conferindo boolean;
begin
  if tg_op = 'INSERT' then
    new.data_envio := now();
    conferindo := new.status_validacao <> 'PENDENTE';
  else
    conferindo := old.status_validacao = 'PENDENTE' and new.status_validacao <> 'PENDENTE';
  end if;

  if conferindo then
    new.validado_em := now();
    -- Sem JWT (administrador no SQL), mantém o validador informado.
    if auth.uid() is not null then
      new.validado_por := auth.uid();
    end if;
  end if;

  return new;
end;
$$;

REVOKE EXECUTE ON FUNCTION public.contribuicoes_carimbo() FROM PUBLIC, anon, authenticated;

-- O nome ordena este gatilho antes de trg_contribuicoes_conferencia, que continua
-- recusando qualquer alteração em contribuição já conferida.
DROP TRIGGER IF EXISTS trg_contribuicoes_carimbo ON public.contribuicoes;
CREATE TRIGGER trg_contribuicoes_carimbo
  BEFORE INSERT OR UPDATE ON public.contribuicoes
  FOR EACH ROW EXECUTE FUNCTION public.contribuicoes_carimbo();

DROP POLICY IF EXISTS contribuicoes_conferida_sem_delete ON public.contribuicoes;
CREATE POLICY contribuicoes_conferida_sem_delete ON public.contribuicoes
  AS RESTRICTIVE FOR DELETE TO anon, authenticated
  USING (status_validacao = 'PENDENTE');

COMMIT;
