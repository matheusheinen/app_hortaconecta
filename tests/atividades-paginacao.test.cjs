const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const Module = require('node:module');
const ts = require('typescript');

function carregar(arquivo, dependencias = {}) {
  const modulo = new Module(arquivo);
  modulo.require = nome => {
    if (nome in dependencias) return dependencias[nome];
    throw new Error('Import inesperado: ' + nome);
  };
  modulo._compile(
    ts.transpileModule(fs.readFileSync(arquivo, 'utf8'), {
      fileName: arquivo,
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    }).outputText,
    arquivo,
  );
  return modulo.exports;
}

function api() {
  const consultas = [];
  const supabase = {
    from: tabela => ({
      select: (colunas, opcoes) => {
        const q = { tabela, colunas, opcoes, passos: [] };
        consultas.push(q);
        const passo =
          nome =>
          (...a) => {
            q.passos.push([nome, ...a]);
            return construtor;
          };
        const construtor = {
          is: passo('is'),
          not: passo('not'),
          in: passo('in'),
          order: passo('order'),
          range: (...a) => {
            q.passos.push(['range', ...a]);
            return Promise.resolve({ data: [{ id: 1 }, { id: 2 }], error: null });
          },
          then: (ok, falha) => Promise.resolve({ count: 4, error: null }).then(ok, falha),
        };
        return construtor;
      },
    }),
  };
  const modulo = carregar('src/funcionalidades/voluntariado/api.ts', {
    '@/servicos/supabase': { supabase },
    '@/compartilhado/esquemas': { validarResposta: (_e, dados) => dados },
    '@/compartilhado/paginacao': carregar('src/compartilhado/paginacao.ts'),
    './esquemas': {},
  });
  return { consultas, ...modulo };
}

test('Atividades (RNF0005): cada aba filtra no servidor com os critérios de abaDaAtividade', async () => {
  const a = api();
  const pagina = await a.listarAtividadesPagina('abertas', 0);
  assert.deepEqual(pagina, { itens: [{ id: 1 }, { id: 2 }], temMais: false });
  assert.deepEqual(a.consultas[0].passos, [
    ['is', 'arquivada_em', null],
    ['not', 'status', 'in', '(REALIZADA,CANCELADA,RECUSADA)'],
    ['order', 'data_hora_prevista', { ascending: true }],
    ['order', 'id', { ascending: true }],
    ['range', 0, 20],
  ]);
  await a.listarAtividadesPagina('finalizadas', 20);
  assert.deepEqual(a.consultas[1].passos.slice(0, 3), [
    ['is', 'arquivada_em', null],
    ['in', 'status', ['REALIZADA', 'CANCELADA', 'RECUSADA']],
    ['order', 'data_hora_prevista', { ascending: false }],
  ]);
  assert.deepEqual(a.consultas[1].passos.at(-1), ['range', 20, 40]);
  await a.listarAtividadesPagina('arquivadas', 0);
  assert.deepEqual(a.consultas[2].passos[0], ['not', 'arquivada_em', 'is', null]);
});

test('Atividades (RNF0005): contagem sem baixar linhas; arquivadas só para a gestão', async () => {
  const a = api();
  assert.deepEqual(await a.contarAtividadesPorAba(false), {
    abertas: 4,
    finalizadas: 4,
    arquivadas: 0,
  });
  assert.equal(a.consultas.length, 2);
  assert.ok(a.consultas.every(q => q.colunas === 'id' && q.opcoes.head));
  assert.deepEqual(await a.contarAtividadesPorAba(true), {
    abertas: 4,
    finalizadas: 4,
    arquivadas: 4,
  });
});
