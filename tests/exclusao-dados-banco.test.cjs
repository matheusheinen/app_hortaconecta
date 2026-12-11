const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { PGlite } = require('@electric-sql/pglite');

const ana = '11111111-1111-4111-8111-111111111111';
const gestao = '22222222-2222-4222-8222-222222222222';
const bia = '33333333-3333-4333-8333-333333333333';
const gestorVoluntario = '44444444-4444-4444-8444-444444444444';
const ler = caminho => fs.readFileSync(caminho, 'utf8');
const reconciliacao = nome => ler('supabase/reconciliacao/' + nome);
const migration = reconciliacao('20261209130000_exclusao_dados.sql');

test('Exclusão de dados (B34): gestão anonimiza quem pediu (dados sintéticos)', async t => {
  const db = new PGlite();
  const scalar = async (sql, args = []) => (await db.query(sql, args)).rows[0]?.value;
  async function role(id, papel = 'authenticated', anonimo = false) {
    await db.exec('RESET ROLE');
    await db.query("SELECT set_config('request.jwt.claim.sub',$1,false)", [id ?? '']);
    await db.query("SELECT set_config('request.jwt.claims',$1,false)", [
      id ? JSON.stringify({ sub: id, is_anonymous: anonimo }) : '',
    ]);
    if (papel !== 'owner') await db.exec('SET ROLE ' + papel);
  }
  const anonimizar = id => scalar('SELECT public.gestao_anonimizar_usuario($1) AS value', [id]);
  try {
    await db.exec(ler('tests/fixtures/reconciliacao-mvp-remoto.sql'));
    await db.exec(ler('tests/fixtures/storage-diario.sql'));
    // Colunas e tabelas do Supabase Auth que a anonimização limpa quando existem.
    await db.exec(`
      ALTER TABLE auth.users ADD COLUMN phone text, ADD COLUMN encrypted_password text,
        ADD COLUMN raw_app_meta_data jsonb, ADD COLUMN banned_until timestamptz;
      CREATE TABLE auth.identities(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid);
      CREATE TABLE auth.sessions(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid);`);
    for (const [id, nome] of [
      [ana, 'Ana'],
      [gestao, 'Gestão'],
      [bia, 'Bia'],
      [gestorVoluntario, 'Caio'],
    ]) {
      await db.query(
        "INSERT INTO auth.users(id,email,raw_user_meta_data,phone,encrypted_password,raw_app_meta_data) VALUES($1,$2,$3,'5554999990000','hash','{\"provider\":\"email\"}')",
        [id, nome + '@example.invalid', JSON.stringify({ nome })],
      );
      await db.query('INSERT INTO auth.identities(user_id) VALUES($1)', [id]);
      await db.query('INSERT INTO auth.sessions(user_id) VALUES($1)', [id]);
    }
    await db.query("UPDATE public.usuarios SET tipo_perfil='ONG' WHERE id=$1", [gestao]);
    await db.exec(ler('supabase/migrations/reconciliacao_01_base_perfis_endereco.sql'));
    await db.exec(reconciliacao('20260930141047_reconciliacao_02_fluxos_mvp.sql'));
    await db.exec(reconciliacao('20261006120000_modo_gestor.sql'));
    await db.exec(reconciliacao('20261006180000_convidado.sql'));

    await t.test('exige a foto do perfil aplicada antes', async () => {
      await assert.rejects(db.exec(migration), /20261021120000_foto_perfil/);
      await db.exec('ROLLBACK').catch(() => {});
    });

    await db.exec(reconciliacao('20261021120000_foto_perfil.sql'));
    await db.exec(reconciliacao('20261109131130_diario_autores_publicacao.sql'));
    await db.exec(reconciliacao('20261026120000_dispositivos_push.sql'));
    await db.exec(reconciliacao('20261026130000_notificacoes.sql'));
    await db.exec(migration);
    await assert.rejects(db.exec(migration), /não reaplicar/);
    await db.exec('ROLLBACK').catch(() => {});

    await t.test('mantém a leitura das fotos de autores do Diário', async () => {
      const qual = await scalar(
        "SELECT qual AS value FROM pg_policies WHERE policyname='perfil_foto_read_limite'",
      );
      assert.match(qual, /diario_autor_foto_visivel/);
      assert.match(qual, /perfil_foto_removida/);
    });

    // Caio já foi gestão e está no modo voluntário.
    await db.query('INSERT INTO voluntariado_privado.gestores(usuario_id) VALUES($1)', [
      gestorVoluntario,
    ]);

    // Dados pessoais e histórico da Ana.
    await role(null, 'owner');
    const foto = `${ana}/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa.jpg`;
    await db.query(
      "INSERT INTO storage.objects(bucket_id,name,metadata) VALUES('perfil-fotos',$1,'{}'),('perfil-fotos',$2,'{}')",
      [foto, `${bia}/bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb.jpg`],
    );
    await role(ana);
    await scalar('SELECT public.perfil_foto_salvar($1,NULL,$2) AS value', [foto, ana]);
    await role(null, 'owner');
    await db.query(
      "UPDATE public.usuarios SET telefone='54999990000',descricao='Gosto de plantar',perfil_instagram='ana.horta' WHERE id=$1",
      [ana],
    );
    await db.query(
      "UPDATE public.voluntarios SET cpf='52998224725',data_nascimento='1990-01-01',profissao='Professora',disponibilidade_horarios='[{\"dia\":\"SEG\",\"periodo\":\"MANHA\"}]',cep='99200000',logradouro='Rua A',numero='10',bairro='Centro',cidade='Guaporé',uf='RS' WHERE usuario_id=$1",
      [ana],
    );
    const habilidade = await scalar(
      "INSERT INTO public.habilidades(nome_habilidade,categoria) VALUES('Plantio','Horta') RETURNING id AS value",
    );
    await db.query(
      'INSERT INTO public.usuario_habilidades(usuario_id,habilidade_id) VALUES($1,$2)',
      [ana, habilidade],
    );
    const atividade = async quando =>
      scalar(
        `INSERT INTO public.atividades(titulo,descricao,tipo,autor_id,data_hora_prevista,vagas_totais,carga_horaria,status) VALUES('Plantio','Canteiros','TAREFA_ONG',$1,${quando},5,2,'ABERTA') RETURNING id AS value`,
        [gestao],
      );
    const passada = await atividade("now()-interval '10 minutes'");
    const futura = await atividade("now()+interval '7 days'");
    const presenca = await scalar(
      "INSERT INTO public.inscricoes_atividades(atividade_id,usuario_id,status_inscricao) VALUES($1,$2,'APROVADA') RETURNING id AS value",
      [passada, ana],
    );
    await db.query('UPDATE public.inscricoes_atividades SET presenca_confirmada=true WHERE id=$1', [
      presenca,
    ]);
    await db.query(
      "INSERT INTO public.inscricoes_atividades(atividade_id,usuario_id,status_inscricao) VALUES($1,$2,'APROVADA')",
      [futura, ana],
    );
    const meta = await scalar(
      "INSERT INTO public.metas_demandas(titulo,descricao,tipo,quantidade_meta) VALUES('Meta','Teste','FINANCEIRA',100) RETURNING id AS value",
    );
    await db.query(
      "INSERT INTO public.contribuicoes(meta_id,usuario_id,quantidade_oferecida,status_validacao,validado_por,validado_em) VALUES($1,$2,20,'APROVADA',$3,now())",
      [meta, ana, gestao],
    );
    await db.query(
      "INSERT INTO public.notificacoes(usuario_id,tipo,titulo,corpo) VALUES($1,'CANDIDATURA_APROVADA','Aprovada','Você foi aprovada')",
      [ana],
    );
    await db.query(
      "INSERT INTO voluntariado_privado.dispositivos_push(usuario_id,token,plataforma) VALUES($1,'ExponentPushToken[ana]','android')",
      [ana],
    );

    await t.test('só a gestão conclui; sem pedido não há o que concluir', async () => {
      await role(ana);
      await assert.rejects(anonimizar(bia), /Só a gestão/);
      await role(ana, 'authenticated', true);
      await assert.rejects(anonimizar(bia), /Só a gestão/);
      await role(gestao);
      await assert.rejects(anonimizar(ana), /Não há pedido/);
    });

    await t.test('gestão vê os pedidos em aberto', async () => {
      await role(ana);
      await db.query('SELECT public.solicitar_exclusao_conta()');
      await role(gestao);
      const pedidos = await db.query(
        'SELECT id FROM public.usuarios WHERE exclusao_solicitada_em IS NOT NULL AND exclusao_concluida_em IS NULL',
      );
      assert.deepEqual(
        pedidos.rows.map(r => r.id),
        [ana],
      );
    });

    await t.test('anonimiza perfil, voluntário, candidaturas e conta de acesso', async () => {
      await role(gestao);
      assert.equal(await anonimizar(ana), foto, 'devolve a foto para o app apagar');
      await role(null, 'owner');
      const usuario = (await db.query('SELECT * FROM public.usuarios WHERE id=$1', [ana])).rows[0];
      assert.equal(usuario.nome, 'Usuário removido');
      for (const campo of ['telefone', 'descricao', 'perfil_instagram', 'foto_perfil'])
        assert.equal(usuario[campo], null, campo);
      assert.ok(usuario.exclusao_concluida_em);
      const voluntario = (
        await db.query('SELECT * FROM public.voluntarios WHERE usuario_id=$1', [ana])
      ).rows[0];
      for (const campo of [
        'cpf',
        'data_nascimento',
        'profissao',
        'cep',
        'logradouro',
        'numero',
        'bairro',
        'cidade',
        'uf',
      ])
        assert.equal(voluntario[campo], null, campo);
      assert.deepEqual(voluntario.disponibilidade_horarios, []);
      const conta = async sql => Number(await scalar(sql, [ana]));
      assert.equal(
        await conta('SELECT count(*) AS value FROM public.usuario_habilidades WHERE usuario_id=$1'),
        0,
      );
      assert.deepEqual(
        (
          await db.query('SELECT id FROM public.inscricoes_atividades WHERE usuario_id=$1', [ana])
        ).rows.map(r => r.id),
        [presenca],
        'só a presença confirmada fica',
      );
      assert.equal(
        Number(
          await scalar('SELECT vagas_ocupadas AS value FROM public.atividades WHERE id=$1', [
            futura,
          ]),
        ),
        0,
        'a vaga da atividade futura é liberada',
      );
      assert.equal(
        await conta('SELECT count(*) AS value FROM public.contribuicoes WHERE usuario_id=$1'),
        1,
        'contribuição continua, sem identificação',
      );
      assert.equal(
        Number(
          await scalar(
            'SELECT quantidade_arrecadada AS value FROM public.metas_demandas WHERE id=$1',
            [meta],
          ),
        ),
        20,
      );
      assert.equal(
        await conta('SELECT count(*) AS value FROM public.notificacoes WHERE usuario_id=$1'),
        0,
      );
      assert.equal(
        await conta(
          'SELECT count(*) AS value FROM voluntariado_privado.dispositivos_push WHERE usuario_id=$1',
        ),
        0,
      );
      const auth = (await db.query('SELECT * FROM auth.users WHERE id=$1', [ana])).rows[0];
      assert.equal(auth.email, null);
      assert.equal(auth.phone, null);
      assert.equal(auth.encrypted_password, null);
      assert.deepEqual(auth.raw_user_meta_data, {});
      assert.deepEqual(auth.raw_app_meta_data, {});
      assert.equal(
        await scalar("SELECT banned_until='infinity' AS value FROM auth.users WHERE id=$1", [ana]),
        true,
      );
      assert.equal(
        await conta('SELECT count(*) AS value FROM auth.identities WHERE user_id=$1'),
        0,
      );
      assert.equal(await conta('SELECT count(*) AS value FROM auth.sessions WHERE user_id=$1'), 0);
      assert.equal(
        Number(
          await scalar('SELECT count(*) AS value FROM auth.identities WHERE user_id=$1', [bia]),
        ),
        1,
        'outras contas não mudam',
      );
    });

    await t.test('pedido concluído não é refeito', async () => {
      await role(gestao);
      await assert.rejects(anonimizar(ana), /já foi concluído/);
    });

    await t.test('gestão apaga só a foto de conta anonimizada', async () => {
      await role(gestao);
      const apagadas = await db.query(
        "DELETE FROM storage.objects WHERE bucket_id='perfil-fotos' RETURNING name",
      );
      assert.deepEqual(
        apagadas.rows.map(r => r.name),
        [foto],
      );
      await role(bia);
      await db.query('SELECT public.solicitar_exclusao_conta()');
      await role(gestao);
      const daBia = await db.query(
        "DELETE FROM storage.objects WHERE bucket_id='perfil-fotos' RETURNING name",
      );
      assert.equal(daBia.rows.length, 0, 'pedido em aberto ainda não libera a foto');
    });

    await t.test('contas da gestão não são anonimizadas por aqui', async () => {
      await role(null, 'owner');
      await db.query(
        'UPDATE public.usuarios SET exclusao_solicitada_em=now() WHERE id IN ($1,$2)',
        [gestao, gestorVoluntario],
      );
      await role(gestao);
      await assert.rejects(anonimizar(gestao), /Contas da gestão/);
      await assert.rejects(anonimizar(gestorVoluntario), /Contas da gestão/);
    });
  } finally {
    await db.close();
  }
});
