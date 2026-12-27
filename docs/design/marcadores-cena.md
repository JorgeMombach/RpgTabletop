# Marcadores na cena (B-91)

**Situação (2026-12-27):** comportamento aprovado pelo dono. Falta aprovar o visual na página de teste: [marcadores-cena-teste.html](marcadores-cena-teste.html) (`npm run paginas`). Nada no app ainda.

## Objetivo

O mestre põe a anotação no lugar da coisa ("armadilha aqui", "o altar fala com quem toca") e a acha sem procurar no diário no meio da sessão. Como o resto do app, o marcador registra e não aplica nada (ADR-06).

## O marcador

| Campo | O quê |
|---|---|
| nome | uma linha; vazio, vale o nome do ícone |
| ícone | os dos marcadores do mundo (B-36), sem *O grupo* |
| texto | o que o jogador lê quando o marcador está em *Todos* |
| só você vê | a parte do mestre: **nunca vai para o jogador**, nem com o marcador em *Todos* |
| diário | uma entrada, opcional |
| quem vê | *Só eu* (sempre nasce assim) ou *Todos* |

- Até 60 por cena, guardados com ela no arquivo de sessão.
- Sem imagem própria: o estado da cena vai inteiro a cada ação (ADR-05), e as imagens pesariam em todo envio.

## Mestre

- Botão direito no chão, *Pôr marcador aqui*; também no Ctrl+K.
- Clicar abre o cartão, arrastar move, e o *Desfazer* vale para criar, mover, editar e apagar.
- Liberar o marcador não libera a entrada do diário: o cartão avisa e tem o botão para liberar.

## Jogador

- Recebe só os marcadores em *Todos*, montados de novo sem o campo do mestre. O filtro é no servidor (`view.ts`), com teste.
- **Névoa (dono, 2026-12-27):** o marcador só chega quando o grupo descobre o lugar, como a tocha e o objeto.
- A ligação com o diário só chega se a entrada também estiver liberada.
- Clicar ou tocar abre o cartão, só para leitura.

## No mapa

- Só o ícone aparece; o nome vem ao passar o mouse ou no cartão (dono, 2026-12-27), para não disputar com os nomes dos tokens.
- Tamanho fixo na tela, em qualquer zoom.
- Falta decidir na página de teste: o desenho do marcador e se ele fica atrás ou na frente do token na mesma casa.

## Fases

1. Página de teste visual.
2. Servidor: contrato, ações, filtro, arquivo de sessão e testes.
3. Mapa, menu e cartão, no computador e no celular.
4. Medição de desempenho com a cena cheia de marcadores e documentação.
