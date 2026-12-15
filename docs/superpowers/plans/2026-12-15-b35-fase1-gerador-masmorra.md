# B-35 fase 1: gerador de cena (base e masmorra), plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** o mestre clica em *Gerar cena* no Construir, escolhe *Masmorra*, tamanho e densidade, vê a prévia, *Variar*, e *Criar cena* cria e abre uma cena nova com a masmorra pronta.

**Architecture:** gerador puro e determinístico em `shared/src/sceneGen/` (`generateScene(options)`), que escreve terreno e piso pelas funções de pintura de sempre e devolve paredes, tochas e objetos sem id. A ação `scene:generate` refaz a geração no servidor pela semente e guarda como cena nova; a janela no client usa a mesma função para a prévia em Canvas 2D.

**Tech Stack:** TypeScript, Node (`node:test` + `tsx`), Express + Socket.IO, React + Mantine + Zustand.

**Spec:** [docs/design/gerador.md](../../design/gerador.md)

## Global Constraints

- O dono commita: nunca `git commit`/`push`/PR. Cada tarefa termina com os comandos `git add` + `git commit -m "B-35: …"` **prontos para o dono**, não executados.
- Textos de interface, erros do servidor e comentários em **português**; erro do servidor com `fail("…{n}…", { n })`, nunca crase; tradução em `client/src/i18n/serverText.ts`; chaves novas em `pt-BR.ts`, `en.ts`, `es.ts`.
- Sem `any` nem cast forçado. Nomes com significado (nada de `res`, `d`, `x` solto, `tmp`).
- Nada de `Math.random` no gerador. Mesma semente e mesmas opções = mesmo resultado, no Node e no navegador.
- Tamanhos: `small` 30 × 20, `medium` 45 × 30, `large` 60 × 40 casas.
- Teto da cena gerada: 70% de cada `LIMITS` (paredes 420, objetos 560, pedaços de terreno 280) e **no máximo 40 tochas**.
- Grid sempre quadrado na cena gerada; moldura no tamanho escolhido.
- Só o mestre gera (validado no servidor).
- Quebras de linha LF.
- Pronto da tarefa: `npm run typecheck` e `npm test` passando.

## Review Focus

1. **A prévia e a cena criada divergem** (o client gerou com outro tamanho, nível ou semente que o servidor): a cena aberta deve ser idêntica à prévia. Teste na Tarefa 4 (cena criada == `generateScene` das mesmas opções).
2. **Semente no limite** (0 e 2³¹−1) e níveis fora de 0–2, tipo ou tamanho desconhecido: o servidor recusa com mensagem, sem criar cena pela metade. Testes na Tarefa 4.
3. **Limite de 20 cenas atingido:** recusa "Limite de {n} cenas." como o `scene:add`. Teste na Tarefa 4.
4. **Gerar em combate:** a cena é criada mas não abre; o mestre vê o aviso (`scenes.inCombat`). Tarefa 5 (o client não chama `scene:switch` em combate).
5. **Paredes, objetos e tochas que o servidor recusaria se o mestre os pusesse à mão** (parede curta, objeto encostado em parede, arandela sem parede): tudo o que o gerador põe passa por `parseWall`, `parseProp` e pelas regras de tocha. Teste na Tarefa 3.

---

## Mapa de arquivos

| Arquivo | Responsabilidade |
|---|---|
| `shared/src/sceneGen/random.ts` (novo) | sorteio com semente |
| `shared/src/sceneGen/options.ts` (novo) | tipos, tamanhos, níveis, tetos, validação das opções |
| `shared/src/sceneGen/grid.ts` (novo) | grade de casas andáveis, contorno em paredes, alcance, área aberta |
| `shared/src/sceneGen/dungeon.ts` (novo) | receita da masmorra |
| `shared/src/sceneGen/index.ts` (novo) | `generateScene` e reexportações; exportado por `shared/src/index.ts` |
| `shared/src/events.ts` | ação `scene:generate` |
| `server/src/actions/scenes.ts` | handler |
| `server/test/scene-gen.test.ts` (novo) | testes do gerador e da ação |
| `client/src/components/SceneGenDialog.tsx` (novo) | janela |
| `client/src/components/ScenePreview.tsx` (novo) | prévia em Canvas 2D |
| `client/src/components/BuildPanel.tsx` | botão na barra do Construir |
| `client/src/palette/commandList.ts`, `runCommand.ts` | comando na busca Ctrl+K |
| `client/src/i18n/{pt-BR,en,es,serverText}.ts` | textos |
| `docs/adr/ADR-25-gerador-de-cena-deterministico.md` (novo) + `docs/adr/README.md` | decisão de estrutura |

---

### Tarefa 1: Sorteio, opções e grade

**Files:**
- Create: `shared/src/sceneGen/random.ts`, `shared/src/sceneGen/options.ts`, `shared/src/sceneGen/grid.ts`
- Test: `server/test/scene-gen.test.ts`

**Interfaces:**
- Produces:
  - `interface Random { next(): number /* [0,1) */; int(min: number, max: number): number /* inclusivo */; pick<T>(items: readonly T[]): T; chance(probability: number): boolean }`
  - `createRandom(seed: number): Random`: mulberry32 sobre `seed >>> 0`.
  - `SCENE_KINDS = ["dungeon"] as const` (as próximas fases acrescentam); `type SceneKind`.
  - `SCENE_SIZES = { small: { cols: 30, rows: 20 }, medium: { cols: 45, rows: 30 }, large: { cols: 60, rows: 40 } } as const`; `type SceneSize = keyof typeof SCENE_SIZES`.
  - `type Level = 0 | 1 | 2`; `KIND_LEVELS: Record<SceneKind, readonly LevelKey[]>` com `dungeon: ["rooms", "clutter"]`; `type LevelKey = "rooms" | "clutter"` (cresce nas próximas fases).
  - `interface SceneGenOptions { kind: SceneKind; size: SceneSize; levels: Level[]; seed: number }` (`levels` na ordem de `KIND_LEVELS[kind]`).
  - `SCENE_SEED_MAX = 2 ** 31 - 1`.
  - `GEN_CAPS = { walls: 420, props: 560, torches: 40, terrainChunks: 280 }` (calculado de `LIMITS` × 0,7, tochas fixas em 40).
  - `parseSceneGenOptions(raw: unknown): SceneGenOptions | string`: devolve as opções ou a mensagem de erro em pt-BR (`"Tipo de cena inválido."`, `"Tamanho de cena inválido."`, `"Densidade inválida."`, `"Semente inválida."`).
  - `class CellGrid { constructor(cols: number, rows: number); get(col, row): boolean; set(col, row, value: boolean): void; fillRect(col, row, width, height): void; count(): number }`: casas andáveis.
  - `reachableFrom(grid: CellGrid, start: GridPos): CellGrid` (4 vizinhos).
  - `largestOpenSquare(grid: CellGrid, blocked: CellGrid): number`: lado do maior quadrado andável sem casa bloqueada.
  - `outlineWalls(grid: CellGrid): { from: GridPos; to: GridPos }[]`: bordas entre casa andável e não andável, juntando as colineares seguidas em segmentos de até `LIMITS.wallLength`.

- [ ] **Passo 1: testes que falham** em `server/test/scene-gen.test.ts` (`describe("gerador de cena: base")`):
  - `createRandom(42)` repete a mesma sequência de 100 `next()` em duas instâncias; `createRandom(43)` difere; todo valor em [0, 1).
  - `parseSceneGenOptions({ kind: "dungeon", size: "small", levels: [1, 1], seed: 7 })` devolve as opções; com `kind: "taverna"`, `size: "huge"`, `levels: [3, 1]`, `levels: [1]`, `seed: -1`, `seed: 2 ** 31`, `seed: 1.5` devolve `string`.
  - `outlineWalls` de um retângulo 3 × 2 em (1, 1) devolve exatamente 4 segmentos: (1,1)→(4,1), (1,3)→(4,3), (1,1)→(1,3), (4,1)→(4,3) (qualquer sentido).
  - `reachableFrom` não atravessa casa vazia; `largestOpenSquare` de um 8 × 8 com uma casa bloqueada no meio é menor que 8.
- [ ] **Passo 2:** `npx tsx --test server/test/scene-gen.test.ts` falha (módulo não existe).
- [ ] **Passo 3:** implementar os três arquivos; reexportar em `shared/src/sceneGen/index.ts` e em `shared/src/index.ts`.
- [ ] **Passo 4:** o mesmo comando passa.
- [ ] **Passo 5:** comandos prontos para o dono:
  ```
  git add shared/src/sceneGen shared/src/index.ts server/test/scene-gen.test.ts
  git commit -m "B-35: base do gerador de cena (sorteio, opções e grade)"
  ```

### Tarefa 2: Masmorra (planta, piso, paredes e portas)

**Files:**
- Create: `shared/src/sceneGen/dungeon.ts`; Modify: `shared/src/sceneGen/index.ts`
- Test: `server/test/scene-gen.test.ts`

**Interfaces:**
- Consumes: Tarefa 1.
- Produces:
  - ```ts
    interface GeneratedScene {
      cols: number; rows: number;
      frameStyle: FrameStyle; wallStyle: WallStyle; indoor: boolean;
      terrain: TerrainChunks; floors: FloorChunks;
      walls: Omit<Wall, "id">[]; torches: Omit<MapTorch, "id">[]; props: Omit<MapProp, "id">[];
      /** Casas andáveis e a área aberta (para os testes e a prévia). */
      walkable: CellGrid; arena: { col: number; row: number; side: number };
    }
    ```
  - `generateScene(options: SceneGenOptions): GeneratedScene` (despacha por `kind`).
  - `generateDungeon(random: Random, cols: number, rows: number, levels: { rooms: Level; clutter: Level }): GeneratedScene`.

Receita (o que os testes não determinam):
- Margem de 2 casas na moldura. **Salão principal** primeiro: lado 10 a 12 (pequeno: 8), em lugar sorteado; ele é a `arena`. Depois salas de 4 a 9 de lado, sem encostar (folga de 2 casas), até a quantidade do nível: pequeno 4/6/8, médio 7/10/13, grande 10/14/18 (as que não couberem em 200 tentativas ficam de fora).
- Corredores de **2 casas** em L, ligando as salas por árvore geradora mínima sobre os centros, mais 1 ligação extra a cada 4 salas (laços).
- **Portas:** onde o corredor encontra a sala, uma parede com `door: { open: false }` atravessando a abertura (largura 2), no contorno da sala. O resto do contorno vem de `outlineWalls(walkable)`.
- **Terreno:** a moldura inteira com `paintTerrain` em retângulo, `dirtDark` força 1, e manchas de `stone` (pincel, raio 2 a 4, força 0,5) sorteadas: fora das paredes fica rocha escura, nunca o couro.
- **Piso:** `paintFloor` com `{ material: "flagstone", vertical: false, shape: { kind: "rect", … } }` em cada sala e corredor, passando `clip` = moldura.
- Se a planta não passar nas regras (tudo alcançável, arena ≥ 8, ou ≥ 6 no pequeno, tetos), tenta de novo com `createRandom(seed + tentativa)`, até 10 tentativas; o resultado continua determinístico.
- `frameStyle: "stone"`, `wallStyle: "stone"`, `indoor: true`.

- [ ] **Passo 1: testes que falham** (`describe("gerador de cena: masmorra")`), para cada tamanho × níveis [0,0], [1,1], [2,2] × sementes 1..5:
  - `JSON.stringify` de duas gerações iguais é igual; semente diferente muda as paredes.
  - Toda casa de `walkable` está em `reachableFrom(walkable, arena)` (a porta fica na borda entre a sala e o corredor, as duas casas andáveis, então não corta o caminho).
  - Toda porta fica numa borda com casa andável dos dois lados, e nenhuma parede sem porta fica entre duas casas andáveis.
  - `arena.side >= 8` (`>= 6` no pequeno).
  - Paredes ≤ 420; pedaços de terreno (`Object.keys(terrain).length`) ≤ 280; toda ponta de parede dentro de [0, cols] × [0, rows].
  - Toda casa do retângulo da moldura tem terreno (`terrainAt` no centro da casa soma > 0).
  - Toda casa andável tem piso (`floorAt` devolve `flagstone`).
  - Mais salas no nível 2 que no 0 (conta de portas maior), na mesma semente e tamanho.
- [ ] **Passo 2:** roda e falha.
- [ ] **Passo 3:** implementar `dungeon.ts` e o despacho em `generateScene`.
- [ ] **Passo 4:** passa.
- [ ] **Passo 5:** comandos para o dono (`git add shared/src/sceneGen server/test/scene-gen.test.ts`; `git commit -m "B-35: planta da masmorra (salas, corredores, piso, paredes e portas)"`).

### Tarefa 3: Masmorra (luz e enfeites)

**Files:** Modify `shared/src/sceneGen/dungeon.ts`; Test `server/test/scene-gen.test.ts`

**Interfaces:**
- Consumes: `snapSconce` (`shared/src/sconce.ts`), `sconceHasWall`, `propClearance`, `touchesWall` (`shared/src/wallClearance.ts`), `PROP_DEFAULTS`, `PROP_SEEDS`; no teste, `parseWall` (`server/src/actions/walls.ts`) e `parseProp` (`server/src/actions/props.ts`).

Receita:
- **Luz:** arandelas (`style: "sconce"`) postas por `snapSconce` a partir de um ponto 0,4 casa para dentro da parede, no meio de um trecho sem porta: 1 nas salas com área < 40, 2 até 80, 3 acima; corredores com mais de 10 casas ganham 1 a cada 10. Corta em 40, priorizando as salas.
- **Pilares** (`pillar`) em pares simétricos nas salas com os dois lados ≥ 8, a 2 casas das paredes, nunca na arena.
- **Enfeites** pelo nível `clutter` (0/1/2 → 0,5/1/2 objetos a cada 10 casas de sala): `bones`, `rubble`, `skeleton`, `pottery`, `coins`, `barrelBroken`, `crateBroken`, `blood` soltos; `shackles` e `tapestry` encostados na parede (no limite da folga); uma sala sorteada (não a arena) ganha `altar` ou `statue`; uma ganha `cage`. Tamanho × (0,85 a 1,15), rotação 0 a 359, semente `random.int(0, PROP_SEEDS - 1)`.
- Nenhum objeto: em casa não andável, a menos da folga de parede (`propClearance`), sobre a casa de uma porta ou a menos de `foot` de outro objeto. Objeto que bloqueia a visão (`PROP_DEFAULTS[kind].blocks`) nunca dentro da arena.
- Objetos ≤ 560.

- [ ] **Passo 1: testes que falham** (mesmo laço de tamanhos, níveis e sementes):
  - toda parede passa em `parseWall` sem lançar; todo objeto passa em `parseProp`.
  - toda tocha é `sconce` e `sconceHasWall({ x: col, y: row }, walls)`; `torches.length` entre 1 e 40; toda sala tem pelo menos uma tocha a menos de 1 casa do contorno dela.
  - nenhum objeto `touchesWall` com `propClearance`; nenhum par de objetos mais perto que a soma dos `foot × size`; nenhum objeto que bloqueia dentro de `arena`.
  - `props.length` ≤ 560; nível de enfeites 2 dá mais objetos que o 0.
- [ ] **Passo 2:** falha. **Passo 3:** implementar. **Passo 4:** passa.
- [ ] **Passo 5:** comandos para o dono (`git commit -m "B-35: luz e enfeites da masmorra"`).

### Tarefa 4: Ação `scene:generate`

**Files:**
- Modify: `shared/src/events.ts`, `server/src/actions/scenes.ts`, `client/src/i18n/serverText.ts`
- Create: `docs/adr/ADR-25-gerador-de-cena-deterministico.md`; Modify `docs/adr/README.md`
- Test: `server/test/scene-gen.test.ts`

**Interfaces:**
- Produces: `"scene:generate": SceneGenOptions & { name: string }` em `ActionPayloads` (comentário: "Mestre: cena nova gerada (docs/design/gerador.md); não troca para ela."). Devolve `[sceneId]`.

Handler: `requireGm`; limite de cenas como no `scene:add`; `sceneName(payload.name)`; `parseSceneGenOptions` (texto → `fail(texto)`); **valida tudo antes de mexer no estado**; `generateScene`; monta a cena a partir de `emptyScene(store)` com `map.frame = { cols, rows, style: frameStyle }`, `map.wallStyle`, `map.grid` ausente (quadrado), `map.image: null`, `terrain`, `floors`, ids `randomUUID()` em paredes, tochas e objetos, `weather.indoor = true` quando `indoor`. Não troca de cena.

- [ ] **Passo 1: testes que falham** (`describe("gerar cena")`, com `useServer`/`act` de `helpers.ts`):
  - mestre gera `{ kind: "dungeon", size: "medium", levels: [1, 1], seed: 99, name: "Cripta" }`: uma cena nova chamada "Cripta"; a atual não muda; `stored.walls` sem ids é igual a `generateScene(...).walls`; idem tochas, objetos, terreno e piso; `stored.map.frame` é `{ cols: 45, rows: 30, style: "stone" }`; `stored.weather.indoor === true`.
  - depois de `scene:switch` para ela, `battle.walls.length` é o gerado.
  - jogador (`client("10.41.0.1")`) é recusado.
  - `seed: 2 ** 31`, `levels: [3, 0]`, `kind: "x"`, sem nome: recusados com a mensagem de `parseSceneGenOptions`/`sceneName`, e nenhuma cena nova.
  - com 20 cenas: "Limite de 20 cenas."
  - `seed: 0` e `seed: 2 ** 31 - 1` funcionam.
- [ ] **Passo 2:** falha. **Passo 3:** implementar; traduções das 4 mensagens novas em `serverText.ts` (en, es). **Passo 4:** `npm test` inteiro passa (o `server-text.test.ts` confere as traduções).
- [ ] **Passo 5:** ADR-25 curto: contexto (gerar cena rápida e editável), decisão (gerador puro e determinístico no `shared/`, servidor refaz pela semente, sempre cena nova, garantia só dentro da mesma versão), consequências (prévia = cena; sem desfazer novo; receitas mudam livremente entre versões). Linha no índice.
- [ ] **Passo 6:** comandos para o dono (`git commit -m "B-35: ação de gerar cena e ADR-25"`).

### Tarefa 5: Janela *Gerar cena* com prévia

**Files:**
- Create: `client/src/components/SceneGenDialog.tsx`, `client/src/components/ScenePreview.tsx`
- Modify: `client/src/components/BuildPanel.tsx`, `client/src/palette/commandList.ts`, `client/src/palette/runCommand.ts`, `client/src/i18n/pt-BR.ts`, `en.ts`, `es.ts`

**Interfaces:**
- Consumes: `generateScene`, `SCENE_KINDS`, `SCENE_SIZES`, `KIND_LEVELS`, `SCENE_SEED_MAX`; `act`; `switchScene` (`client/src/commands.ts`); `toast`.
- Produces: `SceneGenDialog({ open, onClose }: { open: boolean; onClose: () => void })`; `ScenePreview({ scene }: { scene: GeneratedScene })`; um sinal global pequeno `useSceneGenOpen` (Zustand, como `useFrameOpen`) para a barra e a busca abrirem a mesma janela.

Comportamento:
- `Modal` do Mantine, título "Gerar cena". `Select` do tipo (só *Masmorra* por enquanto), `SegmentedControl` do tamanho (*Pequeno*, *Médio*, *Grande*), um `SegmentedControl` por linha de `KIND_LEVELS[kind]` (*Poucas/Normal/Muitas* para salas; *Pouco/Normal/Muito* para enfeites), `TextInput` do nome (padrão `sceneGen.defaultName` = "{kind} {n}", n = cenas + 1), botões *Variar* (`variant="default"`) e *Criar cena* (primário).
- Semente inicial e *Variar*: `Math.floor(Math.random() * (SCENE_SEED_MAX + 1))` (no client pode).
- Prévia: `useMemo` sobre as opções; `ScenePreview` desenha num `canvas` que cabe em 480 × 320 (proporção da cena): terreno escuro no fundo, piso em cinza-pedra, paredes em linhas claras, portas em bronze, tochas em pontos âmbar, objetos em pontos pequenos. Cores do guia visual.
- *Criar cena*: `act("scene:generate", { ...options, name })`; sucesso → fecha, e se não há combate ativo chama `switchScene` com a cena nova; em combate, `toast({ kind: "info", text: t("scenes.inCombat") })` e a cena fica na lista.
- Barra do Construir: `ActionIcon` com `IconWand` (Tabler), `Tooltip` com `TipTitle` ("Gerar cena" + "Cria uma cena nova pronta: masmorra, floresta, taverna…") e `aria-label`, depois do botão da moldura. Só o mestre vê o Construir, mas a ação é validada no servidor.
- Busca Ctrl+K: `{ id: "scene.generate", label: "sceneGen.title", group: "general", gm: true, covers: ["scene:generate"] }` e a execução em `runCommand.ts` abre a janela.
- Textos `sceneGen.*` nos três idiomas.

- [ ] **Passo 1:** `npm test` falha no `command-palette.test.ts` assim que o client chamar `scene:generate` sem comando (confirma que o teste cobre). Depois de pôr o comando, passa.
- [ ] **Passo 2:** `npm run typecheck` e `npm test` passam.
- [ ] **Passo 3: conferir na tela** (skill `teste-visual`): olhar antes se o servidor de dev na 3999 já está rodando (pode ser de outra sessão); abrir como mestre, gerar masmorra nos três tamanhos e nos níveis 0 e 2, *Variar*, criar, conferir que a cena aberta é igual à prévia e passa na régua de qualidade do desenho (interior fechado e iluminado, nada encavalado, moldura cheia, área para lutar). Fotos do mapa (`rpgDev.foto`) e da janela, na largura mínima de colunas. Limpar no fim as cenas e servidores que esta sessão criou.
- [ ] **Passo 4:** comandos para o dono (`git commit -m "B-35: janela Gerar cena com prévia"`).

### Tarefa 6: Medição e documentação da fase

**Files:** `CHANGELOG.md`, `docs/testes/2.18.md`, `docs/backlog.md` (*Notas* do B-35), `SPEC.md`, `README.md` (se a lista do que o app faz citar as ferramentas de construção)

- [ ] **Passo 1: medição** (skill `desempenho`): masmorra grande, níveis [2, 2], no teste do app, comparada com a cena pesada de referência; registrar em `docs/desempenho/2026-12-15-b35-masmorra.json`. Se passar da régua do notebook, baixar os tetos do grande e repetir.
- [ ] **Passo 2:** CHANGELOG `[Não lançado]` → *Adicionado*: "Gerar cena: no Construir, escolha o tipo (por enquanto, masmorra), o tamanho e a densidade, veja a prévia e crie uma cena nova pronta para jogar, editável como qualquer outra."
- [ ] **Passo 3:** roteiro em `docs/testes/2.18.md`: item *Gerar cena: masmorra* (abrir pela barra e pelo Ctrl+K, três tamanhos, *Variar*, criar fora e dentro de combate, jogador não vê, editar a cena gerada com as ferramentas de sempre, salvar e abrir o arquivo de sessão).
- [ ] **Passo 4:** SPEC: linha da funcionalidade com o link para o desenho e o ADR-25. *Notas* do B-35: o que foi feito, medição, o que falta (fases 2 a 5).
- [ ] **Passo 5:** comandos para o dono (`git commit -m "B-35: fase 1 documentada e medida"`).
