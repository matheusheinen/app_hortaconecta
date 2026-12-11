const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { PGlite } = require('@electric-sql/pglite');

const v = '11111111-1111-4111-8111-111111111111';
const g = '22222222-2222-4222-8222-222222222222';
const arq = f => fs.readFileSync(f, 'utf8');
const NOVA = '20261210130000_diario_atividade_textos.sql';
// O catálogo de teste não tem as tabelas legadas que o modo convidado exige.
const FORA = ['20261006180000_convidado.sql', '20261209140000_convidados_limpeza.sql'];
const anteriores = fs
  .readdirSync('supabase/reconciliacao')
  .filter(f => f.endsWith('.sql') && !FORA.includes(f) && f < NOVA)
  .sort();
const migration = arq('supabase/reconciliacao/' + NOVA);

test('Diário: vínculo com atividade e textos para convidado (dados sintéticos)', async t => {
  const db = new PGlite();
  const um = async (sql, args = []) => (await db.query(sql, args)).rows[0];
  async function como(id, anonimo = false) {
    await db.exec('RESET ROLE');
    await db.query("SELECT set_config('request.jwt.claim.sub',$1,false)", [id]);
    await db.query("SELECT set_config('request.jwt.claims',$1,false)", [
      JSON.stringify({ sub: id, is_anonymous: anonimo }),
    ]);
    await db.exec('SET ROLE authenticated');
  }
  const salvar = (id, atividade, revisao = null, imagem = null) =>
    um(
      "SELECT public.diario_salvar_revisao($1,'Mutirão de plantio','Relato completo','PUBLICADA',$2,$3,false,false,$4) AS id",
      [id, imagem, revisao, atividade],
    ).then(r => r.id);
  const linha = id =>
    um('SELECT atividade_id, revisao FROM public.diario_transparencia WHERE id=$1', [id]);
  try {
    await db.exec(arq('tests/fixtures/reconciliacao-mvp-remoto.sql'));
    await db.exec(arq('tests/fixtures/storage-diario.sql'));
    await db.query(
      'INSERT INTO auth.users(id,email,raw_user_meta_data) VALUES($1,\'ana@example.invalid\',\'{"nome":"Ana"}\'),($2,\'gestao@example.invalid\',\'{"nome":"Gestão"}\')',
      [v, g],
    );
    await db.query("UPDATE public.usuarios SET tipo_perfil='ONG' WHERE id=$1", [g]);
    await db.exec(arq('supabase/migrations/reconciliacao_01_base_perfis_endereco.sql'));
    for (const f of anteriores) await db.exec(arq('supabase/reconciliacao/' + f));
    await db.exec(migration);
    await db.exec(migration); // idempotente

    const atividade = (
      await um(
        "INSERT INTO public.atividades(titulo,descricao,tipo,autor_id,data_hora_prevista,vagas_totais,carga_horaria,status) VALUES('Plantio de mudas','Canteiros','TAREFA_ONG',$1,now()+interval '1 day',5,2,'ABERTA') RETURNING id",
        [g],
      )
    ).id;

    let publicacao;
    await t.test('a gestão vincula, troca e remove a atividade', async () => {
      await como(g);
      publicacao = await salvar(null, atividade);
      assert.equal(Number((await linha(publicacao)).atividade_id), Number(atividade));
      const { revisao } = await linha(publicacao);
      await salvar(publicacao, atividade, revisao);
      assert.equal((await linha(publicacao)).revisao, revisao + 1, 'sem troca, uma revisão só');
      await salvar(publicacao, null, revisao + 1);
      assert.equal((await linha(publicacao)).atividade_id, null);
      await assert.rejects(salvar(publicacao, 999999, revisao + 3), /Atividade não encontrada/);
      await salvar(publicacao, atividade, revisao + 3);
    });

    await t.test('voluntário não publica; a RPC antiga segue sem mexer no vínculo', async () => {
      await como(v);
      await assert.rejects(salvar(null, atividade), /Somente a gestão/);
      await como(g);
      const { revisao } = await linha(publicacao);
      await um(
        "SELECT public.diario_salvar_revisao($1,'Mutirão de plantio','Relato editado','PUBLICADA',NULL,$2,false,false)",
        [publicacao, revisao],
      );
      assert.equal(Number((await linha(publicacao)).atividade_id), Number(atividade));
    });

    await t.test('convidado lê só os textos publicados, com cursor', async () => {
      await como(g);
      const oculta = await um(
        "SELECT public.diario_salvar_revisao(NULL,'Rascunho','Não publicado','OCULTA',NULL,NULL,false,false,NULL) AS id",
      );
      const segunda = await salvar(null, null);
      await como('33333333-3333-4333-8333-333333333333', true);
      const lista = (await um('SELECT public.diario_listar_textos(NULL,NULL,10) AS v')).v;
      assert.deepEqual(
        lista.map(p => p.id).sort(),
        [Number(publicacao), Number(segunda)].sort(),
        'a oculta não aparece',
      );
      assert.ok(!lista.some(p => p.id === Number(oculta.id)));
      const vinculada = lista.find(p => p.id === Number(publicacao));
      assert.deepEqual(Object.keys(vinculada).sort(), [
        'atividade_id',
        'atividade_titulo',
        'data_publicacao',
        'id',
        'tem_imagem',
        'texto',
        'titulo',
      ]);
      assert.equal(vinculada.atividade_titulo, 'Plantio de mudas');
      assert.equal(vinculada.tem_imagem, false);
      const [primeira] = (await um('SELECT public.diario_listar_textos(NULL,NULL,1) AS v')).v;
      const resto = (
        await um('SELECT public.diario_listar_textos($1,$2,10) AS v', [
          primeira.data_publicacao,
          primeira.id,
        ])
      ).v;
      assert.equal(resto.length, 1);
      assert.notEqual(resto[0].id, primeira.id);
    });

    await t.test('anon (sem sessão) não chama a RPC', async () => {
      await db.exec('RESET ROLE');
      await db.exec('SET ROLE anon');
      await assert.rejects(db.query('SELECT public.diario_listar_textos()'), /permission denied/);
      await db.exec('RESET ROLE');
    });
  } finally {
    await db.close();
  }
});
