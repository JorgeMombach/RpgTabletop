# ADR-08 — Mapa com Konva (react-konva)

- **Decisão:** renderizar mapa, grid, tokens e régua com Konva.
- **Alternativas:** Canvas 2D puro (mais código para drag/zoom/hit-test); DOM/SVG (pior desempenho com imagem grande + muitos tokens).
- **Consequências:** drag, zoom e camadas prontos; integração natural com React.
