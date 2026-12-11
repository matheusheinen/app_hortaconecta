const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { PGlite } = require('@electric-sql/pglite');

const v = '11111111-1111-4111-8111-111111111111';
const g = '22222222-2222-4222-8222-222222222222';
const arq = f => fs.readFileSync(f, 'utf8');
const NOVA = '20261210120000_auditoria_registros.sql';
// O catálogo de teste não tem as tabelas legadas que o modo convidado exige.
const FORA = ['20261006180000_convidado.sql', '20261209140000_convidados_limpeza.sql', NOVA];
const anteriores = fs
  .readdirSync('supabase/reconciliacao')
  .filter(f => f.endsWith('.sql') && !FORA.includes(f) && f < NOVA)
  .sort();
const migration = arq('supabase/reconciliacao/' + NOVA);
const passado = '2020-01-01T00:00:00Z';

test('Auditoria de registros (RNF0007), dados sintéticos', async t => {
  const db = new PGlite();
  const um = async (sql, args = []) => (await db.query(sql, args)).rows[0];
  const recente = (data, campo) =>
    assert.ok(
      Math.abs(Date.now() - new Date(data).getTime()) < 60_000,
      `${campo} = hora do servidor`,
    );
  try {
    await db.exec(arq('tests/fixtures/reconciliacao-mvp-remoto.sql'));
    await db.exec(arq('tests/fixtures/storage-diario.sql'));
    await db.query(
      'INSERT INTO auth.users(id,email,raw_user_meta_data) VALUES($1,\'ana@example.invalid\',\'{"nome":"Ana"}\'),($2,\'gestao@example.invalid\',\'{"nome":"Gestão"}\')',
      [v, g],
    );
    await db.query("UPDATE public.usuarios SET tipo_perfil='ONG' WHERE id=$1", [g]);
    await db.query('UPDATE public.usuarios SET criado_em=$1', [passado]);
    await db.exec(arq('supabase/migrations/reconciliacao_01_base_perfis_endereco.sql'));
    for (const f of anteriores) await db.exec(arq('supabase/reconciliacao/' + f));

    // Registros antigos, criados antes da reconciliação.
    await db.query('INSERT INTO public.voluntarios(usuario_id) VALUES($1) ON CONFLICT DO NOTHING', [
      v,
    ]);
    const atividade = (
      await um(
        "INSERT INTO public.atividades(titulo,descricao,tipo,autor_id,data_hora_prevista,vagas_totais,carga_horaria,status) VALUES('Plantio','Canteiros','TAREFA_ONG',$1,now()+interval '1 day',5,2,'ABERTA') RETURNING id",
        [g],
      )
    ).id;
    const inscricao = (
      await um(
        'INSERT INTO public.inscricoes_atividades(atividade_id,usuario_id,data_inscricao) VALUES($1,$2,$3) RETURNING id',
        [atividade, v, passado],
      )
    ).id;
    const meta = (
      await um(
        "INSERT INTO public.metas_demandas(titulo,descricao,tipo,quantidade_meta) VALUES('Meta','Teste','FINANCEIRA',100) RETURNING id",
      )
    ).id;
    const conferida = (
      await um(
        "INSERT INTO public.contribuicoes(meta_id,usuario_id,quantidade_oferecida,status_validacao,validado_por,validado_em) VALUES($1,$2,10,'APROVADA',$3,now()) RETURNING id",
        [meta, v, g],
      )
    ).id;
    const diario = (
      await um(
        "INSERT INTO public.diario_transparencia(titulo,texto,autor_id,data_publicacao) VALUES('Colheita','Relato do dia',$1,$2) RETURNING id",
        [g, passado],
      )
    ).id;

    await db.exec(migration);
    await db.exec(migration); // idempotente

    await t.test('carrega os registros antigos com a melhor data disponível', async () => {
      const vol = await um('SELECT criado_em FROM public.voluntarios WHERE usuario_id=$1', [v]);
      assert.equal(vol.criado_em.toISOString(), '2020-01-01T00:00:00.000Z');
      const ins = await um(
        'SELECT criado_em, atualizado_em FROM public.inscricoes_atividades WHERE id=$1',
        [inscricao],
      );
      assert.equal(ins.criado_em.toISOString(), '2020-01-01T00:00:00.000Z');
      assert.equal(ins.atualizado_em.toISOString(), '2020-01-01T00:00:00.000Z');
      const con = await um(
        'SELECT criado_em, atualizado_em, data_envio, validado_em FROM public.contribuicoes WHERE id=$1',
        [conferida],
      );
      assert.equal(con.criado_em.getTime(), con.data_envio.getTime());
      assert.equal(con.atualizado_em.getTime(), con.validado_em.getTime());
      const dia = await um(
        'SELECT criado_em, revisao FROM public.diario_transparencia WHERE id=$1',
        [diario],
      );
      assert.equal(dia.criado_em.toISOString(), '2020-01-01T00:00:00.000Z');
      assert.equal(dia.revisao, 1, 'a carga não conta como revisão');
    });

    await t.test('todas as tabelas transacionais têm os campos, obrigatórios', async () => {
      const faltando = (
        await db.query(`SELECT t.tabela, c.coluna FROM
          unnest(ARRAY['usuarios','voluntarios','ongs','configuracao_instituicao','atividades',
            'inscricoes_atividades','metas_demandas','contribuicoes','diario_transparencia',
            'notificacoes']) t(tabela)
          CROSS JOIN unnest(ARRAY['criado_em','atualizado_em']) c(coluna)
          WHERE NOT EXISTS (SELECT 1 FROM information_schema.columns i
            WHERE i.table_schema='public' AND i.table_name=t.tabela AND i.column_name=c.coluna
              AND i.data_type='timestamp with time zone')`)
      ).rows;
      assert.deepEqual(faltando, []);
      const nulos = (
        await db.query(`SELECT table_name, column_name FROM information_schema.columns
          WHERE table_schema='public' AND column_name IN ('criado_em','atualizado_em')
            AND table_name IN ('voluntarios','ongs','configuracao_instituicao','inscricoes_atividades',
              'contribuicoes','diario_transparencia','notificacoes','usuario_habilidades',
              'atividade_habilidades') AND is_nullable='YES'`)
      ).rows;
      assert.deepEqual(nulos, []);
    });

    await t.test('o servidor carimba: criado_em fica, atualizado_em renova', async () => {
      const nova = await um(
        'INSERT INTO public.inscricoes_atividades(atividade_id,usuario_id,criado_em,atualizado_em) VALUES($1,$2,$3,$3) RETURNING id, criado_em, atualizado_em',
        [atividade, g, passado],
      );
      recente(nova.criado_em, 'criado_em');
      recente(nova.atualizado_em, 'atualizado_em');
      const depois = await um(
        "UPDATE public.inscricoes_atividades SET status_inscricao='APROVADA', criado_em=$2, atualizado_em=$2 WHERE id=$1 RETURNING criado_em, atualizado_em",
        [inscricao, '2030-01-01T00:00:00Z'],
      );
      assert.equal(depois.criado_em.toISOString(), '2020-01-01T00:00:00.000Z');
      recente(depois.atualizado_em, 'atualizado_em');
      const area = await um(
        "INSERT INTO public.habilidades(nome_habilidade,categoria) VALUES('Plantio','Horta') RETURNING id",
      );
      const marcada = await um(
        'INSERT INTO public.atividade_habilidades(atividade_id,habilidade_id,criado_em) VALUES($1,$2,$3) RETURNING criado_em',
        [atividade, area.id, passado],
      );
      recente(marcada.criado_em, 'criado_em');
    });

    await t.test('os gatilhos anteriores voltam a valer depois da carga', async () => {
      await assert.rejects(
        db.query('UPDATE public.contribuicoes SET observacao_validacao=$2 WHERE id=$1', [
          conferida,
          'x',
        ]),
        /já foi conferida/,
      );
      const dia = await um(
        "UPDATE public.diario_transparencia SET texto='Relato revisado' WHERE id=$1 RETURNING revisao, criado_em, atualizado_em",
        [diario],
      );
      assert.equal(dia.revisao, 2);
      assert.equal(dia.criado_em.toISOString(), '2020-01-01T00:00:00.000Z');
      recente(dia.atualizado_em, 'atualizado_em');
      const gatilhos = (
        await db.query(`SELECT tgname FROM pg_trigger WHERE NOT tgisinternal AND tgenabled='D'`)
      ).rows;
      assert.deepEqual(gatilhos, []);
    });
  } finally {
    await db.close();
  }
});
