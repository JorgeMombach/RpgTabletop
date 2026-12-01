# ADR-07 — Rolagem de dados no servidor

- **Decisão:** toda rolagem acontece no servidor (`crypto.randomInt`) e é publicada no log.
- **Consequências:** um resultado único e confiável para todos; rolagem oculta do mestre é só um filtro de envio.
