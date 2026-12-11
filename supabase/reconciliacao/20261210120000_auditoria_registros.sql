-- RNF0007: campos de auditoria (criado_em e atualizado_em, timestamptz) nas tabelas
-- transacionais que ainda não os tinham.
--
-- Colunas novas e a carga dos registros que já existem:
--   voluntarios, ongs            criado_em = criado_em do usuário
--   configuracao_instituicao     criado_em = atualizado_em (não há data melhor)
--   inscricoes_atividades        criado_em = atualizado_em = data_inscricao
--   contribuicoes                criado_em = data_envio; atualizado_em = validado_em ou data_envio
--   diario_transparencia         criado_em = data_publicacao (atualizado_em já existia)
--   notificacoes                 atualizado_em = lida_em ou criado_em
--   usuario_habilidades,
--   atividade_habilidades        só criado_em (as linhas são inseridas e apagadas, nunca
--                                alteradas); carga = criado_em do usuário ou da atividade
--
-- O gatilho `auditoria_carimbo` grava a hora do servidor: no INSERT, criado_em e
-- atualizado_em; no UPDATE, mantém criado_em e renova atualizado_em. O cliente não
-- consegue forjar nenhum dos dois. Ele substitui o antigo `set_atualizado_em` em
-- voluntarios, ongs e configuracao_instituicao.
--
-- A carga roda com os gatilhos de usuário desligados só dentro desta transação: a
-- conferência recusa qualquer UPDATE em contribuição já conferida e o Diário incrementa
-- a revisão a cada UPDATE. Idempotente. Não usar db push.
BEGIN;
SET LOCAL search_path = public, pg_catalog;
SET LOCAL lock_timeout = '5s';

DO $preflight$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['usuarios','voluntarios','ongs','configuracao_instituicao',
    'inscricoes_atividades','contribuicoes','diario_transparencia','notificacoes',
    'usuario_habilidades','atividade_habilidades','atividades'] LOOP
    IF to_regclass('public.' || t) IS NULL THEN
      RAISE EXCEPTION 'Pré-condição: tabela public.% ausente.', t;
    END IF;
  END LOOP;
  IF to_regnamespace('voluntariado_privado') IS NULL THEN
    RAISE EXCEPTION 'Pré-condição: schema voluntariado_privado ausente.';
  END IF;
  -- ENABLE TRIGGER USER, mais abaixo, religaria um gatilho desligado de propósito.
  IF EXISTS (SELECT 1 FROM pg_trigger
      WHERE NOT tgisinternal AND tgenabled = 'D'
        AND tgrelid IN ('public.voluntarios'::regclass, 'public.ongs'::regclass,
          'public.configuracao_instituicao'::regclass, 'public.inscricoes_atividades'::regclass,
          'public.contribuicoes'::regclass, 'public.diario_transparencia'::regclass,
          'public.notificacoes'::regclass)) THEN
    RAISE EXCEPTION 'Há gatilho desligado numa das tabelas; revise antes de aplicar.';
  END IF;
END $preflight$;

CREATE OR REPLACE FUNCTION voluntariado_privado.auditoria_carimbo() RETURNS trigger
 LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF tg_op = 'INSERT' THEN
    NEW.criado_em := now();
  ELSE
    NEW.criado_em := OLD.criado_em;
  END IF;
  NEW.atualizado_em := now();
  RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION voluntariado_privado.auditoria_criacao() RETURNS trigger
 LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  NEW.criado_em := now();
  RETURN NEW;
END $$;

REVOKE ALL ON FUNCTION voluntariado_privado.auditoria_carimbo(),
  voluntariado_privado.auditoria_criacao() FROM PUBLIC, anon, authenticated, service_role;

-- ------------------------------------------------------------------ colunas
ALTER TABLE public.voluntarios ADD COLUMN IF NOT EXISTS criado_em timestamptz;
ALTER TABLE public.ongs ADD COLUMN IF NOT EXISTS criado_em timestamptz;
ALTER TABLE public.configuracao_instituicao ADD COLUMN IF NOT EXISTS criado_em timestamptz;
ALTER TABLE public.inscricoes_atividades
  ADD COLUMN IF NOT EXISTS criado_em timestamptz,
  ADD COLUMN IF NOT EXISTS atualizado_em timestamptz;
ALTER TABLE public.contribuicoes
  ADD COLUMN IF NOT EXISTS criado_em timestamptz,
  ADD COLUMN IF NOT EXISTS atualizado_em timestamptz;
ALTER TABLE public.diario_transparencia ADD COLUMN IF NOT EXISTS criado_em timestamptz;
ALTER TABLE public.notificacoes ADD COLUMN IF NOT EXISTS atualizado_em timestamptz;
ALTER TABLE public.usuario_habilidades ADD COLUMN IF NOT EXISTS criado_em timestamptz;
ALTER TABLE public.atividade_habilidades ADD COLUMN IF NOT EXISTS criado_em timestamptz;

-- ------------------------------------------------------------------ carga
ALTER TABLE public.voluntarios DISABLE TRIGGER USER;
UPDATE public.voluntarios v SET criado_em = coalesce(u.criado_em, v.atualizado_em, now())
  FROM public.usuarios u WHERE u.id = v.usuario_id AND v.criado_em IS NULL;
UPDATE public.voluntarios SET criado_em = coalesce(atualizado_em, now()) WHERE criado_em IS NULL;
ALTER TABLE public.voluntarios ENABLE TRIGGER USER;

ALTER TABLE public.ongs DISABLE TRIGGER USER;
UPDATE public.ongs o SET criado_em = coalesce(u.criado_em, o.atualizado_em, now())
  FROM public.usuarios u WHERE u.id = o.usuario_id AND o.criado_em IS NULL;
UPDATE public.ongs SET criado_em = coalesce(atualizado_em, now()) WHERE criado_em IS NULL;
ALTER TABLE public.ongs ENABLE TRIGGER USER;

ALTER TABLE public.configuracao_instituicao DISABLE TRIGGER USER;
UPDATE public.configuracao_instituicao SET criado_em = coalesce(atualizado_em, now())
  WHERE criado_em IS NULL;
ALTER TABLE public.configuracao_instituicao ENABLE TRIGGER USER;

ALTER TABLE public.inscricoes_atividades DISABLE TRIGGER USER;
UPDATE public.inscricoes_atividades
   SET criado_em = coalesce(criado_em, data_inscricao), atualizado_em = coalesce(atualizado_em, data_inscricao)
 WHERE criado_em IS NULL OR atualizado_em IS NULL;
ALTER TABLE public.inscricoes_atividades ENABLE TRIGGER USER;

ALTER TABLE public.contribuicoes DISABLE TRIGGER USER;
UPDATE public.contribuicoes
   SET criado_em = coalesce(criado_em, data_envio),
       atualizado_em = coalesce(atualizado_em, validado_em, data_envio)
 WHERE criado_em IS NULL OR atualizado_em IS NULL;
ALTER TABLE public.contribuicoes ENABLE TRIGGER USER;

ALTER TABLE public.diario_transparencia DISABLE TRIGGER USER;
UPDATE public.diario_transparencia SET criado_em = coalesce(data_publicacao, atualizado_em)
  WHERE criado_em IS NULL;
ALTER TABLE public.diario_transparencia ENABLE TRIGGER USER;

ALTER TABLE public.notificacoes DISABLE TRIGGER USER;
UPDATE public.notificacoes SET atualizado_em = coalesce(lida_em, criado_em) WHERE atualizado_em IS NULL;
ALTER TABLE public.notificacoes ENABLE TRIGGER USER;

UPDATE public.usuario_habilidades uh SET criado_em = coalesce(u.criado_em, now())
  FROM public.usuarios u WHERE u.id = uh.usuario_id AND uh.criado_em IS NULL;
UPDATE public.usuario_habilidades SET criado_em = now() WHERE criado_em IS NULL;
UPDATE public.atividade_habilidades ah SET criado_em = coalesce(a.criado_em, now())
  FROM public.atividades a WHERE a.id = ah.atividade_id AND ah.criado_em IS NULL;
UPDATE public.atividade_habilidades SET criado_em = now() WHERE criado_em IS NULL;

-- ------------------------------------------------------------------ padrões e NOT NULL
ALTER TABLE public.voluntarios ALTER criado_em SET DEFAULT now(), ALTER criado_em SET NOT NULL;
ALTER TABLE public.ongs ALTER criado_em SET DEFAULT now(), ALTER criado_em SET NOT NULL;
ALTER TABLE public.configuracao_instituicao
  ALTER criado_em SET DEFAULT now(), ALTER criado_em SET NOT NULL;
ALTER TABLE public.inscricoes_atividades
  ALTER criado_em SET DEFAULT now(), ALTER criado_em SET NOT NULL,
  ALTER atualizado_em SET DEFAULT now(), ALTER atualizado_em SET NOT NULL;
ALTER TABLE public.contribuicoes
  ALTER criado_em SET DEFAULT now(), ALTER criado_em SET NOT NULL,
  ALTER atualizado_em SET DEFAULT now(), ALTER atualizado_em SET NOT NULL;
ALTER TABLE public.diario_transparencia
  ALTER criado_em SET DEFAULT now(), ALTER criado_em SET NOT NULL;
ALTER TABLE public.notificacoes
  ALTER atualizado_em SET DEFAULT now(), ALTER atualizado_em SET NOT NULL;
ALTER TABLE public.usuario_habilidades
  ALTER criado_em SET DEFAULT now(), ALTER criado_em SET NOT NULL;
ALTER TABLE public.atividade_habilidades
  ALTER criado_em SET DEFAULT now(), ALTER criado_em SET NOT NULL;

-- ------------------------------------------------------------------ gatilhos
DROP TRIGGER IF EXISTS trg_voluntarios_atualizado ON public.voluntarios;
DROP TRIGGER IF EXISTS trg_ongs_atualizado ON public.ongs;
DROP TRIGGER IF EXISTS trg_configuracao_instituicao_atualizado ON public.configuracao_instituicao;

DO $gatilhos$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['voluntarios','ongs','configuracao_instituicao',
    'inscricoes_atividades','contribuicoes','diario_transparencia','notificacoes'] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS %I ON public.%I', 'trg_' || t || '_auditoria', t);
    EXECUTE format('CREATE TRIGGER %I BEFORE INSERT OR UPDATE ON public.%I FOR EACH ROW '
      'EXECUTE FUNCTION voluntariado_privado.auditoria_carimbo()', 'trg_' || t || '_auditoria', t);
  END LOOP;
  FOREACH t IN ARRAY ARRAY['usuario_habilidades','atividade_habilidades'] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS %I ON public.%I', 'trg_' || t || '_auditoria', t);
    EXECUTE format('CREATE TRIGGER %I BEFORE INSERT ON public.%I FOR EACH ROW '
      'EXECUTE FUNCTION voluntariado_privado.auditoria_criacao()', 'trg_' || t || '_auditoria', t);
  END LOOP;
END $gatilhos$;

COMMIT;
