# ADR-16 — Nome do produto: Jamal's Tabletop

- **Decisão:** o app passa a se chamar **Jamal's Tabletop** na interface, no console, no executável (nome do arquivo e metadados) e na documentação. O **repositório** (`RpgTabletop`) e, por consequência, a **imagem** `ghcr.io/jorgemombach/rpgtabletop` mantêm o nome.
- **Consequências:** executáveis passam a `jamals-tabletop-<versão>-<sistema>-<arch>`; os padrões de arquivo da CI/release (`simulador-encontros-*`) mudam junto. O fabricante nos metadados do `.exe` passa a ser **Jorge Mombach**. O aviso do SmartScreen continua "desconhecido" sem assinatura digital (ver a seção 16 da SPEC e o B-05 do backlog).
