# ADR-10 — Capacidade: 1 mestre + até 6 jogadores

- **Decisão:** limite padrão de 6 jogadores (configurável), dimensionado para o uso esperado de 4–5.
- **Consequências:** com ~7 clientes e estado de poucos KB, broadcast de estado completo (ADR-05) é trivial; o único payload pesado é a imagem do mapa, enviada uma vez por cliente. Recomendação no README: mapas até ~5 MB (o client redimensiona/comprime imagens maiores antes do upload).
