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

Cada tipo tem 2 ou 3 linhas de três níveis (*pouco*, *normal*, *muito*). Três níveis em vez de régua contínua: mais fácil no celular e no teste, e chega para "mais água", "mais árvores".

| Tipo | Linhas |
|---|---|
| Masmorra | Salas · Decorações |
| Caverna | Salões · Água · Decorações |
| Floresta | Árvores · Decorações |
| Clareira | Tamanho da clareira · Árvores · Decorações |
| Campo | Árvores · Pedras · Decorações |
| Campo com rio | Largura do rio · Árvores · Decorações |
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
| **Costa** | Terra com grama, faixa de areia e mar num lado comprido até a moldura; trechos de costa de pedra um degrau acima (relevo duro) por *Rochas*; pedregulhos no mar e na areia; píer de tábuas (piso sobre a água vira píer, B-25) com barco a remo ao lado e a trilha chegando nele; barco a vela ao largo e outro na areia; destroços. Sem palmeiras (costa temperada) | madeira | não |
| **Mar** | Uma ilha principal de areia e grama, grande o bastante para a área de luta (decisão do dono), com barcos a remo e a vela encostados ou perto; ilhotas menores e recifes (rochas) em volta; destroços. As ilhotas não precisam se alcançar. A ilha é alongada por um "ombro" encostado, para a mata (palmeiras, só aqui) caber fora da área de luta; ilhota pequena é só areia. O navio entra quando o B-37 existir | madeira | não |
| **Taverna** | Prédio por blocos na parte de trás e pátio de fora na frente (B-48, ver abaixo); salão com mesas em grupos, balcão e lareira; cômodos (cozinha, depósito, quartos, corredores) no nível *Cômodos*; piso de tábuas e tapetes; paredes de madeira; portas; velas e candelabros; enfeites e, no nível *Bagunça*, restos de briga (barris e caixotes quebrados, sangue) | madeira / `wood` | sim |

### Deserto (B-68) — proposta de 2026-12-22, esperando a aprovação do dono

**A cena.** Um mar de dunas cortado por uma trilha de caravana, com uma planície de areia no meio onde a luta acontece, um oásis verde como ponto de interesse e afloramentos de rocha que servem de cobertura (no deserto quase não há árvore, então a rocha faz esse papel). Um **marco** sorteado pela semente dá história à cena.

**Linhas que o mestre escolhe** (quatro, como a caverna):

| Linha | Níveis | O que muda |
|---|---|---|
| Dunas | Poucas · Normal · Muitas | quanto da areia ondula (uns 25%, 50% e 75% do mapa) e a altura (até 2; até 3 no *Muitas*) |
| Oásis | Nenhum · Pequeno · Grande | escolha, como a *Entrada*. Pequeno: poço de água rasa de umas 4 × 3 casas. Grande: lago de umas 9 × 5, fundo no meio (menor no mapa pequeno) |
| Rochas | Poucas · Normal · Muitas | grupos de pedregulhos e pedras; a partir do *Normal*, no médio e no grande, uma ou mais mesas de rocha um degrau acima |
| Decorações | Poucas · Normal · Muitas | ossos, capim seco e cacos; o marco aparece do *Normal* para cima |

**Receita:**

- **Chão:** areia (`sand`) em quase tudo, com manchas de terra batida (`packedEarth`, o leito seco) e de pedra clara (`stoneLight`) em volta das rochas. Sem terra solta (`dirt`), que já saiu bordô no campo.
- **Trilha de caravana:** de uma borda curta à outra, 2 casas, terra batida, serpenteando como a estrada do campo. As dunas e os objetos ficam fora dela.
- **Dunas:** campos grandes por ruído, baixos na borda (altura 1) e altos no miolo (2 ou 3), direto nos bytes do relevo. Alguns montes suaves de um nível por baixo delas fazem as dunas grandes.
- **Oásis:** longe da área de luta e perto da trilha; água, um anel de grama e grama seca de 2 a 3 casas, palmeiras em grupo na margem, arbustos, capim alto e flores. As dunas param a 2 casas da água.
- **Rochas:** grupos de pedregulhos com pedras em volta. As mesas usam a escarpa que a costa de pedra já usa. O relevo é só visual (ADR-06), então elas não fecham caminho.
- **Marco** (um por cena): caravana atacada (carroça tombada, caixotes, sacos, cerâmica, esqueleto, flechas), ruína meio enterrada (pilares, estátua, entulho, pedaços soltos de mureta `lowstone` que nunca fecham um cômodo) ou acampamento abandonado (barraca, sacos de dormir, fogueira apagada).

**Moldura:** madeira, como todo tipo ao ar livre. **Cena aberta**, sem luzes. O clima fica com o mestre: o app já tem *Tempestade de areia* (levanta poeira das dunas) e *Calor (miragem)*.

**Área de luta:** 8 × 8 (6 × 6 no pequeno), encostada na trilha, sem nada que tape a visão. Para não virar um quadrado liso no meio das dunas, a altura delas cai aos poucos, com borda torta, até zero em volta da área. Todo o chão é andável, menos o meio fundo do oásis grande, que se contorna.

**O que já existe e serve:** areia, dunas de 0 a 3 com luz, sombra e poeira, montes suaves, escarpa, água, trilhas, manchas, bosques, grupos de enfeites e todos os objetos citados acima. **Dá para fazer a receita inteira só com os objetos de hoje.**

**O que faltaria** (nenhum impede a cena):

| Objeto | Por que faz falta | Prioridade |
|---|---|---|
| Cacto (alto e baixo, por variação) | é o que diz "deserto" na hora; hoje a vegetação longe do oásis é só capim | alta |
| Arbusto seco | o arbusto de hoje é verde e só serve no oásis | média |
| Ossada grande (costelas) | marco forte, e serve de cobertura | baixa |

Eles entram na tabela de enfeites sem mexer no resto da receita. São objetos novos: página de teste antes (ADR-22) e régua de objetos.

**O que o código precisa** (fase 2):

- `SCENE_KINDS` e `KIND_LEVELS` com `desert` (depois do *Campo com rio*); linhas novas `dunes` e `oasis` (`rocks` e `clutter` já existem); arquivo novo `desert.ts`.
- A pintura de `outdoor.ts` escreve sempre grama, grama seca e terra: passa a aceitar quais terrenos usar em cada mancha, com os de hoje como padrão. Os outros tipos têm de sair idênticos, com teste.
- `raiseHills` só escreve monte sem duna: o deserto ganha a própria função de relevo.
- O oásis usa um trecho curto de `River` como lago, sem correnteza.
- A prévia não mostra relevo, então mudar *Dunas* não apareceria nela: a cena gerada passa a trazer a altura das dunas por casa (só na geração, como `paths`) e a prévia desenha as cristas. A palmeira hoje é um ponto na prévia e ganha copa (melhora também o *Mar*).

**Limite conhecido:** a onda das dunas (`duneWave`) depende só da posição no mapa, com uma crista a cada 13 casas mais ou menos, e não da semente. *Variar* muda onde há dunas, a altura, os montes, a trilha e o oásis, mas onde duas cenas têm duna no mesmo lugar, a crista cai na mesma linha. Variar a onda por cena mexeria no relevo, na poeira e no arquivo de sessão, então fica fora desta fase. Conferir nas fotos se incomoda.

**Desempenho:** poucos objetos (previsão de 60 a 200, contra o teto de 450 do ar livre). O peso novo é o mapa inteiro com dunas: o cálculo do relevo ao abrir e a poeira na tempestade de areia. Medir o grande com tudo no *Muitas*, sem clima e com tempestade de areia. Se a poeira não couber na régua, a receita reduz a área de dunas.

**Testes:** os comuns do ar livre (semente repete, prévia igual, dentro da moldura e dos limites, nada encavalado, área de luta livre) mais: todo chão andável se alcança; dunas nunca na trilha, na água nem na área de luta; oásis conforme o nível e com palmeiras na margem; mureta da ruína nunca fecha um cômodo; cada linha muda o que promete.

**Escolhas do dono:**

1. **Cacto:** lançar o deserto com os objetos de hoje e fazer cacto e arbusto seco numa fase seguinte (recomendado), ou fazer os objetos antes.
2. **Linhas:** as quatro acima (recomendado), ou três, sem *Rochas*, que passaria a seguir *Decorações*.
3. **Marco:** sorteado entre os três (recomendado), ou deserto só natural, sem restos de gente.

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
