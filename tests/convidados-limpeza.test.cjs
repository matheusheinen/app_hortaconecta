const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { PGlite } = require('@electric-sql/pglite');

const ler = caminho => fs.readFileSync(caminho, 'utf8');
const reconciliacao = nome => ler('supabase/reconciliacao/' + nome);
const migration = reconciliacao('20261209140000_convidados_limpeza.sql');

const antigo = '11111111-1111-4111-8111-111111111111';
const ativo = '22222222-2222-4222-8222-222222222222';
const novo = '33333333-3333-4333-8333-333333333333';
const comEmail = '44444444-4444-4444-8444-444444444444';
const voltou = '55555555-5555-4555-8555-555555555555';

test('Limpeza de convidados: apaga contas anônimas sem uso há 7 dias', async t => {
  const db = new PGlite();
  const scalar = async (sql, args = []) => (await db.query(sql, args)).rows[0]?.value;
  try {
    await db.exec(ler('tests/fixtures/reconciliacao-mvp-remoto.sql'));
    await db.exec(ler('tests/fixtures/storage-diario.sql'));
    await db.exec(ler('supabase/migrations/reconciliacao_01_base_perfis_endereco.sql'));
    await db.exec(reconciliacao('20260930141047_reconciliacao_02_fluxos_mvp.sql'));
    await db.exec(reconciliacao('20261006120000_modo_gestor.sql'));

    await t.test('exige o convidado aplicado antes', async () => {
      await assert.rejects(db.exec(migration), /20261006180000_convidado/);
      await db.exec('ROLLBACK').catch(() => {});
    });

    await db.exec(reconciliacao('20261006180000_convidado.sql'));
    await t.test('exige as colunas de sessão do Supabase Auth', async () => {
      await assert.rejects(db.exec(migration), /is_anonymous ou auth.sessions/);
      await db.exec('ROLLBACK').catch(() => {});
    });

    // Colunas e tabelas do Supabase Auth usadas pela limpeza; cron simulado.
    await db.exec(`
      ALTER TABLE auth.users ADD COLUMN is_anonymous boolean NOT NULL DEFAULT false,
        ADD COLUMN created_at timestamptz NOT NULL DEFAULT now(),
        ADD COLUMN last_sign_in_at timestamptz;
      CREATE TABLE auth.sessions(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE, updated_at timestamptz);
      CREATE SCHEMA cron;
      CREATE TABLE cron.job(jobname text PRIMARY KEY, schedule text, command text);
      CREATE FUNCTION cron.schedule(n text, s text, c text) RETURNS bigint LANGUAGE sql AS $$
        INSERT INTO cron.job VALUES(n, s, c)
        ON CONFLICT (jobname) DO UPDATE SET schedule = s, command = c RETURNING 1::bigint
      $$;`);
    const criar = async (id, { anonimo = true, dias = 10, email = null } = {}) => {
      await db.query(
        `INSERT INTO auth.users(id,email,raw_user_meta_data,is_anonymous,created_at,last_sign_in_at)
         VALUES($1,$2,'{}',$3,now()-make_interval(days=>$4),now()-make_interval(days=>$4))`,
        [id, email, anonimo, dias],
      );
    };
    await criar(antigo);
    await criar(ativo);
    await db.query(
      "INSERT INTO auth.sessions(user_id,updated_at) VALUES($1,now()-interval '1 day')",
      [ativo],
    );
    await criar(novo, { dias: 2 });
    await criar(comEmail, { anonimo: false, email: 'ana@example.invalid', dias: 400 });
    await criar(voltou);
    await db.query("UPDATE auth.users SET last_sign_in_at=now()-interval '3 days' WHERE id=$1", [
      voltou,
    ]);

    await db.exec(migration);
    await db.exec(migration); // idempotente

    await t.test('agenda uma rotina diária, sem duplicar ao reaplicar', async () => {
      const jobs = await db.query('SELECT schedule, command FROM cron.job');
      assert.deepEqual(jobs.rows, [
        {
          schedule: '15 4 * * *',
          command: 'SELECT voluntariado_privado.limpar_convidados(7)',
        },
      ]);
    });

    await t.test(
      'remove só o convidado parado; mantém sessão recente, novos e contas',
      async () => {
        assert.equal(await scalar('SELECT voluntariado_privado.limpar_convidados(7) AS value'), 1);
        const restantes = await db.query('SELECT id FROM auth.users ORDER BY id');
        assert.deepEqual(
          restantes.rows.map(r => r.id),
          [ativo, novo, comEmail, voltou],
        );
        assert.equal(
          await scalar('SELECT count(*)::int AS value FROM public.usuarios WHERE id=$1', [antigo]),
          0,
          'o registro em usuarios sai junto',
        );
        assert.equal(await scalar('SELECT voluntariado_privado.limpar_convidados(7) AS value'), 0);
      },
    );

    await t.test('o app não chama a limpeza', async () => {
      await db.exec('SET ROLE authenticated');
      await assert.rejects(
        db.query('SELECT voluntariado_privado.limpar_convidados(1)'),
        /permission denied/,
      );
      await db.exec('RESET ROLE');
    });
  } finally {
    await db.close();
  }
});
