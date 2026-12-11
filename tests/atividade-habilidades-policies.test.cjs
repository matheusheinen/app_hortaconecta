const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { PGlite } = require('@electric-sql/pglite');

const voluntario = '11111111-1111-4111-8111-111111111111';
const gestao = '22222222-2222-4222-8222-222222222222';
const migration = fs.readFileSync(
  'supabase/reconciliacao/20261209150000_atividade_habilidades_policies.sql',
  'utf8',
);
const politicas = `SELECT policyname, cmd, qual, with_check FROM pg_policies
  WHERE tablename='atividade_habilidades' ORDER BY policyname`;

async function banco() {
  const db = new PGlite();
  await db.exec(fs.readFileSync('tests/fixtures/reconciliacao-mvp-remoto.sql', 'utf8'));
  await db.query(
    'INSERT INTO auth.users(id,email,raw_user_meta_data) VALUES($1,\'ana@example.invalid\',\'{"nome":"Ana"}\'),($2,\'gestao@example.invalid\',\'{"nome":"Gestão"}\')',
    [voluntario, gestao],
  );
  await db.query("UPDATE public.usuarios SET tipo_perfil='ONG' WHERE id=$1", [gestao]);
  return db;
}

test('Áreas da atividade: policies versionadas iguais às do remoto', async t => {
  const remoto = await banco();
  const novo = await banco();
  try {
    const antes = (await remoto.query(politicas)).rows;
    assert.equal(antes.length, 3);

    await t.test('no remoto atual, não muda nada', async () => {
      await remoto.exec(migration);
      assert.deepEqual((await remoto.query(politicas)).rows, antes);
    });

    await t.test('num banco sem as policies, recria as mesmas', async () => {
      for (const { policyname } of antes)
        await novo.exec(`DROP POLICY "${policyname}" ON public.atividade_habilidades`);
      await novo.exec(migration);
      await novo.exec(migration); // idempotente
      assert.deepEqual((await novo.query(politicas)).rows, antes);
    });

    await t.test('gestão marca e desmarca; voluntário não', async () => {
      const db = novo;
      const atividade = (
        await db.query(
          "INSERT INTO public.atividades(titulo,descricao,tipo,autor_id,data_hora_prevista,vagas_totais,carga_horaria,status) VALUES('Plantio','Canteiros','TAREFA_ONG',$1,now()+interval '1 day',5,2,'ABERTA') RETURNING id",
          [gestao],
        )
      ).rows[0].id;
      const habilidade = (
        await db.query(
          "INSERT INTO public.habilidades(nome_habilidade,categoria) VALUES('Plantio','Horta') RETURNING id",
        )
      ).rows[0].id;
      const como = async id => {
        await db.exec('RESET ROLE');
        await db.query("SELECT set_config('request.jwt.claim.sub',$1,false)", [id]);
        await db.exec('SET ROLE authenticated');
      };
      await como(voluntario);
      await assert.rejects(
        db.query('INSERT INTO public.atividade_habilidades VALUES($1,$2)', [atividade, habilidade]),
        /row-level security/,
      );
      await como(gestao);
      await db.query('INSERT INTO public.atividade_habilidades VALUES($1,$2)', [
        atividade,
        habilidade,
      ]);
      await como(voluntario);
      const lidas = await db.query('SELECT * FROM public.atividade_habilidades');
      assert.equal(lidas.rows.length, 1, 'todos leem as áreas');
      const doVoluntario = await db.query('DELETE FROM public.atividade_habilidades RETURNING 1');
      assert.equal(doVoluntario.rows.length, 0);
      await como(gestao);
      const daGestao = await db.query('DELETE FROM public.atividade_habilidades RETURNING 1');
      assert.equal(daGestao.rows.length, 1);
      await db.exec('RESET ROLE');
    });
  } finally {
    await remoto.close();
    await novo.close();
  }
});
