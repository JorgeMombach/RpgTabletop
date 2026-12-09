# ADR-04 — Estado em memória, sem persistência

- **Decisão:** um objeto `State` em memória no servidor.
- **Consequências:** simples e rápido; reiniciar o servidor zera tudo (comportamento esperado). Continuar a partida em outro dia é pelo arquivo de sessão que o mestre salva e carrega (ADR-17); o servidor não grava nada sozinho.
- **Exceção (diagnóstico, 2026-11-24, [docs/design/desempenho.md](../design/desempenho.md)):** o app do mestre grava um registro local de falhas (`falhas.log` e os relatórios do Electron, na pasta do app): data, versão, motivo e a memória do app. Nada da partida, e nada é enviado. Se a janela cair, ela recarrega sozinha (o jogo continua no servidor).
