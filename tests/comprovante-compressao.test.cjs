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

const regras = carregar('src/funcionalidades/metas/comprovante.ts');
const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00]).toString('base64');

function seletor({ assets, base64 = jpeg, eventos = [] }) {
  return carregar('src/funcionalidades/metas/imagemComprovante.ts', {
    'expo-image-picker': {
      launchImageLibraryAsync: async opcoes => {
        eventos.push(['picker', opcoes]);
        return assets ? { canceled: false, assets } : { canceled: true };
      },
    },
    'expo-image-manipulator': {
      ImageManipulator: {
        manipulate: uri => {
          eventos.push(['manipulate', uri]);
          return {
            resize: tamanho => eventos.push(['resize', tamanho]),
            renderAsync: async () => ({
              saveAsync: async opcoes => {
                eventos.push(['save', opcoes]);
                return { uri: 'file:///comprovante.jpg', base64 };
              },
              release: () => eventos.push(['releaseImagem']),
            }),
            release: () => eventos.push(['releaseContexto']),
          };
        },
      },
      SaveFormat: { JPEG: 'jpeg' },
    },
    './comprovante': regras,
  }).selecionarComprovante;
}

test('Comprovante (RNF0005): reduz o maior lado a 2000 px sem ampliar', () => {
  assert.deepEqual(regras.dimensoesComprovante(1080, 2400), { width: 900, height: 2000 });
  assert.deepEqual(regras.dimensoesComprovante(4000, 3000), { width: 2000, height: 1500 });
  assert.deepEqual(regras.dimensoesComprovante(800, 600), { width: 800, height: 600 });
  assert.throws(() => regras.dimensoesComprovante(0, 100), /ler a imagem/);
});

test('Comprovante (RNF0005): comprime em JPEG no aparelho e libera os recursos', async () => {
  const eventos = [];
  const selecionar = seletor({
    eventos,
    assets: [{ uri: 'file:///print.png', width: 1080, height: 2400 }],
  });
  assert.deepEqual(await selecionar(), { uri: 'file:///comprovante.jpg', base64: jpeg });
  assert.equal(eventos[0][1].base64, undefined, 'a original não deve ser lida em base64');
  assert.deepEqual(eventos.slice(1), [
    ['manipulate', 'file:///print.png'],
    ['resize', { width: 900, height: 2000 }],
    ['save', { format: 'jpeg', compress: regras.QUALIDADE_COMPROVANTE, base64: true }],
    ['releaseImagem'],
    ['releaseContexto'],
  ]);
});

test('Comprovante (RNF0005): cancelar não processa; saída inválida é recusada', async () => {
  const eventos = [];
  assert.equal(await seletor({ eventos })(), null);
  assert.equal(eventos.length, 1);
  const invalida = seletor({
    eventos,
    assets: [{ uri: 'file:///x.png', width: 10, height: 10 }],
    base64: Buffer.from('texto').toString('base64'),
  });
  await assert.rejects(invalida(), /Formato não aceito/);
  assert.deepEqual(eventos.slice(-2), [['releaseImagem'], ['releaseContexto']]);
});
