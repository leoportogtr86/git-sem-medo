import { buildGraph, mission } from './graph.js';

const svgNS = 'http://www.w3.org/2000/svg';
const colors = ['#086b5a', '#ac4e19', '#6048a5', '#276e92', '#903c67'];
const byId = (id) => document.getElementById(id);

function svgElement(tag, attrs = {}, value = '') {
  const node = document.createElementNS(svgNS, tag);
  for (const [name, attr] of Object.entries(attrs)) node.setAttribute(name, attr);
  if (value) node.textContent = value;
  return node;
}

function selectOptions(select, entries, preferred) {
  const previous = select.value;
  select.replaceChildren(...entries.map(([value, label]) => new Option(label, value)));
  if (entries.some(([value]) => value === preferred)) select.value = preferred;
  else if (entries.some(([value]) => value === previous)) select.value = previous;
  select.disabled = !entries.length;
}

function clip(value, max) {
  return value.length > max ? value.slice(0, max - 1) + '…' : value;
}

export function renderGraph(state, selected) {
  const graph = byId('graph');
  const window = byId('graph-window');
  const nodes = buildGraph(state);
  const loc = new Map(nodes.map((node) => [node.oid, { x: 84 + node.column * 148, y: 98 + node.lane * 60, node }]));
  const w = Math.max(window.clientWidth, nodes.length * 148 + 36);
  const h = Math.max(230, ...[...loc.values()].map(({ y }) => y + 66));
  const color = (lane) => colors[lane % colors.length];
  graph.replaceChildren();
  graph.setAttribute('width', String(w));
  graph.setAttribute('height', String(h));

  for (const { x, y, node } of loc.values()) {
    for (const oid of node.parents) {
      const parent = loc.get(oid);
      if (!parent) continue;
      const middle = (x + parent.x) / 2;
      graph.append(svgElement('path', {
        d: `M ${parent.x} ${parent.y} C ${middle} ${parent.y}, ${middle} ${y}, ${x} ${y}`,
        class: 'graph-path', stroke: color(Math.max(node.lane, parent.node.lane)),
      }));
    }
  }

  for (const { x, y, node } of loc.values()) {
    const group = svgElement('g', { 'data-oid': node.oid });
    const branch = node.labels.join(', ');
    if (branch) {
      group.append(svgElement('text', { x, y: y - 42, 'text-anchor': 'middle', class: 'graph-label' }, clip(branch, 20)));
    }
    if (node.oid === selected) {
      group.append(svgElement('circle', { cx: x, cy: y, r: 13, fill: 'none', stroke: color(node.lane), opacity: .36 }));
    }
    group.append(
      svgElement('circle', { cx: x, cy: y, r: 7, class: 'graph-node', stroke: color(node.lane) }),
      svgElement('text', { x, y: y - 22, 'text-anchor': 'middle', class: 'graph-label' }, node.oid.slice(0, 7)),
      svgElement('text', { x, y: y + 29, 'text-anchor': 'middle', class: 'graph-msg' }, clip(node.message, 23)),
      svgElement('title', {}, node.oid + ' · ' + node.message),
    );
    graph.append(group);
  }
}

export function renderState(state) {
  byId('current').textContent = state.current;
  const nodes = buildGraph(state);
  selectOptions(byId('commits'), [...nodes].reverse().map(({ oid, message }) => [oid, oid.slice(0, 7) + ' · ' + message]), state.heads[state.current]);
  const branches = Object.keys(state.heads).filter((name) => name !== state.current);
  for (const [selectId, buttonId] of [['switch-target', 'switch-form'], ['merge-source', 'merge-form']]) {
    const select = byId(selectId);
    if (branches.length) selectOptions(select, branches.map((name) => [name, name]));
    else {
      selectOptions(select, [['', 'Crie outra branch primeiro']]);
      select.disabled = true;
    }
    byId(buttonId).querySelector('button').disabled = !branches.length;
  }
  document.querySelectorAll('#steps button').forEach((button, index) => {
    const done = mission(state)[index];
    button.dataset.complete = String(done);
    button.querySelector('.step-icon').textContent = done ? '✓' : String(index + 1);
    button.setAttribute('aria-label', button.querySelector('strong').textContent + (done ? ' (concluído)' : ''));
  });
  renderCommit(state);
}

export function renderCommit(state) {
  const oid = byId('commits').value;
  const commit = state.commits[oid];
  const parents = commit?.parents.map((parent) => parent.slice(0, 7)) ?? [];
  byId('commit-details').textContent = commit
    ? `${commit.message} · ${parents.length ? `Pais: ${parents.join(', ')}` : 'Commit inicial, sem pai.'}`
    : '';
  renderGraph(state, oid);
}

export function logCommand(command, result) {
  const entry = document.createElement('p');
  const prompt = document.createElement('span');
  const output = document.createElement('span');
  prompt.className = 'prompt';
  prompt.textContent = '$ ';
  output.className = 'console-output';
  output.textContent = result;
  entry.append(prompt, command, document.createElement('br'), output);
  const log = byId('log');
  log.append(entry);
  if (log.childElementCount > 35) log.firstElementChild.remove();
  log.scrollTop = log.scrollHeight;
}

export function status(message, error = false) {
  byId('status').textContent = message;
  byId('status').dataset.error = String(error);
}

export function chooseMode(mode) {
  document.querySelectorAll('.command-panel').forEach((p) => { p.hidden = p.id !== mode + '-panel'; });
  document.querySelectorAll('#modes button').forEach((b) => {
    b.setAttribute('aria-pressed', String(b.dataset.mode === mode));
  });
}
