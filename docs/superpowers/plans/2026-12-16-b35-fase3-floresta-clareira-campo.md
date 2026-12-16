# B-35 fase 3: floresta, clareira e campo, plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** na janela *Gerar cena*, o mestre escolhe também *Floresta*, *Clareira* e *Campo* (ar livre, sem água), vê a prévia e cria a cena pronta para lutar.

**Architecture:** o mesmo molde das fases 1 e 2: um arquivo por tipo ao lado de `dungeon.ts`, despachado por `generateScene`. Entra uma peça comum do ar livre (`outdoor.ts`) que a fase 4 (rio, costa, mar) também usa: **manchas de chão** por ruído no retrato (`ground`), **trilha/estrada** sinuosa de borda a borda, **pintura misturada** do terreno por ponto fino (só no `"full"`), **relevo suave** e **bosques** (árvores em grupos pelo colocador de sempre). Os três tipos são receitas finas por cima dela.

**Tech Stack:** TypeScript, Node (`node:test` + `tsx`), React + Mantine.

**Spec:** [docs/design/gerador.md](../../design/gerador.md) (Densidade, Os tipos, Régua de qualidade, Testes). Molde: [plano da fase 2](2026-12-16-b35-fase2-caverna-taverna.md).

## Global Constraints

- O dono commita: nunca `git commit`/`push`/PR. Cada tarefa termina com `git add` + `git commit -m "B-35: …"` **prontos para o dono** e para esperando o "segue".
- Branch `feat/ajustes-2.18`; não trocar de branch; mexer só nos arquivos desta fase.
- Textos, erros e comentários em português; chaves novas nos três idiomas (`pt-BR.ts`, `en.ts`, `es.ts`).
- Sem `any`, sem cast forçado, nomes com significado.
- **Determinismo:** nada de `Math.random`; distâncias **ao quadrado**, sem `Math.hypot`/`Math.sin`/`Math.cos`/`Math.atan2` no caminho que decide a planta (giro de objeto por sorteio direto em graus; se precisar de cosseno, tabela, como a taverna). Ruído só por `noise.ts`.
- **Pintura do chão e relevo só no `"full"`, com sorteio próprio** (`createRandom((seed ^ MIX) >>> 0)`), lendo o `ground` da planta. O retrato (`ground`) sai no `"preview"` também.
- **Masmorra, caverna e taverna não mudam:** as impressões digitais da masmorra (`DUNGEON_FINGERPRINTS`) continuam passando; a caverna e a taverna não ganham código novo (o que for comum vai para `outdoor.ts` sem mexer em `paintCaveGround`).
- Tetos (`GEN_CAPS`): paredes 420, objetos 560, pedaços de terreno 280, tochas 40. **Orçamento de objetos do ar livre:** começar em ≤ 450 no grande no máximo (a cena pesada do teste tem 300 de floresta com vento e fica em p95 17 ms); ajustar pela medição.
- Quebras de linha LF. `SceneGenDialog.tsx`/`ScenePreview.tsx` em 80 colunas: manter só nos trechos tocados.
- Pronto de cada tarefa: `npm run typecheck` e `npm test` passando; ao fim de cada tipo: linha do CHANGELOG, roteiro em `docs/testes/2.18.md`, *Notas* do B-35, foto na tela (skill `teste-visual`). Medição do grande no máximo dos três na Tarefa 5 (skill `desempenho`).

## Review Focus

1. **Cara de máquina** (régua 1): borda de mancha e de bosque por ruído, nunca reta; trilha curva; árvores em grupos com tamanho, giro e variação sorteados, nunca em fila.
2. **Lugar para lutar** (régua 3): a arena (8 × 8, 6 × 6 no pequeno) sem árvore, pinheiro, pedregulho ou qualquer objeto que `blocks`; num ar livre tudo é andável, então o risco é só a arena.
3. **Nada encavalado** (régua 2): árvore fora da trilha/estrada, longe da cerca e da fogueira; o pé de cada objeto (`PROP_DEFAULTS.foot` × tamanho) respeitado.
4. **Moldura cheia** (régua 5): terreno em todo ponto fino (soma ≥ 250), sem couro aparecendo.
5. **Prévia = cena criada sem a pintura**: o teste que já existe passa a rodar para os seis tipos.

## Escolhas que deixei com padrão (o dono pode trocar ao aprovar)

- **Luz à noite:** só a clareira tem luz (a fogueira, como o desenho). Floresta e campo ficam no escuro à noite como qualquer cena aberta; o mestre põe tocha se quiser. *Alternativa:* lanterna na carroça e na placa do campo.
- **Arena da floresta:** a floresta sempre abre uma pequena clareira irregular na trilha para caber a arena (sem ela a régua 3 não fecha). A *Clareira* é o tipo em que o vazio do meio é o assunto (grande e redondo, com fogueira).
- **Cerca do campo:** um trecho de 6–14 casas em linha ou em L, à beira da estrada, com uma abertura de 2 casas; nunca fecha um cercado (tudo continua se alcançando sem contar a cerca como passagem).
- **Relevo suave:** outeiros baixos (+1, encosta suave) por ruído, fora da arena, da trilha e de 1 casa em volta delas; nada de penhasco no ar livre seco.

---

## Mapa de arquivos

| Arquivo | Responsabilidade |
|---|---|
| `shared/src/sceneGen/outdoor.ts` (novo) | manchas de chão, trilha/estrada, pintura misturada do terreno, relevo suave, bosques |
| `shared/src/sceneGen/forest.ts` (novo) | receita da floresta |
| `shared/src/sceneGen/clearing.ts` (novo) | receita da clareira |
| `shared/src/sceneGen/field.ts` (novo) | receita do campo |
| `shared/src/sceneGen/{options,index}.ts` | tipos e níveis novos, despacho |
| `server/test/scene-gen.test.ts` | testes do ar livre (genéricos por tipo) e de cada tipo |
| `client/src/components/ScenePreview.tsx`, `SceneGenDialog.tsx` | copa das árvores na prévia; tipos e linhas novas |
| `client/src/i18n/{pt-BR,en,es}.ts` | rótulos dos tipos e das linhas |
| `CHANGELOG.md`, `docs/testes/2.18.md`, `docs/backlog.md` | documentação da fase |

---

### Tarefa 1: Peças do ar livre (`outdoor.ts`)

- [x] **Manchas:** `paintPatches(ground, noise, mix)`: cada casa vira `grass`, `grassDry` ou `dirt` por dois ruídos fractais (escala ~8 e ~5 casas), com cortes pela proporção pedida (`mix`: quanto de seca e de terra). Sai no retrato, barato.
- [x] **Trilha:** `carveTrail(random, noise, ground, { from, to, width, kind })`: liga dois pontos de borda por uma curva (linha base desviada pelo ruído a cada casa, sem voltar para trás), largura 2 (estrada do campo: 3), marcando `dirt` (floresta, clareira) ou `packedEarth` (estrada). Devolve as casas da trilha (`CellGrid`) para os outros não ocuparem.
- [x] **Arena:** `openArena(ground, blocked, side, near)`: escolhe o quadrado `side × side` mais perto de `near` (a trilha ou o meio) e o marca como livre de objeto; `GeneratedScene.arena` vem dele.
- [x] **Pintura misturada** (`"full"`): `paintOutdoorGround(ground, noises)` escreve os bytes do terreno por ponto fino, com faixa de mistura nas divisas (como `paintCaveGround`, mas sem paredes nem água), lendo os **mesmos ruídos** do retrato no ponto, para a borda bater com a prévia. Trilha com borda irregular (mais ruído, faixa curta).
- [x] **Relevo suave** (`"full"`): `raiseHills(noise, blocked)`: +1 com bit de encosta suave onde o ruído passa do corte, fora da arena e da trilha (com 1 casa de folga). Escrito direto nos bytes, como `raiseRock`.
- [x] **Bosques:** `plantGroves(random, placer, mask, { density, kinds })`: a máscara (ruído acima de um corte que sobe com o nível *Árvores*) diz onde há mata; dentro, árvores e pinheiros por tentativa com o colocador de sempre (`createPropPlacer`, pé real), tamanho 0,85–1,3, giro 0–359, `variant` sorteado; arbustos entre elas. Para quando bate o orçamento do tamanho.
- [x] **Prévia:** `tree` e `pine` desenhados como copa (círculo do tamanho do objeto, verde-escuro, pinheiro mais escuro); o resto continua ponto.
- [x] **Testes:** ruído de mancha repete pela semente; trilha liga as duas bordas e é contínua (4 vizinhos); `paintOutdoorGround` enche a moldura (≥ 250 em todo ponto); relevo nunca na arena nem na trilha.

### Tarefa 2: Floresta (`forest.ts`)

- [ ] Níveis *Árvores* e *Enfeites* (`KIND_LEVELS.forest = ["trees", "clutter"]`).
- [ ] Planta: manchas (muita grama, grama seca e terra em pedaços), 1 trilha (2 no grande) de borda a borda, uma clareira irregular na trilha que contém a arena, bosques no resto (densidade 0/1/2 por *Árvores*), relevo suave.
- [ ] Enfeites em grupos (`placeCluster`), por *Enfeites*: troncos e tocos perto das árvores, cogumelos junto dos troncos, capim alto e flores nas bordas da mata, pedras soltas.
- [ ] `frameStyle: "wood"`, `indoor: false`, sem paredes nem luz.
- [ ] Janela: tipo *Floresta* e rótulos nas 3 línguas.
- [ ] Testes: semente repete; arena livre de objeto que `blocks`; árvores fora da trilha e da arena, sem encavalar; *Árvores* 2 > 0 em árvores; dentro dos tetos nos 3 tamanhos; prévia = cena sem pintura.
- [ ] Tela: média e grande, níveis 0 e 2, semente 1234; foto para o dono.

### Tarefa 3: Clareira (`clearing.ts`)

- [ ] Níveis *Tamanho da clareira*, *Árvores*, *Enfeites*.
- [ ] Planta: centro redondo de borda por ruído (raio ~5 / 7 / 9 casas pelo nível, limitado pelo tamanho do mapa; sempre cabe a arena); mata fechada fora (máscara de bosque quase cheia, raleando perto da borda da clareira); 1–2 trilhas chegando de bordas diferentes até o centro; manchas de grama com terra batida em volta da fogueira.
- [ ] Fogueira: tocha `campfire` no centro da clareira, fora da arena (a arena encosta nela), com pedras em volta; *Enfeites*: troncos para sentar, sacos de dormir, pedras, flores e capim no centro e na borda.
- [ ] Testes: fogueira dentro da clareira e fora da arena; nenhuma árvore dentro do raio da clareira; trilhas ligam a borda ao centro; os mesmos do ar livre.
- [ ] Tela e foto.

### Tarefa 4: Campo (`field.ts`)

- [ ] Níveis *Árvores*, *Pedras*, *Enfeites*.
- [ ] Planta: grama aberta com manchas secas (pouca terra); estrada de terra batida (largura 3) de borda a borda; poucos grupos de árvores (2–4 / 4–7 / 6–10 bosquetes de 3–8 árvores, longe da estrada e da arena); pedregulhos e pedras em grupos por *Pedras*; relevo suave.
- [ ] Cerca: paredes `fence` (6–14 casas em linha ou L, com uma abertura de 2) à beira da estrada; `wallStyle: "fence"`; nada encosta nela.
- [ ] Enfeites: carroça (ou carroça tombada) na beira da estrada, placa num cruzamento ou na beira, capim alto e flores em manchas, arbustos.
- [ ] Testes: cerca aceita por `parseWall`, nunca cruza a estrada nem a arena; carroça e placa a ≤ 2 casas da estrada; os mesmos do ar livre.
- [ ] Tela e foto.

### Tarefa 5: Tela, medição e docs

- [ ] Os três tipos nos 3 tamanhos, níveis 0/1/2, semente 1234, no mapa (Full HD) e na prévia, com *Variar*.
- [ ] Medição do grande no máximo de cada um (parado, zoom, arraste; vento padrão), no notebook. Passou da régua: baixar o orçamento de objetos do grande e anotar.
- [ ] CHANGELOG (atualizar a linha do gerador: "Os outros tipos … vêm nas próximas etapas"), roteiro `docs/testes/2.18.md`, *Notas* do B-35 com números (objetos por tamanho, tempo da prévia e da completa).

## Fora desta fase

- Água (rio, costa, mar): fase 4, que reaproveita `outdoor.ts`.
- Pendências da fase 5: a janela gera duas vezes ao abrir; ressalva do `Math.hypot` (masmorra e taverna).
