# ADR-26 — Navio como peça do mapa, com o convés no chão

- **Contexto:** o B-37 pede um navio cujo convés seja palco de combate: precisa do grid, de tokens e de objetos por cima, e de ser movido e girado inteiro ([docs/design/navio.md](../design/navio.md)). A escuna tem 14 casas (8 na versão pequena). Os objetos ficam por cima do grid e dividem um atlas feito para até 3,4 casas; o piso não gira, não se move e tem borda de 1/4 de casa.
- **Decisão (2.20, B-37, aprovada pelo dono em 2026-12-22):** o navio é uma peça do mapa com lista própria por cena (`ships`), como as pontes, com ações `ship:add`, `ship:update` e `ship:remove`, só do mestre. A forma é assada em duas peças, casco e mastreação, cada uma numa textura retangular só dela, fora do atlas dos objetos. O casco é desenhado na saída do chão, embaixo do grid; a mastreação, depois dos objetos de baixo e antes dos tokens, e pode ser escondida.
- **Alternativas:**
  - Objeto em pedaços (proa, meio e popa): emenda à mostra, três peças para mover juntas e nenhum grid no convés.
  - Objeto assado maior no atlas: um lugar enorme para um tipo só, e também sem grid no convés.
  - Convés como material do piso: proa facetada, e não gira nem se move.
- **Consequências:** o convés funciona como qualquer chão, sem regra nova para tokens, paredes ou objetos. Custa ações, ferramenta e passe novos, e até 19,4 MB de textura por navio na tela; por isso o limite é de 4 por cena. Todos os jogadores recebem os navios da cena, como recebem as pontes: a névoa cobre na tela. Com moldura, a proa e a popa ficam dentro dela (o gurupés pode passar). O navio não balança e, na primeira versão, não carrega o que está em cima. O galeão reaproveita o mesmo caminho com outra forma (`SHIP_KINDS`).
