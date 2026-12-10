import git from 'isomorphic-git';

export const files = {
  'README.md': '# Projeto de treino\n\nEdite uma frase, salve um commit e veja o histórico.\n',
  'notas.md': '# Notas da versão\n\nAnote aqui o que mudou.\n',
  'ideias.md': '# Ideias\n\nDescreva aqui uma ideia nova.\n',
};
export const main = 'main';
const author = { name: 'Laboratório Git', email: 'treino@example.invalid' };

function refuse(message) {
  throw new Error(message);
}

export function validBranch(name) {
  return /^[a-z0-9][a-z0-9_-]{0,27}$/.test(name) && name !== 'head';
}

export function createLab(fs, dir) {
  const repo = { fs, dir };
  const filePath = (name) => dir === '/' ? `/${name}` : `${dir}/${name}`;

  async function open({ seed = false } = {}) {
    if (!seed) {
      try {
        await fs.promises.stat(filePath('.git/refs/heads/main'));
        return;
      } catch (error) {
        if (error.code !== 'ENOENT') throw error;
      }
    }
    await git.init({ ...repo, defaultBranch: main });
    for (const [filepath, value] of Object.entries(files)) {
      await fs.promises.writeFile(filePath(filepath), value, 'utf8');
      await git.add({ ...repo, filepath });
    }
    await git.commit({ ...repo, author, message: 'Inicia o projeto de treino' });
  }

  async function readFiles() {
    return Object.fromEntries(await Promise.all(Object.keys(files).map(async (name) =>
      [name, await fs.promises.readFile(filePath(name), 'utf8')]
    )));
  }

  async function save({ file, content, message }) {
    message = message.trim();
    if (!message || message.length > 80) refuse('Digite uma mensagem de commit de até 80 caracteres.');
    if (!Object.hasOwn(files, file) || typeof content !== 'string' || content.length > 10000) {
      refuse('Escolha um arquivo do treino e use até 10 mil caracteres.');
    }
    if ((await readFiles())[file] === content) refuse('Edite o arquivo antes de fazer commit.');
    await fs.promises.writeFile(filePath(file), content, 'utf8');
    await git.add({ ...repo, filepath: file });
    return git.commit({ ...repo, author, message });
  }

  async function branch(name) {
    if (!validBranch(name)) refuse('Use até 28 letras minúsculas, números, hífens ou underscores. Comece com letra ou número.');
    const existing = await git.listBranches(repo);
    if (existing.includes(name)) refuse('Essa branch já existe.');
    if (existing.length >= 8) refuse('O laboratório aceita até 8 branches por treino.');
    await git.branch({ ...repo, ref: name, checkout: true });
  }

  async function switchTo(name) {
    if (!(await git.listBranches(repo)).includes(name)) refuse('Essa branch não existe.');
    await git.checkout({ ...repo, ref: name });
  }

  async function merge(from) {
    const current = await git.currentBranch(repo);
    if (from === current || !(await git.listBranches(repo)).includes(from)) {
      refuse('Escolha uma branch diferente da atual.');
    }
    const base = { ...repo, ours: current, theirs: from, author, noFastForward: true, abortOnConflict: true };
    const result = await git.merge({ ...base, dryRun: true });
    if (result.alreadyMerged) refuse('Essa branch já está incorporada. Faça um novo commit nela primeiro.');
    await git.merge(base);
    await git.checkout({ ...repo, ref: current, force: true });
    return current;
  }

  async function inspect() {
    const current = await git.currentBranch(repo);
    const names = (await git.listBranches(repo)).sort((a, b) => a === main ? -1 : b === main ? 1 : a.localeCompare(b));
    const heads = Object.fromEntries(await Promise.all(names.map(async (ref) =>
      [ref, await git.resolveRef({ ...repo, ref: `refs/heads/${ref}` })]
    )));
    const history = await Promise.all(names.map((ref) => git.log({ ...repo, ref })));
    const commits = Object.fromEntries(history.flat().map(({ oid, commit }) =>
      [oid, { oid, message: commit.message.trim(), parents: commit.parent }]
    ));
    const currentFiles = await readFiles();
    return { current, heads, commits, files: currentFiles };
  }

  return { open, inspect, save, branch, switchTo, merge };
}
