# ADR-05 — Sincronização por estado completo filtrado por papel

- **Decisão:** após cada ação, o servidor envia `state:full` para cada cliente, **filtrado por papel** (jogador não recebe HP de mob). O que é grande vai em evento próprio, só quando muda: a imagem do mapa e as pinturas de terreno, relevo e piso (por pedaços do mapa, como `terrain:*` e `relief:*`); avatares são reduzidos a ~128px no cliente.
- **Alternativas:** patches/diffs (mais eficiente, mais complexo e propenso a dessync).
- **Consequências:** estado é pequeno (dezenas de combatentes), então o custo é irrelevante e a lógica fica trivial. Rever só se surgir lentidão.
- **Revisto em 2026-12-22 (B-70):** numa cena pesada cada `state:full` (~70 KB) custava de 10 a 90 ms no client, mas só ~1,5 ms era decodificar e comparar: o resto era o React redesenhando painéis. Os diffs continuam descartados. As ações que chegam juntas (rajada) agora saem num envio só, logo depois delas (`server/src/broadcastQueue.ts`, `setImmediate`), e a resposta de cada ação vai depois desse envio, como antes. Entrar, sair, carregar arquivo e os timers continuam enviando na hora.
