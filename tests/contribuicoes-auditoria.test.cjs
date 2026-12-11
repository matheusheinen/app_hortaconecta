const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { PGlite } = require('@electric-sql/pglite');

const v = '11111111-1111-4111-8111-111111111111';
const g = '22222222-2222-4222-8222-222222222222';
const ler = nome => fs.readFileSync('supabase/reconciliacao/' + nome, 'utf8');
const arrecadacao = ler('20261023200000_arrecadacao_trigger.sql');
const conferencia = ler('20261023210000_contribuicoes_conferencia.sql');
const migration = ler('20261209120000_contribuicoes_auditoria.sql');

test('Auditoria de contribuições (RNF0007), dados sintéticos', async t => {
  const db = new PGlite();
  const scalar = async (sql, args = []) => (await db.query(sql, args)).rows[0]?.value;
  async function role(id, r = 'authenticated') {
    await db.exec('RESET ROLE');
    await db.query("SELECT set_config('request.jwt.claim.sub',$1,false)", [id ?? '']);
    if (r !== 'owner') await db.exec('SET ROLE ' + r);
  }
  try {
    await db.exec(fs.readFileSync('tests/fixtures/reconciliacao-mvp-remoto.sql', 'utf8'));
    await db.query(
      'INSERT INTO auth.users(id,email,raw_user_meta_data) VALUES($1,\'ana@example.invalid\',\'{"nome":"Ana Voluntária"}\'),($2,\'gestao@example.invalid\',\'{"nome":"Gestão"}\')',
      [v, g],
    );
    await db.query("UPDATE public.usuarios SET tipo_perfil='ONG' WHERE id=$1", [g]);
    await db.exec(arrecadacao);

    await t.test('exige a conferência (B23) aplicada antes', async () => {
      await assert.rejects(db.exec(migration), /20261023210000_contribuicoes_conferencia/);
      await db.exec('ROLLBACK').catch(() => {});
    });

    await db.exec(conferencia);
    await db.exec(migration);
    await db.exec(migration); // idempotente

    const meta = await scalar(
      "INSERT INTO public.metas_demandas(titulo,descricao,tipo,quantidade_meta) VALUES('Meta','Teste','FINANCEIRA',100) RETURNING id AS value",
    );
    const linha = async id => {
      await role(null, 'owner');
      return (
        await db.query(
          'SELECT data_envio, validado_em, validado_por FROM public.contribuicoes WHERE id=$1',
          [id],
        )
      ).rows[0];
    };
    const total = async () => {
      await role(null, 'owner');
      return Number(
        await scalar(
          'SELECT quantidade_arrecadada AS value FROM public.metas_demandas WHERE id=$1',
          [meta],
        ),
      );
    };
    const declarar = async (valor, extra = '') => {
      await role(v);
      return scalar(
        `INSERT INTO public.contribuicoes(meta_id,usuario_id,quantidade_oferecida${extra ? ',data_envio' : ''}) VALUES($1,$2,$3${extra ? ',' + extra : ''}) RETURNING id AS value`,
        [meta, v, valor],
      );
    };
    const passado = "'2020-01-01T00:00:00Z'";
    // Hora do servidor: cada consulta do PGlite é uma transação, então basta ser recente.
    const recente = (data, campo) =>
      assert.ok(
        Math.abs(Date.now() - data.getTime()) < 60_000,
        `${campo} não é a hora do servidor`,
      );

    await t.test('data de envio é a do servidor, mesmo se o aparelho mandar outra', async () => {
      const id = await declarar(10, passado);
      recente((await linha(id)).data_envio, 'data_envio');
    });

    await t.test('conferência grava a hora do servidor, não a do aparelho', async () => {
      const id = await declarar(10);
      await role(g);
      await db.query(
        `UPDATE public.contribuicoes SET status_validacao='APROVADA',validado_por=$2,validado_em=${passado} WHERE id=$1`,
        [id, g],
      );
      const { validado_em, validado_por } = await linha(id);
      recente(validado_em, 'validado_em');
      assert.equal(validado_por, g);
    });

    await t.test('doação registrada pela gestão também recebe a hora do servidor', async () => {
      await role(g);
      const id = await scalar(
        `INSERT INTO public.contribuicoes(meta_id,usuario_id,quantidade_oferecida,status_validacao,validado_por,validado_em,data_envio) VALUES($1,$2,4,'APROVADA',$3,${passado},${passado}) RETURNING id AS value`,
        [meta, v, g],
      );
      const { validado_em, data_envio } = await linha(id);
      recente(validado_em, 'validado_em');
      recente(data_envio, 'data_envio');
    });

    await t.test('PENDENTE continua sem validador nem data de validação', async () => {
      const id = await declarar(3);
      const { validado_em, validado_por } = await linha(id);
      assert.equal(validado_em, null);
      assert.equal(validado_por, null);
    });

    await t.test('gestão não exclui contribuição conferida; o total se mantém', async () => {
      const antes = await total();
      await role(g);
      const aprovadas = await db.query(
        "DELETE FROM public.contribuicoes WHERE status_validacao='APROVADA' RETURNING id",
      );
      assert.equal(aprovadas.rows.length, 0);
      const id = await declarar(5);
      await role(g);
      await db.query(
        "UPDATE public.contribuicoes SET status_validacao='RECUSADA',validado_por=$2,validado_em=now(),observacao_validacao='Não consta no extrato' WHERE id=$1",
        [id, g],
      );
      const recusada = await db.query('DELETE FROM public.contribuicoes WHERE id=$1 RETURNING id', [
        id,
      ]);
      assert.equal(recusada.rows.length, 0);
      assert.equal(await total(), antes);
    });

    await t.test('gestão ainda exclui contribuição PENDENTE; voluntário não', async () => {
      const id = await declarar(2);
      await role(v);
      const doVoluntario = await db.query(
        'DELETE FROM public.contribuicoes WHERE id=$1 RETURNING id',
        [id],
      );
      assert.equal(doVoluntario.rows.length, 0);
      await role(g);
      const daGestao = await db.query('DELETE FROM public.contribuicoes WHERE id=$1 RETURNING id', [
        id,
      ]);
      assert.equal(daGestao.rows.length, 1);
    });

    await t.test('remoção do usuário pelo administrador ainda apaga em cascata', async () => {
      await role(null, 'owner');
      await db.query('DELETE FROM public.usuarios WHERE id=$1', [v]);
      assert.equal(
        Number(
          await scalar('SELECT count(*) AS value FROM public.contribuicoes WHERE usuario_id=$1', [
            v,
          ]),
        ),
        0,
      );
    });
  } finally {
    await db.close();
  }
});
