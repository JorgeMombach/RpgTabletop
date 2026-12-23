# Navio: a escuna

Item B-37 do [backlog](../backlog.md). Desenho **aprovado pelo dono em 2026-12-22**, com 14 casas (a primeira versão, de 8, ele achou pequena); o servidor (fase 1), o desenho no mapa (fase 2) a ferramenta *Navio* (fase 3) e a medição na placa alvo (fase 4) estão feitos. Página de teste: [navio-teste.html](navio-teste.html). O galeão fica para depois.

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
