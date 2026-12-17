# B-35 fase 2: caverna e taverna, plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** na janela *Gerar cena*, o mestre escolhe também *Caverna* (salões de contorno orgânico, poças, fogueiras) e *Taverna* (salão com mesas, balcão e lareira, cômodos), vê a prévia de cada um e cria a cena pronta.

**Architecture:** o mesmo molde da masmorra (fase 1): um arquivo por tipo ao lado de `dungeon.ts`, despachado por `generateScene`. Entram três peças comuns que as fases 3 e 4 também usam: o **ruído com semente** (`noise.ts`), o **retrato do chão por casa** (`ground`, que a prévia pinta e a pintura cara do `"full"` lê) e a **colocação de objetos** tirada da masmorra (`placement.ts`). A taverna decide a planta por **lugares de mobília** e a tabela `TAVERN_FURNITURE` diz o que cada lugar vira hoje.

**Tech Stack:** TypeScript, Node (`node:test` + `tsx`), React + Mantine.

**Spec:** [docs/design/gerador.md](../../design/gerador.md) (Os tipos, Taverna: a mobília que falta, Régua de qualidade, Testes). Molde: [plano da fase 1](2026-12-15-b35-fase1-gerador-masmorra.md).

## Global Constraints

- O dono commita: nunca `git commit`/`push`/PR. Cada tarefa termina com `git add` + `git commit -m "B-35: …"` **prontos para o dono** e para esperando o "segue".
- Branch `feat/ajustes-2.18`; não trocar de branch; mexer só nos arquivos desta fase.
- Textos, erros e comentários em português; chaves novas nos três idiomas (`pt-BR.ts`, `en.ts`, `es.ts`).
- Sem `any`, sem cast forçado, nomes com significado.
- **Determinismo:** nada de `Math.random` no gerador. No código novo, comparar distâncias **ao quadrado** (sem `Math.hypot`, `Math.sin`, `Math.exp` etc. no caminho que decide a planta), para a prévia num Firefox/Safari bater com a cena do servidor. O ruído só usa `Math.imul`, soma, produto e `Math.floor`.
- **Pintura do chão só no `"full"`, com sorteio próprio** (`createRandom((seed ^ MIX) >>> 0)`), e lendo o `ground` da planta; a prévia nunca paga a pintura.
- Tetos da cena gerada (`GEN_CAPS`): paredes 420, objetos 560, pedaços de terreno 280, tochas 40.
- Quebras de linha LF. `SceneGenDialog.tsx`/`ScenePreview.tsx` estão em 80 colunas: manter só nos trechos tocados.
- Pronto de cada tarefa: `npm run typecheck` e `npm test` passando; ao fim de cada tipo (Tarefas 5 e 7): linha do CHANGELOG, roteiro em `docs/testes/2.18.md`, *Notas* do B-35, fotos na tela (skill `teste-visual`) e medição do grande no máximo (skill `desempenho`, só o cenário do tipo).

## Review Focus

1. **Prévia ≠ cena criada** na caverna e na taverna: o teste "a prévia é a cena criada sem a pintura do chão" passa a rodar para os três tipos.
2. **Paredes fracionadas da caverna** (pontas em centésimos, diagonais): fechadas (nenhum passo de casa andável para rocha sem cruzar parede), sem cortar casa andável ao meio, todas aceitas por `parseWall`, e dentro de 420 depois da simplificação.
3. **Conectividade com paredes diagonais:** o teste de alcance da fase 1 só entende parede de eixo; troca-se por cruzamento de segmentos, valendo para os três tipos.
4. **Lugares da taverna:** a planta sempre tem `counter`, `fireplace` e `seat`, e a troca de `TAVERN_FURNITURE` não mexe na planta nem nas sementes (teste com uma tabela falsa).
5. **Entradas e a borda da moldura:** a entrada pelo lado (masmorra, caverna) e o quintal da taverna chegam na moldura; o teste de "sem buraco na parede" ignora só as bordas na própria moldura, nunca uma borda interna. Escada da entrada sempre aceita por `parseStair` e fora da arena.

## Decisão do dono (2026-12-16): **(a), com quintal**

A taverna sem porta da frente fica estranha. Duas saídas eram possíveis; o dono escolheu a (a):

- **(a) Escolhida:** uma faixa de 2 casas de terra batida (`packedEarth`, andável) na frente da taverna, até a moldura, com a porta da frente dando para ela; o resto em volta é terra escura (não andável). Os testes de "parede sem buraco" passam a ignorar as bordas da própria moldura (vale para todos os tipos; a masmorra nunca chega nelas).
- **(b)** Sem porta para fora, como a masmorra: tudo cercado de terra escura.

---

## Mapa de arquivos

| Arquivo | Responsabilidade |
|---|---|
| `shared/src/sceneGen/noise.ts` (novo) | ruído de valor com semente e ruído fractal |
| `shared/src/sceneGen/ground.ts` (novo) | retrato do chão por casa (`GroundKind`, `GroundGrid`) e pintura dele em terreno e piso |
| `shared/src/sceneGen/placement.ts` (novo) | colocação de objetos e luzes sem encavalar (tirada de `dungeon.ts`) |
| `shared/src/sceneGen/contour.ts` (novo) | contorno sem escada (marching squares + simplificação) |
| `shared/src/sceneGen/entrance.ts` (novo) | entrada por cima (escada) ou pelo lado (corredor até a moldura) |
| `shared/src/sceneGen/cave.ts` (novo) | receita da caverna |
| `shared/src/sceneGen/tavern.ts` (novo) | planta e lugares da taverna |
| `shared/src/sceneGen/furniture.ts` (novo) | `TAVERN_FURNITURE`: o que cada lugar vira hoje |
| `shared/src/sceneGen/{options,scene,index,grid,dungeon}.ts`, `server/src/actions/scenes.ts` | tipos, níveis, `ground`, `stairs` e `places` na cena (o servidor dá ids às escadas), despacho, maior quadrado com posição |
| `server/test/scene-gen.test.ts` | testes (os da masmorra viram genéricos por tipo) |
| `client/src/components/ScenePreview.tsx`, `SceneGenDialog.tsx` | prévia pelo `ground`; tipos e linhas novas |
| `client/src/i18n/{pt-BR,en,es}.ts` | rótulos dos tipos e das linhas |
| `CHANGELOG.md`, `docs/testes/2.18.md`, `docs/backlog.md`, `docs/design/gerador.md` | documentação da fase (no desenho, só a linha do `ground` em *Como funciona por dentro*) |

---

### Tarefa 1: Ruído com semente

**Files:** Create `shared/src/sceneGen/noise.ts`; Modify `index.ts`; Test `server/test/scene-gen.test.ts`

**Interfaces (produz):**
- `createNoise(seed: number): (x: number, y: number) => number`: ruído de valor em grade inteira. Valor de cada ponto da grade por hash inteiro (`Math.imul` sobre `x`, `y` e a semente, `>>> 0`, dividido por 2³²); entre pontos, interpolação com a curva `t²(3 − 2t)` (só soma e produto). Resultado em [0, 1).
- `fractalNoise(noise, x, y, { octaves, scale }): number`: soma de oitavas (frequência ×2, amplitude ×0,5), normalizada para [0, 1].

- [ ] **Passo 1: testes que falham** (`describe("gerador de cena: ruído")`): duas instâncias de `createNoise(7)` dão os mesmos 500 valores numa grade de pontos fracionados; `createNoise(8)` difere; todo valor em [0, 1); nos pontos inteiros o valor é o do hash (contínuo: dois pontos a 0,001 de distância diferem menos de 0,01); `fractalNoise` em [0, 1].
- [ ] **Passo 2:** falha. **Passo 3:** implementar e reexportar. **Passo 4:** passa.
- [ ] **Passo 5:** `git add shared/src/sceneGen server/test/scene-gen.test.ts` · `git commit -m "B-35: ruído com semente do gerador"`

### Tarefa 2: Peças comuns (retrato do chão, colocação, testes genéricos)

Refatoração sem mudar a masmorra: mesma semente, mesmas paredes, luzes e objetos.

**Files:** Create `ground.ts`, `placement.ts`; Modify `scene.ts`, `dungeon.ts`, `grid.ts`, `index.ts`, `client/src/components/ScenePreview.tsx`; Test `scene-gen.test.ts`

**Interfaces (produz):**
- `GROUND_KINDS = ["void", "rock", "stone", "stoneLight", "flagstone", "plank", "carpet", "packedEarth", "waterShallow", "waterDeep", "sand", "grass", "grassDry", "dirt"] as const` e `class GroundGrid` (um `Uint8Array` por casa, `get/set/fillRect/count(kind)`). As fases 3 e 4 usam areia, grama, terra e água funda.
- `GeneratedScene.ground: GroundGrid` (sempre preenchido, também no `"preview"`; custa uma passada barata na planta). `walkable` continua (andável = `ground` andável e não bloqueado por parede).
- `paintGroundTerrain(ground, random, cols, rows, recipe)` e `paintGroundFloors(ground, …)`: a pintura cara do `"full"` sai do retrato (trechos seguidos de uma linha viram uma passada retangular; manchas por pincel só onde a receita pede borda macia, como as poças).
- `placement.ts`: `createPropPlacer(random, walls, walkable, arena)` com `fits(kind, col, row, size)` e `place(kind, col, row, rotation?)` (o que era o `fits`/`place` de `decorateDungeon`, com distâncias ao quadrado só por produto) e `roundToCent`. **Feito assim (2026-12-16):** `placeCluster` (objetos em grupo) e `lightCoverage` (casas sem luz a até 9 passos) entram na Tarefa 5, junto com o primeiro tipo que os usa.
- `largestOpenSquareAt(grid, blocked): { col, row, side }` em `grid.ts` (a caverna e a taverna acham a arena depois de pôr os objetos; o `largestOpenSquare` atual passa a chamá-lo).
- Masmorra: `ground` = `flagstone` no chão andável, `rock` no resto; `paintFlagstone` e `paintRock` passam a ler o retrato. Sorteio da pintura igual ao de hoje (as manchas de pedra não mudam de lugar).
- Prévia: pinta `ground` com uma cor por tipo de chão (`GROUND_COLORS`, cores do guia visual; água rasa e funda em dois azuis, grama em verde musgo), no lugar de "rocha × chão andável".

- [ ] **Passo 1: testes.** Antes de mexer, gravar no teste as paredes, tochas e objetos da masmorra nas sementes 1..3 (JSON) e conferir que continuam iguais depois. Reescrever os ajudantes do teste para tipo qualquer: `casesOf(kind)`, e `walkFrom` com **cruzamento de segmentos** (o passo entre os centros de duas casas vizinhas é barrado por parede sem porta que o cruze), no lugar de `sidesOf`, que só entende paredes de eixo. Novo: `ground` andável == `walkable` para a masmorra.
- [ ] **Passo 2:** os testes novos falham (sem `ground`). **Passo 3:** implementar. **Passo 4:** tudo passa, inclusive os da fase 1 sem afrouxar.
- [ ] **Passo 5:** conferir a prévia da masmorra na tela (igual à de antes, agora pelo `ground`).
- [ ] **Passo 6:** `git add shared/src/sceneGen server/test/scene-gen.test.ts client/src/components/ScenePreview.tsx` · `git commit -m "B-35: retrato do chão e colocação de objetos comuns aos tipos"`

### Tarefa 3: Entrada (masmorra, e a peça que a caverna e a taverna usam)

Pedido do dono (2026-12-16): toda cena fechada tem por onde entrar; na masmorra, a entrada é escolha, e pode ser por cima (escada), não só pelo lado.

**Files:** Create `shared/src/sceneGen/entrance.ts`; Modify `options.ts`, `scene.ts`, `dungeon.ts`, `server/src/actions/scenes.ts`, `SceneGenDialog.tsx`, `ScenePreview.tsx`, `i18n/{pt-BR,en,es}.ts`; Test `scene-gen.test.ts`

**Interfaces (produz):**
- `LevelKey` ganha `"entrance"`; `KIND_LEVELS.dungeon = ["rooms", "clutter", "entrance"]`. A linha *Entrada* usa os três valores como escolha, não como densidade: **0 = Nenhuma**, **1 = Por cima** (o padrão da janela, que começa todas as linhas no 1), **2 = Pelo lado**. Sementes antigas continuam dando a mesma planta com *Por cima* acrescentado (a garantia é só dentro da versão, ADR-25).
- `GeneratedScene.stairs: Omit<Stair, "id">[]` (vazio nos tipos sem escada); o `scene:generate` dá ids como nas paredes; a prévia desenha o caracol como um círculo com degraus em leque (e a escada de mão como linha com travessas).
- `entrance.ts`: `carveSideEntrance(regions…, frameSide)` (um corredor de 2 casas da sala mais perto de um lado da moldura até a borda, que fica aberta: o mapa "continua para fora") e `placeStairsUp(room, walls, props)` (escada **caracol** de pedra, `exit: "up"`, `width: 2`, num canto de uma sala que não é a arena, longe das portas; em sala sem lugar, a próxima). A caverna usa as duas com outro desenho (Tarefa 5).
- Testes: a regra de "parede sem buraco" passa a ignorar as bordas na própria moldura (a entrada pelo lado e o quintal da taverna chegam nela); `walkFrom` continua exigindo que tudo se alcance da arena.

Receita:
- **Por cima:** a escada sai do canto da sala escolhida, com folga das paredes (`parseStair` aceita) e sem objeto em cima (os enfeites respeitam o pé da escada como respeitam portas).
- **Pelo lado:** o corredor sai da sala mais perto da borda mais próxima, sem cortar outra sala; termina aberto na moldura, sem porta (ou com porta na boca da sala, como os outros corredores). Arandela no corredor como nos outros.
- **Nenhuma:** como hoje.

- [ ] **Passo 1: testes que falham:** *Por cima* tem uma escada `spiral`, `exit: "up"`, que passa em `parseStair`, fora da arena, sem objeto a menos do pé; *Pelo lado* tem ao menos uma casa andável na borda da moldura, alcançável da arena, e nenhuma escada; *Nenhuma* sem escada e sem chão na borda; mesma semente, mesma cena nos três; o `scene:generate` guarda a escada.
- [ ] **Passo 2:** falha. **Passo 3:** implementar (linha *Entrada* na janela; chaves `sceneGen.entrance`, `sceneGen.entranceNone`, `sceneGen.entranceAbove`, `sceneGen.entranceSide`). **Passo 4:** `npm run typecheck` e `npm test` passam.
- [ ] **Passo 5: na tela:** masmorra com as três entradas; foto da escada no mapa e da boca do corredor na moldura; medição rápida da masmorra grande no máximo com a escada (o passo da escada é novo na cena gerada).
- [ ] **Passo 6:** CHANGELOG (a linha cita a entrada por cima ou pelo lado), roteiro em `docs/testes/2.18.md`, *Notas*. `git add shared/src/sceneGen server client/src CHANGELOG.md docs` · `git commit -m "B-35: entrada da masmorra (escada por cima ou corredor pelo lado)"`

### Tarefa 4: Caverna, planta e paredes

**Files:** Create `contour.ts`, `cave.ts`; Modify `options.ts`, `index.ts`; Test `scene-gen.test.ts`

**Interfaces (produz):**
- `SCENE_KINDS = ["dungeon", "cave"]`; `LevelKey` ganha `"halls" | "water"`; `KIND_LEVELS.cave = ["halls", "water", "clutter", "entrance"]`. Entrada da caverna: *Por cima* = escada de mão (`ladder`, `exit: "up"`) num salão que não é a arena, como um buraco no teto; *Pelo lado* = a boca da caverna, uma passagem larga (3 a 4 casas) que sai na moldura; *Nenhuma*.
- `contourWalls(walkable: CellGrid, tolerance = 0.25): { from: GridPos; to: GridPos }[]`: contorno pelos centros das casas (marching squares sobre 0/1, o caso de sela resolvido sempre ligando o chão), juntando segmentos colineares e simplificando cada laço (Douglas–Peucker com tolerância 0,25 casa: menor que a distância de 0,35 do chanfro ao centro da casa, então nenhuma casa andável fica do lado errado). Pontas em centésimos. Resultado: diagonais e retas longas, sem escada.
- `generateCave(seed, size, cols, rows, levels, detail): GeneratedScene`.

Receita (o que os testes não determinam):
- **Salões:** o principal primeiro (raio que garante arena ≥ 8, ou ≥ 6 no pequeno), depois mais salões pelo nível *Salões* (pequeno 2/3/4, médio 3/5/7, grande 5/7/10), centros longe uns dos outros. Cada casa é chão se `1 − d²/r²` do salão mais próximo, somado a `(ruído − 0,5) × 0,6`, passa de 0: contorno torto, nunca círculo.
- **Passagens** de 2 a 3 casas entre salões, pela árvore mínima dos centros (como a masmorra) mais um laço a cada 4, com o traçado desviado pelo ruído (não em L).
- Limpeza: casas soltas de chão (sem 2 vizinhos de chão) viram rocha, buracos de rocha de 1 casa viram chão; fica só o pedaço ligado à arena (o resto vira rocha).
- **Retrato do chão:** `stone` e `stoneLight` por ruído em manchas; poças `waterShallow` pelo nível *Água* (0: nenhuma ou uma pequena; 1: poucas; 2: várias e maiores), onde o ruído de outra semente passa de um limiar, nunca tampando uma passagem inteira; fora do chão, `rock`.
- **Paredes:** `contourWalls(walkable)`, estilo `rock`; moldura `stone`; `indoor: true`. Se passar de 420 paredes, tenta de novo com a semente seguinte (até 10, como a masmorra).

- [ ] **Passo 1: testes que falham** (`describe("gerador de cena: caverna")`, tamanhos × níveis [0,0,0], [1,1,1], [2,2,2] × sementes 1..5):
  - mesma semente, mesma cena; semente diferente, paredes diferentes;
  - toda casa andável alcançável da arena (o `walkFrom` novo); arena ≥ 8 (≥ 6 no pequeno);
  - **fechada:** todo passo de casa andável para não andável (dentro da moldura) cruza uma parede; nenhum passo entre duas andáveis cruza parede;
  - **sem escada:** há paredes diagonais e nenhuma parede tem comprimento < 0,1; todas passam em `parseWall`;
  - paredes ≤ 420, pedaços de terreno ≤ 280, pontas dentro da moldura;
  - nível *Água* 2 tem mais casas `waterShallow` que o 0 (mesma semente e tamanho); nível *Salões* 2 tem mais chão que o 0;
  - entrada: *Por cima* com uma `ladder` em `parseStair`; *Pelo lado* com chão andável na borda, alcançável; *Nenhuma* sem os dois.
- [ ] **Passo 2:** falha. **Passo 3:** implementar. **Passo 4:** passa.
- [ ] **Passo 5:** `git commit -m "B-35: planta da caverna (salões, passagens, poças e contorno sem escada)"`

### Tarefa 5a: Água de caverna (pedido do dono, 2026-12-16)

A água de hoje (rio e lago, `water` e `waterDark`) é clara demais para caverna e sempre tem barranco de terra. **Sem terreno novo** (opção 2, escolhida pelo dono): os 12 terrenos enchem as 3 texturas RGBA de pesos, e um 13º pediria uma 4ª textura em todo o chão. Em vez disso:

- **Margem pelo chão em volta**, como já faz o mar: lago e rio cercados de pedra, pedra clara ou relevo alto ganham margem de pedra (curta, baixa, cinza); na grama, terra e areia a margem de terra fica como era. Campo `rock` em `waterField` (`shared/src/water.ts`: terra de pedra até 1,5 casa da beira, borrada em 0,5 casa; zero no mar), levado no 4º canal da textura `river` pelo Worker e lido por `rockBankAt` no assado da margem (largura, altura e cor).
- **Água escura em cena fechada** (`weather.indoor`): só a superfície do lago e do rio (absorção forte, tom quase preto, cáustica e brilho de sol cortados); o mar não muda. `WaterPass.setIndoor`, `GroundRenderer.setIndoorWater`, efeito no `GroundLayer`.
- Mapas antigos mudam só onde lago encosta em pedra ou há água em cena fechada.
- Conferência: `rpgDev.cena("agua-caverna")` (lago em pedra com paredes e lago na grama, fogueira e tochas de vara), fotos de dia e cena fechada antes e depois. **Aprovado pelo dono (2026-12-16).** As poças da caverna (`water`) já ficam escuras e com margem de pedra sem mudar o gerador.

### Tarefa 5: Caverna, chão, luz, enfeites e janela

**Files:** Modify `cave.ts`, `scene.ts` (`relief`), `server/src/actions/scenes.ts`, `ScenePreview.tsx`, `SceneGenDialog.tsx`, `i18n/{pt-BR,en,es}.ts`; Test `scene-gen.test.ts`; Docs CHANGELOG, `docs/testes/2.18.md`, *Notas* do B-35

Receita:
- **Pintura do chão (`"full"`):** moldura toda em `dirtDark`; `stone`/`stoneLight` do retrato por passadas retangulares por linha, com algumas manchas por pincel nas divisas para a borda não ficar em degrau; poças com `water` por pincel (borda macia). Sorteio próprio.
- **Relevo em volta (pedido do dono, 2026-12-16):** hoje a caverna parece uma masmorra de parede torta, com chão liso do lado de fora. Fora das paredes vira **rocha que sobe**: relevo de escarpa (`relief.ts`, `paintRelief`, o mesmo do pincel *Relevo*) com nível pela distância à parede (+1 logo atrás dela, +2 e +3 mais longe, com o ruído entortando as faixas), para a parede de rocha ficar como o pé do paredão e o resto do mapa como a montanha em que a caverna foi cavada. O primeiro degrau fica embaixo da linha da parede (a borda da escarpa some sob ela); pilares de rocha soltos dentro de um salão ganham relevo também. Na boca (*Pelo lado*), as duas paredes da entrada seguem como encosta. `GeneratedScene` ganha `relief` (só no `"full"`, como o terreno); o servidor grava como o relevo pintado. Antes de seguir com o resto: foto de perto da parede com o relevo para o dono aprovar (se não casar bem, testar borda suave ou nível menor). Medir junto (o relevo tem custo de desenho).
- **Prévia:** o chão recortado pelo contorno (a quina cortada não aparece mais fora da parede), e a rocha de fora num tom que sugira o relevo.
- **Luz:** uma fogueira (`campfire`) na arena e outra num salão sorteado (nível *Salões* ≥ 1); depois tochas fincadas (`stick`) postas sempre na casa andável mais longe de qualquer luz (distância em passos, que respeita as paredes), até `lightCoverage` não achar casa a mais de 9 passos ou chegar a 40.
- **Enfeites** em grupos (`placeCluster`), pelo nível *Enfeites*: pedregulhos (`boulder`, fora da arena), `stones`, `mushrooms` (grupos de 3 a 6, perto da água e das paredes), `bones`, `skeleton`, `rubble`, `campfireOut`; tamanho, rotação e semente variando.
- Janela: *Caverna* no `Select`, linhas *Salões* (Poucos/Normal/Muitos), *Água* (Pouca/Normal/Muita), *Enfeites*, *Entrada* (a mesma linha da masmorra). Chaves novas: `sceneGen.kindCave`, `sceneGen.halls`, `sceneGen.water`, `sceneGen.fewMasc`, `sceneGen.manyMasc`, `sceneGen.fewFemOne`, `sceneGen.manyFemOne` (en/es com as concordâncias de cada língua).

- [ ] **Passo 1: testes que falham:** tochas, objetos e paredes passam em `parseMapTorch`/`parseProp`/`parseWall`; 1 a 40 tochas, ao menos uma `campfire`; toda casa andável a ≤ 9 casas de uma luz; objetos sem encavalar, fora de parede e sem bloqueio na arena; ≤ 560 objetos; *Enfeites* 2 > 0; toda casa da moldura tem terreno; relevo: nível 0 em todo ponto do lado do chão, ≥ 1 em todo ponto do lado da rocha a mais de meia casa da parede, e passa em `validReliefByte`; a prévia é a cena criada sem a pintura do chão nem o relevo (agora para masmorra e caverna).
- [ ] **Passo 2:** falha. **Passo 3:** implementar. **Passo 4:** `npm run typecheck` e `npm test` passam.
- [ ] **Passo 5: na tela** (skill `teste-visual`; ver antes se o dev na 3999 já roda): caverna nos três tamanhos, níveis 0 e 2, *Variar*; foto da janela e do mapa; conferir a régua (sem escada nas paredes, pedra em manchas, poças com borda macia, relevo subindo atrás das paredes, nada encavalado, iluminada, moldura cheia). Limpar as cenas criadas.
- [ ] **Passo 6: medição** (skill `desempenho`): caverna grande no máximo (`seed: 1234`), parado, zoom e arraste; registrar em `docs/desempenho/2026-12-16-b35-caverna.json`. Fora da régua: baixar o teto de tochas ou de paredes da caverna e medir de novo.
- [ ] **Passo 7: documentação:** a linha *Gerar cena* do CHANGELOG cita a caverna e tira ela de "vêm nas próximas etapas"; item *Gerar cena: caverna* em `docs/testes/2.18.md`; *Notas* do B-35.
- [ ] **Passo 8:** `git add shared/src/sceneGen server/test/scene-gen.test.ts client/src CHANGELOG.md docs` · `git commit -m "B-35: caverna (chão, luz, enfeites e janela)"`

### Tarefa 6: Taverna, planta e lugares de mobília

**Files:** Create `tavern.ts`, `furniture.ts`; Modify `options.ts`, `scene.ts`, `index.ts`; Test `scene-gen.test.ts`

**Interfaces (produz):**
- `SCENE_KINDS` ganha `"tavern"`; `LevelKey` ganha `"chambers" | "furniture" | "mess"`; `KIND_LEVELS.tavern = ["chambers", "furniture", "mess"]`.
- `TAVERN_ROLES = ["table", "seat", "counter", "fireplace", "shelf", "bed", "barrel", "storage", "stove"] as const`; `interface TavernPlace { role: TavernRole; col: number; row: number; rotation: number; length?: number }` (`length` só no balcão, em casas).
- `GeneratedScene.places?: TavernPlace[]` (só na geração; o servidor não guarda, nada muda no arquivo de sessão).
- `planTavern(random, size, cols, rows, levels): { plan; places }` e `furnishTavern(places, furniture, …)`, com `generateTavern(seed, size, cols, rows, levels, detail, furniture = TAVERN_FURNITURE)`: a tabela entra por parâmetro para o teste provar que trocá-la não mexe na planta.

Receita da planta:
- **Prédio** retangular com folga da moldura e o **quintal** de 2 casas de terra batida (`packedEarth`, andável) na frente, até a moldura; a **porta da frente** (2 casas) liga o salão ao quintal. **Salão** ocupando de 55% a 70% do prédio, sempre com o quadrado da arena (8 × 8, ou 6 × 6 no pequeno) livre de mesa; os **cômodos** numa faixa de um ou dois lados do salão, cortados em retângulos (nível *Cômodos*: 0 = cozinha; 1 = cozinha, depósito e 1 a 2 quartos; 2 = cozinha, depósito e 3 a 5 quartos, conforme o tamanho). Paredes de madeira (`wood`), portas de 1 casa entre cômodos e salão; cozinha com porta para o salão atrás do balcão.
- **Lugares:** `counter` (faixa de 3 a 6 casas paralela a uma parede do salão, com `shelf` atrás), `fireplace` (no meio de uma parede do salão sem porta, longe do balcão), `table` em grupos soltos fora da arena (quantidade pelo nível *Mobília*, nunca em grade: posição com desvio e rotação sorteados), `seat` de 2 a 4 em volta de cada mesa, `bed` nos quartos, `storage`/`barrel` no depósito, `stove` e `table` na cozinha.
- **Retrato do chão:** `plank` no prédio, `carpet` em alguns retângulos (quartos e um ou dois no salão, nunca na arena), terra escura fora; `walkable` = prédio + quintal.

- [ ] **Passo 1: testes que falham** (`describe("gerador de cena: taverna")`, mesmo laço):
  - mesma semente, mesma cena; conectada pelas portas (`walkFrom`); arena ≥ 8 (≥ 6 no pequeno) sem objeto que bloqueia;
  - sempre ao menos um `counter`, um `fireplace` e quatro `seat`; todo `seat` a menos de 1,5 casa de uma `table`; nível *Cômodos* 2 tem mais portas que o 0;
  - paredes fechadas (bordas na moldura à parte), ≤ 420, em `parseWall`; há uma porta entre o salão e o quintal, e o quintal toca a moldura; toda porta com chão andável dos dois lados;
  - **trocar a tabela não mexe na planta:** `generateTavern` com uma `TAVERN_FURNITURE` falsa (tudo vira `crate`) dá as mesmas paredes, o mesmo `ground` e os mesmos `places`.
- [ ] **Passo 2:** falha. **Passo 3:** implementar. **Passo 4:** passa.
- [ ] **Passo 5:** `git commit -m "B-35: planta da taverna com lugares de mobília"`

### Tarefa 7: Taverna, mobília de hoje, luz, bagunça e janela

**Files:** Modify `furniture.ts`, `tavern.ts`, `SceneGenDialog.tsx`, `i18n/{pt-BR,en,es}.ts`; Test `scene-gen.test.ts`; Docs CHANGELOG, `docs/testes/2.18.md`, *Notas* do B-35, `docs/design/gerador.md`

**`TAVERN_FURNITURE` hoje** (cada papel vira uma lista de peças com deslocamento, tamanho e giro relativos ao lugar):

| Papel | Hoje | Quando o item dos móveis chegar |
|---|---|---|
| `table` | `table` | igual |
| `seat` | `barrel` a 0,5 do tamanho | banco ou cadeira |
| `counter` | fileira de `crate` ao longo do comprimento + `shelf` atrás | balcão |
| `fireplace` | tocha `brazier` encostada na parede + `stones` em volta | lareira |
| `shelf` | `shelf` encostada | igual |
| `bed` | `bed` encostada | igual |
| `barrel` / `storage` | `barrel`, `crates`, `sacks` em grupo | igual |
| `stove` | tocha `brazier` + `pottery` | fogão, se houver |

- **Luz:** a lareira; velas (`candles`) em parte das mesas; candelabro (`candelabra`) nos cantos do salão grande; lamparina (`oilLamp`) em cada cômodo; até `lightCoverage` cobrir tudo a ≤ 9 casas ou chegar a 40 (as mesas sem vela ficam para o fim do teto).
- **Bagunça** pelo nível: 0 = quase nada; 1 = `pottery`, `coins`, um `barrelBroken`; 2 = restos de briga (`barrelBroken`, `crateBroken`, `blood`, `sword`/`axe` caídos), mais perto da arena.
- **Pintura do chão (`"full"`):** piso `plank` e `carpet` do retrato; fora, `dirtDark` (e `packedEarth` no quintal, se (a)). Sorteio próprio.
- Janela: *Taverna* no `Select`, linhas *Cômodos* (Poucos/Normal/Muitos), *Mobília* (Pouca/Normal/Muita), *Bagunça* (Pouca/Normal/Muita). Chaves `sceneGen.kindTavern`, `sceneGen.chambers`, `sceneGen.furniture`, `sceneGen.mess`.

- [ ] **Passo 1: testes que falham:** tudo passa em `parseWall`/`parseProp`/`parseMapTorch`; 1 a 40 luzes, uma `brazier` a menos de 1 casa de um lugar `fireplace`; toda casa andável a ≤ 9 de uma luz; objetos sem encavalar nem em cima de porta ou parede; nenhum que bloqueia na arena; *Bagunça* 2 > 0 e *Mobília* 2 > 0 em objetos; ≤ 560; toda casa da moldura com terreno; a prévia é a cena criada sem a pintura (os três tipos).
- [ ] **Passo 2:** falha. **Passo 3:** implementar. **Passo 4:** `npm run typecheck` e `npm test` passam.
- [ ] **Passo 5: na tela:** taverna nos três tamanhos, níveis 0 e 2, *Variar*; fotos; régua (mesas soltas e não em grade, balcão e lareira lendo como tais com o que existe, chão de tábuas com tapetes, iluminada, lugar para lutar). Limpar as cenas criadas.
- [ ] **Passo 6: medição:** taverna grande no máximo (`seed: 1234`), em `docs/desempenho/2026-12-16-b35-taverna.json`; ajustar teto de velas se passar da régua.
- [ ] **Passo 7: documentação:** CHANGELOG (a linha cita caverna e taverna; "vêm nas próximas etapas" fica com floresta, clareira, campo, rio, costa e mar); item *Gerar cena: taverna* no roteiro; *Notas* do B-35 (o que foi feito, medições, a troca de tabela pendente do item dos móveis); no desenho, a linha do `ground` em *Como funciona por dentro*.
- [ ] **Passo 8:** `git add shared/src/sceneGen server/test/scene-gen.test.ts client/src CHANGELOG.md docs` · `git commit -m "B-35: taverna (mobília de hoje, luz, bagunça e janela)"`

---

## Fora desta fase

- Floresta, clareira, campo (fase 3) e rio, costa, mar (fase 4): usam `noise.ts`, `ground.ts` e `placement.ts` daqui.
- Os dois pendentes da fase 1 (gerar duas vezes ao abrir a janela; `Math.hypot` na masmorra) ficam para a fase 5, como anotado. O código novo já não usa `Math.hypot`.
- Os móveis novos (banco, balcão, lareira): item do dono; quando chegar, troca-se só `TAVERN_FURNITURE`.
