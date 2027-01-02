---
name: publicar-versao
description: Preparar e publicar uma versão do Jamal's Tabletop (npm run versao, CHANGELOG, README, SPEC, PR para a master, CD prod e CD dev) e as armadilhas de empacotamento (Electron, .exe portátil, Mac, npm 11). Use quando pedirem para subir/fechar/preparar versão, fazer hotfix, gerar app de teste (dev), mexer nos workflows de .github/ ou em scripts/versao.ts, scripts/package.mjs, desktop/ ou server/src/start.ts.
---

# Publicar uma versão

Versão nova na `master` publica sozinha (ADR-31). Passo a passo para pessoas, com os comandos: `docs/git-flow.md`. Push, PR e merge são do dono: entregar os comandos prontos. **Nunca criar tag**: quem cria é o CD de prod, no fim.

## Preparar (na branch que vai para a `master`: `develop`, `release/X.Y.Z` ou `hotfix/…`)

1. Conferir que o `[Não lançado]` do CHANGELOG diz tudo que o usuário percebe (o comando recusa se estiver vazio).
2. `npm run versao`: escolhe o número (`hotfix/*` → PATCH; `release/X.Y.Z` → o do nome; outras → MINOR se há *Adicionado*, *Alterado* ou *Removido*, senão PATCH) e atualiza `package.json`, lock e CHANGELOG (seção, data e links). À mão: `npm run versao correcao | novidade | X.Y.Z`. **Numeração 0.x (ADR-34):** da 2.28.0 vai para a **0.29.0**; 1.x e 2.x são a numeração antiga e contam como mais velhas; a 1.0.0 é recusada até o dono decidir (as tags `v1.0.0` e `v1.1.0` já existem).
3. README: linha nova na tabela *Status* (`✅ vX.Y.Z`). SPEC: seção `### X.Y.Z — …` com o que a versão decidiu (como as anteriores).
4. Backlog: itens `feito (vX.Y.Z)` saem de `docs/backlog.md` para `docs/historico/` (um arquivo por versão ou acrescentados ao último). O roteiro `docs/testes/X.Y.md` fica; a próxima versão começa o seu.
5. Conferir: `npm run typecheck`, `npm test`, `npm run build` (e `npm run package` se tocou empacotamento).

## Publicar (comandos para o dono)

1. Push, PR para a `master`, checks verdes, merge com *merge commit* (squash faz a volta para a `develop` dar conflito).
2. **CD prod** roda sozinho. Conferir no fim: Release com 3 executáveis, o instalador (`jamals-tabletop.exe`), `latest.yml` e `SHA256SUMS.txt`, tag `vX.Y.Z`, imagem em `ghcr.io/jorgemombach/rpgtabletop`.
3. Trazer a `master` para a `develop` (`git merge origin/master` na `develop`).

Falhou: nada foi ao ar antes de testes, apps e imagem passarem. Passageira → *Re-run failed jobs* (o rascunho da release é refeito). Tag já existe em outro commit → apagar a tag e rodar o **CD prod** pelo botão, na `master`.

## Workflows (`.github/`)

| Arquivo | Papel |
|---|---|
| `workflows/prod.yml` | Push na `master` ou botão. `plan` compara o `package.json` com as releases publicadas; só com versão nova rodam `test`, `executables`, `installer`, `docker` e, depois de todos, `publish` (rascunho → imagem `X.Y.Z` → release no ar → `X.Y` e `latest`, que não voltam para trás). A imagem publicada é a mesma que foi testada |
| `workflows/downloads.yml` | Depois do CD prod (ou pelo botão): copia a release e `publico/` para o repositório público (ADR-35) |
| `workflows/dev.yml` | Só botão, qualquer branch: app DEV em Artifacts (7 dias) e, se pedido, imagem `:dev` |
| `workflows/instalador-dev.yml` | Só botão: instalador DEV do Windows na pré-release `instalador-dev` do repositório público, de onde o app instalado se atualiza (ADR-36) |
| `workflows/instalador.yml` | Reusado por prod e pelo Instalador DEV (`dev`): `npm run package -- --instalador`, instala, abre, muda de pasta, atualiza e desinstala. O `latest.yml` é o que anuncia a versão ao app instalado: release sem ele, ninguém atualiza |
| `workflows/pr-master.yml` | Check *Origem e versão do PR* |
| `workflows/executables.yml` | Reusado por CI, prod e dev (`targets`, `dev`) |
| `workflows/ci.yml` | PR: testes no Linux e no Windows; PR para a `master`: também os 3 apps. Push na `develop`: testes só no Linux |
| `workflows/docker.yml` | Só PR para a `master` (e botão) |
| `actions/verificar`, `actions/fumaca-docker` | Passos comuns (testes; fumaça da imagem) |

- As regras (número, plano de prod, versão de dev, check do PR) ficam em `scripts/versao.ts`, com testes em `server/test/versao.test.ts`. O CD roda esse arquivo direto no Node 24, sem `npm ci`: só módulos do Node e tipos que dá para apagar (sem `enum`, sem importar outro `.ts`).
- **Nomes de job que são checks obrigatórios:** não renomear (lista no `CLAUDE.md`). Para um deles não rodar, filtrar no gatilho (`on:`), não com `if` no job: job pulado conta como aprovado.
- PR aberto para a `develop` e trocado para a `master` não gera os apps nem o Docker sozinho: os checks ficam esperando até um push novo (ou fechar e reabrir o PR).
- Caminho novo que entra no app: acrescentar em `APP_PATHS`, senão o check deixa passar sem versão nova.
- **App DEV:** a versão `X.Y.Z-dev.N.g<commit>` é a única marca. Dela saem nome, pasta de dados, faixa (`DevRibbon`) e extensão do Claude Desktop, por `APP_IDENTITY` (`shared/src/version.ts`); `scripts/package.mjs` repete o nome. Nunca commitar essa versão. Nome do app em código novo: usar `APP_IDENTITY.name` quando decidir pasta ou identidade.

## Armadilhas de empacotamento

- **Código compactado (B-03):** `server.cjs`, `main.cjs`, `preload.cjs` e a ponte do `.mcpb` vão com `minify`. O mapa fica em `mapas/`, nunca em `dist/` nem `desktop/dist/` (iriam no pacote). Erro de quem usa o app: no commit da versão, `npm ci`, `npm run package` (ou `build`, para o Docker) e `npm run traduzir-erro -- erro.txt`. Código novo não pode depender do nome de função ou classe (`constructor.name`).
- **App do mestre só para o SO atual:** `npm run package` gera o pacote do sistema em que roda; Linux/macOS saem da CI. Limite na CI: 200 MB (Windows ~157 MB, quase tudo Electron). Teste de fumaça com `--server-only` (sobe sem janela).
- **`.exe` portátil do Windows:** a cada abertura o lançador apaga e reextrai o app numa pasta **fixa** de `%TEMP%`; aberto de novo com o app rodando, apaga tudo que não está travado. Por isso o front vai **dentro do `app.asar`** e não em `extraResources`; não pôr arquivos que o app lê depois de aberto soltos em `resources/`. `unpackDirName: false` não resolve (o electron-builder 26 ignora o `false`). Desde o B-107 vai em zip (`useZip`; o 7z extraía e copiava tudo de novo, o dobro do tempo), e `desktop/portatil.nsh` traz o app aberto para a frente em vez de extrair por cima. `patchPortableLauncher` põe essas macros no roteiro do electron-builder: ao subir a versão dele, refaça os testes de abrir de novo (mesa aberta, dois cliques umas 8 vezes, porque é corrida, logo depois de fechar, lançador morto).
- **Nome do app no Mac:** `executableName` renomeia também o `.app`; por isso fica só em `win`/`linux` em `scripts/package.mjs`.
- **Electron no npm 11:** o npm bloqueia o script que baixa o binário do Electron; para `npm run app` local, rodar uma vez `node node_modules/electron/install.js`. Versões de `electron`/`electron-builder` fixas (sem `^`) em `desktop/package.json`.
- **Docker:** sem loopback de mestre (`GM_LOOPBACK=0`) nem detecção de IP (`DETECT_ADDRESSES=0`); convites vêm de `PUBLIC_URLS`.
- `npm` 11 avisa sobre `install-scripts` (esbuild): é aviso, o build funciona.
