# Resumo da sessão no diário (B-95)

**Situação (2026-12-27):** comportamento aprovado pelo dono; feito, na branch da 2.24.

## Objetivo

Fechar a noite com um registro do que houve. O app anota os momentos durante o jogo, e um botão os transforma num rascunho no diário, para o mestre editar. Ler o log no fim não serve: ele guarda só as últimas 200 linhas e não registra quedas nem fim de combate. Continua valendo o ADR-06: o resumo registra, não pontua ninguém.

## Como funciona

1. No *Diário*, o mestre clica em *Resumir a sessão* (só botão, sem lembrete ao salvar).
2. O editor abre com uma entrada nova preenchida, etiqueta *Sessão*, não liberada. O título é "Sessão N", depois do maior número entre as entradas de sessão. Sem nada a resumir, só um aviso; com um texto não salvo na tela, pergunta antes de trocar.
3. *Salvar* cria a entrada, e o próximo resumo começa dali. *Descartar* não gasta nada: os momentos continuam guardados.

## O que é anotado

| Momento | Quando |
|---|---|
| Combate | do *Iniciar combate* ao *Encerrar*: rodadas, quem esteve na ordem e a cena |
| Queda | alguém chega a 0 de vida; guarda a volta e as três falhas contra a morte. O *Desfazer* da vida apaga a queda |
| 20 ou 1 natural | em ataque, teste, resistência pedida e teste contra a morte; dano, cura e dado solto não contam |
| Tesouro | o que cada um levou de um baú |
| Descanso | curto ou longo, dos personagens |

Ficam de fora: soma de dano, "quem causou mais", troca de cena sem combate e mudança de fase do chefe.

## Segredos

- O **texto** (o que os jogadores leem se a entrada for liberada) só tem o que eles viam na hora, com o nome que viam.
- A **nota secreta** recebe o resto: rolagem oculta ou às cegas, mob escondido ou na névoa e o nome da cena.
- Mob que o grupo via e chegou a 0 entra no texto como derrotado, embora o app não mostre a vida dele aos jogadores. Se foi fingimento, o mestre tira a linha antes de liberar.
- Os momentos não vão no estado de ninguém: só o mestre os recebe, quando pede.

## Servidor

- `game.moments` (`SessionMoment`, `shared/src/recap.ts`), até 400. Passando disso, saem primeiro os 20 e 1 naturais mais antigos; os combates, por último.
- `server/src/moments.ts` anota, chamado de onde cada coisa acontece (`combat.ts`, `combatants.ts`, `dice.ts`, `chests.ts`, `sheet.ts`, `magic.ts`).
- Evento `journal:recap` (só o mestre): devolve os momentos. `journal:upsert` com `recapUpTo` (id do último momento usado) cria a entrada e tira os que entraram nela; o que aconteceu enquanto ele editava fica para o próximo. Combate em andamento continua no próximo resumo.
- Vão no arquivo de sessão até virarem resumo, para salvar à noite e resumir outro dia. O log continua fora do arquivo (B-54).

## Tela

`openSessionRecap` (`client/src/components/JournalWindow.tsx`), chamado do painel, da janela do diário e do Ctrl+K. O rascunho guardado na aba leva o `recapUpTo` junto, então recarregar a página não o perde; *Descartar* o solta.

## Montagem do texto

`client/src/recap.ts`, no idioma do mestre. Mobs iguais são agrupados ("Goblin ×3"). Passando do limite do diário (4000 letras no texto, 2000 na nota), saem primeiro os 20 e 1 naturais e depois o fim, com aviso (`cut`).
