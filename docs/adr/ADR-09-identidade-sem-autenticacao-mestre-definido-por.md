# ADR-09 — Identidade sem autenticação; mestre definido por ser o host

- **Decisão:** o papel de mestre é dado a conexões **loopback** (mesma máquina do servidor); todas as demais são jogadores. Entrada só com nome; `sessionToken` aleatório no `localStorage` para reconexão.
- **Alternativas:** escolher papel na tela (qualquer um poderia virar mestre); senha/chave de mestre (atrito desnecessário como regra única; a chave entrou depois como alternativa, para o Docker, sem tirar o loopback: ADR-12).
- **Consequências:** zero atrito e impossível "roubar" o papel de mestre de outra máquina. O mestre **precisa** acessar por `localhost` — se abrir pelo IP da VPN na própria máquina, entra como jogador (o servidor já abre o navegador no endereço certo). Confiança entre amigos é premissa.
