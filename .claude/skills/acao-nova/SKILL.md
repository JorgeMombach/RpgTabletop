---
name: acao-nova
description: Passo a passo para mexer no servidor e no contrato do Jamal's Tabletop - ação nova, campo novo no jogo (combatente, template, efeito, log, clima...), dado sensível novo, texto novo de interface ou do servidor (i18n), rota HTTP nova ou opção de configuração nova. Use antes de escrever código nesses pontos.
---

# Ação nova, campo novo, texto novo

## Ação nova (o fluxo inteiro)

1. Tipo em `ActionPayloads` (`shared/src/events.ts`); limites em `LIMITS` no mesmo arquivo; tipos do jogo em `shared/src/types.ts`.
2. Handler em `server/src/actions/<assunto>.ts`, registrado em `server/src/actions/index.ts`.
   - Validar a entrada com `server/src/validate.ts` (`requireInt(x, "Vida", …)` etc.).
   - Recusar com `fail()`, mensagem em pt-BR pronta para o usuário, como modelo: `fail("Essa casa já está ocupada por {name}.", { name })` (nunca interpolar com crase).
   - **Validar tudo antes de alterar o estado** (nunca edição pela metade).
   - Permissão no servidor: mestre edita tudo; jogador só os próprios aliados. Nunca só esconder na UI.
3. Chamada no client por `act()` (`client/src/actions.ts`).
4. Teste em `server/test/` (ver "Testes do servidor" abaixo).
5. Se a ação não muda o que vai no arquivo de sessão (som, mostrar à mesa, pausa), ela entra em `UNSAVED_ACTIONS` (`server/src/app.ts`); senão acende o "Não salvo" sozinha.

## Campo novo no jogo

- Tem que ir no arquivo de sessão: `server/src/session-file.ts` (exportar e importar, ida e volta).
- `server/test/save-guard.test.ts` usa exemplos `Required<…>`: campo esquecido nele quebra o typecheck; esquecido no arquivo de sessão quebra o teste. Valor novo de uma lista (modelo de tocha, objeto, terreno, clima…) é coberto pelo teste "todos os modelos de cada coisa do mapa".
- Dado sensível (vida de mob, magias de outro jogador, `host`): filtrar por papel em `server/src/view.ts`, com teste. Jogador nunca recebe `hp`/`hpMax` de mob, magias de outro jogador nem `host`.

## Texto novo (i18n)

- Interface: chave no catálogo `client/src/i18n/pt-BR.ts`, agrupada pela tela (`"dice.rollAttack"`); usar `useT()` em componentes ou `t()` fora deles. Traduzir a mesma chave em `en.ts` e `es.ts` (o que faltar aparece em português).
- Servidor: continua escrito em português, como modelo (`fail(...)`, `logSystem(store, "{who} passou a vez.", { who })`, rótulo de rolagem `label: [{ key: "Iniciativa" }]`). A tradução vai em `client/src/i18n/serverText.ts` (rótulos passados como parâmetro também). `server/test/server-text.test.ts` falha se faltar.
- Comentários e mensagens em português.

## Rota HTTP nova

- Acrescentar ao `proxy` de `client/vite.config.ts` (senão, no `npm run dev`, o Vite responde com a página em vez de repassar). No app e no Docker o próprio servidor serve tudo.

## Opção de configuração nova

- `server/src/config.ts` (+ `HELP`), tabela *Opções* do `publico/README.md` e teste em `server/test/distribution.test.ts`.

## Testes do servidor

- `useServer()` em `server/test/helpers.ts` sobe um servidor por arquivo e zera o `Store` antes de cada teste.
- Conexão local = mestre; `client("10.x.x.x")` simula jogador remoto (`X-Forwarded-For`).
- `act(socket, nome, payload)`, `stateWhere(socket, pred)` esperam o resultado e o estado.
- Rodar só um arquivo: `npx tsx --test server/test/<arquivo>.test.ts`. Código puro do client também pode ser testado aqui (ex.: `relief-pack.test.ts` importa de `client/src/...`).
