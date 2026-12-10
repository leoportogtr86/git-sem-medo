import { Buffer } from 'buffer/index.js';
import LightningFS from '@isomorphic-git/lightning-fs';
import { createLab } from './git-lab.js';
import { chooseMode, logCommand, renderCommit, renderGraph, renderState, status } from './view.js';
import './style.css';

// The Git engine uses Node's binary buffer interface in the browser.
globalThis.Buffer ??= Buffer;

const db = 'git-sem-medo-v1';
const fs = new LightningFS(db);
const lab = createLab(fs, '/');
const form = (id) => document.getElementById(id);
const inputs = form('inputs');
const reset = form('reset');
const file = form('file');
const editor = form('editor');
const message = form('message');
const resetDialog = form('reset-dialog');
const drafts = new Map();
let state;
let busy = false;

function quoteArgument(value) {
  return "'" + value.replaceAll("'", "'\\''") + "'";
}

function draftKey() {
  return state.current + ':' + file.value;
}

function showFile() {
  if (state) editor.value = drafts.get(draftKey()) ?? state.files[file.value];
}

function commitMessage(error) {
  if (error.code === 'MergeConflictError') {
    return 'As duas branches mudaram o mesmo trecho. Nada foi alterado. Para treinar sem conflito, edite arquivos diferentes em cada branch.';
  }
  const known = error.code ? null : error.message;
  return known || 'Não consegui executar este comando. O repositório de treino não foi reiniciado.';
}

async function operate(run, { initial = false } = {}) {
  if (busy) return;
  busy = true;
  reset.disabled = inputs.disabled = true;
  try {
    const result = await run();
    await fs.promises.flush();
    state = await lab.inspect();
    renderState(state);
    showFile();
    status(result);
    if (!initial) {
      const box = form('graph-window');
      box.scrollLeft = box.scrollWidth;
    }
  } catch (error) {
    status(initial ? 'Não consegui abrir o armazenamento local. Permita o armazenamento para este site e recarregue a página.' : commitMessage(error), true);
  } finally {
    reset.disabled = inputs.disabled = !state;
    busy = false;
  }
}

function submit(id, callback) {
  form(id).addEventListener('submit', (event) => {
    event.preventDefault();
    void operate(callback);
  });
}

file.addEventListener('change', showFile);
editor.addEventListener('input', () => { if (state) drafts.set(draftKey(), editor.value); });

submit('commit-form', async () => {
  const currentFile = file.value;
  const comment = message.value.trim();
  const oid = await lab.save({ file: currentFile, content: editor.value, message: comment });
  message.value = '';
  drafts.delete(draftKey());
  logCommand(`git add -- ${currentFile}\n$ git commit -m ${quoteArgument(comment)}`, `[${state.current} ${oid.slice(0, 7)}] ${comment}`);
  return 'Commit criado. Veja o novo ponto no histórico.';
});

submit('branch-form', async () => {
  const name = form('branch-name').value.trim();
  await lab.branch(name);
  form('branch-name').value = '';
  file.value = 'ideias.md';
  chooseMode('commit');
  logCommand(`git switch -c ${name}`, `Agora você está em ${name}.`);
  return 'Branch criada e selecionada. Edite ideias.md e faça um commit.';
});

submit('switch-form', async () => {
  const target = form('switch-target').value;
  await lab.switchTo(target);
  logCommand(`git switch ${target}`, `Agora você está em ${target}.`);
  return `Branch atual: ${target}. O editor mostra os arquivos desta branch.`;
});

submit('merge-form', async () => {
  const source = form('merge-source').value;
  const target = await lab.merge(source);
  logCommand(`git merge --no-ff ${source}`, `Mudanças de ${source} integradas em ${target}.`);
  return 'Merge concluído. O novo commit tem dois pais.';
});

form('modes').addEventListener('click', (event) => {
  const button = event.target.closest('[data-mode]');
  if (button) chooseMode(button.dataset.mode);
});

form('steps').addEventListener('click', (event) => {
  const button = event.target.closest('[data-mode]');
  if (!button) return;
  chooseMode(button.dataset.mode);
  form('command-title').focus();
});

form('commits').addEventListener('change', () => { if (state) renderCommit(state); });
form('graph').addEventListener('click', (event) => {
  const commit = event.target.closest('[data-oid]');
  if (!state || !commit) return;
  form('commits').value = commit.dataset.oid;
  renderCommit(state);
});
new ResizeObserver(() => {
  if (state) renderGraph(state, form('commits').value);
}).observe(form('graph-window'));

reset.addEventListener('click', () => { resetDialog.returnValue = ''; resetDialog.showModal(); });
resetDialog.addEventListener('close', () => {
  if (resetDialog.returnValue !== 'reset') return;
  void operate(async () => {
    await fs.init(db, { wipe: true });
    await lab.open({ seed: true });
    drafts.clear();
    message.value = form('branch-name').value = '';
    file.value = 'README.md';
    form('log').replaceChildren();
    logCommand('git init -b main', 'Repositório de treino recriado com um commit inicial.');
    chooseMode('commit');
    return 'Tudo pronto para praticar de novo.';
  });
});

void operate(async () => {
  await lab.open();
  logCommand('git status -sb', 'Repositório de treino carregado. Suas ações aparecem neste terminal.');
  return 'Para começar, edite o README e faça seu primeiro commit.';
}, { initial: true });
