# ADR-12 — Chave de mestre como alternativa ao loopback

- **Contexto:** o mestre é identificado por acessar via `localhost` (ADR-09). Dentro do **Docker**, as conexões chegam pelo gateway da rede do container (ex.: `172.17.0.1`), não por loopback — ninguém seria mestre (ou, com proxy, todos).
- **Decisão:** manter o loopback como regra padrão e adicionar uma **chave de mestre**: o servidor gera uma chave aleatória a cada execução (ou usa `GM_KEY` do ambiente) e mostra no console um link `http://localhost:3000/?gm=<chave>`. Quem entra com a chave válida é mestre. Em container, o loopback é desligado (`GM_LOOPBACK=0`) e só a chave vale.
- **Consequências:** o fluxo do executável não muda (localhost continua funcionando). No Docker, o mestre usa o link com a chave mostrado em `docker logs`. A chave fica guardada no `localStorage` do mestre para reconexão.
