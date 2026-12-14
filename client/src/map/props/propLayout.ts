import { PROP_KINDS, type MapProp, type PropKind } from "@rpg/shared";

/**
 * Objetos na placa de vídeo (docs/design/objetos.md): a conta pura, sem DOM nem WebGL (testada no servidor). A forma
 * de cada objeto é assada uma vez por tipo, semente e resolução num atlas (`PropAtlas`); cada objeto na tela vira uma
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

/** Folga para voltar à resolução melhor: só volta quando cabe com 1/4 sobrando (não fica trocando para lá e para cá). */
const TIER_UP_ROOM = 0.75;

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
}

/**
 * Atlas das formas: camadas de lugares pequenos e camadas de lugares grandes, do tamanho da resolução atual. A forma
 * de um objeto fica no lugar dela enquanto é usada; com o atlas cheio, sai a usada há mais quadros (nunca uma deste
 * quadro). Muitos objetos na tela: a resolução cai (e tudo é assado de novo); poucos, volta.
 */
export class PropAtlas {
  private tier = 0;
  private readonly entries = new Map<string, SlotEntry>();
  private free: Record<PropSlotClass, PropSlot[]> = { small: [], large: [] };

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
    return Math.ceil(CLASS_EXTENT[slotClass] * 2 * PROP_TIERS[tier]);
  }

  private capacity(slotClass: PropSlotClass, tier: number): number {
    const perSide = Math.floor(this.size / this.sideOf(slotClass, tier));
    return this.layers[slotClass] * perSide * perSide;
  }

  private fits(onScreen: { small: number; large: number }, tier: number, room: number): boolean {
    return onScreen.small <= this.capacity("small", tier) * room && onScreen.large <= this.capacity("large", tier) * room;
  }

  /** Resolução para `onScreen` objetos de cada tamanho; mudando, o atlas esvazia (tudo é assado de novo). */
  tierFor(onScreen: { small: number; large: number }): number {
    let tier = this.tier;
    while (tier < PROP_TIERS.length - 1 && !this.fits(onScreen, tier, 1)) tier++;
    while (tier > 0 && this.fits(onScreen, tier - 1, TIER_UP_ROOM)) tier--;
    if (tier !== this.tier) {
      this.tier = tier;
      this.reset();
    }
    return tier;
  }

  /** Lugar da forma (chave = tipo|semente|resolução); `fresh` = precisa assar. Sem lugar: null. */
  slotFor(key: string, slotClass: PropSlotClass, frame: number): { slot: PropSlot; fresh: boolean } | null {
    const known = this.entries.get(key);
    if (known) {
      known.usedAt = frame;
      return { slot: known.slot, fresh: false };
    }
    let slot = this.free[slotClass].shift();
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

  /** Devolve o lugar de uma chave (pedido mas não assado neste quadro): o próximo pedido começa fresco. */
  forget(key: string): void {
    const entry = this.entries.get(key);
    if (!entry) return;
    this.entries.delete(key);
    this.free[entry.slotClass].unshift(entry.slot);
  }

  /** Esquece tudo (troca de resolução, contexto perdido). */
  reset(): void {
    this.entries.clear();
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
export const UPRIGHT_KINDS = ["sailboat", "signpost", "fence", "cage", "pottery", "coins"] as const satisfies readonly PropKind[];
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

/** Chave da forma no atlas: tipo, semente e tamanho; nos em pé, também o giro. */
export function propSlotKey(kind: PropKind, seed: number, tier: number, rotation: number): string {
  return isUpright(kind) ? `${kind}|${seed}|${tier}|${wholeDegrees(rotation)}` : `${kind}|${seed}|${tier}`;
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
