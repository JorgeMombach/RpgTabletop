# Backlog — itens da 2.26

Itens do [backlog](../backlog.md) prontos para a 2.26 (ainda não fechada, branch `feat/ajustes-2.26`), com as *Notas* de quando foram feitos. O roteiro de teste da versão é [testes/2.26.md](../testes/2.26.md).

### B-98 — Sobras do QA da 2.24 (P) · feito (fases 1 a 3 na v2.25.0; a 4 na 2.26; [desenho](../design/sobras-qa-2-24.md))
- **Por quê:** o QA de 2026-12-28 trouxe também fluxos confusos e melhorias, que não entraram com os bugs do B-97. Lista em [testes/qa/2026-12-28-emboscada.md](../testes/qa/2026-12-28-emboscada.md).
- **Decidido (dono, 2026-12-28):** entra tudo, em 4 fases. Iniciativa dos inimigos vira opção da mesa, começando como hoje; o nome da magia na área aparece para todos se for de jogador, e só para o mestre se for dele; o telão abre mais o quadro, com limite.
- **Pronto quando:** cada escolhido está no app, com antes e depois.
- **Testes:** conforme o que entrar.
- **Onde mexer:** conforme o que entrar; iniciativa para o jogador em `server/src/view.ts` e `client/src/components/InitiativePanel.tsx`.
- **Notas:** 2026-12-28: o dono pediu todos os pontos, em fases. Fases 1 e 2 só mexem na tela; a 3 (desfazer reabre a linha do log) e a 4 mudam o servidor. **Fases 1 a 3 feitas**, com o que apareceu no caminho no desenho. Fase 3 (2026-12-29): `lastHpChange` e `lastBatchHp` guardam o `logId`, `reopenRoll` em `server/src/actions/combatants.ts`, ação `roll:reopen`, testes em `server/test/roll-reopen.test.ts`. Fase 4 (2026-12-29): regra `hideFoeInitiative` (`withoutInitiative` em `server/src/view.ts`), nome da magia em `area:update` (`areaSpell` no store do client) e `frameOf`/`underTrack` em `client/src/bigscreen/camera.ts`; testes em `server/test/table-sees.test.ts` e `big-screen-camera.test.ts`. Fotos aprovadas pelo dono em 2026-12-29.
