# ADR-13 — Docker como forma secundária de rodar

- **Decisão:** imagem Docker oficial publicada no GitHub Container Registry (GHCR), para quem já tem Docker ou um servidor em casa. O executável continua sendo o caminho principal para o mestre comum.
- **Consequências:** dentro do container o servidor não sabe o IP da máquina host nem da VPN; os endereços de convite vêm da variável `PUBLIC_URLS` (ou o painel mostra uma instrução no lugar). Exige ADR-12.
