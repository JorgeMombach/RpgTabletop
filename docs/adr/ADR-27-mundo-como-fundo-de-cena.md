# ADR-27 — Mundo como fundo de cena, guardado em dados e com desenho próprio

- **Contexto:** o B-36 pede um mapa de continentes para situar as cenas, com nomes e lugares que o mestre edita ([docs/design/mundo.md](../design/mundo.md)). O motor do chão desenha na escala da casa de 1,5 m: num continente, as texturas, o barranco e a espuma denunciam a escala, e cada mudança de visão custou 244 ms na placa de referência. Uma imagem pronta seria leve, mas não se edita nem troca de estilo, e borra ao aproximar.
- **Decisão (2.20, B-36, aprovada pelo dono em 2026-12-23):** o mundo é uma cena comum com um campo opcional `world`, que faz o papel da imagem de fundo, em 64 × 40 casas. O gerador é uma função pura em `shared/src/worldGen/`, com as contas do ADR-25, e o servidor refaz a geração pela semente. A cena guarda o mundo pronto (altura, umidade, temperatura, serras e rios), não a semente. O cliente desenha com um passo próprio, guardado em imagem: a terra na placa de vídeo, o traço num Worker. A terra vai num evento separado (`world`); nomes e lugares vão no estado, filtrados no servidor: o jogador não recebe o que é só do mestre nem o que a névoa cobre. Pode haver mais de um mundo; o mestre escolhe qual os jogadores abrem a qualquer hora.
- **Alternativas:**
  - Cena com o motor do chão em escala grande: aparência errada e custo alto.
  - Imagem gerada como fundo: sem edição e sem trocar de estilo.
  - Guardar só a semente: o mundo mudaria ao atualizar o app.
  - Tela de mundo fora das cenas: perderia névoa, tokens, desenhos e ping, e criaria um segundo lugar para navegar.
- **Consequências:** o arquivo de sessão cresce uns 0,6 MB por mundo, que conta como uma das 20 cenas. Entram um passo de desenho e um evento novos. Gerar ocupa o servidor por cerca de meio segundo, uma vez, quando o mestre cria. O pincel de terreno não vale no mundo; um pincel próprio é trabalho à parte. A forma das terras chega inteira ao jogador, como a imagem do mapa: a névoa a cobre só na tela.
