# Git sem Medo

[**Abrir o laboratório no GitHub Pages**](https://leoportogtr86.github.io/git-sem-medo/)

Pratique Git em um repositório real e isolado que roda no navegador. O histórico mostra onde uma branch nasceu e quando ela voltou para a principal, sem acessar ou alterar os seus repositórios.

## Primeiro treino

1. Na `main`, edite `README.md` e faça um commit com uma mensagem curta.
2. Crie a branch `minha-ideia`. O laboratório troca para ela automaticamente. Edite `ideias.md` e faça outro commit.
3. Volte à `main`. Confira que a mudança de `ideias.md` ainda não apareceu nela.
4. Na aba **Merge**, selecione `minha-ideia` e clique em **Fazer merge**. Selecione o novo commit no gráfico para ver os dois pais.
5. Volte ao editor: `ideias.md` já está atualizado na `main`.

O laboratório usa `git merge --no-ff` para tornar o commit de integração visível até quando um avanço simples seria possível. Se houver conflito, o teste de merge avisa antes de alterar a branch; este MVP não inclui editor de conflitos. Os comandos do terminal são exemplos equivalentes, não um shell que aceita comandos livres.

## Privacidade e dados

Não há backend, login, chamadas à API do GitHub nem acesso a pastas do computador. Os commits e as branches ficam no IndexedDB deste navegador. Rascunhos de edição e saída do terminal ficam apenas na sessão da página. **Reiniciar** apaga só o laboratório local, depois de pedir confirmação. Use um perfil de navegador separado se quiser manter dois treinos independentes.

## Projeto

- `src/git-lab.js`: operações Git, validação dos comandos e leitura do estado. Usa [isomorphic-git](https://github.com/isomorphic-git/isomorphic-git).
- `src/graph.js`: funções puras de ordenação dos commits, faixas e progresso.
- `src/view.js`: gráfico SVG, terminal e atualização da interface.
- `src/main.js`: eventos, rascunhos e integração com [LightningFS](https://github.com/isomorphic-git/lightning-fs).
- `src/style.css` e `index.html`: visual responsivo e estrutura da página.
- `test/lab.test.js`: testes com repositórios temporários reais, sem rede.

## Rodar localmente

Node.js 22.12 ou superior na linha 22, ou Node.js 24.

```sh
npm ci
npm test
npm run dev
```

`npm run build` gera a versão estática em `dist/`. Para publicar no GitHub Pages, use `npm run build -- --outDir docs` e faça commit do conteúdo gerado. O Pages lê `main /docs`.

Código do laboratório sob licença MIT. Os avisos das bibliotecas empacotadas constam em `docs/dependencias.txt`.
