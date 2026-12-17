# ADR-05 — Sincronização por estado completo filtrado por papel

- **Decisão:** após cada ação, o servidor envia `state:full` para cada cliente, **filtrado por papel** (jogador não recebe HP de mob). O que é grande vai em evento próprio, só quando muda: a imagem do mapa e as pinturas de terreno, relevo e piso (por pedaços do mapa, como `terrain:*` e `relief:*`); avatares são reduzidos a ~128px no cliente.
- **Alternativas:** patches/diffs (mais eficiente, mais complexo e propenso a dessync).
- **Consequências:** estado é pequeno (dezenas de combatentes), então o custo é irrelevante e a lógica fica trivial. Rever só se surgir lentidão.
