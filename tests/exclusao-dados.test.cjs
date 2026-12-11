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
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    }).outputText,
    arquivo,
  );
  return modulo.exports;
}

function api({ solicitada = null, erroRpc = null } = {}) {
  const eventos = [];
  const supabase = {
    from: tabela => ({
      select: colunas => ({
        eq: (campo, valor) => ({
          single: async () => {
            eventos.push(['select', tabela, colunas, campo, valor]);
            return { data: { exclusao_solicitada_em: solicitada }, error: null };
          },
        }),
      }),
    }),
    rpc: async nome => {
      eventos.push(['rpc', nome]);
      return { data: null, error: erroRpc };
    },
  };
  return {
    eventos,
    ...carregar('src/funcionalidades/perfil/apiExclusao.ts', {
      '@/servicos/supabase': { supabase },
    }),
  };
}

test('Exclusão de dados (RNF0004): lê só a data do pedido do próprio usuário', async () => {
  const { eventos, carregarSolicitacaoExclusao } = api({ solicitada: '2026-11-08T13:00:00Z' });
  assert.equal(await carregarSolicitacaoExclusao('u1'), '2026-11-08T13:00:00Z');
  assert.deepEqual(eventos, [['select', 'usuarios', 'exclusao_solicitada_em', 'id', 'u1']]);
  assert.equal(await api().carregarSolicitacaoExclusao('u1'), null);
});

test('Exclusão de dados (RNF0004): o pedido passa pela RPC e repassa o erro do banco', async () => {
  const ok = api();
  await ok.solicitarExclusaoConta();
  assert.deepEqual(ok.eventos, [['rpc', 'solicitar_exclusao_conta']]);
  const falha = api({ erroRpc: new Error('Convidado não pode solicitar exclusão.') });
  await assert.rejects(falha.solicitarExclusaoConta(), /Convidado/);
});

function apiGestao({ linhas = [], foto = null, erroRpc = null, falhaStorage = false } = {}) {
  const eventos = [];
  const consulta = {
    filtros: [],
    not(...a) {
      this.filtros.push(['not', ...a]);
      return this;
    },
    is(...a) {
      this.filtros.push(['is', ...a]);
      return this;
    },
    async order(...a) {
      this.filtros.push(['order', ...a]);
      eventos.push(['consulta', this.filtros]);
      return { data: linhas, error: null };
    },
  };
  const supabase = {
    from: tabela => ({
      select: colunas => {
        eventos.push(['select', tabela, colunas]);
        return consulta;
      },
    }),
    rpc: async (nome, args) => {
      eventos.push(['rpc', nome, args]);
      return { data: foto, error: erroRpc };
    },
    storage: {
      from: bucket => ({
        remove: async caminhos => {
          eventos.push(['remove', bucket, caminhos]);
          if (falhaStorage) throw new Error('rede');
          return { data: null, error: null };
        },
      }),
    },
  };
  return {
    eventos,
    ...carregar('src/funcionalidades/perfil/apiExclusao.ts', {
      '@/servicos/supabase': { supabase },
    }),
  };
}

test('Exclusão de dados (B34): gestão lista só pedidos em aberto, dos mais antigos', async () => {
  const { eventos, listarPedidosExclusao } = apiGestao({
    linhas: [{ id: 'u1', nome: 'Ana', exclusao_solicitada_em: '2026-11-08T13:00:00Z' }],
  });
  assert.deepEqual(await listarPedidosExclusao(), [
    { id: 'u1', nome: 'Ana', exclusao_solicitada_em: '2026-11-08T13:00:00Z' },
  ]);
  assert.deepEqual(eventos, [
    ['select', 'usuarios', 'id, nome, exclusao_solicitada_em'],
    [
      'consulta',
      [
        ['not', 'exclusao_solicitada_em', 'is', null],
        ['is', 'exclusao_concluida_em', null],
        ['order', 'exclusao_solicitada_em', { ascending: true }],
      ],
    ],
  ]);
});

test('Exclusão de dados (B34): concluir anonimiza e apaga a foto devolvida', async () => {
  const comFoto = apiGestao({ foto: 'u1/f.jpg' });
  await comFoto.concluirPedidoExclusao('u1');
  assert.deepEqual(comFoto.eventos, [
    ['rpc', 'gestao_anonimizar_usuario', { p_usuario: 'u1' }],
    ['remove', 'perfil-fotos', ['u1/f.jpg']],
  ]);
  const semFoto = apiGestao();
  await semFoto.concluirPedidoExclusao('u1');
  assert.equal(semFoto.eventos.length, 1, 'sem foto não chama o Storage');
  await apiGestao({ foto: 'u1/f.jpg', falhaStorage: true }).concluirPedidoExclusao('u1');
  await assert.rejects(
    apiGestao({ erroRpc: new Error('Este pedido já foi concluído.') }).concluirPedidoExclusao('u1'),
    /já foi concluído/,
  );
});
