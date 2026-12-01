# ADR-01 — Topologia: mestre como host (cliente-servidor)

- **Contexto:** sem servidor dedicado; várias máquinas precisam ver o mesmo estado.
- **Decisão:** a máquina do mestre roda o servidor Node, que é a **fonte da verdade**. Jogadores acessam pelo navegador.
- **Alternativas:** P2P com réplicas em cada máquina (exige resolução de conflitos); WebRTC/PeerJS (depende de servidor de sinalização de terceiros e sofre com NAT).
- **Consequências:** jogador não instala nada; sem conflitos de estado. Se o PC do mestre cair, a sessão acaba — aceitável sem persistência.
