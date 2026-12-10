import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createLab, files, validBranch } from '../src/git-lab.js';
import { buildGraph, mission } from '../src/graph.js';

async function setup(t) {
  const dir = await mkdtemp(join(tmpdir(), 'lab-git-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const lab = createLab(fs, dir);
  await lab.open();
  return lab;
}

test('cria um repositório real com main, três arquivos e um commit', async (t) => {
  const lab = await setup(t);
  await lab.open();
  const state = await lab.inspect();
  assert.equal(state.current, 'main');
  assert.deepEqual(state.files, files);
  assert.equal(Object.keys(state.commits).length, 1);
  assert.deepEqual(mission(state), [false, false, false, false]);
});

test('pratica commit, branch, troca e merge com dois pais', async (t) => {
  const lab = await setup(t);
  await lab.save({ file: 'README.md', content: 'Projeto de música', message: 'Explica o projeto' });
  await lab.branch('minha-ideia');
  await lab.save({ file: 'ideias.md', content: 'Adicionar metrônomo', message: 'Anota ideia' });
  await lab.switchTo('main');
  assert.equal((await lab.inspect()).files['ideias.md'], files['ideias.md']);
  await lab.save({ file: 'notas.md', content: 'Versão 1', message: 'Registra versão' });
  const before = await lab.inspect();
  await lab.merge('minha-ideia');
  const after = await lab.inspect();
  assert.deepEqual(after.commits[after.heads.main].parents, [before.heads.main, before.heads['minha-ideia']]);
  assert.equal(after.files['ideias.md'], 'Adicionar metrônomo');
  assert.equal(after.files['notas.md'], 'Versão 1');
  assert.deepEqual(mission(after), [true, true, true, true]);
  const graph = buildGraph(after);
  assert.equal(graph.length, 5);
  const columns = new Map(graph.map(({ oid, column }) => [oid, column]));
  for (const node of graph) {
    for (const parent of node.parents) assert.ok(columns.get(parent) < node.column);
  }
  assert.equal(graph.find((node) => node.oid === before.heads['minha-ideia']).lane, 1);
  await assert.rejects(lab.merge('minha-ideia'), /já está incorporada/);
});

test('merge conflitante deixa branches e arquivos intactos', async (t) => {
  const lab = await setup(t);
  await lab.branch('alternativa');
  await lab.save({ file: 'README.md', content: 'A primeira versão', message: 'Texto A' });
  await lab.switchTo('main');
  await lab.save({ file: 'README.md', content: 'Outra versão', message: 'Texto B' });
  const before = await lab.inspect();
  await assert.rejects(lab.merge('alternativa'), (e) => e.code === 'MergeConflictError');
  assert.deepEqual(await lab.inspect(), before);
});

test('recusa ações inválidas sem alterar o repositório', async (t) => {
  const lab = await setup(t);
  const before = await lab.inspect();
  assert.equal(validBranch('riff-01'), true);
  assert.equal(validBranch('head'), false);
  assert.equal(validBranch('../outro'), false);
  await assert.rejects(lab.save({ file: 'README.md', content: files['README.md'], message: 'Igual' }), /Edite/);
  await assert.rejects(lab.save({ file: '.git/HEAD', content: 'abc', message: 'Inválido' }), /arquivo do treino/);
  await assert.rejects(lab.branch('main'), /já existe/);
  await assert.rejects(lab.merge('main'), /diferente/);
  assert.deepEqual(await lab.inspect(), before);
});
