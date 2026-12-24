# ADR-27 — Mundo como fundo de cena, guardado em dados e com desenho próprio

> **Revisto em 2026-12-23 (B-78), antes de a 2.20 sair:** o mundo **não é mais uma cena**. Vale a seção *Revisão* no fim; o resto da decisão (mundo em dados, gerador, desenho próprio, terra fora do estado) continua.

- **Contexto:** o B-36 pede um mapa de continentes para situar as cenas, com nomes e lugares que o mestre edita ([docs/design/mundo.md](../design/mundo.md)). O motor do chão desenha na escala da casa de 1,5 m: num continente, as texturas, o barranco e a espuma denunciam a escala, e cada mudança de visão custou 244 ms na placa de referência. Uma imagem pronta seria leve, mas não se edita nem troca de estilo, e borra ao aproximar.
- **Decisão (2.20, B-36, aprovada pelo dono em 2026-12-23):** o mundo é uma cena comum com um campo opcional `world`, que faz o papel da imagem de fundo, em 64 × 40 casas. O gerador é uma função pura em `shared/src/worldGen/`, com as contas do ADR-25, e o servidor refaz a geração pela semente. A cena guarda o mundo pronto (altura, umidade, temperatura, serras e rios), não a semente. O cliente desenha com um passo próprio, guardado em imagem: a terra na placa de vídeo, o traço num Worker. A terra vai num evento separado (`world`); nomes e lugares vão no estado, filtrados no servidor: o jogador não recebe o que é só do mestre nem o que a névoa cobre. Pode haver mais de um mundo; o mestre escolhe qual os jogadores abrem a qualquer hora.
- **Alternativas:**
  - Cena com o motor do chão em escala grande: aparência errada e custo alto.
  - Imagem gerada como fundo: sem edição e sem trocar de estilo.
  - Guardar só a semente: o mundo mudaria ao atualizar o app.
  - Tela de mundo fora das cenas: perderia névoa, tokens, desenhos e ping, e criaria um segundo lugar para navegar.
- **Consequências:** o arquivo de sessão cresce uns 0,6 MB por mundo, que conta como uma das 20 cenas. Entram um passo de desenho e um evento novos. Gerar ocupa o servidor por cerca de meio segundo, uma vez, quando o mestre cria. O pincel de terreno não vale no mundo; um pincel próprio é trabalho à parte. A forma das terras chega inteira ao jogador, como a imagem do mapa: a névoa a cobre só na tela.
- **Fase 4 (2026-12-23):** no lugar da terra gerada, `world.ground` pode ser uma imagem do mestre com o tamanho dela. O mundo fica menor que 64 × 40 casas quando a imagem tem outro formato, para não cortar nem sobrar borda. O arquivo de sessão cresce o tamanho da imagem.

## Revisão (2026-12-23, B-78)

- **Por quê:** o dono usou e reprovou o mundo como cena: ocupava o grid e aceitava parede, token e objeto. Para ele, o mapa do mundo é um recurso à parte: um botão abre o mapa, e só a cena de um marcador vai para a mesa.
- **Decisão:** os mapas do mundo saem das cenas e ficam na sessão, numa lista própria (`GameState.worlds`, até 10), com `sharedWorldId` dizendo qual os jogadores abrem. Existem só na janela *Mapa do mundo*: criar, renomear, editar, trocar a imagem e apagar é ali. Não contam nas 20 cenas; trocar de cena e limpar o campo não mexem neles. A terra não é mais enviada sozinha: a janela a pede (`world:ground`), e a marca `land` no estado diz quando pedir de novo.
- **O que se perde:** névoa, tokens, desenhos e ping no mapa do mundo. Para esconder, cada nome, lugar e marcador tem *Só eu*; o grupo é um marcador. Cobrir terras não descobertas seria uma ferramenta própria da janela.
- **Arquivos:** sessão salva numa versão de desenvolvimento da 2.20, com mundo dentro de cena, abre sem o mundo. Nenhuma versão publicada gravou assim.
