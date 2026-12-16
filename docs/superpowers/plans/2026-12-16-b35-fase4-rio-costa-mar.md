# B-35 fase 4: campo com rio, costa e mar, plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** na janela *Gerar cena*, o mestre escolhe também *Campo com rio*, *Costa* e *Mar* (ar livre com água), vê a prévia e cria a cena pronta para lutar.

**Architecture:** o mesmo molde das fases 1–3: um arquivo por tipo, despachado por `generateScene`, por cima das peças do ar livre (`outdoor.ts`: manchas, trilha, pintura misturada, outeiros, bosques, enfeites). Entra uma peça comum de **água** (`waterGen.ts`): uma **faixa de água** com meio fundo e margem rasa (o rio, a partir de uma `Trail`), uma **linha de costa** por ruído (terra × mar, com faixa de areia) e **manchas redondas tortas** (ilhas). A pintura do ar livre aprende a pôr água, água funda, mar e areia com a mesma mistura macia. A cena gerada passa a trazer **pontes** e **correntezas** (o servidor guarda com ids), e o **píer** é piso de tábuas sobre a água, como no app (B-25).

**Tech Stack:** TypeScript, Node (`node:test` + `tsx`), React + Mantine.

**Spec:** [docs/design/gerador.md](../../design/gerador.md) (Os tipos, Régua de qualidade, *Chão andável*). Água: [agua.md](../../design/agua.md), [mar.md](../../design/mar.md), [pontes.md](../../design/pontes.md). Molde: [plano da fase 3](2026-12-16-b35-fase3-floresta-clareira-campo.md).

## Global Constraints

- O dono commita: nunca `git commit`/`push`/PR. Cada tarefa termina com `git add` + `git commit -m "B-35: …"` **prontos para o dono** e para esperando o "segue".
- Branch `feat/ajustes-2.18`; não trocar de branch; mexer só nos arquivos desta fase.
- Textos, erros e comentários em português; chaves novas nos três idiomas.
- Sem `any`, sem cast forçado, nomes com significado.
- **Determinismo:** nada de `Math.random`; distâncias ao quadrado ou `Math.sqrt` (exata em todo motor); sem `Math.hypot`/`sin`/`cos`/`atan2` no que decide a planta (giro pela `compassDegrees` de `outdoor.ts`). Ruído só por `noise.ts`.
- **Pintura do chão, piso e relevo só no `"full"`, com sorteio próprio**; retrato (`ground`), pontes e correntezas saem também no `"preview"` (a prévia desenha a ponte).
- **Os seis tipos que existem não mudam:** impressões da masmorra (`DUNGEON_FINGERPRINTS`) passam; a floresta, a clareira e o campo saem idênticos (impressão SHA-1 antes e depois, como na fase 3, se `paintOutdoorGround` for tocada).
- Tetos (`GEN_CAPS`): paredes 420, objetos 560, pedaços de terreno 280, tochas 40; orçamento do ar livre `OUTDOOR_PROP_BUDGET` = 450. Limites da correnteza: 60 linhas por cena, 200 pontos por linha (`LIMITS`).
- *Chão andável* (desenho): areia, água rasa, ponte e píer contam; água funda e mar não.
- Quebras de linha LF. `SceneGenDialog.tsx`/`ScenePreview.tsx` em 80 colunas só nos trechos tocados.
- Pronto de cada tarefa: `npm run typecheck` e `npm test` passando; ao fim de cada tipo: CHANGELOG, roteiro `docs/testes/2.18.md`, *Notas* do B-35, foto na tela (skill `teste-visual`; esperar ~14 s pelo atlas antes da foto). Medição do grande no máximo dos três na Tarefa 5 (skill `desempenho`, incluindo o `firstWater`: o Worker da água com muita água).

## Review Focus

1. **Água que parece água** (régua 1): margem por ruído, nunca reta; rio com meio fundo só quando é largo; costa com faixa de areia de largura variável; ilha redonda torta, nunca círculo.
2. **Lugar para lutar e alcance** (régua 3): a arena sempre em chão seco; tudo o que é andável se alcança da arena **contando a ponte** (rio) e o píer; no *Mar*, só a ilha principal precisa (as ilhotas não se alcançam, decisão do dono).
3. **Nada encavalado** (régua 2): árvore nunca na água nem na areia molhada; nada em cima da ponte nem do píer; barco **na água** (ou encostado na areia, no caso do barco a remo), nunca na grama.
4. **Moldura cheia** (régua 5): terreno em todo ponto fino (soma ≥ 250); o mar chega até a moldura sem borda que some antes dela.
5. **Prévia = cena criada sem a pintura**: o teste passa a rodar nos nove tipos.

## Escolhas que deixei com padrão (o dono pode trocar ao aprovar)

- **Rio:** atravessa pelo **lado curto** (entra em cima e sai embaixo, serpenteando), dividindo o mapa em duas margens largas; a estrada do campo cruza o rio por uma ponte perto do meio. Largura 3 / 5 / 8 casas pelo nível *Largura do rio*; água funda no meio só a partir de 5. Ponte de **tábuas**, e de **pedra** no rio largo. *Alternativa:* rio pelo lado comprido.
- **Rio sem vau:** a ponte é o único jeito de cruzar no rio médio e largo; no estreito (só água rasa) dá para atravessar a pé também.
- **Costa:** o mar ocupa um lado comprido (sorteado), 25% / 35% / 45% da cena pelo nível *Mar*. Terra de clima temperado: árvores e pinheiros, **sem palmeira**. *Rochas* faz trechos de costa de pedra (terreno de pedra e um degrau de relevo, onde o mar arrebenta) e pedregulhos na água e na areia. Píer de tábuas (2 de largura, 4–8 de comprimento) saindo da areia, com barco a remo ao lado; barco a vela no mar no médio e no grande. *Alternativa:* palmeiras na areia (costa tropical).
- **Mar:** ilha principal perto do meio, com a arena; areia em volta, grama com **palmeiras** e arbustos no miolo, outeiro suave no meio fora da arena. *Ilhas* = quantas ilhotas (0–1 / 1–3 / 3–5, de areia com uma palmeira ou duas). *Rochas* = recifes (pedregulhos em grupo no mar, longe da ilha). *Barcos e destroços* = barcos a remo encostados na ilha, barcos a vela ao largo, destroços na água e na areia. Sem luz em nenhum dos três (como floresta e campo).
- **Mar na moldura:** o mar é pintado até a moldura. Se na tela ele "sumir aos poucos" antes dela (a borda aberta do mar segue só 2 casas além da pintura), pinto também 2 casas além da moldura, que ela esconde.

---

## Mapa de arquivos

| Arquivo | Responsabilidade |
|---|---|
| `shared/src/sceneGen/waterGen.ts` (novo) | faixa de rio (raso/fundo), linha de costa, manchas de ilha, linha de correnteza, ponte de margem a margem, píer |
| `shared/src/sceneGen/outdoor.ts` | pintura com água, água funda, mar e areia (sem mudar os três tipos que já existem) |
| `shared/src/sceneGen/ground.ts`, `scene.ts` | chão `sea` (não andável); `GeneratedScene.bridges`, `currents`, `floors` do píer |
| `shared/src/sceneGen/placement.ts` | colocar objeto na água (barcos, pedras do rio, recifes) pela mesma régua de pé |
| `shared/src/sceneGen/river.ts`, `coast.ts`, `sea.ts` (novos) | as três receitas |
| `shared/src/sceneGen/{options,index}.ts` | tipos e níveis novos, despacho |
| `server/src/actions/scenes.ts` | `scene:generate` guarda pontes e correntezas (com ids) |
| `server/test/scene-gen.test.ts` | testes da água e de cada tipo |
| `client/src/components/ScenePreview.tsx`, `SceneGenDialog.tsx` | cor do mar, água funda, ponte e barcos na prévia; tipos e linhas novas |
| `client/src/i18n/{pt-BR,en,es}.ts` | rótulos |
| `CHANGELOG.md`, `docs/testes/2.18.md`, `docs/backlog.md`, `docs/design/gerador.md` | documentação |

---

### Tarefa 1: Peças da água

- [x] **Chão e cena:** `GroundKind` ganha `sea` (não andável, como `waterDeep`); `GeneratedScene` ganha `bridges` e `currents` (vazios nos seis tipos de hoje); `scene:generate` guarda os dois com ids e passa por `parseBridge`/validação de correnteza que o app já usa (teste: cena gerada com ponte e correnteza aceita, ids novos).
- [x] **Rio:** `riverBand(trail, halfWidth, deepHalfWidth)`: a partir de uma `Trail` (linha do meio por `trailLine`), quanto de água rasa e funda há num ponto, com borda torta pelo ruído; o retrato marca `waterShallow`/`waterDeep` pelo centro da casa. A correnteza é a mesma linha do meio, em centésimos, esticada 2 casas para fora da moldura nas duas pontas e afinada para ≤ 200 pontos.
- [x] **Costa:** `coastLine(noise, side, share)`: a distância da beira até a moldura em cada ponto do lado escolhido, torta pelo ruído; mar além dela, areia numa faixa de 2–4 casas (largura também pelo ruído), terra depois. Trechos de costa de pedra por outro ruído (pedra em vez de areia).
- [x] **Ilhas:** `islandCover(center, radius, noise)`: mancha redonda torta (raio ± 25% pelo ruído no ângulo, sem `atan2`: pelo ruído no ponto da borda), com faixa de areia por dentro.
- [x] **Pintura:** `paintOutdoorGround` recebe, opcional, a água do plano (rio, costa, ilhas); onde há água ela vence as manchas com mistura macia (como a trilha), e o mar sai como `sea`. Sem água, o resultado é **idêntico** ao de hoje (impressão SHA-1 da floresta, clareira e campo).
- [x] **Ponte:** `bridgeAcross(ground, along, near)`: a partir de um ponto do rio, a ponte perpendicular à correnteza (direção por `compassDegrees`), com as pontas 1 casa dentro da terra seca de cada lado; largura 2. As casas da ponte contam como andáveis e ficam livres de objeto.
- [x] **Píer:** piso de tábuas (`paintFloor`, como a taverna) num retângulo saindo da areia para o mar; no retrato, `plank`; andável; livre de objeto.
- [x] **Objeto na água:** o colocador (`createPropPlacer`) recebe a grade onde pode pôr; para barcos e pedras do rio, a grade da água (rasa, funda ou mar, conforme o objeto), com o mesmo pé.
- [x] **Prévia:** mar (azul), água funda (azul mais escuro que a rasa), ponte (retângulo de madeira ou pedra girado), barcos como casco marrom; o resto como hoje.
- [x] **Testes:** faixa do rio contínua de borda a borda e funda só no meio; costa: mar encosta na moldura do lado escolhido e nunca no oposto; ilha contém o centro e cabe no mapa; pintura com água enche a moldura; sem água, igual à de antes; ponte com as duas pontas em terra seca e o meio sobre a água.

### Tarefa 2: Campo com rio (`river.ts`)

- [ ] Níveis *Largura do rio*, *Árvores*, *Enfeites* (`KIND_LEVELS.river = ["riverWidth", "trees", "clutter"]`).
- [ ] Planta: manchas do campo (`FIELD_MIX`); rio pelo lado curto com correnteza; estrada de terra batida pelo lado comprido cruzando o rio pela ponte (a estrada para na margem e recomeça do outro lado); arena na margem maior, perto da estrada, em chão seco; bosques **ao longo das margens** (mais densos perto da água) e alguns soltos; outeiros fora da água, da estrada e de 2 casas da margem.
- [ ] Enfeites em grupos: capim alto e flores na margem, pedras e pedregulhos na água rasa (fazem a esteira da correnteza), tronco caído na margem, barco a remo encostado (médio e grande), carroça na estrada.
- [ ] Janela: tipo *Campo com rio*, linha *Largura do rio* (*Estreito/Normal/Largo*) nas 3 línguas.
- [ ] Teste da ação (vindo da Tarefa 1, que ainda não tinha tipo com água): `scene:generate` do rio guarda ponte e correnteza iguais à prévia, com ids novos.
- [ ] Testes: semente repete; prévia = cena sem pintura; tudo andável se alcança da arena (com a ponte); no médio e no largo, sem a ponte não se cruza (prova de que o fundo barra); árvore nunca na água; nada na ponte; uma correnteza, dentro dos limites; os três níveis mudam o que devem; dentro dos tetos.
- [ ] Tela: média e grande, níveis 0 e 2, semente 1234; foto para o dono.

### Tarefa 3: Costa (`coast.ts`)

- [ ] Níveis *Mar*, *Rochas*, *Enfeites* (`KIND_LEVELS.coast = ["seaShare", "rocks", "clutter"]`).
- [ ] Planta: linha de costa num lado comprido; areia, depois grama com manchas; trilha de terra batida descendo da borda de terra até a praia; arena na areia ou na grama junto dela; trechos de costa de pedra com um degrau de relevo (penhasco baixo) por *Rochas*; bosques só na terra, longe da areia.
- [ ] Píer de tábuas saindo da praia (fora da costa de pedra e da arena), com barco a remo ao lado; barco a vela no mar (médio e grande).
- [ ] Enfeites: destroços e caixotes na areia, pedregulhos no mar e na areia por *Rochas*, capim alto na divisa areia/grama, barco a remo virado na areia.
- [ ] Janela e rótulos (*Costa*, *Mar* com *Pouco/Normal/Muito*, *Rochas*).
- [ ] Testes: semente; prévia; mar encosta na moldura do lado sorteado; areia entre mar e grama em todo trecho sem pedra; píer encosta na areia e termina no mar; barcos na água (o a remo do píer, a ≤ 1 casa dela); árvore nunca na areia nem na água; tudo andável se alcança da arena; níveis.
- [ ] Tela e foto.

### Tarefa 4: Mar (`sea.ts`)

- [ ] Níveis *Ilhas*, *Rochas*, *Barcos e destroços* (`KIND_LEVELS.sea = ["islands", "rocks", "boats"]`).
- [ ] Planta: tudo mar; ilha principal perto do meio, grande o bastante para a arena com folga (raio pelo tamanho); areia em volta, grama no miolo com palmeiras e arbustos; outeiro suave fora da arena; ilhotas pelo nível, sem encostar na principal; recifes em grupos no mar.
- [ ] Barcos a remo encostados na ilha principal, barcos a vela ao largo, destroços na água e na areia, pelo nível.
- [ ] Janela e rótulos (*Mar*, *Ilhas*, *Barcos e destroços*).
- [ ] Testes: semente; prévia; arena na ilha principal e toda a ilha se alcança dela; ilhotas fora da principal; nada de terra encostando na moldura (é mar até a borda); barcos na água; palmeira só na grama; níveis.
- [ ] Tela e foto.

### Tarefa 5: Tela, medição e docs

- [ ] Os três tipos nos 3 tamanhos, níveis 0/1/2, semente 1234, no mapa (Full HD) e na prévia, com *Variar*; dia e noite (o brilho da lua no mar).
- [ ] Medição do grande no máximo de cada um (parado, zoom com 16 ms entre passos, arraste, `firstWater`), no notebook. Passou da régua: baixar o orçamento ou a água e anotar.
- [ ] CHANGELOG (a linha do gerador com os nove tipos), roteiro `docs/testes/2.18.md`, *Notas* do B-35 com números; `docs/design/gerador.md` com o que mudou (pontes e correntezas na cena gerada, `sea` no retrato).

## Fora desta fase

- Fase 5 (medição e fechamento): a janela gera duas vezes ao abrir; ressalva do `Math.hypot` (masmorra e taverna); objetos que aparecem aos poucos ao abrir a cena (atlas); a cerca que às vezes não sai no campo grande.
- Navio no *Mar*: quando o B-37 existir.
