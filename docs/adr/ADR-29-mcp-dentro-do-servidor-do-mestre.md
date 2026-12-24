# ADR-29 — MCP dentro do servidor do mestre, só para montar cenas

- **Status:** aceito pelo dono em 2026-12-23.
- **Contexto:** o B-69 pede que o mestre monte cenas conversando com a IA dele, por MCP (protocolo aberto), com qualquer cliente ([docs/design/mcp.md](../design/mcp.md)). Quem usa o app do mestre não tem Node nem terminal. As ações de hoje só mexem na cena aberta, que os jogadores estão vendo.
- **Decisão:**
  - **Lugar:** o MCP roda dentro do servidor (`startServer()`), em Streamable HTTP, numa porta própria e fixa, só em `127.0.0.1`. Fica desligado até o mestre ligar.
  - **Acesso:** uma chave da IA, separada da chave de mestre (ADR-12), no cabeçalho `Authorization`. Vir desta máquina (ADR-09) não basta. Pedido com `Origin` ou com `Host` de fora é recusado, contra páginas web e DNS rebinding.
  - **Alcance:** só as camadas do mapa, em cenas que a IA criou ou copiou, nunca em combate. Abrir a cena continua sendo do mestre. Nenhum dado de jogador, combatente ou diário sai pelas ferramentas.
  - **Caminho:** cada ferramenta vira as ações normais, com a validação de sempre, rodadas numa cópia da cena. Ou entram todas, ou nenhuma, e cada chamada pode ser desfeita.
  - **Imagem:** a IA confere por um resumo e uma planta em PNG feita no servidor. A mesma imagem é a prévia do mestre, na conversa do programa de IA dele; o app não ganha janela.
- **Exceção ao ADR-04:** o app do mestre guarda na pasta dele a chave da IA, se o MCP está ligado e o plugin do Claude Code, que leva a chave. Nada da partida.
- **Alternativas:**
  - Programa à parte pelo Socket.IO: pede Node e a chave de mestre, e montaria a cena na frente dos jogadores.
  - Uma ferramenta por ação: mais de 100, com formatos feitos para o mouse; no protótipo, um rio pedido assim virou uma fila de poças.
  - Mexer também na sessão em jogo: um erro da IA estragaria a partida.
  - OAuth: o app não tem contas.
  - A IA devolver um arquivo de cena: obrigaria a importar a cada ajuste.
- **Consequências:** o servidor ganha o SDK oficial v2 e o `zod` (cerca de 0,9 MB compilados). O Claude Desktop precisa de uma extensão `.mcpb` como ponte; claude.ai e ChatGPT no navegador não alcançam o computador do mestre. A hora do dia fica fora, porque o relógio é um só para todas as cenas (B-32). Ação nova de mapa não aparece sozinha para a IA: precisa entrar numa ferramenta. Objeto novo entra sozinho na lista.
