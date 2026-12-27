# Marcadores na cena (B-91)

**Situação (2026-12-27):** comportamento e visual aprovados pelo dono: desenho **B** (contorno claro, metal cinza no que só o mestre vê), atrás do token da mesma casa. Página: [marcadores-cena-teste.html](marcadores-cena-teste.html) (`npm run paginas`). Feito na branch da 2.24, com a medição.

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
- Desenho B da página de teste, atrás do token na mesma casa (dono, 2026-12-27).
- O desenho sai acima da luz da cena, para ser legível à noite: na camada dos efeitos de ataque, com os pixels da camada dos tokens recortados (`MarkerFaces`, `client/src/map/SceneMarkers.tsx`). O clique e o arraste ficam em nós invisíveis na camada dos tokens. Nenhuma tela a mais.
- O tamanho segue a escala do palco na hora, não a do React: no meio da rodinha só o palco muda, e o marcador crescia junto até ela parar.
- Consequência: também fica por cima das copas e do clima.
- A foto do mapa que a IA do mestre pede sai sem eles.

## Servidor

- Tipo `SceneMarker` em `shared/src/marker.ts`; lista `markers` no conteúdo da cena (`SceneContent`), que some no *Limpar campo* e vai no arquivo. Arquivo antigo abre sem nenhum.
- `shared` ausente quer dizer secreto: um campo esquecido esconde em vez de vazar.
- Ações, só do mestre (`server/src/actions/markers.ts`): `marker:put` cria ou troca por inteiro (com `id`, traz de volta um apagado, para o *Desfazer*) e `marker:remove`.
- Limites: 60 por cena; nome com 60 letras, texto e nota com 500 cada (o texto longo fica no diário).
- Com moldura, não se põe nem se move para fora; o que já estava fora ainda se edita.
- A IA do mestre (MCP) não lê nem muda marcadores: são anotação da mesa.

## Fases

1. Página de teste visual.
2. Servidor: contrato, ações, filtro, arquivo de sessão e testes.
3. Mapa, menu e cartão, no computador e no celular.
4. Medição de desempenho com a cena cheia de marcadores e documentação.

## Desempenho

Medido em 2026-12-27 no notebook de referência, no build, a 1600 × 900: a cena pesada fica em ~60 fps, com p95 de até 16,9 ms, sem marcador e com 60, em todos os casos medidos (parada, com a vez pulsando perto deles, arraste do mapa, zoom e arraste de token). Números em [2026-12-27-b91-marcadores.json](../desempenho/2026-12-27-b91-marcadores.json). Não medido: celular e tela de 2560 × 1440.
