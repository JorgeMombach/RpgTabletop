# Navio: a escuna

Item B-37 do [backlog](../backlog.md). Desenho **aprovado pelo dono em 2026-12-22**, com 14 casas (a primeira versão, de 8, ele achou pequena); o servidor (fase 1), o desenho no mapa (fase 2) a ferramenta *Navio* (fase 3) e a medição na placa alvo (fase 4) estão feitos. Página de teste: [navio-teste.html](navio-teste.html). O galeão, de 24 casas, tem o desenho aprovado e a fase 1 feita, [no fim deste documento](#o-galeão-desenho-aprovado-em-2026-12-23).

## Por quê

O dono quer um navio cujo convés sirva de palco de combate: abordagem, tokens dos dois lados, barris para se esconder atrás. Os barcos que já existem (a remo e com vela) têm até 3 casas e são cenário, não lugar de luta.

## O que é

Uma escuna de 14 casas de casco por 3 fileiras (perto de 17 com o gurupés e a ponta da retranca), dois mastros e velas recolhidas, vista de cima. O casco e o convés fazem papel de chão: o grid passa por cima, os tokens andam em cima e o mestre põe barris, caixotes e o que mais quiser no convés, com os objetos de sempre.

Na escuna as velas ficam presas a retrancas que correm ao comprido, no meio do navio, e não a vergas atravessadas. Recolhidas, elas ocupam uma faixa fina na linha do meio. Com três fileiras, a faixa, a gaiuta e as escotilhas ficam na do meio, e as duas dos lados correm livres da popa à proa.

A mesma forma dá uma versão **pequena, de 8 casas por 2 fileiras**, em que a faixa cai numa linha do grid, entre as fileiras.

### Por que 14 casas

A primeira versão tinha 8 casas, e o dono achou pequena ("um caiaque tunado"). Com a casa valendo 1,5 m, 8 casas são 12 m; uma escuna de dois mastros tem perto de 20 a 30 m de convés. A opção de 3 fileiras no casco de 8 casas ficava gorda (2,2 vezes mais comprida que larga) e saiu. Com 14 casas a proporção é de 3,9. As tábuas, os barris e o timão continuam na escala dos tokens: o navio cresceu em espaço, não em zoom.

### Não metas

- Não calcula nada: não navega, não afunda, não dá cobertura (ADR-06).
- Não balança. Um convés que se mexe embaixo de tokens parados parece defeito, e obrigaria a redesenhar o chão a cada quadro.
- Galeão, canhões, castelos elevados e velas abertas ficam para depois.

## Caminhos comparados

| | A. Objeto em pedaços (proa, meio, popa) | B. Objeto assado maior | C. Convés como piso | **D. Peça do mapa, assada em textura própria (recomendado)** |
|---|---|---|---|---|
| **Nitidez** | Boa (96 pontos por casa), com risco de emenda à mostra entre os pedaços | Ruim com o que existe: o lugar maior do atlas tem 328 px para 3,4 casas; esticado a 14 casas sobram perto de 20 pontos por casa | Tábuas ótimas, mas a borda segue pontos de 1/4 de casa: a proa sai facetada | Ótima: 128 pontos por casa, só com o detalhe fino calculado na hora |
| **Placa integrada** | Três lugares grandes do atlas, disputados com os outros objetos | Lugar novo no atlas para um tipo só; com muitos objetos na tela a nitidez dele cai junto | O mais barato | Textura própria de 19,4 MB por navio (9,2 na pequena), preparada uma vez |
| **Grid no convés** | Não aparece: os objetos ficam por cima do grid | Não aparece | Aparece | Aparece: o casco entra no bloco do chão, como a ponte |
| **Tokens e objetos em cima** | Funciona, mas o objeto depende da ordem da lista, e clicar no convés pega o navio | Igual | Funciona | Funciona; o navio só é escolhido com a ferramenta dele |
| **Paredes no convés** | Ficam escondidas embaixo do navio | Igual | Aparecem | Aparecem |
| **Mover e girar** | Três objetos para mover juntos | Simples | Não dá: teria de apagar e pintar de novo; tábuas só na horizontal ou na vertical | Simples |
| **Arquivo de sessão** | Nada muda | Nada muda | Nada muda | Uma lista nova por cena, opcional, como a das pontes |

**Recomendado: o D.** É o caminho que as pontes já provaram: uma peça do mapa com lista própria, desenhada no chão. Os caminhos A e B perdem o grid no convés, que é justamente o que um palco de combate precisa. O C não faz proa, não gira e não se move.

O limite de nitidez que preocupava no backlog vinha de guardar o desenho num quadrado. O navio é comprido e estreito: numa caixa retangular, a nitidez de 128 pontos por casa cabe em 2240 × 569 px por peça (1370 × 441 na pequena).

## Como fica

### Duas peças

1. **Casco e convés**, desenhados no chão, depois das pontes. O grid, as paredes, os objetos e os tokens ficam por cima.
2. **Mastreação** (mastros, retrancas, velas recolhidas, enxárcias, gurupés e flâmula), desenhada depois dos objetos de baixo e, no padrão recomendado, antes dos tokens. Por ser separada, pode ser escondida ou trocada (velas abertas, no futuro) sem refazer o casco. A sombra dela cai solta no convés e na água, pela altura de cada parte.

### Dados e ações (no app desde a fase 1)

- `ships: Ship[]` por cena: `{ id, kind: "schooner", col, row, rotation, seed, size: "large" | "small", rigging: boolean }`.
- `ship:add`, `ship:update` e `ship:remove`, só do mestre, validadas no servidor.
- Até **4 navios** por cena (perto de 78 MB de textura com quatro grandes na tela; número confirmado na medição de 2026-12-23).
- Arquivo de sessão: lista opcional. Arquivo antigo abre sem navio, como já acontece com as pontes (`b.bridges ?? []` em `session-file.ts`).
- Trocar o grid não apaga o navio. *Limpar campo* apaga.
- Os jogadores veem o navio como veem o piso e as pontes, por baixo da névoa.

### Interface (no app desde a fase 3)

Ferramenta **Navio** no painel *Construir*: clicar põe o navio, com a prévia antes; arrastar move, a alça gira, e o painel tem *Tamanho* (14 ou 8 casas), *Mastros e velas* (mostrar ou esconder) e *Variar*. No giro de 0°, 90°, 180° e 270° as tábuas acompanham as casas; nos outros o navio aparece torto em relação ao grid, e tudo continua funcionando. O encaixe no grid depende do tamanho: com três fileiras, o meio do casco cai no meio de uma casa; com duas, numa linha. Girar ou trocar o tamanho de um navio encaixado mantém o encaixe (o centro anda meia casa quando precisa, e ir e voltar dá no mesmo lugar). Com Shift, o lugar e o giro ficam livres; sem ele, a alça gruda nos giros retos e nas diagonais.

A prévia é uma imagem do próprio navio (a variação que o clique vai pôr), feita uma vez pela placa e movida pelo Konva: desenhar a prévia no chão refaria o chão a cada movimento do mouse. Ao mover ou girar, o navio fica onde está e a prévia mostra onde ele vai parar.

### Desenho

- A forma está em [navio-glsl.js](navio-glsl.js), no formato do app: `NAVIO.HULL`, `NAVIO.RIG` e as partes comuns.
- **Emenda sem serrilha:** o material assado é lido ponto a ponto, e uma faixa clara e fina aparece em degraus de perto. A cinta pintada é traçada pela distância até a borda, que é suave; nas outras emendas a cor vai um pouco na direção da parte vizinha.
- **Convés mais claro que a borda:** com a mesma madeira em tudo, de longe o navio virava uma mancha marrom e os tokens sumiam nela.
- **Sem água embaixo:** nada impede; em terra vira navio encalhado ou em estaleiro. A espuma só deve aparecer sobre a água.
- **Sem WebGL 2:** contorno do casco numa cor chapada, para o mestre não perder o navio.

## Medidas

Na página de teste, no notebook com placa integrada (AMD Radeon), 1920 × 1080:

| | |
|---|---|
| Preparo a 128 pontos por casa, escuna de 14 casas | casco ~40 ms, mastreação ~28 ms, uma vez por navio |
| Idem a 96 / a 48 pontos por casa | ~20 e ~16 ms / ~8 e ~7 ms |
| Preparo da pequena a 128 | ~17 ms cada |
| Memória da grande a 128 / a 96 / a 48 | 19,4 / 10,9 / 2,7 MB por navio |
| Memória da pequena a 128 | 9,2 MB |
| Compilação da forma do casco / da mastreação | 1,4 s / 1,0 s (o combinado no projeto é até 3 s) |
| Compilação do programa que desenha as peças | **5,5 s** |
| Um desenho da cena inteira da página | ~15 ms com a escuna de 14 casas; ~13,5 ms com o barco de hoje esticado para 14; ~11 ms com a pequena |

- O tempo por desenho é da página toda (água, barcos, tokens) e só serve para comparar um com o outro. Não é medição do app.
- Os ~68 ms de preparo da grande passam de quatro quadros (16,7 ms cada). No app o preparo deve ser feito em faixas, para não engasgar ao pôr o navio. Se a memória ou o preparo pesarem, 96 pontos por casa cortam quase metade.
- **Pendente para o app:** baixar os 5,5 s do programa de desenho. Boa parte é a cor de todos os materiais, e o navio usa só cinco deles.

### No app (fase 4, 2026-12-23)

Notebook com placa integrada, build, 1600 × 900, painel à vista: a cena pesada do teste de desempenho com mar embaixo, sem navio e com quatro escunas de 14 casas, duas vezes cada, alternando (`rpgBench.ships()`). Quadros por segundo e p95:

| | Automática, sem | Automática, com 4 | Nítida (100%), sem | Nítida (100%), com 4 |
|---|---|---|---|---|
| Parado, mapa inteiro | 60 · 17 ms | 60 · 17 ms | 60 · 17 ms | 60 · 17 ms |
| Arrastar, mapa inteiro | 60 · 17 ms | 60 · 17 ms | 54–56 · 17–33 ms | 54–55 · 33 ms |
| Parado, de perto | 58–60 · 17 ms | 60 · 17 ms | 34–59 · 17–34 ms | 30–31 · 50 ms |
| Arrastar, de perto | 60 · 17 ms | 60 · 17 ms | 21–25 · 134 ms | 20–21 · 150 ms |
| Zoom, de perto | 48–54 · 33–50 ms | 50–54 · 33–50 ms | 20–21 · 117–167 ms | 17 · 117–133 ms |

- **Na Automática os navios não mudam o fps.** Só o zoom de perto fica fora da régua, e já fica sem navio. O regulador baixou a resolução do chão de 1 para 0,6 ao longo da rodada, também nas partes sem navio; por isso a coluna Nítida, com a resolução presa, é a que mostra o custo.
- **O custo aparece na Nítida, de perto:** ~3 ms por desenho com os quatro navios (mastreação e espuma), de 34 para 31 fps parado na segunda volta.
- **Ferramenta aberta:** prévia seguindo o mouse e navio arrastado a 59–60 fps, p95 17 ms, nas duas qualidades.
- **Chegada:** quatro navios postos de uma vez por código, de perto, dão um quadro de 67 a 117 ms na Automática e ~200 ms na Nítida. Um navio posto pela ferramenta, na mesa vazia e com a página recém-aberta, não perdeu quadro.

## Página de teste

`npm run paginas` e abrir <http://127.0.0.1:5197/navio-teste.html>. A primeira abertura leva alguns segundos compilando.

- **Hoje** mostra o barco com vela do app esticado para o tamanho do navio; **Novo**, a escuna.
- Os barris e caixotes no convés e os dois barcos na água são objetos do app, com a mesma luz, para comparar.
- *Tamanho*, *Mastros e velas* e *Pontos por casa* mostram as opções das escolhas abaixo.

Conferido pelo checklist da skill `objeto-novo`: de longe (40 px por casa) e de perto (240), dia, entardecer e luar, cinco sementes (11, 77, 5, 3 e 42), giros de 0°, 45° e 90°, sem erro da placa.

## Escolhas do dono

Aprovadas em 2026-12-22, todas como recomendado.

1. **Caminho:** peça do mapa (D)? *Recomendado: sim.*
2. **Tamanho:** 14 casas por 3 fileiras. *Decidido em 2026-12-22 (o dono pediu maior).* A pequena, de 8 casas, entra junto? *Recomendado: sim; a forma já faz as duas.*
3. **Mastros e velas:** embaixo dos tokens, em cima ou escondidos? *Recomendado: embaixo, com a opção de esconder. Em cima é mais fiel, mas cobre tokens.*
4. **Mover o navio leva junto os tokens e objetos do convés?** *Recomendado: não na primeira versão. É outra função, com desfazer e permissões próprias.*

## Fases depois da aprovação

1. **Feita (2026-12-22):** contrato (`shared/src/ship.ts`), ações (`server/src/actions/ships.ts`), arquivo de sessão e filtro, com testes (`server/test/ships.test.ts`).
2. **Feita (2026-12-22):** passe do navio no renderizador (`client/src/map/ship/`): casco no chão, mastreação depois dos objetos, alturas para a luz, preparo em faixas e a compilação do desenho mais leve (de 5,5 para ~0,55 s). A forma de longe (48 pontos por casa) sai primeiro; a de perto (128, ou 96 na qualidade *Leve*) entra quando o zoom pede.
3. **Feita (2026-12-23):** ferramenta *Navio* (tecla I) em `client/src/map/ship/`: `shipTool.ts` (apertar, mover, soltar), `ShipEditLayer.tsx` (prévia, contorno e alça) e `ShipOptions.tsx` (painel); contas de encaixe e giro em `shared/src/ship.ts`; desfazer em `mapHistory.ts`; textos nos três idiomas. Abrir a ferramenta já pede a compilação do navio.
4. **Feita (2026-12-23):** medição na placa alvo com quatro navios na cena (*No app*, em *Medidas*). O limite de 4 fica.

## Decisão

[ADR-26](../adr/ADR-26-navio-como-peca-do-mapa.md).

# O galeão (desenho aprovado em 2026-12-23)

Segunda parte do B-37. O dono aprovou o desenho em 2026-12-23, com **24 casas**. O contrato e o servidor (fase 1), o desenho no mapa (fase 2), a ferramenta (fase 3) e a medição na placa alvo (fase 4) estão feitos. Página de teste: [galeao-teste.html](galeao-teste.html); a forma está em [galeao-glsl.js](galeao-glsl.js).

## O que é

Um navio de guerra de **24 casas de casco por 5 fileiras** (pouco mais de 28 com o gurupés e a bandeira), visto de cima, com a mesma ideia da escuna: o casco é chão, a mastreação é outra peça e pode ser escondida. Da popa à proa:

| Trecho | Casas | Altura acima da água | O que tem |
|---|---|---|---|
| Tombadilho | 4 | 1,65 | claraboia no meio; atrás, a galeria envidraçada, as lanternas e a bandeira |
| Castelo de popa | 4 | 1,15 | roda do leme, mastro da mezena, duas escadas para o tombadilho |
| Convés do meio | 10 | 0,60 | o palco do combate: mastro grande, cabrestante, escotilha, quatro canhões de cada lado, quatro escadas |
| Castelo de proa | 4 | 1,15 | mastro do traquete, âncoras |
| Beque | 2 | 0,40 | ponta de grade com a figura dourada; é enfeite, não convés |

- **Fileiras:** a do meio leva mastros, cabrestante e escotilha; as duas ao lado dela correm livres por todo o convés do meio. As de fora alternam canhão e casa livre, que serve de abrigo.
- **Tudo na grade:** as quinas dos castelos caem em linha do grid, e mastros e canhões, no meio de uma casa.
- **Velas recolhidas nas vergas:** o galeão tem velas redondas, presas a vergas atravessadas. Recolhidas, viram duas faixas de um terço de casa, uma no mastro grande e outra no traquete. A mezena leva uma vela latina, enviesada, que não cobre a roda do leme.

### Por que 24 casas

A primeira recomendação foi 22. Com 20, os castelos comem o convés do meio: sobram 6 casas, 4 depois das escadas. Com 24, ele chega a 10 casas e quatro canhões por lado, mas o navio com o gurupés passa de 28 casas e não cabe em muita moldura. Com 22 sobra espaço para uma abordagem, e a proporção (3,7) fica perto da escuna que o dono aprovou (3,9). A página mostra os três; as pontas são iguais e só o convés do meio estica.

**Decidido em 2026-12-23: 24.** Foi do que o dono mais gostou. O galeão é o maior navio previsto, então não precisa guardar espaço para outro acima dele. A moldura pesa menos do que está dito acima: só o casco precisa caber nela (o gurupés pode passar), e os mapas gerados têm 30, 45 ou 60 casas de largura. No de 30 × 20 ele só cabe deitado, como o de 22. Pela conta das texturas, são 38,8 MB por galeão em vez de 35,9; dois nítidos dão 77,6 MB e quatro com a nitidez reduzida, 79,6, ainda no teto de ~80.

**Versão menor: não recomendo.** Abaixo de 20 casas não cabem dois castelos, escadas e um convés para lutar. Para um navio menor já existe a escuna de 14. Uma caravela ou nau de 16 seria outra forma, não um galeão encolhido.

## A altura dos castelos

O convés da escuna tem uma altura só (0,42). O galeão tem três, mais as escadas, e a conta sai de uma função só, `gLevel(x, y)`: o piso de cada trecho, com rampa nas escadas.

- **Tokens, objetos e tochas** sobem para o piso do lugar onde estão, como já sobem no convés da escuna. É só para luz e sombra: o tamanho do token não muda, e subir ou descer é livre, com ou sem escada (ADR-06).
- **Luz:** o castelo faz sombra no convés do meio, na água e no que estiver ali. Quem está em cima não fica na sombra dele. A luz de uma tocha sai do piso onde ela está. A chama fica cerca de uma casa acima dele, então a do convés do meio também passa por cima da borda dos castelos e os ilumina.
- **De olho:** quanto mais alto o convés, mais clara a madeira, e o piso escurece ao pé de cada castelo. Assim o desnível se lê também à noite, quando não há sombra do sol. A balaustrada clara e a parede com porta e janelas marcam a quina.
- **As alturas são menores que as de um navio de verdade** (0,55 e 0,5 casa por andar, e não mais de 1). Com a altura real, a sombra do entardecer cobriria um terço do convés do meio.

## Escadas e canhões: parte da forma

Os dois fazem parte do casco assado. O motivo é a decisão de que **mover o navio não leva o que está em cima**: canhão ou escada como peça solta ficaria para trás, flutuando na água, a cada ajuste de lugar. Dentro da forma também saem mais nítidos e não gastam objetos da cena.

O custo: o mestre não tira nem vira um canhão. Um canhão solto, para forte ou praia, é um objeto novo do catálogo e pode ser pedido à parte. As escadas são desenho: não usam a ferramenta *Escada* nem o relevo.

## Nitidez, memória e preparo

Medido na página com o de 22 casas (o de 24 dá 38,8 MB, pela conta das texturas), no notebook com placa integrada, com outras sessões ocupando a máquina: **serve só para comparar com a escuna, medida junto.**

| | Galeão de 22 | Escuna de 14, na mesma hora |
|---|---|---|
| Textura do casco | 3021 × 896, 20,7 MB a 128 pontos por casa | 2240 × 569, 9,7 MB |
| Textura da mastreação | 2640 × 759, 15,3 MB a **96** pontos por casa | 9,7 MB a 128 |
| Total de perto / de longe (48 pontos) | 35,9 MB / 6,7 MB | 19,4 MB / 2,7 MB |
| Preparo, uma vez | casco ~125 ms, mastreação ~35 ms | ~40 e ~27 ms |
| Compilação da forma | casco em duas metades, ~2 e ~3,3 s; mastreação ~1,3 s | ~2 e ~1,3 s |

- **Casco a 128, mastreação a 96.** O convés é onde se olha de perto; pano e cabo não perdem nada visível a 96, e a caixa da mastreação é a maior das duas, porque as vergas passam da borda.
- **Preparo em faixas**, como hoje. Cada ponto do casco custa cerca de 1,5 vez o da escuna: a faixa cai de 90 mil para 60 mil pontos por quadro, e a forma nítida fica pronta em pouco mais de um segundo. A de longe sai antes, em uns dez quadros.
- **Compilação:** num programa só, o casco levava 5,3 s (o combinado é até 3). Em duas metades, popa e proa, cada uma leva só as peças dela. A da proa ainda passa um pouco do combinado nesta medição; com a máquina livre, a escuna mede 1,4 s em vez de 2, então deve caber. No app a diferença se manteve (cerca de 1,9 vez a escuna, medidas juntas).
- **O limite de 4 navios fica.** Quatro galeões nítidos dariam 144 MB, contra os 78 MB medidos com quatro escunas. Em vez de mudar o limite, a nitidez cede: até dois galeões, 128 e 96 pontos (72 MB); com mais, 96 no casco e 64 na mastreação (~74 MB). A regra é um teto de ~80 MB para os navios da cena, e o mestre não precisa saber dela. Uma escuna junto com dois galeões já passa do teto; só os galeões cedem.

## No app (fase 2)

- **Um conjunto de programas por navio:** quem só usa a escuna não compila nada do galeão, e o desenho dela não mudou (fotos comparadas ponto a ponto, de dia e ao entardecer).
- **Castelos na luz:** cada andar é chão na sua altura, e uma faixa na quina de cada castelo bloqueia a luz a partir do convés de baixo.
- **Sombra das vergas à parte:** o mapa de alturas guarda uma altura por ponto, e uma verga alta viraria parede até o convés. Só os mastros entram nele; vergas, velas e cabos fazem sombra por planos de altura, como na página aprovada (`drawRigShadows`). A luz das tochas ignora vergas e velas.
- **Correção na forma:** a espuma saía cortada em linha reta em volta dos canhões, também na página. A folga em volta do casco passou de 0,32 para 0,6 casa.

## Medidas no app (fase 4, 2026-12-23)

Mesmo teste das escunas: notebook com placa integrada, build, 1600 × 900, painel à vista e página em foco, duas voltas sem navio e duas com quatro. Quadros por segundo e p95 (as duas voltas):

| | Automática, sem | Automática, 4 galeões | Automática, 2 e 2 | Nítida (100%), sem | Nítida (100%), 4 galeões |
|---|---|---|---|---|---|
| Parado, mapa inteiro | 58–60 · 17 ms | 60 · 17 ms | 60 · 17 ms | 58–60 · 17 ms | 60 · 17 ms |
| Arrastar, mapa inteiro | 57–59 · 17 ms | 59 · 17 ms | 58–59 · 17 ms | 48–51 · 33 ms | 49–50 · 50 ms |
| Zoom, mapa inteiro | 56–58 · 17 ms | 59–60 · 17 ms | 59 · 17 ms | 53–57 · 17–33 ms | 53–56 · 17 ms |
| Parado, de perto | 40–60 · 17–34 ms | 58–60 · 17 ms | 58–60 · 17 ms | 33–60 · 17–50 ms | 30–31 · 50 ms |
| Arrastar, de perto | 49–52 · 33–50 ms | 45–51 · 50 ms | 49–51 · 33–50 ms | 20 · 167–183 ms | 18–21 · 183–200 ms |
| Zoom, de perto | 50–52 · 33–50 ms | 43–51 · 34–51 ms | 48–50 · 33–50 ms | 15–16 · 150 ms | 14–19 · 150–183 ms |

- **O que fica fora da régua já fica sem navio:** arrastar e dar zoom de perto nesta cena pesada. Com a mesma resolução (segunda volta), arrastar de perto vai de 52 para 51 fps com quatro galeões. Logo depois de eles chegarem (primeira volta), de 49 para 45.
- **Não é piora do código:** de manhã esse trecho dava 60 fps sem navio. O build de antes do galeão, medido de novo no mesmo dia, deu 52–54, e o atual, com escunas, 51–54. A causa da diferença entre as horas não foi procurada.
- **Custo do desenho, na Nítida:** mastreação 3,5 a 3,8 ms e espuma ~2 ms com quatro galeões, contra ~3 e ~2 ms com quatro escunas.
- **Ferramenta aberta:** prévia do galeão seguindo o mouse e galeão arrastado a 60 fps, p95 17 ms.
- **Chegada:** o primeiro galeão dá um quadro de 150 a 167 ms na página recém-aberta, também com a compilação a frio; os outros três, postos juntos, 33 a 134 ms. Pela ferramenta, a frio, na mesa vazia: pior quadro de 152 ms. A espera acima de 5 s vista na fase 3 era do painel do navegador escondido.
- **Demora a aparecer:** a frio, abrindo a ferramenta e pondo o galeão em seguida, o último trabalho da placa terminou ~9 s depois do clique, em segundo plano, com o mapa respondendo. Depois da primeira vez o navegador guarda o que compilou.

## O que muda no contrato

| Hoje | Com o galeão |
|---|---|
| `SHIP_KINDS = ["schooner"]` | `["schooner", "galleon"]`, o novo no fim |
| `SHIP_SIZES = ["large", "small"]` | igual; o galeão só aceita `large` |
| `SHIP_HULLS[size]` | `SHIP_HULLS[kind][size]`; `beam` 3 e 5 fileiras no galeão |
| `shipHalfWidth(size, x)` | recebe o tipo; o galeão tem contorno próprio (`gHalf`) |
| `SHIP_DECK_HEIGHT` (0,42 fixo, no client) | `shipDeckHeight(ship, ponto)`, em `shared`, com os trechos e as escadas |
| `SHIP_BOX[size]`, a mesma para as duas peças | por tipo, tamanho **e peça** |

- **Sessões salvas não quebram:** escuna continua `kind: "schooner"` com os mesmos campos, e nenhum campo novo é obrigatório. Galeão com `size: "small"` é recusado, como já é um tamanho desconhecido.
- **Reaproveita da escuna:** ações, arquivo de sessão, filtro, desfazer, prévia, encaixe no grid, preparo em faixas, espuma, máscara da neve e o programa de cor, além de cabos, rolos e cores da cinta.
- **Ferramenta:** o seletor de tamanho virou *Navio*: Escuna pequena, Escuna, Galeão, com a medida do escolhido embaixo. Trocar o tipo de um navio posto mantém o lugar e o giro, e dá para desfazer; se o novo não cabe na moldura, o app avisa e nada muda. Abrir a ferramenta adianta a compilação do navio escolhido e, atrás dele, a dos outros.
- **Armadilha:** o mapa de alturas trata o convés como chão que não bloqueia. Nos castelos ele precisa bloquear a partir do convés do meio, senão não fazem sombra nele. E o teste `sd > 0.235` ("dentro da amurada") não serve: o costado do galeão é mais largo que isso. Usar o contorno calculado (`gSd`).

**ADR:** o [ADR-26](../adr/ADR-26-navio-como-peca-do-mapa.md) ganhou um complemento. O caminho é o mesmo (peça do mapa, casco no chão, mastreação à parte); mudam a altura por trecho e a nitidez por peça.

## Conferido na página

`npm run paginas` e abrir <http://127.0.0.1:5197/galeao-teste.html> (a primeira abertura leva de 10 a 20 segundos compilando). Passou pelo checklist da skill `objeto-novo`: de longe (40 px por casa) e de perto (150 e 240), dia, entardecer e luar, variações 11, 3, 5, 42 e 77 (as três pinturas), giros de 0°, 45° e 90°, 20, 22 e 24 casas, com e sem mastros, ao lado da escuna e dos objetos do app, sem erro da placa.

- **Só no app dá para conferir:** a luz de tochas entre os andares, os tokens recebendo a sombra do castelo (na página só os objetos recebem), a neve e o fps.
- **Bem de perto (240)** aparecem degraus finos em algumas quinas (losangos da pintura, anéis de ferro), como na escuna: 240 passa dos 128 pontos assados.

## Escolhas do dono (galeão)

Respondidas em 2026-12-23.

1. **Desenho:** aprovado.
2. **Tamanho:** 24 casas.
3. **Só um tamanho**, sem galeão pequeno: aprovado.
4. **Escadas e canhões** fixos, como parte do navio: aprovado.
5. **Com três ou quatro galeões na cena**, nitidez de perto um pouco menor em vez de limite menor: aprovado.

## Fases do galeão, depois da aprovação

1. **Feita (2026-12-23):** contrato e servidor. Tipo `galleon`, `SHIP_HULLS` por tipo, `shipHull` e `shipSizes`, `shipDeckHeight` com castelos, escadas e beque, contorno; testes de arquivo só com escunas, do galeão pequeno recusado e da moldura ao trocar de navio; complemento do ADR-26. O beque conta como casco (a 0,4): quem pousa ali não respinga.
2. **Feita (2026-12-23):** desenho no mapa. Gerar as formas (`navio-gerar.cjs`), casco em duas metades, caixa e nitidez por peça, alturas dos castelos na luz, token, objeto e tocha em cada andar; teto de memória. Fotos para o dono.
3. **Feita (2026-12-23):** ferramenta. Seletor *Navio* com o galeão, prévia, encaixe com 5 fileiras, textos nos três idiomas.
4. **Feita (2026-12-23):** medição na placa alvo (*Medidas no app*, acima). Nada precisou mudar; o limite de 4 fica.
