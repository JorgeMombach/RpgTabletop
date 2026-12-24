import { PROP_KINDS, type MapProp, type PropKind } from "@rpg/shared";

/**
 * Objetos na placa de vídeo (docs/design/objetos.md): a conta pura, sem DOM nem WebGL (testada no servidor). A forma
 * de cada objeto é assada uma vez por tipo e semente, na resolução do momento, num atlas (`PropAtlas`); cada objeto na tela vira uma
 * linha de dados (`propRow`) que o desenho lê.
 */

/** Até onde o desenho vai a partir do centro, em casas (no tamanho 1), com a sombra: o tamanho da imagem guardada. */
export const PROP_EXTENT: Record<PropKind, number> = {
  tree: 1.65,
  bush: 0.75,
  boulder: 0.95,
  stones: 0.75,
  log: 1.45,
  stump: 0.85,
  rubble: 0.8,
  barrel: 0.6,
  crate: 0.75,
  crates: 1.1,
  planks: 1.0,
  table: 1.05,
  pillar: 0.85,
  statue: 1.55,
  bones: 0.75,
  altar: 1.0,
  tent: 1.45,
  cart: 1.4,
  well: 0.85,
  shelf: 1.0,
  bed: 1.05,
  sacks: 0.75,
  mushrooms: 0.55,
  flowers: 0.55,
  pine: 1.5,
  palm: 1.4,
  tallGrass: 0.8,
  // 2.18 (B-28), lote A
  rowboat: 1.25,
  sailboat: 1.7,
  wreckage: 1,
  skeleton: 0.9,
  sword: 0.62,
  axe: 0.6,
  spear: 0.95,
  shield: 0.45,
  arrows: 0.6,
  blood: 0.65,
  campfireOut: 0.45,
  cartTipped: 1.5,
  barrelBroken: 0.62,
  crateBroken: 0.62,
  fence: 1.1,
  signpost: 0.62,
  bedroll: 0.6,
  shackles: 0.7,
  cage: 0.65,
  coins: 0.5,
  pottery: 0.58,
  tapestry: 0.95,
  // 2.19 (B-49), mobília de taverna (docs/design/objetos-taverna-teste.html)
  counter: 1.05,
  bench: 1.15,
  stool: 0.62,
  longTable: 1.6,
  roundTable: 0.95,
  bottleShelf: 1.7,
  aleCask: 1.3,
  fireplace: 1.7,
  kitchenStove: 1.6,
  kitchenTable: 1.7,
  // a louça da mesa comprida vai de ponta a ponta, mais a subida até o tampo
  tableware: 1.6,
  // 2.20 (B-68), deserto (docs/design/objetos-deserto-teste.html)
  cactus: 1.25,
  dryBush: 0.85,
  carcass: 1.7,
  // 2.20 (B-68), fazenda (docs/design/objetos-fazenda-teste.html)
  wheat: 1.3,
  corn: 1.65,
  vegetables: 1.15,
  haystack: 1.1,
  hayBales: 1.05,
  trough: 1.05,
  scarecrow: 1.0,
  // 2.20 (B-68), portões da cidade (docs/design/objetos-portoes-teste.html)
  marketStall: 1.7,
  banner: 1.55,
  weaponRack: 1.35,
  ballista: 1.2,
  pillory: 1.05,
  // 2.20 (B-68), cidade (docs/design/objetos-cidade-teste.html)
  fountain: 1.7,
  clothesline: 1.6,
};

/**
 * Altura da sombra de cada tipo, em casas (no tamanho 1): a silhueta vai para longe do sol por essa altura (a mesma
 * conta da sombra das paredes). Os seis do teste aprovado e os 22 da página de catálogo.
 */
export const PROP_CAST: Record<PropKind, number> = {
  tree: 1.25,
  pine: 1.2,
  bush: 0.5,
  boulder: 0.45,
  barrel: 0.8,
  cart: 0.55,
  // os da página de catálogo aprovada (docs/design/objetos-catalogo-teste.html)
  stones: 0.15,
  log: 0.3,
  stump: 0.35,
  rubble: 0.1,
  crate: 0.7,
  crates: 1.1,
  planks: 0.25,
  table: 0.75,
  pillar: 1.7,
  statue: 1.9,
  bones: 0.05,
  altar: 0.55,
  tent: 1.0,
  well: 0.6,
  shelf: 1.6,
  bed: 0.6,
  sacks: 0.4,
  mushrooms: 0.2,
  flowers: 0.15,
  palm: 1.6,
  tallGrass: 0.4,
  // 2.18 (B-28), lote A (docs/design/objetos-2-18-teste.html); o sangue quase não sobe do chão
  rowboat: 0.35,
  sailboat: 1.3,
  wreckage: 0.25,
  skeleton: 0.08,
  sword: 0.06,
  axe: 0.07,
  spear: 0.05,
  shield: 0.12,
  arrows: 0.48,
  blood: 0.01,
  campfireOut: 0.12,
  cartTipped: 0.8,
  barrelBroken: 0.45,
  crateBroken: 0.66,
  fence: 0.8,
  signpost: 1.15,
  bedroll: 0.15,
  shackles: 0.08,
  cage: 0.85,
  coins: 0.1,
  pottery: 0.6,
  tapestry: 0.03,
  // 2.19 (B-49): a altura conta a louça e as garrafas em cima (sem elas a sombra do tampo fica com buracos)
  counter: 1.3,
  bench: 0.47,
  stool: 0.74,
  longTable: 1,
  roundTable: 0.98,
  bottleShelf: 1.75,
  aleCask: 0.75,
  fireplace: 1.9,
  kitchenStove: 1.9,
  kitchenTable: 1.6,
  tableware: 1.3,
  // 2.20 (B-68), deserto
  cactus: 1.7,
  dryBush: 0.45,
  carcass: 1.0,
  // 2.20 (B-68), fazenda
  wheat: 0.85,
  corn: 1.4,
  vegetables: 0.28,
  haystack: 1.35,
  hayBales: 0.9,
  trough: 0.5,
  scarecrow: 1.75,
  // 2.20 (B-68), portões da cidade
  marketStall: 1.4,
  banner: 2.6,
  weaponRack: 1.9,
  ballista: 0.85,
  pillory: 1.6,
  // 2.20 (B-68), cidade
  fountain: 1.85,
  clothesline: 1.6,
};

/**
 * Pontos por casa da forma guardada, da melhor resolução à menor (o detalhe fino é calculado na hora). A 96 só cabem
 * poucos objetos na tela (72 grandes e 100 pequenos), mas é ela que deixa nítidas as quinas, as letras e as barras
 * (B-28); com mais objetos a resolução cai para 48 e 24, como antes. A memória não muda (o mesmo atlas).
 */
export const PROP_TIERS: readonly number[] = [96, 48, 24];

/** Lugares do atlas por tamanho: pequeno para desenhos até 1 casa do centro, grande para o resto (até 1,7). */
export type PropSlotClass = "small" | "large";
const CLASS_EXTENT: Record<PropSlotClass, number> = { small: 1.0, large: 1.7 };

export const slotClassOf = (kind: PropKind): PropSlotClass => (PROP_EXTENT[kind] <= CLASS_EXTENT.small ? "small" : "large");

/** Quantas vezes o lugar da melhor resolução é maior (de lado) que o da menor. */
const TIER_SPAN = PROP_TIERS[0] / PROP_TIERS[PROP_TIERS.length - 1];
/**
 * Lado do lugar na melhor resolução, múltiplo de `TIER_SPAN` (B-46): o lugar de uma resolução é exatamente 1/4 do da
 * anterior (328, 164 e 82 px nos grandes), então uma forma antiga ocupa casas inteiras da grade fina e dá para saber
 * quais lugares novos a apagariam.
 */
const BASE_SIDE: Record<PropSlotClass, number> = {
  small: Math.ceil((CLASS_EXTENT.small * 2 * PROP_TIERS[0]) / TIER_SPAN) * TIER_SPAN,
  large: Math.ceil((CLASS_EXTENT.large * 2 * PROP_TIERS[0]) / TIER_SPAN) * TIER_SPAN,
};

/** Lado de um lugar na resolução `tier`, em px. */
export function propSlotSide(slotClass: PropSlotClass, tier: number): number {
  return BASE_SIDE[slotClass] / 2 ** tier;
}

/** Meia largura do lugar, em casas do objeto: a mesma em toda resolução (forma antiga e nova desenham juntas). */
export const SLOT_REACH: Record<PropSlotClass, number> = {
  small: BASE_SIDE.small / (2 * PROP_TIERS[0]),
  large: BASE_SIDE.large / (2 * PROP_TIERS[0]),
};

/** Folga para voltar à resolução melhor: só volta quando cabe com 1/4 sobrando (não fica trocando para lá e para cá). */
const TIER_UP_ROOM = 0.75;

/**
 * Quadros que a troca de resolução espera por lugar que não apague forma antiga ainda na tela; passou disso, assa
 * mesmo assim (nunca fica sem desenhar).
 */
const STALE_PATIENCE = 30;
/** Custo de apagar uma forma velha ainda na tela, e de uma que só a sombra usa (contra 1 das que ninguém usa). */
const LIVE_COST = 1000;
const SHADOW_COST = 10;
/** Casas finas por lado de camada, com folga (só numera as casas; 2048 / 48 = 43). */
const CELL_ROWS = 256;

export interface PropSlot {
  /** Camada do atlas (`TEXTURE_2D_ARRAY`). */
  layer: number;
  /** Canto do lugar, em px. */
  x: number;
  y: number;
  side: number;
}

interface SlotEntry {
  slot: PropSlot;
  slotClass: PropSlotClass;
  usedAt: number;
  /** Nas velhas: último quadro em que a sombra (a faixa em volta da tela) a usou. */
  shadowAt?: number;
}

/**
 * Atlas das formas: camadas de lugares pequenos e camadas de lugares grandes, do tamanho da resolução atual. A forma
 * de um objeto fica no lugar dela enquanto é usada; com o atlas cheio, sai a usada há mais quadros (nunca uma deste
 * quadro). Muitos objetos na tela: a resolução cai; poucos, volta. Na troca as formas da resolução anterior ficam
 * como "velhas" e seguem desenhadas até a nova ficar pronta (B-46: antes o atlas esvaziava e as árvores piscavam).
 */
export class PropAtlas {
  private tier = 0;
  private readonly entries = new Map<string, SlotEntry>();
  private free: Record<PropSlotClass, PropSlot[]> = { small: [], large: [] };
  /** Formas de resolução anterior ainda inteiras no atlas. */
  private readonly stale = new Map<string, SlotEntry>();
  /** Casa da grade fina (`cellOf`) → chave da forma velha que a ocupa. */
  private readonly staleCells = new Map<number, string>();
  private staleSince = 0;
  private staleUsedAt = 0;

  constructor(
    private readonly size: number,
    private readonly layers: { small: number; large: number },
  ) {
    this.reset();
  }

  /** Resolução atual (índice em `PROP_TIERS`). */
  get currentTier(): number {
    return this.tier;
  }

  /** Lado de um lugar, em px. */
  sideOf(slotClass: PropSlotClass, tier = this.tier): number {
    return propSlotSide(slotClass, tier);
  }

  private capacity(slotClass: PropSlotClass, tier: number): number {
    const perSide = Math.floor(this.size / this.sideOf(slotClass, tier));
    return this.layers[slotClass] * perSide * perSide;
  }

  private fits(onScreen: { small: number; large: number }, tier: number, room: number): boolean {
    return onScreen.small <= this.capacity("small", tier) * room && onScreen.large <= this.capacity("large", tier) * room;
  }

  /**
   * Resolução para `onScreen` objetos de cada tamanho, no quadro `frame`. Mudando, as formas atuais viram velhas (o
   * lugar novo é escolhido para não apagá-las enquanto aparecem). Velhas que ninguém pediu no quadro anterior saem.
   */
  tierFor(onScreen: { small: number; large: number }, frame: number): number {
    if (this.stale.size > 0 && this.staleUsedAt < frame - 1) this.dropStale();
    let tier = this.tier;
    while (tier < PROP_TIERS.length - 1 && !this.fits(onScreen, tier, 1)) tier++;
    while (tier > 0 && this.fits(onScreen, tier - 1, TIER_UP_ROOM)) tier--;
    if (tier !== this.tier) {
      for (const [key, entry] of this.entries) this.addStale(key, entry);
      this.tier = tier;
      this.entries.clear();
      this.refill();
      this.staleSince = frame;
      this.staleUsedAt = frame;
    }
    return tier;
  }

  /** Forma já assada na resolução atual: marca o uso no quadro e diz se existe. */
  touch(key: string, frame: number): boolean {
    const known = this.entries.get(key);
    if (known) known.usedAt = frame;
    return known !== undefined;
  }

  /**
   * Lugar para desenhar a forma: o da resolução atual ou, enquanto ela não fica pronta, o da anterior. `onScreen` =
   * pedida pelo desenho da tela, e só essa protege a velha: a sombra pede também a faixa em volta, e contando essas
   * não sobraria lugar novo que não apagasse alguma (o assar parava; a conta da folga é dos objetos da tela).
   */
  drawable(key: string, frame: number, onScreen = true): PropSlot | null {
    const known = this.entries.get(key);
    if (known) {
      known.usedAt = frame;
      return known.slot;
    }
    const old = this.stale.get(key);
    if (!old) return null;
    if (onScreen) old.usedAt = frame;
    else old.shadowAt = frame;
    this.staleUsedAt = frame;
    return old.slot;
  }

  /**
   * Lugar da forma (chave = `propSlotKey`); `fresh` = precisa assar (quem pede assa já e avisa com `baked`). Sem
   * lugar (cheio de formas deste quadro, ou só lugares que apagariam forma velha ainda na tela): null.
   */
  slotFor(key: string, slotClass: PropSlotClass, frame: number): { slot: PropSlot; fresh: boolean } | null {
    const known = this.entries.get(key);
    if (known) {
      known.usedAt = frame;
      return { slot: known.slot, fresh: false };
    }
    let slot = this.takeFree(key, slotClass, frame);
    if (slot === undefined) return null;
    if (!slot) {
      let oldestKey: string | null = null;
      let oldestAt = frame;
      for (const [entryKey, entry] of this.entries) {
        if (entry.slotClass === slotClass && entry.usedAt < oldestAt) {
          oldestKey = entryKey;
          oldestAt = entry.usedAt;
        }
      }
      const oldest = oldestKey === null ? undefined : this.entries.get(oldestKey);
      if (oldestKey === null || !oldest) return null;
      this.entries.delete(oldestKey);
      slot = oldest.slot;
    }
    this.entries.set(key, { slot, slotClass, usedAt: frame });
    return { slot, fresh: true };
  }

  /** A forma de `key` foi assada no lugar dela: as velhas que estavam ali (e a dela mesma) deixam de valer. */
  baked(key: string): void {
    const entry = this.entries.get(key);
    if (!entry) return;
    this.removeStale(key);
    for (const cell of this.cellsOf(entry.slot)) {
      const owner = this.staleCells.get(cell);
      if (owner !== undefined) this.removeStale(owner);
    }
  }

  /** Esquece tudo (contexto perdido). */
  reset(): void {
    this.entries.clear();
    this.dropStale();
    this.refill();
  }

  /** A chave tem forma velha (da resolução anterior) ainda inteira no atlas. */
  hasStale(key: string): boolean {
    return this.stale.has(key);
  }

  /** Há formas velhas no atlas (a troca de resolução ainda está acontecendo). */
  get settling(): boolean {
    return this.stale.size > 0;
  }

  /**
   * Primeiro lugar livre. Com formas velhas: o que não apaga nenhuma usada no último quadro (fora a da própria chave),
   * apagando o mínimo das outras; nenhum assim, `undefined` (espera). Sem lugar livre: null.
   */
  private takeFree(key: string, slotClass: PropSlotClass, frame: number): PropSlot | null | undefined {
    const list = this.free[slotClass];
    if (list.length === 0) return null;
    if (this.stale.size === 0) return list.shift() ?? null;
    const patient = frame - this.staleSince <= STALE_PATIENCE;
    let best = -1;
    let bestCost = Infinity;
    for (let index = 0; index < list.length && bestCost > 0; index++) {
      const cost = this.eraseCost(list[index], key, frame);
      if (cost < bestCost) {
        best = index;
        bestCost = cost;
      }
    }
    if (best < 0 || (patient && bestCost >= LIVE_COST)) return undefined;
    return list.splice(best, 1)[0] ?? null;
  }

  /** Quanto custa assar em `slot`: muito por forma velha de outra chave na tela no último quadro, menos pelas da sombra, pouco pelas outras. */
  private eraseCost(slot: PropSlot, key: string, frame: number): number {
    let cost = 0;
    const seen = new Set<string>();
    for (const cell of this.cellsOf(slot)) {
      const owner = this.staleCells.get(cell);
      if (owner === undefined || owner === key || seen.has(owner)) continue;
      seen.add(owner);
      const old = this.stale.get(owner);
      if (old && old.usedAt >= frame - 1) cost += LIVE_COST;
      else if (old?.shadowAt !== undefined && old.shadowAt >= frame - 1) cost += SHADOW_COST;
      else cost += 1;
    }
    return cost;
  }

  /** Casas da grade fina (lado do lugar da menor resolução) cobertas pelo lugar, como números. */
  private cellsOf(slot: PropSlot): number[] {
    const fine = this.fineSide(slot.layer);
    const cells: number[] = [];
    const span = slot.side / fine;
    const left = slot.x / fine;
    const top = slot.y / fine;
    for (let row = 0; row < span; row++) for (let col = 0; col < span; col++) cells.push((slot.layer * CELL_ROWS + top + row) * CELL_ROWS + left + col);
    return cells;
  }

  /** Lado da casa fina na camada (as camadas pequenas vêm antes das grandes). */
  private fineSide(layer: number): number {
    return this.sideOf(layer < this.layers.small ? "small" : "large", PROP_TIERS.length - 1);
  }

  private addStale(key: string, entry: SlotEntry) {
    this.stale.set(key, entry);
    for (const cell of this.cellsOf(entry.slot)) this.staleCells.set(cell, key);
  }

  private removeStale(key: string) {
    const entry = this.stale.get(key);
    if (!entry) return;
    this.stale.delete(key);
    for (const cell of this.cellsOf(entry.slot)) if (this.staleCells.get(cell) === key) this.staleCells.delete(cell);
  }

  private dropStale() {
    this.stale.clear();
    this.staleCells.clear();
  }

  /** Todos os lugares da resolução atual, livres. */
  private refill() {
    let layer = 0;
    for (const slotClass of ["small", "large"] as const) {
      const side = this.sideOf(slotClass);
      const perSide = Math.floor(this.size / side);
      const list: PropSlot[] = [];
      for (let index = 0; index < this.layers[slotClass]; index++, layer++) {
        for (let row = 0; row < perSide; row++) for (let col = 0; col < perSide; col++) list.push({ layer, x: col * side, y: row * side, side });
      }
      this.free[slotClass] = list;
    }
  }
}

/**
 * Objetos em pé, desenhados um pouco de lado (B-28): a subida na tela não gira com o objeto, então cada giro é uma forma
 * assada à parte (o giro entra na chave do atlas e no preparo).
 */
export const UPRIGHT_KINDS = [
  "sailboat",
  "signpost",
  "fence",
  "cage",
  "pottery",
  "coins",
  // 2.19 (B-49): toda a mobília de taverna
  "counter",
  "bench",
  "stool",
  "longTable",
  "roundTable",
  "bottleShelf",
  "aleCask",
  "fireplace",
  "kitchenStove",
  "kitchenTable",
  "tableware",
  // 2.20 (B-68): deserto (o arbusto seco é visto de cima, como o verde)
  "cactus",
  "carcass",
  // fazenda (a horta é baixa, vista de cima)
  "wheat",
  "corn",
  "haystack",
  "hayBales",
  "trough",
  "scarecrow",
  // portões da cidade
  "marketStall",
  "banner",
  "weaponRack",
  "ballista",
  "pillory",
  // cidade
  "fountain",
  "clothesline",
] as const satisfies readonly PropKind[];
export type UprightKind = (typeof UPRIGHT_KINDS)[number];
const UPRIGHT_SET: ReadonlySet<PropKind> = new Set<PropKind>(UPRIGHT_KINDS);
export function isUpright(kind: PropKind): kind is UprightKind {
  return UPRIGHT_SET.has(kind);
}
/** Quanto um ponto em pé sobe na tela por casa de altura (o LEAN das formas). */
export const LEAN = 0.5;

/** Giro em graus inteiros, de 0 a 359 (o que o atlas separa). */
function wholeDegrees(rotation: number): number {
  return ((Math.round(rotation) % 360) + 360) % 360;
}

/** Chave da forma no atlas: tipo e semente; nos em pé, também o giro (a resolução é a do atlas). */
export function propSlotKey(kind: PropKind, seed: number, rotation: number): string {
  return isUpright(kind) ? `${kind}|${seed}|${wholeDegrees(rotation)}` : `${kind}|${seed}`;
}

/**
 * Subida na tela, no espaço do objeto, por casa de altura: o desenho leva o objeto para o mapa girando por `rotation`
 * (propShader, `mat2(c, s, -s, c)`), então a subida da tela (0, -1) volta girada ao contrário. Parado: (0, -LEAN).
 */
export function leanVector(rotation: number): [number, number] {
  const angle = (wholeDegrees(rotation) * Math.PI) / 180;
  return [-Math.sin(angle) * LEAN, -Math.cos(angle) * LEAN];
}

/** Objeto sendo arrastado ou mexido pelas alças: o desenho acompanha antes de ir ao servidor. */
export interface PropDrag {
  col: number;
  row: number;
  size: number;
  /** Graus, como `MapProp.rotation`. */
  rotation: number;
}

export interface PropRowInput {
  prop: MapProp;
  /** Altura do chão no centro (casas), pelo relevo. */
  base: number;
  /** Copa com token embaixo: meio transparente e parada. */
  faded: boolean;
  /** Barco ou destroços na água: balança e faz espuma (B-28). */
  floating: boolean;
  drag: PropDrag | null;
}

/** Floats por objeto na linha de dados (3 vec4). */
export const PROP_ROW_FLOATS = 12;

/** 3 vec4 por objeto: [col, row, tamanho, giro em rad], [tipo, semente, base, transparente], [camada, x, y, lado]. */
export function propRow(input: PropRowInput, slot: PropSlot): Float32Array {
  const { prop, drag } = input;
  const place = drag ?? prop;
  const row = new Float32Array(PROP_ROW_FLOATS);
  row.set([place.col, place.row, place.size, (place.rotation * Math.PI) / 180], 0);
  row.set([PROP_KINDS.indexOf(prop.kind), prop.seed, input.base, input.faded ? 1 : input.floating ? 2 : 0], 4);
  row.set([slot.layer, slot.x, slot.y, slot.side], 8);
  return row;
}

/** Caixa do objeto no mapa, em casas: o desenho inteiro em qualquer giro (para descartar os de fora da tela). */
export function propBounds(prop: MapProp, drag: PropDrag | null): { left: number; top: number; right: number; bottom: number } {
  const place = drag ?? prop;
  const half = PROP_EXTENT[prop.kind] * place.size * Math.SQRT2;
  return { left: place.col - half, top: place.row - half, right: place.col + half, bottom: place.row + half };
}
