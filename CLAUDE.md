# CLAUDE.md — Jamal's Tabletop

Simulador de combates de RPG de mesa. O mestre roda o servidor (app do mestre, Docker ou código) e os jogadores entram pelo navegador. Monorepo TypeScript: `shared/` (contrato), `server/` (Express + Socket.IO, estado em memória), `client/` (Vite + React + Zustand + react-konva; o mapa desenha na placa de vídeo, WebGL2), `desktop/` (app do mestre em Electron, ADR-18).

**[SPEC.md](SPEC.md) é a fonte da verdade** (escopo, entregáveis, índice dos ADRs). Mudou uma decisão ou o escopo? Atualize a SPEC no mesmo PR.

**Por onde começar:** [docs/backlog.md](docs/backlog.md) (a fila: pegue o primeiro item *pronto para fazer* e, ao parar, atualize as *Notas* dele) e [docs/arquitetura.md](docs/arquitetura.md) (onde fica cada coisa). Decisões: [docs/adr/](docs/adr/README.md), uma por arquivo. Desenho de cada assunto: `docs/design/<assunto>.md`. Roteiro de teste do dono: `docs/testes/<versão>.md`. Defeitos pequenos adiados: `docs/pendencias.md`.

## Comandos

```bash
npm install          # dependências (workspaces)
npm run dev          # servidor :3999 + Vite :5173 (mestre: localhost:5173)
npm run typecheck    # tsc em shared, server, client e desktop
npm test             # testes do servidor (node:test + socket.io-client); um arquivo: npx tsx --test server/test/<x>.test.ts
npm run build        # dist/server.cjs (esbuild) + dist/public (client)
npm run format       # Prettier (ts, tsx, js, mjs, cjs, json, css); format:check só confere (roda no CI)
npm run versao       # sobe a versão da branch (package.json, lock e CHANGELOG); só na branch que vai para a master
npm run paginas      # páginas de teste visual de docs/design em http://127.0.0.1:5197/
npm run app          # compila e abre o app do mestre (Electron) sem empacotar
npm run package      # app do SO atual em release/ (electron-builder)
```

## Pronto é

- **`npm run format` rodado antes de passar os comandos de commit ao dono** (o `format:check` do CI recusa código fora do padrão). Formatou algo? Rode typecheck e testes de novo.
- `npm run typecheck` e `npm test` passando. Mexeu em build/empacotamento: `npm run build` (e `npm run package` se tocou `scripts/package.mjs`, `desktop/` ou `server/src/start.ts`).
- Correção ou regra nova: teste que falha antes e passa depois.
- Mudança que aparece na tela: conferida no app, com foto de antes e depois para o dono aprovar (skill `teste-visual`).
- Mudança no desenho do mapa ou que pode pesar: medida com o teste de desempenho, só os cenários tocados (skill `desempenho`). **Desempenho é prioridade**: o alvo inclui PC com placa de vídeo integrada.
- Documentação no mesmo PR: linha no `## [Não lançado]` do [CHANGELOG.md](CHANGELOG.md) (*Adicionado*, *Alterado*, *Corrigido*, *Removido*) para o que o usuário percebe; [publico/README.md](publico/README.md) se mudou como se usa (vai para o repositório dos downloads: sem nada de código nem link para este; o `README.md` da raiz é o do código); item no roteiro da versão em `docs/testes/<versão>.md`; decisão nova de estrutura ou produto vira ADR.

## Regras de produto (não quebrar)

- **O app é um registro, não um motor de regras (ADR-06).** Não calcula dano, movimento, alcance nem morte; só soma/subtrai o que a pessoa digita. Movimento é livre.
- **Permissões são validadas no servidor**, nunca só escondidas na UI. Mestre edita tudo; jogador só os próprios aliados.
- **Filtro por papel em `server/src/view.ts`**: jogador nunca recebe vida (`hp`/`hpMax`) de mob, nem magias de outro jogador, nem `host` (tem a chave de mestre). Dado sensível novo passa por esse filtro, com teste.
- **Quem é mestre (ADR-09/12):** conexão loopback (`localhost`) **ou** a chave de mestre (`?gm=`). No Docker o loopback fica desligado (`GM_LOOPBACK=0`).
- **Links "para outro dispositivo" nunca usam `localhost`**: use `host.addresses[0]`. Esse bug já apareceu duas vezes.
- O servidor não grava nada da partida em disco (ADR-04); salvar é por arquivo de sessão (ADR-17). Exceção: o salvamento automático do app do mestre (ADR-37).

## Skills (carregue antes de mexer no assunto)

| Skill | Quando |
|---|---|
| `acao-nova` | Ação nova, campo novo no jogo/arquivo de sessão, dado sensível, texto novo (i18n), rota HTTP, opção de configuração. |
| `interface` | Qualquer tela, painel, botão ou campo (Mantine, tema, ícones, tamanho mínimo, celular). |
| `teste-visual` | Conferir na tela, cenas prontas (`rpgDev`), foto de antes/depois, páginas de teste. |
| `objeto-novo` | Desenhar, refazer ou polir objeto do mapa: régua com os objetos do app e checklist antes de mostrar ao dono. |
| `desempenho` | Medir fps, zoom, memória ou engasgo; antes e depois de mudança de desempenho. |
| `publicar-versao` | Subir versão, CHANGELOG da versão, CD de prod e de dev e armadilhas de empacotamento. |
| `proximo-item` | Começar, continuar ou encerrar um item do backlog (e registrar as *Notas* ao parar). |

## Código, em uma linha cada

- Contrato: `shared/src/events.ts` (`ActionPayloads`, `LIMITS`) e `shared/src/types.ts`. Handlers em `server/src/actions/*.ts`; client chama por `act()` (`client/src/actions.ts`).
- Subir o servidor é sempre `startServer()` (`server/src/start.ts`): linha de comando, Docker e Electron usam a mesma função.
- App do mestre: a página fala com o Electron só pela ponte `window.desktop` (`desktop/src/preload.ts`; no client, `desktop` em `client/src/sessionFile.ts`, `undefined` no navegador). O preload roda em sandbox: só `require("electron")`. Chave nova no `localStorage`: dizer em `desktop/src/preferences.ts` se é configuração (vai para o arquivo do app) ou da mesa.
- Mapa: `client/src/map/BattleMap.tsx` (palco Konva) e `client/src/map/ground/GroundRenderer.ts` (passes WebGL2 do chão, luz, névoa, clima, objetos).
- Textos de interface, mensagens de erro e comentários em **português**; siga o estilo e a densidade de comentários do código ao redor.
- Quebras de linha **LF** (`.gitattributes`).

## Git

- **Git Flow (ADR-31, [docs/git-flow.md](docs/git-flow.md)):** `feat/…`, `fix/…`, `docs/…` e `chore/…` saem da `develop` e entram na `develop` (sem aprovação). Na `master` só entram, por PR, `develop`, `release/X.Y.Z` (opcional) e `hotfix/…` (sai da `master`; defeito urgente no que está publicado).
- `master` é **protegida**: aprovação e checks verdes (`Testes (ubuntu-latest)`, `Testes (windows-latest)`, `Executáveis / win-x64`, `linux-x64`, `macos-arm64`, `Build e teste de fumaça`, `Origem e versão do PR`). Não renomear esses jobs.
- **Merge na `master` com versão nova publica em produção** (`prod.yml`), sem pausa. Nunca criar tag à mão: ela é criada pela publicação.
- PR para a `master` que mexe no app sem subir a versão é recusado. A versão sobe só na branch que vai para a `master`, nunca na `feat/…`.
- **Numeração 0.x (ADR-34):** depois da **2.28.0** vem a **0.29.0** (não é engano nem volta: 1.x e 2.x são a numeração antiga, mais velhas que qualquer 0.x). Novidade → 0.30.0; correção → 0.29.1. A 1.0.0 é só com decisão do dono. Nunca planejar "2.29"; não renumerar histórico, CHANGELOG nem documentos antigos.
- Depois de publicar, a `master` volta para a `develop` por merge, sem squash. Commits curtos, em português.
- Não commitar `dist/`, `release/`, `node_modules/` nem `.dev/`.

## Trabalhar barato e sem se perder

- **Uma tarefa por sessão** (um item do backlog ou uma fase dele). Sessão longa fica cara (cada resposta relê tudo). Ao terminar ou trocar de assunto, registre as *Notas* do item (skill `proximo-item`) e sugira sessão nova. Guia para pessoas: [docs/como-trabalhar.md](docs/como-trabalhar.md).
- **Modelo:** desenho, investigação e revisão no mais capaz; trabalho com plano decidido (passar desenho aprovado, traduções, documentação) pode ir para sessão com modelo mais barato. Subagente só para varredura grande de código ou revisão independente.
- **Leia só o que a tarefa pede:** a parte do arquivo (com intervalo de linhas) e busca por nome; para varrer muitos arquivos, um subagente de busca devolve só a conclusão.
- **Texto com crase, `${…}` ou várias linhas:** ferramenta de escrita/edição de arquivo, nunca `node -e` ou heredoc no shell.
- **Medição e foto só do que mudou** (cenário do teste de desempenho, área da foto); o completo fica para fechar o bloco.

## Armadilhas do dia a dia

- **Porta do dev:** o servidor de dev fica na **3999** (fixa) e o proxy do Vite aponta para ela; assim o app do mestre pode ficar aberto na 3000. Ocupada, o dev para com aviso. Rota HTTP nova precisa entrar no `proxy` de `client/vite.config.ts`.
- **O dev reinicia o servidor ao mudar `shared/` ou `server/`**: o estado em memória (cenas) some.
- **Ambiente Windows do desenvolvedor:** PowerShell 5.1 (sem `&&`); Git Bash disponível. `core.autocrlf` ligado; o `.gitattributes` garante LF. Node instalado via winget: em shell aberto antes da instalação, recarregar o `PATH`.
