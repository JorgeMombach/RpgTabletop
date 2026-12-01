---
name: publicar-versao
description: Preparar e publicar uma versão do Jamal's Tabletop (versão no package.json, CHANGELOG, README, SPEC, tag e workflow Release) e as armadilhas de empacotamento (Electron, .exe portátil, Mac, npm 11). Use quando pedirem para subir/fechar/preparar versão, criar tag ou mexer em scripts/package.mjs, desktop/ ou server/src/start.ts.
---

# Publicar uma versão

A versão e o CHANGELOG **não sobem sozinhos**; o workflow de release só confere e publica. Quem commita, faz push e cria a tag é o dono do projeto: entregar os comandos prontos.

## Preparar (na branch da versão, antes do PR)

1. `version` no `package.json` raiz (SemVer: correção → PATCH, novidade compatível → MINOR, quebra → MAJOR).
2. `npm install --package-lock-only` (sincroniza o lock).
3. CHANGELOG: mover o conteúdo de `[Não lançado]` para `## [X.Y.Z] - AAAA-MM-DD`, deixar `[Não lançado]` vazio e atualizar os links de comparação no rodapé (`[Não lançado]` a partir de `vX.Y.Z` e o link novo `[X.Y.Z]`).
4. README: linha nova na tabela *Status* (`✅ vX.Y.Z`). SPEC: seção `### X.Y.Z — …` com o que a versão decidiu (como as anteriores).
5. Backlog: itens `feito (vX.Y.Z)` saem de `docs/backlog.md` para `docs/historico/` (um arquivo por versão ou acrescentados ao último). O roteiro `docs/testes/X.Y.Z.md` fica; a próxima versão começa o seu.
6. Conferir: `npm run typecheck`, `npm test`, `npm run build` (e `npm run package` se tocou empacotamento).

## Publicar (comandos para o dono)

1. Push da branch, PR para a `master`, checks verdes, merge.
2. **Antes da tag:** `git checkout master`, `git pull` e conferir que `git log --oneline -1` mostra o merge da versão. (Já aconteceu de criar a tag sem o pull: ela foi para o commit da versão anterior.)
3. `git tag vX.Y.Z` e `git push origin vX.Y.Z`.
4. O workflow **Release** falha antes de publicar se a tag ≠ `package.json` ou se o CHANGELOG não tiver a seção. Conferir no fim: Release com 3 executáveis + `SHA256SUMS.txt`, imagem em `ghcr.io/jorgemombach/rpgtabletop`.

Tag no commit errado: `git tag -d vX.Y.Z`, `git push origin --delete vX.Y.Z`, apagar a Release se saiu alguma, e criar de novo no commit certo.

## Armadilhas de empacotamento

- **App do mestre só para o SO atual:** `npm run package` gera o pacote do sistema em que roda; Linux/macOS saem da CI. Limite na CI: 200 MB (Windows ~106 MB, quase tudo Electron). Teste de fumaça com `--server-only` (sobe sem janela).
- **`.exe` portátil do Windows:** a cada abertura o lançador apaga e reextrai o app numa pasta **fixa** de `%TEMP%`; aberto de novo com o app rodando, apaga tudo que não está travado. Por isso o front vai **dentro do `app.asar`** e não em `extraResources`; não pôr arquivos que o app lê depois de aberto soltos em `resources/`. `unpackDirName: false` não resolve (o electron-builder 26 ignora o `false`).
- **Nome do app no Mac:** `executableName` renomeia também o `.app`; por isso fica só em `win`/`linux` em `scripts/package.mjs`.
- **Electron no npm 11:** o npm bloqueia o script que baixa o binário do Electron; para `npm run app` local, rodar uma vez `node node_modules/electron/install.js`. Versões de `electron`/`electron-builder` fixas (sem `^`) em `desktop/package.json`.
- **Docker:** sem loopback de mestre (`GM_LOOPBACK=0`) nem detecção de IP (`DETECT_ADDRESSES=0`); convites vêm de `PUBLIC_URLS`.
- `npm` 11 avisa sobre `install-scripts` (esbuild): é aviso, o build funciona.
