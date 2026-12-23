# Gerador de cena (B-35)

Combinado em 2026-12-15 com o dono do projeto, na branch `feat/ajustes-2.18`. O gerador de mundo (B-36) vem depois e reaproveita o jeito de gerar daqui.

## Por quê

O dono quer "tirar do mapa rapidinho uma cena para batalhar alguma coisa". Não pode ser "qualquer coisa": tem que sair "jogável e bonita", "no mínimo bonitinho", para ser rápido de verdade. Se o mestre quiser polir, ele continua com as ferramentas de sempre: a cena gerada é um mapa comum, como um pintado à mão.

**Dá certo quando:** em uns 10 segundos (escolher, olhar a prévia, *Variar* uma ou duas vezes, *Criar cena*) o mestre tem uma cena em que dá para pôr os tokens e começar o combate sem mexer em nada.

**Não é:**
- gerar por cima da cena aberta (sempre cena nova; ver *Caminhos*);
- névoa de guerra, mobs, baús com loot ou encontros (o mestre põe);
- grid hexagonal (a cena gerada é sempre de quadrados: salas, paredes e mobília são de quadrado);
- um gerador de mundo (B-36).

**Falhou mesmo funcionando, se:** a cena parece feita por máquina (linhas de régua, objetos em grade, terreno de uma cor só, couro da mesa aparecendo dentro da moldura); não sobra lugar para lutar (tudo entupido de árvore ou móvel); sala sem saída ou trecho que não se alcança; pesa no notebook alvo.

## O que o mestre vê

No painel **Construir**, um botão **Gerar cena** abre uma janela:

```
┌ Gerar cena ───────────────────────────────────────┐
│ Tipo     [Masmorra ▾]                             │
│ Tamanho  ( Pequeno | Médio | Grande )             │
│ Salas    ( Poucas  | Normal | Muitas )            │  ← 2 ou 3 linhas, conforme o tipo
│ Decorações ( Poucas | Normal | Muitas )        │
│ ┌──────────────── prévia ────────────────┐        │
│ │   (o mapa visto de cima, em cores)     │        │
│ └────────────────────────────────────────┘        │
│ Nome  [Masmorra 3        ]                        │
│              [ Variar ]        [ Criar cena ]     │
└───────────────────────────────────────────────────┘
```

- A prévia muda na hora a cada escolha. **Variar** sorteia outra semente com as mesmas escolhas.
- **Criar cena** cria a cena nova com esse mapa e troca para ela. Em combate, a cena é criada, mas não troca (como hoje: "Encerre o combate antes de trocar de cena"), e um aviso diz isso.
- Não gostou? Apaga a cena, como qualquer outra. Não há desfazer novo.
- Só o mestre vê o botão, e o servidor recusa a ação vinda de jogador.

### Tamanhos

| | Casas | 
|---|---|
| Pequeno | 30 × 20 |
| Médio | 45 × 30 |
| Grande | 60 × 40 |

O dono pediu maiores que o 20 × 15 da primeira proposta; os números são escolha da sessão. O grande é medido na placa alvo; se não couber na régua, diminui.

### Densidade (escolha da sessão)

Cada tipo tem de 2 a 4 linhas de três níveis (*pouco*, *normal*, *muito*). Três níveis em vez de régua contínua: mais fácil no celular e no teste, e chega para "mais água", "mais árvores".

| Tipo | Linhas |
|---|---|
| Masmorra | Salas · Decorações |
| Caverna | Salões · Água · Decorações |
| Floresta | Árvores · Decorações |
| Clareira | Tamanho da clareira · Árvores · Decorações |
| Campo | Árvores · Pedras · Decorações |
| Campo com rio | Largura do rio · Árvores · Decorações |
| Deserto | Dunas · Oásis · Rochas · Decorações |
| Costa | Mar · Rochas · Decorações |
| Mar | Ilhas · Rochas · Barcos e destroços |
| Taverna | Cômodos · Mobília · Bagunça |

## Os tipos

Tudo com o que o app já tem: terrenos (`TERRAINS`), relevo, pisos (`FLOOR_MATERIALS`), paredes e portas (`WALL_STYLES`), tochas (`MAP_TORCH_STYLES`), objetos (`PROP_KINDS`), pontes, correntezas e moldura.

| Tipo | Receita | Moldura / paredes | Cena fechada |
|---|---|---|---|
| **Masmorra** | Salas retangulares ligadas por corredores de 2 casas; piso de laje; paredes de pedra lavrada; portas nas entradas das salas; arandelas nas paredes; pilares nas salas grandes; enfeites (ossos, correntes, entulho, estátua, altar, jaula) | pedra / `stone` | sim |
| **Caverna** | Salões de contorno orgânico ligados por passagens; chão de pedra e pedra clara misturados; paredes de rocha com pontas fracionadas (contorno sem escada); poças (água rasa) no nível *Água*; pedregulhos, pedras, cogumelos, ossos; uma ou duas fogueiras | pedra / `rock` | sim |
| **Floresta** | Grama, grama seca e terra em manchas; grupos de árvores e pinheiros; trilhas de terra que atravessam; arbustos, troncos, tocos, cogumelos, capim alto; relevo suave | madeira | não |
| **Clareira** | Floresta fechada nas bordas e um centro aberto e redondo; fogueira (tocha `campfire`), pedras, flores e capim no centro | madeira | não |
| **Campo** | Grama aberta com manchas secas; poucas árvores em grupos; cerca (parede `fence`) num trecho; estrada de terra batida; pedras, carroça, placa | madeira | não |
| **Campo com rio** | O campo cortado por um rio que serpenteia de uma borda curta à outra (água rasa nas margens, funda no meio no rio normal e no largo) com correnteza; uma ponte de tábuas (de pedra no largo) por onde a estrada cruza; árvores mais cerradas na margem; pedras na água rasa; barco a remo encostado | madeira | não |
| **Deserto** | Areia com dunas, trilha de caravana, oásis com palmeiras, pedregulhos e mesas de rocha, cactos, arbustos secos, ossadas e um marco sorteado (ver abaixo) | madeira | não |
| **Costa** | Terra com grama, faixa de areia e mar num lado comprido até a moldura; trechos de costa de pedra um degrau acima (relevo duro) por *Rochas*; pedregulhos no mar e na areia; píer de tábuas (piso sobre a água vira píer, B-25) com barco a remo ao lado e a trilha chegando nele; barco a vela ao largo e outro na areia; destroços. Sem palmeiras (costa temperada) | madeira | não |
| **Mar** | Uma ilha principal de areia e grama, grande o bastante para a área de luta (decisão do dono), com barcos a remo e a vela encostados ou perto; ilhotas menores e recifes (rochas) em volta; destroços. As ilhotas não precisam se alcançar. A ilha é alongada por um "ombro" encostado, para a mata (palmeiras, só aqui e no oásis do deserto) caber fora da área de luta; ilhota pequena é só areia. O navio entra quando o B-37 existir | madeira | não |
| **Taverna** | Prédio por blocos na parte de trás e pátio de fora na frente (B-48, ver abaixo); salão com mesas em grupos, balcão e lareira; cômodos (cozinha, depósito, quartos, corredores) no nível *Cômodos*; piso de tábuas e tapetes; paredes de madeira; portas; velas e candelabros; enfeites e, no nível *Bagunça*, restos de briga (barris e caixotes quebrados, sangue) | madeira / `wood` | sim |

### Deserto (B-68, 2026-12-22)

Desenho aprovado pelo dono, com uma mudança: os três objetos que faltavam (cacto, arbusto seco e ossada grande) entram junto com o gerador, e não depois, para a cena não ser refeita como foi a taverna.

**A cena.** Areia com campos de dunas, cortada por uma trilha de caravana, com uma planície encostada nela onde a luta acontece, um oásis verde e rochas que servem de cobertura. Um **marco** sorteado pela semente dá história à cena.

| Linha | Níveis | O que muda |
|---|---|---|
| Dunas | Poucas · Normal · Muitas | quanto do mapa ondula (no grande, 30%, 55% e 75%; no pequeno, 27%, 50% e 69%) e a altura (até 2; até 3 no *Muitas*) |
| Oásis | Nenhum · Pequeno · Grande | escolha, como a *Entrada*: poço raso, ou lago fundo no meio (menor no mapa pequeno) |
| Rochas | Poucas · Normal · Muitas | grupos de pedregulhos; do *Normal* para cima, no médio e no grande, mesas de rocha um degrau acima |
| Decorações | Poucas · Normal · Muitas | cactos, arbustos secos, capim, ossos e cacos; do *Normal* para cima, o marco e as ossadas grandes (no pequeno, só no *Muitas*) |

- **Trilha:** 2 casas de terra batida, de uma borda curta à outra. Nada fica em cima dela.
- **Dunas:** o corte do ruído sai da própria cena (as casas de ruído mais alto, até completar a parcela do nível). Com um corte fixo, o mesmo nível dava de 2% a 34% conforme a semente. Elas baixam em volta da trilha, da água, da área de luta, das rochas e do marco, e não encostam nas mesas: no mesmo nível, comiam a escarpa daquele lado.
- **Oásis:** perto da trilha, com grama em línguas (não em anel), palmeiras na margem, arbustos, capim e flores.
- **Marco:** caravana atacada (carroça tombada, caixotes, sacos, esqueletos, flechas), ruína meio enterrada (pilares, estátua, entulho e três pedaços de mureta que nunca fecham um cômodo) ou acampamento abandonado (barraca, sacos de dormir, fogueira apagada).
- **Moldura** de madeira, cena aberta, sem luzes. O clima fica com o mestre (*Tempestade de areia* e *Calor* já existem).
- **Área de luta:** 8 × 8 (6 × 6 no pequeno), sem cacto, ossada nem nada que tape a visão. Todo o chão é andável, menos o meio fundo do lago, que se contorna.

**O que mudou do desenho para a tela** (conferido em foto): saíram as manchas de terra batida (confundiam com a trilha), a pedra clara em volta das rochas soltas (parecia calçamento; ficou só no topo das mesas) e a grama seca do oásis (saía cinza ao lado da areia).

**Prévia:** as dunas aparecem como cristas (a cena gerada traz a altura delas por casa, só na geração), e palmeira e cacto têm copa.

**Limite conhecido:** a crista das dunas (`duneWave`) depende da posição no mapa, não da semente: duas cenas com duna no mesmo lugar têm a crista na mesma linha.

**Desempenho:** o grande com tudo no *Muitas* tem de 260 a 290 objetos (o teto do ar livre é 450). Gerar leva uns 0,4 s com a pintura e 0,06 s na prévia. No notebook, sem clima e com tempestade de areia, parado, arrastando e no zoom: de 59 a 60 fps, p95 de até 17 ms, igual à floresta grande (`docs/desempenho/2026-12-22-b68-deserto.json`).

### Taverna: prédio e pátio (B-48, 2026-12-22)

Pedido do dono: a taverna ocupava o mapa inteiro como uma caixa, com um salão enorme e os quartos num canto, e o lado de fora era uma faixa de 2 casas. Agora o prédio fica na parte de trás do mapa, com tamanho que acompanha o mapa (de uns 25% a 80% da área), e na frente vem um **pátio** até a moldura: o chão do ar livre (grama, grama seca e terra em manchas), um terreiro e um caminho de terra batida da porta até a borda, árvores e arbustos nas beiradas, capim, flores e pedras, às vezes poço, carroça e placa, pilhas encostadas na parede de fora e lanternas na porta e na frente das alas.

O prédio sai por **blocos**: o salão (com tamanho máximo por tamanho de mapa, para a briga ficar no meio dele e não num galpão), a faixa do fundo (a cozinha sempre em cima do salão, com o balcão na frente da porta; depósito e quartos para os lados), as alas (nenhuma, uma ou duas, conforme *Cômodos* e a semente; quartos empilhados na parede de fora e, nas alas largas, um corredor encostado no salão) e, às vezes, a varanda. Daí saem as formas: alas que avançam para o pátio (L, U), faixa do fundo mais larga que o salão (T) ou mais estreita (um recorte atrás). As mesas nascem em grupos. A régua de luz ficou mais forte: toda casa de dentro fica a até 3/4 do alcance de uma luz (`TAVERN_LIGHT_COVER`), com arandela em qualquer parede de dentro e candelabro nos cômodos grandes; as velas das mesas vêm por último, com a sobra das 40 luzes. O pátio não entra nessa régua.

### Taverna: janelas e luz de fora (B-47, 2026-12-22)

A taverna deixou de ser cena fechada (`indoor: false`): a luz segue a hora. O "área coberta" que faltava já existia: o **telhado invisível** (docs/design/paredes.md) cobre todo laço de paredes sólidas, com portas e janelas contando como fechadas, então cada cômodo e o salão ficam cobertos (sem sombra de sol, luz do dia em ambiente + 45% do sol) e o pátio e a varanda (parapeito de cerca, que não fecha cômodo) ficam ao ar livre. Por isso não precisou de ADR nem de mudança no mapa. **Janelas** (`pickWindows`, sorteio próprio a partir da semente do chão, para não mexer na planta nem mudar com a mobília): só nas bordas do prédio com o pátio, na parte do meio de um trecho reto (as duas bordas vizinhas também são parede de fora do mesmo cômodo: nem canto, nem encontro com parede de dentro), sem encostar em porta, longe (1,6 casa, mais meio balcão) de móvel de costas para a parede; uma a cada 3 a 5 casas com chance de 75%, e todo cômodo com vaga ganha pelo menos uma. A régua de luz de dentro (B-48) não conta com a luz do dia nem com as janelas: a noite é igual de dentro.

### Taverna: a mobília que falta

Faltam objetos para uma taverna convincente: **banco ou cadeira**, **balcão** e **lareira**. O dono vai criar esses objetos num item próprio, logo depois deste. Até lá a taverna sai com o que existe, e o gerador já pensa nela por **lugares de mobília**, não por objeto:

- O gerador decide a planta e marca lugares com um papel: `seat` (em volta das mesas), `counter` (a faixa do balcão), `fireplace` (numa parede do salão), `table`, `shelf`, `bed`, `barrel`…
- Uma tabela no `shared/` (`TAVERN_FURNITURE`) diz o que cada papel vira hoje. Por exemplo: `seat` → barril pequeno, `counter` → fileira de caixotes com prateleira atrás, `fireplace` → tocha `brazier` encostada na parede com pedras em volta.
- Os lugares existem só durante a geração, não ficam guardados na cena (escolha da sessão): nada muda no arquivo de sessão. Tavernas já criadas continuam com a mobília de antes; só as geradas depois ganham a nova.
- Quando os objetos novos chegarem, troca-se só a tabela (`seat` → banco, `counter` → balcão, `fireplace` → lareira). A planta, as sementes e os testes continuam valendo.

## Régua de qualidade ("bonitinho")

O gerador só termina um tipo quando a cena dele cumpre isto, conferido em foto no app:

1. **Sem cara de máquina no ar livre:** bordas de terreno por ruído, nunca retas; dois ou três terrenos misturados em manchas; objetos em grupos e nunca em fila ou grade; tamanho, rotação e semente variando.
2. **Nada encavalado:** objetos respeitam a distância do pé (`PROP_DEFAULTS.foot` × tamanho); nada em cima de parede, porta, ponte ou píer; árvore não nasce na água.
3. **Lugar para lutar:** pelo menos uma área aberta de uns 8 × 8 casas (no pequeno, 6 × 6) sem objeto que bloqueie; tudo o que é chão andável se alcança a partir dela (portas contam como passagem).
4. **Interior fechado e iluminado:** paredes sem buraco; toda entrada de sala tem porta ou passagem; luz por sala (uma nas pequenas, duas ou três nas grandes, encostadas na parede) e algumas nos corredores longos, para a cena fechada não ficar no escuro. O limite de tochas é 60 e cada luz pesa na placa, então a cena gerada usa no máximo 40 (escolha da sessão).
5. **A moldura cheia:** no ar livre o terreno cobre tudo até a moldura; no interior, fora das paredes fica rocha ou terra escura, nunca o couro da mesa.
6. **Dentro dos limites, com folga para polir:** usa no máximo 70% de cada `LIMITS` (paredes 600, objetos 800, tochas 60, pedaços de terreno 400), para o mestre ainda poder acrescentar coisas; e o orçamento de cada tamanho medido no notebook alvo (o menor dos dois vale). Escolha da sessão.

**Chão andável** (para a conectividade e a área de luta): terreno seco, areia, água rasa, piso, ponte e píer. Água funda e mar não contam (escolha da sessão).

## Como funciona por dentro

- **Gerador no `shared/`** (`shared/src/sceneGen/`): `generateScene(options) → GeneratedScene`, função pura. `options` = `{ kind, size, levels, seed }`. `GeneratedScene` = as partes de `SceneContent` que ele preenche (terreno, relevo, pisos, paredes, tochas, objetos, pontes, correntezas, moldura, estilo de parede, cena fechada) mais os lugares da taverna, se houver.
- **A semente não aparece na janela** (escolha da sessão): *Variar* sorteia outra. A garantia "mesma semente, mesmo mapa" vale dentro da mesma versão do app (a prévia é a cena criada); as receitas podem mudar entre versões sem guardar compatibilidade.
- **Mesma semente, mesmo mapa**, no Node e no navegador: sorteio próprio (um gerador de números de 32 bits com semente, tipo mulberry32) e ruído próprio feito com contas inteiras ou funções que dão o mesmo resultado nos dois lados; nada de `Math.random`.
- **Escreve pelas funções de sempre:** terreno por `paintTerrain`, relevo por `paintRelief`, piso por `paintFloor`, para a cena gerada ficar no mesmo formato da pintada à mão.
- **Ação nova `scene:generate`** (`server/src/actions/scenes.ts`): `{ kind, size, levels, seed, name }`. O servidor confere quem é o mestre, o limite de cenas e as opções; **refaz a geração** com a semente (o cliente não manda o mapa) e guarda como cena nova. Devolve o id; o cliente chama `scene:switch` em seguida.
- **Prévia no cliente:** a mesma `generateScene` desenha uma miniatura em Canvas 2D, em cores chapadas (terreno, piso, paredes, pontos para objetos). É só uma prévia; o mapa de verdade é o do motor do chão.
- **Retrato do chão** (`ground`, fase 2): a planta de cada tipo decide o que cada casa é (rocha, laje, tábua, tapete, terra batida, água rasa…), barato. A prévia pinta esse retrato; a pintura cara do terreno e do piso (só na cena criada, com sorteio próprio) parte dele. Assim a prévia não paga a pintura e continua igual à cena criada.
- **Taverna por lugares** (fase 2): a planta põe lugares (`table`, `seat`, `counter`, `fireplace`…) e a tabela `TAVERN_FURNITURE` diz o que cada um vira hoje; a mobília tem sorteio próprio, então trocar a tabela não mexe na planta. A luz cobre cada casa pelo alcance real de cada modelo (velas 4 casas, lamparina 5, candelabro 6, arandela e lanterna 8, braseiro 10), sem passar parede nem porta fechada; no salão grande o meio leva braseiros de pé, porque com candelabros nem 40 luzes cobriam.
- **Água** (fase 4, `waterGen.ts`): um plano de água (`WaterPlan`: terra ou mar por baixo, rios, costa e ilhas) dá o peso de cada água, areia e pedra em qualquer ponto; o retrato do chão ganhou `sea` (não andável, como a água funda) e a pintura soma as águas antes da terra. A cena gerada traz pontes (`{ from, to, width, kind }`) e correntezas (pontos dentro da moldura), que o servidor guarda com ids novos; a prévia desenha as duas. O píer é piso de tábuas sobre a água (`paintPier`). Recifes, destroços e barcos a vela ficam a 2 casas ou mais da moldura, para não sair cortados. Medido no notebook (rio, costa e mar grandes no máximo dentro da régua); a primeira água da página trava a tela alguns segundos, mas já era assim antes do gerador (pendência).
- **Clima:** interior com `indoor: true`; ar livre aberto. A hora segue o relógio da mesa, como em qualquer cena.
- **Textos** em pt-BR, en e es (skill `acao-nova`), e a janela pelos padrões da skill `interface`.

## Caminhos que pensamos

1. **Cena nova, gerador no `shared/`, servidor refaz pela semente** (escolhido). Sem desfazer novo (apagar a cena desfaz); prévia e servidor dão o mesmo mapa; testável no Node; a mensagem é pequena.
2. **Gerar por cima da cena aberta.** Exigiria um desfazer novo que restaura todas as camadas de uma vez, e uma confirmação, porque apaga o que existe. O dono preferiu cena nova.
3. **O cliente gera e manda a cena pronta** (como importar arquivo). Mensagem grande e validação de cena inteira; a semente e o teste no Node ficariam de lado.

Decisão de estrutura (gerador determinístico no `shared/`, servidor refaz pela semente) vira ADR na fase 1.

## Fases

1. **Base e masmorra:** sorteio e ruído, `generateScene`, `scene:generate`, a janela com prévia e o primeiro tipo, masmorra, de ponta a ponta. Fotos para o dono.
2. **Interiores:** caverna e taverna (com a tabela de lugares de mobília).
3. **Ar livre seco:** floresta, clareira, campo.
4. **Com água:** campo com rio, costa, mar.
5. **Fechamento:** medição de todos os tipos no tamanho grande na placa alvo, ajuste dos orçamentos, fotos e roteiro.

**Fechado em 2026-12-16.** Os nove tipos, no grande com tudo no máximo, ficaram na régua do notebook: parado, arraste e zoom com p95 de 16,9 a 17,1 ms ([medição](../desempenho/2026-12-16-b35-todos.json)), então os orçamentos não mudaram. Na fase 5 também: a janela sorteia a semente uma vez por abertura (a prévia não pisca); o gerador não usa mais `Math.hypot` (ver o ADR-25); o campo sempre tem cerca (com a estrada muito curva, uma reserva sem sorteio a afasta um pouco mais da estrada); e os níveis de cada linha concordam com o nome dela nos três idiomas (as linhas cujo gênero muda de idioma para idioma têm chaves próprias). Ficou de fora o tranco da primeira água e da primeira ponte de pedra numa página recém-aberta, que já existia antes do gerador: item B-45.

Cada fase termina com typecheck, testes, CHANGELOG, roteiro em `docs/testes/2.18.md` e as *Notas* do B-35.

## Testes

- **Unitário** (`server/test/sceneGen.test.ts`): mesma semente, mesmo mapa; semente diferente, mapa diferente; tudo dentro da moldura e dos `LIMITS`, para todo tipo e tamanho; masmorra, caverna e taverna conectadas (andar pelo chão e pelas portas alcança tudo); área aberta para lutar presente; objetos sem sobreposição; taverna com os lugares `counter`, `fireplace` e `seat`.
- **Ação:** só o mestre; limite de cenas; opções inválidas recusadas; a cena criada é igual à `generateScene` com as mesmas opções.
- **Em tela:** foto de cada tipo nos três tamanhos (skill `teste-visual`), comparada com a régua acima.
- **Desempenho:** cada tipo no tamanho grande, no teste do app (skill `desempenho`), dentro da régua do notebook.

## Fica para quem constrói

- As contas de cada receita (algoritmo de salas, ruído, distribuição de grupos), desde que cumpram a régua de qualidade.
- Os orçamentos de objetos por tamanho, a partir da medição.
- O desenho exato da prévia.
