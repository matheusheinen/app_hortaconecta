-- Limpeza das contas de convidado. Cada "Entrar como convidado" cria um usuário anônimo
-- em auth.users (20261006180000_convidado.sql) que nunca era removido. Uma rotina diária
-- do pg_cron (já ligado para as notificações) apaga contas anônimas sem uso há 7 dias:
-- sem login nem renovação de sessão nesse período. Convidados não escrevem dados, então a
-- cascata leva só o registro em usuarios. Quem volta depois disso entra de novo como
-- convidado. Contas com e-mail nunca são tocadas.
-- Depende do convidado (20261006180000). Idempotente. Não usar db push.
BEGIN;
SET LOCAL search_path = public, pg_catalog;
SET LOCAL lock_timeout = '5s';

DO $preflight$
BEGIN
  IF to_regprocedure('public.e_convidado()') IS NULL THEN
    RAISE EXCEPTION 'Pré-condição: aplique antes 20261006180000_convidado.sql.';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'auth'
      AND table_name = 'users' AND column_name = 'is_anonymous')
     OR to_regclass('auth.sessions') IS NULL THEN
    RAISE EXCEPTION 'Pré-condição: auth.users.is_anonymous ou auth.sessions ausentes.';
  END IF;
END $preflight$;

CREATE OR REPLACE FUNCTION voluntariado_privado.limpar_convidados(p_dias integer DEFAULT 7)
RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  removidos integer;
BEGIN
  IF p_dias IS NULL OR p_dias < 1 THEN
    RAISE EXCEPTION 'Informe ao menos 1 dia.';
  END IF;
  -- Lotes de até 1000 por execução, para não segurar o banco; o resto sai no dia seguinte.
  WITH antigos AS (
    SELECT u.id
      FROM auth.users u
     WHERE u.is_anonymous
       AND u.email IS NULL
       AND greatest(u.created_at, u.last_sign_in_at,
             (SELECT max(s.updated_at) FROM auth.sessions s WHERE s.user_id = u.id))
           < now() - make_interval(days => p_dias)
     LIMIT 1000
  )
  DELETE FROM auth.users u USING antigos WHERE u.id = antigos.id;
  GET DIAGNOSTICS removidos = ROW_COUNT;
  RETURN removidos;
END $$;

REVOKE ALL ON FUNCTION voluntariado_privado.limpar_convidados(integer)
  FROM PUBLIC, anon, authenticated, service_role;

DO $cron$
BEGIN
  IF to_regnamespace('cron') IS NOT NULL THEN
    -- Mesmo nome substitui o agendamento anterior, então reaplicar não duplica.
    PERFORM cron.schedule('convidados-limpeza', '15 4 * * *',
      'SELECT voluntariado_privado.limpar_convidados(7)');
  END IF;
END $cron$;

COMMIT;
