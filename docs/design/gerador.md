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
│ [ Variar ]  [x] Névoa  [ Criar sem abrir ] [ Criar e abrir ] │
└───────────────────────────────────────────────────┘
```

- A prévia muda na hora a cada escolha. **Variar** sorteia outra semente com as mesmas escolhas.
- **Criar e abrir** cria a cena nova com esse mapa e troca para ela. **Criar sem abrir** só a guarda na lista, com um aviso que tem *Abrir*. Em combate a cena não troca: só aparece *Criar sem abrir*.
- **Começar coberta pela névoa** vem marcada: aberta sem névoa, os jogadores veriam a planta inteira (B-84).
- **Visão dos personagens** também (B-102): só com a névoa, os jogadores ficavam no breu até o mestre achar a opção.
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
| Portões da cidade | Muralha · Fosso · Casas · Decorações |
| Cidade | Marco · Casas · Interiores · Decorações |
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
| **Portões da cidade** | Muralha de borda a borda com portão entre duas torres, fosso e ponte na frente; de um lado a beirada da cidade (casas, casa da guarda, barracas, praça), do outro o campo com a estrada (ver abaixo) | madeira | não |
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

### Fazenda (B-68, desenho aprovado em 2026-12-22, feito em 2026-12-23)

> **Feito como o desenho abaixo, com estas mudanças (vistas nas fotos do app e nos testes):**
> - **Parcela plantada** medida (média de 25 sementes): 10%, 13% e 16% no pequeno, 8%, 12% e 16% no médio, 7%, 10% e 13% no grande. No pequeno não cabia o que o desenho pedia; lá os campos têm preferência sobre o curral, que às vezes não cabe.
> - **Campos** de 4 × 3 a 14 × 8 casas; todos no mesmo sentido em cada cena (cada giro de um objeto em pé é um desenho a mais para preparar), com 5 sementes por cultura.
> - **Terra das plantações:** 60% *terra escura* e 40% *terra batida*. A *terra* comum sai avermelhada, e a escura sozinha, arroxeada.
> - **Traço preto do trigo e do milho** só entra ao aproximar: as hastes têm 1 a 2 pixels de longe, e com o traço inteiro o campo ficava preto (`propShader.ts`).
> - **Curral** nas linhas da grade (a cerca não passa pelo meio da casa de uma ficha), com porteira e uma casa livre em volta. **Cerca de campo** nunca perto de prédio, horta, curral ou outro campo: a abertura podia dar numa parede.
> - **Casa** de pedra em 30% das cenas. Fogão, bancada e prateleira na parede do alto da tela ficam mais para dentro (são desenhados em pé e cobriam a parede).
> - **Luz:** de 4 a 13 no total, menos que as 15 previstas.
> - **Vento:** trigo e milho balançam pouco; as faixas entram 5% maiores, para a emenda não abrir.
>
> **Código:** `farm.ts` (a cena), `cottage.ts` (plantas da casinha, do celeiro e do barracão, com a mobília por lugares) e `building.ts` (paredes, portas, janelas, mobília e luz de prédio, tirado da taverna). A taverna e os outros tipos saíram idênticos (351 cenas comparadas por hash). Testes em `scene-gen-farm.test.ts`.
>
> **Desempenho** (notebook, build, o grande com tudo no *Muitas*, 450 objetos): parado e no zoom, 60 fps; arrastando, de 58,4 a 60 fps; p95 de até 16,9 ms. Igual à floresta grande. Trocar para a fazenda com o app já aberto custa uns 0,7 s de quadros perdidos. Abrir a página já na fazenda perde de 4 a 9 s em engasgos, com o pior quadro de até 1 s (eram 11 a 15 s e até 2,5 s antes de o preparo dos objetos passar a uma saída só). Números em `docs/desempenho/2026-12-23-b68-fazenda.json` e `2026-12-23-objetos-uma-saida.json`.

**A cena.** Um sítio à beira da estrada: a casa e o celeiro em volta de um terreiro de terra batida, onde a luta acontece, com os campos plantados atrás e dos lados, a horta e o curral cercados, montes de feno, poço e carroça. É diferente do *Campo* (natureza, com um trecho de cerca): aqui quase tudo foi feito por gente. Exemplo de planta no médio (o gerador varia, espelha e vira):

![Planta de exemplo da fazenda](fazenda-planta.svg)

| Linha | Níveis | O que muda |
|---|---|---|
| Plantações | Poucas · Normal · Muitas | quanto do mapa é plantado (por volta de 8%, 13% e 17% no grande; 15%, 25% e 35% no pequeno) e em quantos campos: 1 a 2, 2 a 3, 3 a 4, mais a horta |
| Construções | Casa · Casa e celeiro · Sítio completo | escolha, como a *Entrada*: só a casa (2 cômodos); casa e celeiro; casa maior (3 a 4 cômodos), celeiro com baias e um barracão. No pequeno, o terceiro nível não tem o barracão |
| Árvores | Poucas · Normal · Muitas | bosquetes nos cantos e uma linha de árvores na divisa |
| Decorações | Poucas · Normal · Muitas | feno, carroça, barris, sacos, lenha, flores e capim; do *Normal* para cima, espantalho e curral com cocho |

**Receita, na ordem em que é decidida:**

1. **Estrada e terreiro.** A estrada (3 casas, terra batida) acompanha um lado comprido, serpenteando pouco. Uma entrada de 2 casas sai dela até o terreiro, com a placa no encontro. O terreiro é uma mancha arredondada de terra batida, um pouco maior que a área de luta.
2. **Casa e celeiro**, um de cada lado do terreiro (ou em L), com a porta virada para ele. São prédios por blocos, como a taverna: paredes de madeira (a casa, às vezes, de pedra), portas, janelas e piso de tábuas; o celeiro tem chão de terra batida, portão de 2 casas e baias de cerca por dentro.
3. **Campos**, em retângulos de 6 × 4 a 14 × 8 casas onde sobra lugar, longe da estrada e do terreiro. Cada campo tem uma cultura só (trigo ou milho), com as fileiras deitadas ou em pé. A horta (de 4 × 2 a 8 × 3) fica perto da casa.
4. **Cercas** (parede `fence`): em volta da horta e do curral, com abertura ou porteira, e em um ou dois lados dos campos. Nenhuma fecha uma área sem passagem.
5. **Enfeites e árvores** no que sobra, pelas peças do ar livre (`plantGroves`, `scatterClutter`).

**Exceção à régua de qualidade.** A regra 1 (nada de linha reta nem de fileira no ar livre) não vale para o campo plantado: fileira é o que faz ler como plantação. Para não parecer feito por máquina, a borda da terra é irregular, as sementes variam, faltam faixas aqui e ali (na beira e em falhas) e um campo pode estar meio colhido, só com a terra e feno em cima. O resto da cena segue a régua inteira.

**Chão andável e área de luta.** Tudo se anda, inclusive as plantações (o app não calcula movimento, ADR-06). A área de luta é o terreiro: 8 × 8 (6 × 6 no pequeno), sem planta nem nada que tape a visão. Casa, celeiro, curral e horta se alcançam a partir dela.

**Luz.** Cena aberta (`indoor: false`), como a taverna: a luz segue a hora. O telhado invisível cobre a casa e o celeiro, então dentro não há sombra de sol e ele entra pelas janelas; curral e horta, cercados, ficam ao ar livre. Dentro, a mesma régua da taverna (toda casa a até 3/4 do alcance de uma luz): lareira e velas na casa, lanternas no celeiro. Fora, uma lanterna em cada porta e nada nos campos: de noite, a plantação escura é parte da graça. O sítio completo do grande deve usar umas 15 das 40 luzes.

**Moldura** de madeira, clima com o mestre.

**Animais: a recomendação é não pôr.** Um bicho parado, desenhado no mapa, parece um token e o jogador tenta falar com ele ou atacá-lo; no fim do combate ele continua no mesmo lugar. O curral com cocho e feno já conta que há animais, e o mestre põe os que quiser como mobs.

#### O que sai com o que já existe, e o que falta

Já existe: paredes, portas, portão, janelas, cerca, pisos e telhado; poço, carroça, barris, caixotes, sacos, tábuas, tronco e toco (lenha), cerca solta, placa, árvores, flores e capim; e a mobília de dentro (cama, mesa, bancos, fogão, lareira, prateleira).

Sem objetos novos, os campos seriam manchas de terra com capim, e a cena leria como o *Campo* com duas casas. Faltam sete, desenhados na [página de teste](objetos-fazenda-teste.html) (GLSL em `objetos-fazenda-glsl.js`), ao lado dos objetos do app:

| Objeto | Tipo | Para quê | Serve depois para |
|---|---|---|---|
| Trigo | `wheat` | campo; faixa de 2 × 1 casas | arredores dos portões |
| Milho | `corn` | campo alto; faixa de 2 × 1 | arredores dos portões |
| Horta | `vegetables` | repolhos ou abóboras; faixa de 2 × 1 | quintais da cidade |
| Monte de feno | `haystack` | terreiro, campo colhido | estábulo |
| Fardos de feno | `hayBales` | celeiro, cobertura baixa | estábulo, mercado |
| Cocho | `trough` | curral; água ou ração | portões e estalagem da cidade |
| Espantalho | `scarecrow` | no meio do campo | — |

**Plantação por faixas.** Um objeto por casa estouraria o teto do ar livre (450): só os campos do grande no *Muitas* são umas 400 casas. Em faixas de 2 × 1 que se encostam são uns 200 objetos, e sobram 250 para o resto. As faixas não têm chão próprio: a terra é do terreno (*terra escura* ou *terra*, a escolher em foto). Elas entram de cima para baixo na tela, para a da frente cobrir a de trás.

**Prédios reaproveitáveis.** Paredes, portas e janelas a partir de regiões hoje moram em `tavern.ts`. Na fase 2 passaram para um módulo comum (`building.ts`), sem mudar o resultado da taverna, e a planta da casinha (1 a 4 cômodos, com a mobília por lugares) nasce separada da fazenda. Os portões e a cidade usam as duas.

**Desempenho, o que vigiar.** O preparo de uma forma, na página (acabamento cheio, até 560 px), no notebook de placa integrada: trigo e milho 17 ms, horta 9, fardos 8, feno 5, espantalho 4, cocho 3 (carroça do app 1,4). No app a imagem é menor (328 px), então deve cair para uns 6 a 9 ms no trigo e no milho: ainda acima dos ~3 ms por quadro que o app reserva. Por isso o gerador usa poucas sementes por cultura (4 a 6, repetidas no campo): cada desenho é preparado uma vez só. Na fase 2 mede-se isso no app e, se preciso, as formas são aliviadas. A régua é a de sempre: o grande com tudo no *Muitas* a pelo menos 58 fps, p95 de até 17 ms.

**Vento.** Trigo e milho entram nas plantas que balançam (`PLANT_SWAY`), se a emenda entre as faixas não abrir.

**Escolhas do dono, com a recomendação:**

1. Os sete objetos entram junto com o gerador? *Sim, como no deserto.*
2. Animais? *Não; ficam com o mestre, como mobs.*
3. O milho tapa a visão? *Não: seriam dezenas de bloqueios pesando na névoa e na luz. O mestre liga em um ou outro objeto, se quiser emboscada.*
4. Fazenda atacada (cerca quebrada, sangue, carroça tombada) como sorteio, à maneira do marco do deserto? *Não agora: a cena sai em paz, que serve a mais histórias.*

### Portões da cidade (B-68, desenho aprovado e feito em 2026-12-23)

> **As casas, os enfeites e o chão da cidade foram refeitos depois**, em [*uma cidade mais viva*](#portões-da-cidade-uma-cidade-mais-viva-b-68-pedido-do-dono-em-2026-12-23): nessas partes vale aquela seção. A muralha, o portão, o fosso, a estrada e a área de luta continuam como aqui.
>
> **Feito como o desenho abaixo, com estas mudanças (vistas nas fotos do app e nos testes):**
> - **Casas que cabem.** *Poucas* e *Normal* saem sempre como na tabela. No *Muitas*, o médio perde uma casa em cerca de uma cena em dez. No grande saem as cinco em uma cena em três; nas outras, quatro ou, às vezes, três. No pequeno com passarela só cabe uma, porque a escada toma o lugar da segunda. Quando não cabe a casinha, entra uma casa estreita ou um casebre.
> - **Muralha simples:** as ameias correm encostadas nela, por fora. Em cima não apareciam: onde duas paredes se cobrem, só a mais grossa é desenhada.
> - **Torres:** as do portão têm parede de pedra para a cidade e para a passagem, e ameias só para fora; senão, da rua se veria o campo por cima delas. Na *Simples*, cada uma abre por uma porta para a cidade.
> - **Arandelas de dentro** ficam nas paredes da passagem, junto da grade, e a luz sai por ela até a rua.
> - **Escada** de 2 casas de largura e 4 de comprimento (3 no pequeno), com porta de duas folhas no alto.
> - **Barraca** um pouco menor que na primeira página: a antiga passava do espaço reservado para o desenho e sairia cortada.
> - **Quantidades** (máximo em 25 sementes, com fosso de água e decorações no *Muitas*): cerca de 90 objetos no pequeno, 220 no médio e 380 no grande; 63, 91 e 145 paredes; 14, 22 e 39 luzes. As luzes do grande passam das 30 previstas e encostam no teto de 40.
>
> **Código:** `gates.ts` (a cena), `cityWall.ts` (muralha, portão, torres, passarela, escadas e fosso, para a cidade usar), `homestead.ts` (peças comuns com a fazenda: achar lugar, campos, lanternas, caminhos) e mais duas plantas em `cottage.ts` (casa estreita e casebre). Os outros tipos saíram idênticos (198 cenas comparadas por hash). Testes em `scene-gen-gates.test.ts`.
>
> **Desempenho:** ainda não medido no app; é a fase 3.

**A cena.** A muralha atravessa o mapa e o divide em dois: de um lado, a beirada da cidade, com casas, barracas e um largo de terra batida; do outro, o campo, com a estrada chegando. No meio, o portão entre duas torres, com o fosso e a ponte na frente. Serve para a chegada do grupo, a barreira da guarda, a fuga e a defesa da muralha. Exemplo de planta no médio (o gerador varia, espelha e troca os lados):

![Planta de exemplo dos portões da cidade](portoes-planta.svg)

| Linha | Níveis | O que muda |
|---|---|---|
| Muralha | Simples · Com passarela · Fortificada | escolha, como a *Entrada*. Simples: uma parede grossa e as duas torres do portão, sem subida. Com passarela: 2 casas de laje em cima da muralha, com escada de cada lado do portão. Fortificada: a mesma, com mais torres ao longo (uma de cada lado no médio, duas no grande) e balistas |
| Fosso | Nenhum · Seco · Com água | escolha. Seco: uma vala um degrau abaixo. Com água: raso na beira e fundo no meio. Nos dois, a estrada passa por uma ponte de tábuas |
| Casas | Poucas · Normal · Muitas | casas do lado da cidade, fora a da guarda: 1, 1 e 2 no pequeno; 1, 2 e 3 no médio; 2, 3 e 5 no grande |
| Decorações | Poucas · Normal · Muitas | barracas, estandartes, cavaletes de armas, carroças, barris, árvores e arbustos; do *Normal* para cima, o tronco da praça e, no médio e no grande, campos de trigo ou milho do lado de fora |

**Os três tamanhos:**

| | Pequeno (30 × 20) | Médio (45 × 30) | Grande (60 × 40) |
|---|---|---|---|
| Cidade | 12 colunas | 19 a 20 | 25 a 27 |
| Muralha e fosso | 3 + 2 | 3 + 3 | 3 + 3 |
| Fora | 13 | 19 a 20 | 27 a 29 |
| Torres do portão | 3 × 3 | 4 × 4 | 4 × 4 |
| Área de luta | 6 × 6 | 8 × 8 | 8 × 8 |
| Largo atrás do portão | o trecho da estrada | 6 × 6 | 6 × 6 |

Sem fosso, as colunas dele passam para o lado de fora.

**Receita, na ordem em que é decidida:**

1. **Muralha e portão.** A muralha corre de uma borda comprida à outra, reta (muralha é obra de gente: a régua de "nada de linha reta" não vale para ela, como não valeu para o campo plantado). O portão fica perto do meio, com folga sorteada pela semente.
2. **Estrada.** 3 casas de terra batida, de uma borda curta à outra, alinhada com a ponte e o portão. Só serpenteia longe deles.
3. **Fosso e ponte.** Paralelo à muralha, de borda a borda. A ponte tem a largura da estrada (3, a maior que o app faz).
4. **Área de luta** do lado de fora, em cima da estrada, logo depois da ponte; e o largo, por dentro. Nada que tape a visão entra em nenhum dos dois.
5. **Casa da guarda**, de pedra, ao lado do portão, e as **casas**, com a porta virada para a estrada ou para o largo.
6. **Barracas e enfeites** na beira do largo, e por fim campos, árvores e miudezas no que sobra.

**O portão.** Uma passagem de laje de 3 casas de largura entre as torres, com duas portas: a de madeira, de duas folhas, por fora, e uma de grade de ferro, por dentro. Três tokens passam lado a lado, ou um Grande e um Médio. São portas comuns do app: o mestre abre, fecha e tranca com um clique. Pela grade fechada se vê; pela madeira, não. A cena sai com o portão de madeira aberto e a grade fechada, para o mestre ter os dois estados à mão.

**Subir na muralha: sim, pela escada.** Nos níveis com passarela, uma escada de pedra de cada lado do portão sobe de frente para a muralha e termina numa porta no alto. A passarela fica interrompida sobre a passagem, com uma metade para cada lado, e leva às torres, que são plataformas abertas com braseiro e estandarte. A parede de dentro da passarela é de pedra, inteira: separa quem está em cima de quem está na rua. A de fora é de ameias.

O app não tem andares, e este desenho não cria um. A passarela é chão como o resto, desenhada para parecer alta. Por isso:

- o mestre marca a altura de quem subiu com o selo de elevação que já existe;
- o movimento é livre (ADR-06): nada impede arrastar um token por cima do parapeito, e quem julga é a mesa;
- da passarela se vê o campo, mas **não a rua**, porque a parede de dentro tapa a visão. Sem ela, quem está na rua veria o lado de fora por cima da muralha, o que estraga mais.

Subir o terreno de verdade (relevo) foi testado no app e descartado: a muralha virou um rochedo.

**Luz.** Cena aberta: a luz segue a hora. De dia, a muralha joga sombra sobre o fosso ou o largo, conforme o lado. De noite, o portão é o ponto claro da cena: arandelas dos dois lados da passagem, por dentro e por fora, e um braseiro em cada torre. Uma lanterna em cada porta de casa, e por dentro a mesma régua da taverna e da fazenda. O campo fica escuro, e quem chega de noite vê o portão iluminado de longe. A previsão é de até 30 luzes no grande, com teto de 40.

**Chão andável.** Da área de luta se chega ao largo, a todas as casas, às duas escadas, às passarelas e às torres (o teste de alcance conta porta fechada como passagem). O fundo do fosso com água é a única parte que se contorna.

**Moldura** de madeira, clima com o mestre.

#### O que sai com o que já existe, e o que falta

Montado à mão no app antes de escrever isto: muralha com passarela, torres, portão de duas folhas, grade, fosso com água, ponte e escada já saem com as peças de hoje, e o conjunto já se lê como portão de cidade. Também existem casas (`cottage.ts`), poço, carroça, cocho, barris, trigo e milho.

**Falta uma forma de parede, as ameias.** A *muralha* de hoje tapa a visão: quem está na passarela não veria o campo, que é a razão de subir. Além disso, os dentes dela quase não aparecem de cima, e ficam de um lado só, que depende do sentido em que a parede foi traçada. A forma nova é um parapeito baixo com um bloco claro por casa, igual dos dois lados, e **deixa ver**, como o muro baixo. Fica também na ferramenta de paredes, para o mestre usar à mão. Está na [página de teste das ameias](paredes-ameias-teste.html), ao lado da muralha e do muro baixo de hoje.

**Faltam cinco objetos**, na [página de teste dos objetos](objetos-portoes-teste.html) (GLSL em `objetos-portoes-glsl.js`), ao lado dos objetos do app:

| Objeto | Tipo | Para quê | Serve depois para |
|---|---|---|---|
| Barraca de feira | `marketStall` | beira do largo; toldo e mercadorias variam | mercado da cidade |
| Estandarte | `banner` | portão e torres; cor e brasão variam | castelo, acampamento |
| Cavalete de armas | `weaponRack` | casa da guarda e largo | quartel, masmorra |
| Balista | `ballista` | torres, apontada para fora | cerco, navio |
| Tronco da praça | `pillory` | castigo público, no largo | praça da cidade |

**O que a cidade reaproveita.** A muralha com portão, torres, fosso e passarela nasce num módulo próprio, separado da cena; a cidade usa o mesmo, além das ameias, dos cinco objetos e das casas em volta de um largo. O que ainda vai faltar para ela é o traçado de ruas e quarteirões.

**Desempenho, o que vigiar (previsão, ainda não medida no app).**

- **Paredes:** de 120 a 180 no grande, com teto de 420.
- **Objetos:** por volta de 150 no pequeno, 250 no médio e de 350 a 450 no grande, com tudo no *Muitas*. O teto do ar livre é 450, e a fazenda já roda nele a 58 fps ou mais.
- **Preparo de uma forma**, na página, no notebook de placa integrada: estandarte 11 ms, barraca 7, cavalete 7, balista 5,5, tronco 2,5 (carroça do app 3). Todos aparecem poucas vezes, e com poucas sementes por cena.
- **Compilação:** de 0,5 a 0,9 s por objeto novo, em segundo plano, e mais um programa de parede.
- **Fosso com água** custa como o rio, inclusive a demora da primeira água da página.
- **Régua:** o grande com tudo no *Muitas* a pelo menos 58 fps, p95 de até 17 ms.

**Escolhas do dono, com a recomendação:**

1. As ameias entram como forma nova de parede, que deixa ver? *Sim.*
2. Os cinco objetos entram junto com o gerador? *Sim, como no deserto e na fazenda.*
3. Passarela com subida pela escada, sem andar de verdade, com os limites acima? *Sim.*
4. As quatro linhas são *Muralha*, *Fosso*, *Casas* e *Decorações*? *Sim.*
5. Guardas e moradores? *Não; ficam com o mestre, como mobs, pelo mesmo motivo dos animais da fazenda.*
6. Portão arrombado ou cerco, como sorteio? *Não agora: a cena sai em paz, que serve a mais histórias.*
7. Paliçada de madeira como nível da *Muralha*? *Não agora: seria outra cena (vila ou forte), e a Simples já cobre a cidade pobre.*

### Portões da cidade: uma cidade mais viva (B-68, pedido do dono em 2026-12-23)

Depois de testar, o dono achou a parte de dentro pobre e pouco parecida com uma cidade. O que muda:

- **Escada da muralha:** termina num patamar encostado na porta da passarela, sem o vão que havia (sentido *Encosta*, em [escadas.md](escadas.md)). *Feito.*
- **Calçamento de pedra:** material novo de piso, também para pintar à mão. A rua e o largo ficam calçados; becos, quintais e a estrada de fora continuam de terra. A beira da rua é a das próprias pedras: cada uma entra inteira ou não entra. *No app:* o dono gostou de dois desenhos, e entraram os dois, paralelepípedo e pedra redonda (a irregular ficou de fora).
- **Casas só de telhado:** casas que não se entra, vistas de cima, com seis formatos (casebre, casa, casa estreita, sobrado, casa em L e estalagem) e quatro coberturas (telha de barro, palha, ardósia e tabuinha), chaminé, lucarna e sombra. O mestre também põe à mão. A casa da guarda continua aberta, e mais uma no médio e no grande; as outras viram telhado, e cabem mais casas. *No app e na cidade:* ferramenta *Casa* em *Construir* (tecla Z).
- **Cantinhos com assunto**, no lugar de objetos soltos: feira com as barracas juntas, carga chegando (carroça, sacos e caixotes), posto da guarda, poço com bancos, lenha e horta atrás das casas.
- **Cidade rural ou de comércio:** a semente sorteia, sem linha nova na janela. Na rural, só o trecho perto do portão é calçado.
- **Fazendinha do lado de fora:** casa, celeiro, cerca e campos, com as peças da *Fazenda*; no pequeno, só o que couber.

O desenho do calçamento e dos telhados está em `telhados-teste.html` (com `telhados-glsl.js`), ao lado de objetos e pisos que já estão no app. Os telhados e o calçamento servem depois para o cenário *Cidade*. O custo só se sabe medindo: o desenho de uma casa é grande, e a ideia é prepará-lo uma vez numa textura, como o navio.

**Como a casa entra no app** ([ADR-28](../adr/ADR-28-casa-de-telhado-como-peca-do-mapa.md)). O telhado é preparado uma vez, aos poucos, e as casas iguais usam o mesmo desenho; cada uma ganha um tom próprio, sem custo. Um clique põe a casa, encaixada no grid (com Shift, livre), e a seguinte já vem um pouco diferente, para fazer uma rua em poucos cliques. Clicar numa casa escolhe: dá para arrastar, girar pela alça, trocar o formato ou o telhado e apagar. A casa faz sombra e a neve pousa nela; a chuva não faz poça no telhado. Ela é só desenho: não tapa a visão nem o caminho. Para isso, o mestre põe paredes em volta. A ardósia ficou um pouco mais cinza que na página, porque no luar saía azul demais.

**Como a cidade ficou** (2026-12-23):

- **Quantas casas.** Abertas, só a da guarda no pequeno e mais uma nos outros. De telhado, dentro da muralha:

  | Casas | Pequeno | Médio | Grande |
  |---|---|---|---|
  | Poucas | 1 | 3 | 6 |
  | Normal | 2 | 5 | 11 |
  | Muitas | até 3 | até 9 | até 18 |

  A cidade rural tem cerca de um terço a menos, menos no pequeno. No *Muitas* entram as que couberem: com as decorações também no *Muitas*, o médio fica entre 3 e 8 e o grande quase sempre entre 8 e 16. No pequeno com passarela cabem duas, porque as escadas tomam o lugar da terceira.
- **Comércio ou rural.** Quatro em cada dez cidades são rurais: telhados de palha e tabuinha, hortas, feno e cocho, e pedra só no largo e no começo da rua. A de comércio tem telhas, ardósia, sobrados e uma estalagem, e a rua é calçada até a borda do mapa, junto com a feira.
- **Ordem dos lugares.** A feira, o tronco e o poço primeiro, na beira do largo; depois as casas, de frente para a rua; por fim a lenha e as hortas atrás delas. Na cidade rural, a horta e o feno se reservam antes das casas, senão não cabem.
- **Fazendinha.** No médio e no grande: a casa, só de telhado, sempre; do *Normal* para cima, um celeiro aberto com o portão para a estrada e um curral cercado; no *Muitas*, também uma horta. Os campos são de um a três; no *Poucas*, só no grande. No pequeno, do *Normal* para cima, uma casinha e um campo.
- **Noite.** A feira tem uma lanterna, o posto da guarda uma fogueira, e algumas casas da rua uma lanterna na porta. Os quintais ficam no escuro.
- **Quantidades** (máximo em 20 sementes, tudo no *Muitas*, com muralha fortificada e fosso de água): 88 objetos no pequeno, cerca de 215 no médio e 393 no grande; 34, 86 e 104 paredes; 10, 19 e 23 luzes. No grande eram 145 paredes e 39 luzes: as casas de telhado não têm parede nem luz por dentro. Cada cena usa no máximo 10 desenhos diferentes de telhado; o resto da variação é o tom.

**Código:** `town.ts` (telhados na rua, cantinhos, lanternas) e `farmstead.ts` (a fazendinha) são módulos à parte, para a *Cidade* usar.

**Desempenho** (2026-12-23, notebook, build, o grande com tudo no *Muitas*, [medição](../desempenho/2026-12-23-b68-portoes.json)):

| | Parado e zoom | Arraste, mapa inteiro | Arraste de perto |
|---|---|---|---|
| Sem fosso, de dia | não medido | não medido | 57,9 a 58,7 fps |
| Sem fosso, de noite | não medido | não medido | 58,6 a 59,1 fps |
| Fosso com água, de dia | 60 fps | 59,1 a 59,6 fps | 53,7 a 56,3 fps |
| Fosso com água, de noite | 60 fps | 59,1 a 59,6 fps | 55 a 55,8 fps |
| Fosso seco, de noite | 60 fps | 59,6 a 60 fps | 55,8 a 57,9 fps |
| *Campo com rio, para comparar* | não medido | não medido | 54,4 a 55,8 fps |

A cidade cabe na régua: sem fosso, o arraste de perto fica em volta de 58 fps, e tirar os telhados ou os objetos não muda quase nada. O fosso ficava abaixo dela só no arraste de perto, porque o chão se redesenhava num quadro só; o campo com rio, de antes, fazia o mesmo. Corrigido no mesmo dia, com o [redesenho em faixas](desempenho.md#redesenho-do-chão-em-faixas-b-68-2026-12-23): com o fosso de água, a média foi de 54 para 58 a 59 fps de dia e de 56 para 58,5 de noite, e o campo com rio foi para 60 ([medição](../desempenho/2026-12-23-b68-arraste-em-faixas.json)). A tabela acima é a de antes da correção. Abrir a página já na cena custa o mesmo que na fazenda.

### Cidade (B-68, desenho aprovado pelo dono em 2026-12-23)

**No gerador desde 2026-12-23 (ruas, quarteirões, telhados, canal, prédios e noite).** O que mudou em relação ao desenho abaixo:

- **Casas tortas:** 4 ou 8 graus, só onde a rua ao lado se inclina e a casa cabe girada. No grande são umas 5 por cena; no pequeno, uma.
- **Nenhum quintal fechado:** uma casa que fecharia um pedaço de quintal maior que duas casas do mapa não é posta ali.
- **Cidade de interior:** a rua menor de terra tem uma beira de capim dos dois lados; sem ela, sumia no chão dos quintais.
- **Ruas menores do mesmo lado:** pelo menos 11 casas entre uma e outra. A que não couber não sai.
- **Canal:** uma lanterna em cada cabeceira da ponte de pedra.
- **Quantidades:** as da tabela são o máximo. No médio normal saem em média 12 telhados (9 a 11 com muralha ou canal); no grande, 19 a 24; no pequeno, 4 a 6. Os prédios que abrem tomam a beira da rua, e casa longe de qualquer rua ou beco só entra em *Muitas*, que fecha os quarteirões, ou quando faltam casas demais.
- **Prédios que abrem:** entram nesta ordem: taverna, loja, capela, casa, armazém e mais casas; com muralha, a casa da guarda passa na frente da capela. Taverna e capela ficam perto da praça, a loja na rua principal, o armazém perto do cais. A porta pode dar para qualquer lado (na casa da guarda, só para cima ou para baixo). No médio e no grande normais os três primeiros cabem sempre; no pequeno, o que não cabe vira casa.
- **Capela:** a única de piso de laje, sempre de pedra.
- **Do lado de fora:** placa na taverna e na loja; mesa comprida, mercadoria e canteiro onde sobra lugar (a mesa, em cerca de um terço das cenas); posto da guarda com fogueira perto do portão.
- **Noite:** lanterna ao lado do chafariz e na frente da feira. Os cômodos têm luz garantida antes das lanternas de rua, que ficam com o que sobrar do teto de 40.
- **Desempenho** (2026-12-23, notebook, build, o grande com tudo no *Muitas*, com canal, com muralha e sem marco, [medição](../desempenho/2026-12-23-b68-cidade.json)): 60 fps parado, no zoom e arrastando, de longe e de perto, de dia e de noite; p95 de até 17,1 ms. Os tetos ficaram como estavam: até 313 objetos, 141 paredes e 40 luzes em 60 cenas. Trocar para a cidade com o app aberto custa cerca de 0,3 s de quadros perdidos; abrir a página já nela, uns 4,5 s em engasgos, com o pior de 0,46 s. Gerar leva uns 0,4 s com a pintura e 0,15 s na prévia (o deserto leva 0,06 s).

**A cena.** O miolo de uma cidade: o mapa inteiro é rua, praça e casa, sem campo em volta. Uma rua principal atravessa o mapa e se abre numa praça com chafariz e feira. Dela saem ruas menores e becos, que separam os quarteirões. Quase todas as casas são só telhado, encostadas umas nas outras e de frente para a rua. Algumas abrem: a taverna, a loja, a capela. Serve para perseguição, emboscada no beco, briga na feira, assalto à loja e fuga pela ponte.

**Em que difere dos portões.** Lá a cidade é a beirada, a muralha é o assunto e a luta é no campo. Aqui a luta é dentro da cidade, as casas formam quarteirões com frente para mais de uma rua, e há vários prédios abertos com função própria.

A planta de exemplo é a média com tudo no *Normal* (o gerador varia, espelha e troca os lados):

![Planta de exemplo da cidade média](cidade-planta.svg)

A mesma planta **montada à mão no app, só com as peças de hoje** (o poço está no lugar do chafariz, que ainda não existe lá):

![A cidade média montada no app, de dia](previas/cidade-dia.webp)

![A mesma cidade, de noite](previas/cidade-noite.webp)

| Linha | Níveis | O que muda |
|---|---|---|
| Marco | Nenhum · Canal · Muralha | escolha, como a *Entrada*. Nenhum: só ruas. Canal: água com cais de pedra dos dois lados, uma ponte de pedra na rua principal e uma de tábuas mais adiante, barcos e carga. Muralha: um lado curto do mapa termina na muralha com passarela e portão, com uma faixa de campo do lado de fora |
| Casas | Poucas · Normal · Muitas | casas de telhado. Com poucas, sobram quintais e hortas; com muitas, os quarteirões fecham e os vãos viram becos |
| Interiores | Poucos · Normal · Muitos | prédios em que se entra |
| Decorações | Poucas · Normal · Muitas | barracas da feira, carga, varais, lenha, hortas, estandartes, tronco, árvores e montes de barris |

**Os três tamanhos.** Casas e interiores por nível, na ordem da janela:

| | Pequeno (30 × 20) | Médio (45 × 30) | Grande (60 × 40) |
|---|---|---|---|
| Praça | 10 × 7 | 16 × 11 | 16 × 12 |
| Área de luta, na praça | 6 × 6 | 8 × 8 | 8 × 8 |
| Pátio de quarteirão para uma segunda luta | não | um, de 5 × 5 ou mais, quando couber | um ou dois, de 6 × 6 ou mais |
| Ruas, fora a principal | 1 ou 2 | 2 ou 3 | 4 |
| Casas de telhado | 5 · 7 · 9 | 11 · 16 · 20 | 18 · 26 · 34 |
| Interiores | 1 · 2 · 3 | 2 · 4 · 5 | 3 · 5 · 7 |
| Marco | canal de 2 casas e cais de 1; muralha sem torre extra | canal de 3 e cais de 2 | canal de 3 e cais de 2 |

O que não couber fica de fora, como nos portões. Exemplos do pequeno sem marco e do grande com muralha (tracejado grosso, a área de luta; pontilhado, um pátio fechado que serve de segunda):

![Planta de exemplo da cidade pequena](cidade-pequena.svg)

![Planta de exemplo da cidade grande, com muralha](cidade-grande.svg)

**Receita, na ordem em que é decidida:**

1. **Marco.** O canal corta o mapa de cima a baixo, a um terço ou um quarto de um dos lados. A muralha ocupa um lado curto e vem pronta de `cityWall.ts`.
2. **Rua principal.** De uma borda curta à outra, com perto de 4 casas de largura, um pouco torta. Passa reta na ponte e no portão.
3. **Praça**, em cima da rua principal e longe da borda. Encostada no canal, abre para o cais.
4. **Ruas menores**, de perto de 3 casas, da borda até a rua principal ou a praça. Ficam a uma distância de 11 a 17 casas uma da outra e não se alinham dos dois lados da rua: esquina em T, não tabuleiro.
5. **Quarteirões** são o que sobra entre as ruas. Primeiro entram os interiores (a taverna e a capela na praça, a loja na rua principal), depois os telhados, em fila e de frente para a rua mais perto, seja ela de lado ou de pé.
6. **Becos** de 1 a 2 casas, um ou dois por quarteirão, da rua até o quintal. Nenhum quintal fica fechado.
7. **Miolo dos quarteirões:** quintal com horta, lenha, varal e árvore; no médio, quando couber, e no grande, um deles fica vazio e vira a segunda área de luta.
8. **Cantinhos com assunto** na praça e no cais, e por fim as miudezas.

**Para não sair com cara de tabuleiro:** a rua principal e as menores fazem uma curva leve, as casas de um trecho torto giram junto (até 8 graus, de uma lista curta de ângulos), os formatos e as coberturas se misturam, e a frente das casas avança ou recua até meia casa.

**Áreas de luta.** A principal é na praça, sem nada que bloqueie; o chafariz, a feira e o tronco ficam em volta dela. A segunda é um pátio de quarteirão; quando não cabe, sobram a rua principal e a ponte, que servem para luta apertada. Da praça se chega a todas as ruas, aos quintais, aos interiores e às duas margens do canal (o teste de alcance conta porta fechada como passagem). A água do canal é funda no meio.

**Prédios em que se entra**, na ordem em que aparecem:

| Prédio | Planta | O que tem |
|---|---|---|
| Taverna | nova, pequena: salão, cozinha e depósito, de 7 × 7 a 11 × 9 | balcão, mesas, barris de chope, fogão. A do tipo *Taverna* não cabe: ela é o mapa todo |
| Loja | nova: frente com balcão e depósito atrás | prateleira, caixotes, sacos, barris |
| Capela | nova: uma nave de pedra | altar, estátuas, bancos, candelabros |
| Casa | já existe (`cottage.ts`) | cama, mesa, fogão |
| Casa da guarda | já existe, com o cavalete de armas | com *Muralha*, passa na frente da capela |
| Armazém | o barracão da fazenda, com porta para a rua ou para o cais | carga |

A linha *Interiores* diz quantos entram: no médio *Normal*, a taverna, a loja, a capela e uma casa.

**Comércio ou interior.** A semente sorteia, como nos portões, sem linha nova. Quatro em cada dez cidades são de interior: palha e tabuinha, um quarto a menos de telhados, mais hortas e feno, ruas menores de terra e um **poço** no lugar do chafariz. A de comércio tem telha, ardósia, sobrados, uma estalagem, tudo calçado e o chafariz.

**Luz.** Cena aberta: segue a hora. De dia, claridade por igual, com a sombra das casas na rua. De noite, a praça e a rua principal têm lanternas espaçadas, os interiores jogam luz pelas janelas, e os becos, os quintais e as ruas menores ficam no escuro, para a emboscada. No canal, uma lanterna em cada ponta da ponte de pedra. O teto é de 40 luzes: primeiro os interiores, depois o portão, a praça e as ruas, até acabar.

**Moldura** de madeira, clima com o mestre.

#### Limites

| | Teto do gerador | Previsão, no grande com tudo no *Muitas* |
|---|---|---|
| Paredes | 420 | até 220: cerca de 20 por interior e 50 a 60 da muralha |
| Objetos | 450 no ar livre | de 350 a 420 |
| Luzes | 40 | encosta no teto |
| Casas de telhado | 80 por cena | 34, o que deixa 46 para o mestre |

A média montada no app, no *Normal*, tem 72 paredes, 88 objetos, 22 luzes e 17 telhados.

**Desde o B-77 o telhado tapa a visão e a luz, como volume ([nevoa.md](nevoa.md)); o texto abaixo é o de antes.** O telhado não tapava a visão ([ADR-28](../adr/ADR-28-casa-de-telhado-como-peca-do-mapa.md)). Nos portões isso quase não aparece. Aqui pesa mais: com muitas casas, quem está numa rua vê a outra por cima do quarteirão, e a lanterna clareia os telhados vizinhos (dá para ver na foto da noite). Dá para o gerador pôr paredes embaixo de cada telhado, mas são mais de 130 paredes no grande, que pesam na luz e aparecem na beira da casa. É a escolha 6, abaixo. *(Depois, o dono pediu que tape: B-77, desenho em [nevoa.md](nevoa.md#casa-de-telhado-como-volume-b-77).)*

#### O que sai com o que já existe, e o que falta

Montado no app antes de escrever isto. **Já serve sem mudar nada:** as casas de telhado (inclusive de lado e tortas), os dois calçamentos, a laje sobre a água, que vira cais com face de pedra, as pontes de pedra e de tábuas, a muralha com portão, a feira, a carga, a lenha, a horta, o poço, o tronco, os estandartes, os barcos, o altar, as estátuas e a mobília da taverna.

**Falta no gerador:** o traçado de ruas e quarteirões, os telhados virados para ruas em pé (hoje `fillWithRoofs` só olha para cima e para baixo), o canal e as três plantas novas.

**Faltam dois objetos**, na [página de teste](objetos-cidade-teste.html) (GLSL em `objetos-cidade-glsl.js`), ao lado dos objetos do app:

| Objeto | Tipo | Para quê | O que a semente muda |
|---|---|---|---|
| Chafariz | `fountain` | o centro da praça, com 2,7 casas de largura; o poço some num largo grande | o topo (pinha, urna ou bola dourada), os fios de água, as moedas, o musgo |
| Varal | `clothesline` | dá vida a becos e quintais, que hoje só têm lenha e horta | as roupas, as cores e o cesto |

Forma de parede, piso ou telhado novo: nenhum.

**Para quem levar ao app:** a água clara e a espuma do chafariz são dois tons altos do material de água, com cor própria no shader (a água do poço e do cocho não muda). O chafariz usa o alcance máximo do atlas (1,7). O varal fica sempre sem giro: de lado, a roupa aparece de quina. As sombras serrilhadas são da página; no app elas saem do mapa de alturas.

#### Desempenho (previsão de antes do código; o medido está no começo da seção)

- **Parecido com os portões no grande:** eles ficam em 59 a 60 fps com o mapa inteiro e, depois da correção do arraste, em 58 a 59 de perto. O canal custa como o fosso de água, inclusive a demora da primeira água da página.
- **O que cresce:** a área calçada (perto de cinco vezes a dos portões, pela planta), os telhados (34 em vez de 18) e as luzes no teto. Os telhados iguais dividem o desenho: até 12 desenhos por cena, dentro dos 96 MB.
- **Objetos novos**, medidos na página, no notebook: preparo de 28 ms para o chafariz e 10 ms para o varal (barraca 5,5, estandarte 9). Compilação de 2,1 s e 0,7 s, em segundo plano. O chafariz é o mais caro do lote até hoje, mas só há um por cena; na fase de código vale tentar baixar.
- **Régua:** o grande com tudo no *Muitas*, com canal e com muralha, de dia e de noite, a pelo menos 58 fps e p95 de até 17 ms. Se não couber, caem primeiro as luzes de rua, depois os interiores.

#### Escolhas do dono, com a recomendação

1. As quatro linhas são *Marco*, *Casas*, *Interiores* e *Decorações*? *Sim. O marco é o que mais muda a cena.*
2. O canal entra, com cais e pontes? *Sim: é o que mais separa a cidade dos portões, e já sai com as peças de hoje.*
3. Os dois objetos novos, chafariz e varal? *Sim, os dois.*
4. Quais prédios se abrem: taverna, loja, capela, casa, guarda e armazém? *Sim, esses seis. Ferraria fica para depois, porque pede bigorna e forja.*
5. A semente sorteia cidade de comércio ou de interior? *Sim, como nos portões.*
6. Telhado tapa a visão? *Não agora, como nos portões. Se incomodar na mesa, vira um item próprio, que vale para todas as cenas.*
7. Moradores e guardas? *Não; ficam com o mestre, como nos outros cenários.*
8. Incêndio, cerco ou cidade em ruína como sorteio? *Não agora: a cidade sai em paz, que serve a mais histórias.*

**Próximas fases, depois da aprovação:** (2) os dois objetos no app; (3) o traçado de ruas, os quarteirões, os telhados e o canal, com testes e fotos; (4) as três plantas novas, os cantinhos e a noite, com janela, prévia e textos nos três idiomas; (5) medição no build e ajuste dos tetos.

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
