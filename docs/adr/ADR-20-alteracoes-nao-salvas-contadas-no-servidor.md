# ADR-20 — Alterações não salvas contadas no servidor

- **Contexto:** o aviso ao fechar (*Salvar e sair*, ADR-18) comparava uma foto do estado no client. Terreno, relevo e piso chegam por eventos próprios e ficavam de fora, e uma mesa sem personagens nem imagem contava como vazia: dava para perder um mapa inteiro sem aviso (2.16.0).
- **Decisão:** o servidor conta as alterações (`revision` no `Store`) a cada ação aceita, menos as que não vão no arquivo de sessão (`UNSAVED_ACTIONS` em `server/src/app.ts`: som, mostrar à mesa, pausa). O mestre recebe `unsaved` no estado. Salvar só zera depois que o arquivo foi gravado de fato (`session:saved` com a alteração exportada); carregar um arquivo zera. Testes em `server/test/unsaved.test.ts`.
- **Alternativas:** incluir terreno, relevo e piso na foto do client (pesado a cada envio e ainda frágil a campo novo); marcar "sujo" no client a cada ação (perde o que chega de outros clientes e se perde ao recarregar a página).
- **Consequências:** qualquer ação nova que muda o arquivo acende o aviso sozinha; ação que não muda precisa entrar em `UNSAVED_ACTIONS`. Mudanças que o servidor faz sozinho por tempo (fim da contagem do loot) não contam.
