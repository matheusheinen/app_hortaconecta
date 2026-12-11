-- B34 (RNF0004, LGPD): a gestão conclui os pedidos de exclusão de dados.
-- O voluntário pede pela RPC solicitar_exclusao_conta (exclusao_solicitada_em). Apagar a
-- conta em auth.users levaria junto, em cascata, contribuições e presenças, mudando totais
-- e históricos da instituição. Por isso a conclusão ANONIMIZA:
--   * usuarios: nome vira "Usuário removido"; telefone, descrição, Instagram e foto saem;
--     exclusao_concluida_em registra a conclusão;
--   * voluntarios: CPF, nascimento, profissão, disponibilidade e endereço saem;
--   * habilidades, candidaturas sem presença, notificações, preferências e aparelhos de push
--     são apagados. Presenças confirmadas e contribuições ficam, sem identificação;
--   * auth: e-mail, metadados, identidades e sessões saem; a conta não entra mais.
-- A RPC devolve o caminho da foto no bucket privado perfil-fotos; o app apaga o arquivo pela
-- API Storage, liberada à gestão só para fotos de contas já anonimizadas.
-- Comprovantes de doação são mantidos (registro financeiro). Propostas de oficina (fora do
-- MVP) não são alteradas.
-- Depende das reconciliações 02, modo gestor (20261006120000) e foto (20261021120000).
-- Não usar db push.
BEGIN;
SET LOCAL search_path = public, pg_catalog;
SET LOCAL lock_timeout = '5s';

DO $preflight$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public'
      AND table_name = 'usuarios' AND column_name = 'exclusao_solicitada_em') THEN
    RAISE EXCEPTION 'Pré-condição: usuarios.exclusao_solicitada_em ausente.';
  END IF;
  IF to_regclass('voluntariado_privado.gestores') IS NULL THEN
    RAISE EXCEPTION 'Pré-condição: aplique antes 20261006120000_modo_gestor.sql.';
  END IF;
  IF to_regprocedure('public.perfil_foto_livre(text)') IS NULL
     OR NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'storage'
        AND tablename = 'objects' AND policyname = 'perfil_foto_delete_limite')
     OR NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'storage'
        AND tablename = 'objects' AND policyname = 'perfil_foto_read_limite') THEN
    RAISE EXCEPTION 'Pré-condição: aplique antes 20261021120000_foto_perfil.sql.';
  END IF;
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public'
      AND table_name = 'usuarios' AND column_name = 'exclusao_concluida_em') THEN
    RAISE EXCEPTION 'Pré-condição: exclusão de dados já instalada; não reaplicar.';
  END IF;
END $preflight$;

ALTER TABLE public.usuarios ADD COLUMN exclusao_concluida_em timestamptz;
ALTER TABLE public.usuarios ADD CONSTRAINT usuarios_exclusao_concluida_check
  CHECK (exclusao_concluida_em IS NULL OR exclusao_solicitada_em IS NOT NULL);

CREATE FUNCTION public.gestao_anonimizar_usuario(p_usuario uuid) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  alvo public.usuarios%ROWTYPE;
  coluna text;
BEGIN
  IF auth.uid() IS NULL
     OR coalesce((nullif(current_setting('request.jwt.claims', true), '')::jsonb
       ->> 'is_anonymous')::boolean, false)
     OR NOT public.e_ong() THEN
    RAISE EXCEPTION 'Só a gestão conclui pedidos de exclusão.' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO alvo FROM public.usuarios WHERE id = p_usuario FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Usuário não encontrado.' USING ERRCODE = 'P0002';
  END IF;
  IF alvo.tipo_perfil = 'ONG'
     OR EXISTS (SELECT 1 FROM voluntariado_privado.gestores g WHERE g.usuario_id = p_usuario) THEN
    RAISE EXCEPTION 'Contas da gestão não são removidas por aqui.' USING ERRCODE = '42501';
  END IF;
  IF alvo.exclusao_solicitada_em IS NULL THEN
    RAISE EXCEPTION 'Não há pedido de exclusão para este usuário.' USING ERRCODE = 'P0001';
  END IF;
  IF alvo.exclusao_concluida_em IS NOT NULL THEN
    RAISE EXCEPTION 'Este pedido já foi concluído.' USING ERRCODE = 'P0001';
  END IF;

  UPDATE public.usuarios
     SET nome = 'Usuário removido', telefone = NULL, descricao = NULL,
         perfil_instagram = NULL, foto_perfil = NULL, exclusao_concluida_em = now()
   WHERE id = p_usuario;

  UPDATE public.voluntarios
     SET cpf = NULL, data_nascimento = NULL, profissao = NULL,
         disponibilidade_horarios = '[]'::jsonb, cep = NULL, logradouro = NULL,
         numero = NULL, complemento = NULL, bairro = NULL, cidade = NULL, uf = NULL
   WHERE usuario_id = p_usuario;

  DELETE FROM public.usuario_habilidades WHERE usuario_id = p_usuario;

  -- Candidaturas sem presença saem (libera vagas); presenças são o histórico da instituição.
  IF to_regclass('public.certificados') IS NOT NULL THEN
    DELETE FROM public.inscricoes_atividades i
     WHERE i.usuario_id = p_usuario AND NOT coalesce(i.presenca_confirmada, false)
       AND NOT EXISTS (SELECT 1 FROM public.certificados c WHERE c.participacao_id = i.id);
  ELSE
    DELETE FROM public.inscricoes_atividades i
     WHERE i.usuario_id = p_usuario AND NOT coalesce(i.presenca_confirmada, false);
  END IF;

  IF to_regclass('public.notificacoes') IS NOT NULL THEN
    DELETE FROM public.notificacoes WHERE usuario_id = p_usuario;
  END IF;
  IF to_regclass('voluntariado_privado.notificacoes_preferencias') IS NOT NULL THEN
    DELETE FROM voluntariado_privado.notificacoes_preferencias WHERE usuario_id = p_usuario;
  END IF;
  IF to_regclass('voluntariado_privado.dispositivos_push') IS NOT NULL THEN
    DELETE FROM voluntariado_privado.dispositivos_push WHERE usuario_id = p_usuario;
  END IF;

  -- Conta de acesso: sem e-mail, senha nem identidades, ela não entra mais.
  UPDATE auth.users SET email = NULL, raw_user_meta_data = '{}'::jsonb WHERE id = p_usuario;
  FOREACH coluna IN ARRAY ARRAY['phone', 'encrypted_password', 'raw_app_meta_data'] LOOP
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'auth'
        AND table_name = 'users' AND column_name = coluna) THEN
      EXECUTE format('UPDATE auth.users SET %I = %s WHERE id = $1', coluna,
        CASE coluna WHEN 'raw_app_meta_data' THEN '''{}''::jsonb' ELSE 'NULL' END)
        USING p_usuario;
    END IF;
  END LOOP;
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'auth'
      AND table_name = 'users' AND column_name = 'banned_until') THEN
    EXECUTE 'UPDATE auth.users SET banned_until = ''infinity'' WHERE id = $1' USING p_usuario;
  END IF;
  IF to_regclass('auth.identities') IS NOT NULL THEN
    EXECUTE 'DELETE FROM auth.identities WHERE user_id = $1' USING p_usuario;
  END IF;
  IF to_regclass('auth.sessions') IS NOT NULL THEN
    EXECUTE 'DELETE FROM auth.sessions WHERE user_id = $1' USING p_usuario;
  END IF;

  -- Só caminhos do bucket privado; fotos legadas (URL externa) não têm arquivo aqui.
  IF alvo.foto_perfil ~ ('^' || p_usuario::text
       || '/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.jpg$') THEN
    RETURN alvo.foto_perfil;
  END IF;
  RETURN NULL;
END $$;

-- Foto de conta anonimizada: a gestão pode apagar o arquivo que ficou no bucket.
CREATE FUNCTION public.perfil_foto_removida(p_caminho text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT coalesce(auth.uid() IS NOT NULL
    AND NOT coalesce((nullif(current_setting('request.jwt.claims', true), '')::jsonb
      ->> 'is_anonymous')::boolean, false)
    AND public.e_ong()
    AND EXISTS (SELECT 1 FROM public.usuarios u
                 WHERE u.id::text = split_part(p_caminho, '/', 1)
                   AND u.exclusao_concluida_em IS NOT NULL
                   AND u.foto_perfil IS NULL), false);
$$;

-- O DELETE só alcança linhas visíveis pela leitura, então a leitura também é liberada.
CREATE POLICY perfil_foto_read_exclusao ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'perfil-fotos' AND public.perfil_foto_removida(name));
CREATE POLICY perfil_foto_delete_exclusao ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'perfil-fotos' AND public.perfil_foto_removida(name));

-- As restritivas recebem a nova condição SOMADA à definição atual: a de leitura já foi
-- ampliada pela autoria do Diário (20261109131130) e essa regra precisa continuar valendo.
DO $limites$
DECLARE
  politica text;
  atual text;
BEGIN
  FOREACH politica IN ARRAY ARRAY['perfil_foto_read_limite', 'perfil_foto_delete_limite'] LOOP
    SELECT qual INTO atual FROM pg_policies
     WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = politica;
    EXECUTE format('ALTER POLICY %I ON storage.objects USING ((%s) OR public.perfil_foto_removida(name))',
      politica, atual);
  END LOOP;
END $limites$;

REVOKE ALL ON FUNCTION public.gestao_anonimizar_usuario(uuid), public.perfil_foto_removida(text)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.gestao_anonimizar_usuario(uuid), public.perfil_foto_removida(text)
  TO authenticated;

COMMIT;
