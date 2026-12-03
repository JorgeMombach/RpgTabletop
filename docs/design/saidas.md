# Saídas do mapa em blocos (B-20, ADR-24)

Como as imagens que a placa de vídeo desenha chegam à tela, intercaladas com as camadas do Konva. Base: [renderizador-chao.md](renderizador-chao.md), [desempenho.md](desempenho.md). Prova de conceito: [saidas-teste.html](saidas-teste.html).

## Hoje

Um canvas WebGL (`preserveDrawingBuffer: true`) desenha 14 saídas uma de cada vez. Depois de cada uma, `copyTo` copia o canvas para uma tela 2D (`groundOutputs`), e uma camada Konva (`GroundOutputLayer.tsx`) desenha essa tela de novo na tela dela, com `mix-blend-mode` quando precisa. São **duas cópias por saída e duas telas do tamanho do mapa por saída**, mais o próprio canvas WebGL.

Ordem no palco (`BattleMap.tsx`), com o chão na placa e nenhuma ferramenta aberta. *P* = sai da placa, *K* = Konva:

| # | Camada | Quem | O que aparece |
|---|---|---|---|
| 1 | Chão (terreno, água, relevo, pisos, pontes) | P | sempre |
| 2 | Clima no chão | P | com clima |
| 3 | Borda do mapa + grid | K | grid ligado; borda sem *Reduzir efeitos* |
| 4 | Efeitos (imagem) + contorno dos efeitos | P + K | com efeitos |
| 5 | Pincéis (objetos, terreno, piso, relevo, efeitos) | K | só com a ferramenta aberta |
| 6 | Desenhos | K | com desenhos |
| 7 | Paredes (imagem) + seleção de porta e paredes soltas | P + K | sempre / seleção |
| 8 | Objetos de baixo (imagem) | P | sempre |
| 9 | Nós dos objetos de baixo | K | só com a ferramenta *Objetos* |
| 10 | Corpo das tochas fixas, chamas e brilho | P | com tochas |
| 11 | Nós das tochas fixas | K | só com a ferramenta *Tochas* (o fogo vem da placa) |
| 12 | Baús | K | **sempre** (desenho 2D) |
| 13 | Véu da névoa (`saturation`) | P | com névoa |
| 14 | Fumaça da névoa | P | com névoa |
| 15 | Aura e alcance; tokens | K | sempre |
| 16 | Objetos de cima (copas) | P | sempre |
| 17 | Nós dos objetos de cima | K | só com *Objetos* |
| 18 | Clima no ar | P | com clima |
| 19 | Moldura da cena | P | com moldura |
| 20 | Luz (`multiply`) | P | com luz de cena |
| 21 | Brilho do clima (`screen`) | P | com clima |
| 22+ | Áreas, pings, régua, prévias | K | interface |

## Proposta: 7 blocos

Saídas em sequência se juntam **na placa**, misturadas umas sobre as outras, e cada bloco vai para a tela sem cópia. O renderizador passa a desenhar num `OffscreenCanvas` WebGL, e cada bloco é apresentado por `transferToImageBitmap` numa tela `bitmaprenderer` que fica entre as camadas do Konva.

| Bloco | Saídas | Mistura na tela | Konva logo acima |
|---|---|---|---|
| **A** | chão, clima no chão, **grid** (no shader), efeitos | normal | contorno dos efeitos, borda do mapa, pincéis, desenhos |
| **B** | paredes, objetos de baixo, corpo das tochas, chamas | normal | seleção de porta e paredes soltas, nós de objetos e tochas, baús |
| **C** | véu da névoa | `saturation` | — |
| **D** | fumaça da névoa | normal | aura, alcance, tokens, nós dos objetos de cima |
| **E** | objetos de cima, clima no ar, moldura | normal | — |
| **F** | luz | `multiply` | — |
| **G** | brilho do clima | `screen` | interface (áreas, pings, régua, prévias) |

O véu, a luz e o brilho continuam como telas próprias, porque misturam com o que o Konva desenha embaixo (baús, desenhos, tokens), e a placa não enxerga o Konva.

### Mudanças de ordem (decisão do dono)

1. **Grid no shader, dentro do bloco A.** Hoje o grid fica entre o clima no chão e os efeitos. Para não partir o bloco A em dois, o grid passa a ser desenhado pela placa, na mesma posição. Se ficasse no Konva, seriam 8 blocos.
2. **Borda do mapa acima dos efeitos.** A sombra da borda (`MapEdgeShape`) sobe do lugar do grid para a camada Konva logo acima do bloco A. Só muda alguma coisa onde há efeito encostado na borda do mapa, e a sombra é leve (45% no máximo). A alternativa é levar a borda ao shader junto com o grid.
3. **Contorno dos efeitos sem mudança.** Ele já fica por cima da imagem dos efeitos.
4. **O que é do Konva nas paredes, nos objetos de baixo e nas tochas sobe para acima do bloco B.** É a seleção de porta ou janela, as paredes soltas e os nós de clique (que só aparecem com a ferramenta aberta). Na prática, a seleção de uma porta passa a ficar por cima dos objetos de baixo e das chamas. Os cliques não mudam.
5. **Baús sem mudança.** Continuam entre as chamas e a névoa. Eles não custam bloco a mais, porque o véu já precisaria de tela própria de qualquer jeito.

Sem a placa de vídeo (WebGL 2 ausente ou falhando), tudo fica como hoje: as camadas Konva do caminho antigo.

## Como funciona por dentro (fase 3)

- **Saídas que mudam em ritmos diferentes.** Hoje a névoa, os efeitos e o clima redesenham sozinhos, sem o chão (`GroundLayer.tsx`, `notifyFogDrawn` e outros). Num bloco, mudar uma saída pede refazer o bloco inteiro. Por isso, a saída que muda sozinha desenha numa textura própria, e o bloco é montado com essas texturas. Montar custa uma passada de cópia na placa por saída, como os `groundBlits` de hoje. O que sempre muda junto com o bloco desenha direto nele. Bloco que não mudou não é reenviado, e a tela continua mostrando o último quadro dele.
- **Posição presa ao mapa.** Hoje a imagem fica presa ao mapa pelo `KImage` na caixa da visão desenhada (`useDrawnBox`). A tela do bloco é um elemento do DOM, então essa conta passa a ser um `transform` de CSS na tela, refeito quando a visão do palco muda: zoom provisório, gesto em 60% esticado, folga do arraste. O arraste por CSS no contêiner do palco continua valendo, porque os blocos ficam dentro dele.
- **Ordem entre as telas.** Os blocos ficam no mesmo contêiner das telas do Konva, ordenados por `z-index`, que não depende da ordem no DOM. Cada camada Konva recebe o seu `z-index`, e cada bloco fica entre elas. Assim, o Konva pode reordenar as telas sem bagunçar os blocos.
- **`preserveDrawingBuffer` sai.** Ninguém mais lê o canvas depois de desenhado. As amostras e os ícones (`propIcon`, `swatch`) leem logo após desenhar e precisam ser conferidos.
- **Gesto (60%).** Desenha no canto de baixo à esquerda, sem mudar o tamanho do canvas, e a tela do bloco estica por CSS. A página de teste mostra que funciona.

## Números esperados

Prova de conceito no notebook, 1600 × 900, dpr 1,25, tudo animando (`docs/desempenho/2026-12-02-b20-prova.json`):

| | Hoje | Blocos |
|---|---|---|
| fps em 100% | 36 (p95 33,5) | 60 (p95 16,9) |
| Placa por desenho | 29,7 ms | 16,2 ms |
| Telas do mapa | 35 / 300 MB | 13 / 112 MB |

No app, as telas devem cair de ~25 camadas Konva + 14 saídas 2D para ~12 camadas Konva + 7 blocos.

## Riscos

- O **Electron empacotado** pode tratar `OffscreenCanvas` e `bitmaprenderer` diferente do Chromium do dev. Conferir no `npm run app` logo no começo da fase 3.
- **Perda de contexto** do WebGL: o `OffscreenCanvas` tem os mesmos eventos. O caminho de recuperação de hoje precisa ser refeito para ele.
- **Foto do mapa** (`rpgDev.foto`) e o teste de desempenho leem as saídas 2D (`groundOutputs`). Precisam passar a ler os blocos.

## Como ficou (2026-12-02, etapas 3a–3c do B-20)

- **7 blocos**, como na proposta. Sem WebGL 2 ou com o chão falhando, volta o caminho do Konva (grid, borda, névoa, paredes soltas e moldura em camadas próprias).
- **Ordem entre as telas:** por posição no DOM, não por `z-index`. Cada bloco tem uma camada Konva vazia que marca o lugar dele (`BandAnchor`, `ground-band-<bloco>`). A tela do bloco é inserida logo depois da tela dessa camada, e um `MutationObserver` recoloca a tela quando o Konva tira e reinsere as telas dele (`Layer.setZIndex`). O palco ficou com 19 camadas Konva (eram 25).
- **Toda saída vai para uma textura** (`copyTexSubImage2D` do canvas, ou do alvo de meia resolução para a névoa, o véu e a cobertura do clima), e o bloco é montado a partir das texturas. A luz e as saídas de meia resolução têm textura do tamanho delas. A textura de uma saída desligada é liberada. O grid não tem textura: é desenhado na hora de montar o bloco do chão.
- **`preserveDrawingBuffer` saiu.** O `swatch` e o `propIcon` desenham num framebuffer próprio e não dependiam dele. A perda de contexto funciona: o mapa volta ao Konva e, quando o contexto volta, volta aos blocos, sem imagem velha da placa por cima.
- **Números no notebook** (1600 × 900, mesmo zoom de partida): telas do mapa 244 → 118 MB; texturas 95 → 154 MB; total ~339 → ~272 MB; processador por desenho 2,3 → ~1,2 ms. O fps ficou igual (o notebook não fica preso nas cópias nesse teste; o ganho de fps da prova de conceito era com tudo animando a cada quadro, o caso do B-09). Teste completo: todos os cenários com p95 ≤ 33 ms; memória do `water50` estável.
- **Electron 44.9.3** (Chromium 152): `OffscreenCanvas` com WebGL 2 e `bitmaprenderer` funcionam, e os blocos aparecem iguais aos do navegador.
