# ADR-17 — Salvar/carregar por arquivo (evolução do ADR-04)

- **Contexto:** ao fechar o app tudo se perde; a mesa quer continuar na próxima sessão.
- **Decisão:** continua **sem persistência automática**. O mestre exporta a sessão para um **arquivo JSON** quando quiser e importa ao abrir a próxima. O servidor não grava nada em disco por conta própria.
- **Consequências:** o arquivo tem uma versão de formato, para importar arquivos de versões anteriores; importar substitui o estado atual (com confirmação).
- **Mudou em parte (2027-01-01):** o app do mestre também salva sozinho ([ADR-37](ADR-37-copias-automaticas-da-mesa.md)). O arquivo de sessão é para guardar uma versão específica ou levar a mesa a outro computador.
