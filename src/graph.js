function firstParentChain(tip, commits) {
  const chain = [];
  while (tip && commits[tip]) {
    chain.push(tip);
    tip = commits[tip].parents[0];
  }
  return chain;
}

// One column per commit. Parent columns always precede their children.
export function buildGraph({ commits, heads }) {
  const lanes = new Map();
  const ordered = [];
  const visited = new Set();
  for (const [lane, tip] of Object.values(heads).entries()) {
    for (const oid of firstParentChain(tip, commits)) {
      if (!lanes.has(oid)) lanes.set(oid, lane);
    }
  }

  function visit(oid) {
    if (!commits[oid] || visited.has(oid)) return;
    visited.add(oid);
    for (const parent of commits[oid].parents) visit(parent);
    ordered.push(oid);
  }
  Object.values(heads).forEach(visit);

  const labels = new Map();
  for (const [name, oid] of Object.entries(heads)) {
    labels.set(oid, [...(labels.get(oid) ?? []), name]);
  }
  return ordered.map((oid, column) => ({
    ...commits[oid], column, lane: lanes.get(oid) ?? 0, labels: labels.get(oid) ?? [],
  }));
}

export function mission(state) {
  const { commits, heads, current } = state;
  const madeCommit = Object.keys(commits).length > 1;
  const feature = Object.keys(heads).some((name) => name !== 'main');
  const changedFeature = Object.entries(heads).some(([name, tip]) =>
    name !== 'main' && !firstParentChain(heads.main, commits).includes(tip)
  );
  const merged = firstParentChain(heads.main, commits).some((oid) => commits[oid].parents.length > 1);
  return [madeCommit, feature, merged || (changedFeature && current === 'main'), merged];
}
