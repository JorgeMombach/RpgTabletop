import { randomUUID } from "node:crypto";
import {
  cellsAroundPoint,
  cellsAroundPointIn,
  geometryOf,
  groupRange,
  inRows,
  isRevealed,
  pointInArea,
  type Area,
  type GridKind,
  type ClientState,
  type Combatant,
  type CombatantView,
  type CombatState,
  type Drawing,
  type EffectState,
  type FogState,
  type GridPos,
  type HostInfo,
  type ItemSecret,
  type JournalEntry,
  type LogEntry,
  type MapConfig,
  type MapEffect,
  type MapChest,
  type MapProp,
  type MapTorch,
  type SceneMarker,
  type Storey,
  type Stair,
  type StairView,
  type StoreyInfo,
  type Wall,
  type WorldEntry,
  type WorldLabel,
  type WorldMap,
  type WorldPin,
  type WorldPlace,
  isWorldPicture,
} from "@rpg/shared";
import { kitSummary } from "./actions/kits";
import { toPublic, type ServerPlayer, type Store } from "./store";
import { disguiseSecretDoors } from "./secretDoors";
import { currentSight } from "./sight";
import { fillMessage } from "./validate";
import { turnClockView } from "./turnClock";
import { openZoneAlerts, zoneView } from "./zones";
import { entryStorey, homeOf, isWatched, storeyById, stairBack, storeyOf, storeyToAlign, weatherAt } from "./storey";

/** Está no mapa, mas em outro andar que não este (B-88). */
const isElsewhere = (storey: Storey, { pos, storeyId }: Combatant) => pos !== null && storeyId !== storey.id;

/**
 * O combatente para quem vê este andar: quem está em outro chega sem posição, só com o andar dele, para nenhuma tela o
 * desenhar no lugar errado. No mesmo andar (ou fora do mapa), o andar não vai.
 */
function seenFrom(storey: Storey, { storeyId, ...combatant }: Combatant): Combatant {
  return isElsewhere(storey, { ...combatant, storeyId }) ? { ...combatant, pos: null, storeyId } : combatant;
}

/** Ficha pessoal (magias, recursos, ataques, inventário, moedas, rolagens salvas): só o dono e o mestre veem (SPEC E6). */
function withoutSheet<T extends Combatant | CombatantView>({ spells: _s, resources: _r, attacks: _a, inventory: _i, coins: _c, rolls: _o, ...rest }: T) {
  return rest;
}

/**
 * Mob/NPC para jogadores: sem vida (nem a temporária), CA, atributos e a ficha (a mesa descobre jogando).
 * Caído vai: todos veem o mob no chão.
 */
function hideHp({
  hp,
  hpMax: _hpMax,
  tempHp: _tempHp,
  ac: _ac,
  abilities: _abilities,
  gmNotes: _n,
  phases: _p,
  walked: _w,
  ...rest
}: Combatant): CombatantView {
  const view: CombatantView = withoutSheet(rest);
  if (hp <= 0) view.down = true;
  return view;
}

/**
 * Regra *Esconder a iniciativa dos inimigos* (B-98): mobs e NPCs na ordem vão sem o número e sem o d20. O sinal do grupo
 * é o id do primeiro que o jogador recebe: o de quem ele não vê entregaria que há mais alguém.
 */
function withoutInitiative(store: Store, foes: CombatantView[]): CombatantView[] {
  const { allies, battle } = store.game;
  const { order } = battle.combat;
  const everyone = new Map([...allies, ...battle.mobs, ...battle.npcs].map((one) => [one.id, one]));
  const received = new Set(foes.map(({ id }) => id));
  return foes.map((foe) => {
    if (foe.initiative === null) return foe;
    const index = order.indexOf(foe.id);
    const [start, end] = index < 0 ? [0, 0] : groupRange(order, index, (id) => everyone.get(id));
    return { ...foe, initiative: null, initRoll: null, initHidden: order.slice(start, end).find((id) => received.has(id)) ?? foe.id };
  });
}

/** Item não identificado (B-100): o jogador recebe só a aparência, sem sinal de que há algo escondido. */
function withoutSecret<T extends { secret?: ItemSecret }>({ secret: _secret, ...seen }: T): Omit<T, "secret"> {
  return seen;
}

/** Aliado para um jogador: as notas do mestre nunca vão (nem para o dono); a ficha, só para o dono. */
function allyFor(player: ServerPlayer, storey: Storey, c: Combatant): Combatant {
  const sent = seenFrom(storey, c);
  if (player.role === "gm") return sent;
  const { gmNotes: _n, ...rest } = sent;
  if (c.ownerId !== player.id) return withoutSheet(rest);
  return rest.inventory ? { ...rest, inventory: rest.inventory.map(withoutSecret) } : rest;
}

/**
 * Combate com os avisos de efeito no chão (B-27) de cada papel: o mestre recebe todos; o jogador, só os dos próprios
 * aliados (aviso de mob entregaria onde ele está e quem toma dano). Aviso de quem saiu da batalha não vai.
 */
function combatFor(store: Store, player: ServerPlayer): CombatState {
  const { combat } = store.game.battle;
  if (!combat.hazards) return combat;
  const { hazards, ...rest } = combat;
  const owners = new Map([...store.game.allies, ...store.game.battle.mobs, ...store.game.battle.npcs].map((c) => [c.id, c]));
  const visible = hazards.filter((h) => {
    const c = owners.get(h.combatantId);
    return !!c && (player.role === "gm" || (c.type === "ally" && c.ownerId === player.id));
  });
  return visible.length > 0 ? { ...rest, hazards: visible } : rest;
}

/** Para jogadores: sem os ocultos (E21), os de outro andar nem a vida. */
function forPlayers(storey: Storey, list: Combatant[]): CombatantView[] {
  return list.filter((c) => !c.hidden && !isElsewhere(storey, c)).map((c) => hideHp(seenFrom(storey, c)));
}

/**
 * Névoa de guerra (G): o jogador não recebe o que está todo na parte coberta. Mob/NPC fora do mapa
 * continua indo (não está em lugar nenhum); aliados sempre vão. A imagem do mapa vai inteira (a névoa
 * é desenhada por cima), mas inimigos, efeitos, desenhos e paredes cobertos nem chegam.
 */
/** Casas de uma pintura (achatadas: col0, row0…) como posições. */
function paintedCells(flat: number[]): GridPos[] {
  const out: GridPos[] = [];
  for (let i = 0; i + 1 < flat.length; i += 2) out.push({ col: flat[i], row: flat[i + 1] });
  return out;
}

/** Algum ponto da grade (a cada `step` casas) dentro da área passa no teste? */
function someAreaPoint(area: Area, feetPerCell: number, step: number, test: (point: { x: number; y: number }) => boolean): boolean {
  const reach = (area.feet / feetPerCell) * (area.kind === "cone" || area.kind === "cube" ? 1.2 : 1) + 1;
  const { col, row } = area.origin;
  for (let y = Math.floor(row - reach) + step / 2; y <= row + reach; y += step)
    for (let x = Math.floor(col - reach) + step / 2; x <= col + reach; x += step) if (pointInArea({ x, y }, area, feetPerCell) && test({ x, y })) return true;
  return false;
}

function inSight(fog: FogState, sight: Record<string, number[]>, kind: GridKind | undefined) {
  const geometry = geometryOf(kind);
  const square = !kind || kind === "square";
  // Agora: revelado pelo mestre ou na visão dos aliados. Alguma vez: também o explorado (com a visão ligada).
  const now = (c: GridPos) => isRevealed(fog, c.col, c.row) || inRows(sight, c.col, c.row);
  const ever = (c: GridPos) => now(c) || (fog.vision && inRows(fog.explored, c.col, c.row));
  const anyNow = (cells: GridPos[]) => !fog.enabled || cells.some(now);
  const anyEver = (cells: GridPos[]) => !fog.enabled || cells.some(ever);
  const cells = (c: Combatant) => {
    if (!c.pos) return true;
    // A forma inteira (no quadrado, o lado × lado de sempre; no hex, a forma do tamanho).
    return anyNow(geometry.footprint(c.pos, c.size));
  };
  // Inimigos só aparecem onde se vê agora; o resto do mapa (efeitos, desenhos, paredes) também no explorado.
  return {
    combatant: cells,
    // Pintura: aparece se alguma casa pintada já foi vista.
    // Área: o centro ou qualquer casa dentro dela. `onlyCenter`: a que anda com alguém que não se vê, para a borda não entregar onde ele está.
    effect: (e: MapEffect, feetPerCell: number, onlyCenter = false) =>
      e.cells
        ? anyEver(paintedCells(e.cells))
        : anyEver(cellsAroundPointIn({ x: e.area.origin.col, y: e.area.origin.row }, kind)) ||
          (!onlyCenter && someAreaPoint(e.area, feetPerCell, square ? 1 : 0.5, (point) => ever(geometry.cellAt(point)))),
    drawing: (d: Drawing, grid: MapConfig) => {
      const pts: GridPos[] = [];
      for (let i = 0; i + 1 < d.points.length; i += 2) {
        pts.push(geometry.cellAt({ x: (d.points[i] - grid.offsetX) / grid.cellPx, y: (d.points[i + 1] - grid.offsetY) / grid.cellPx }));
      }
      return anyEver(pts);
    },
    torch: (t: MapTorch) => anyEver([geometry.cellAt({ x: t.col, y: t.row })]),
    marker: (m: SceneMarker) => anyEver([geometry.cellAt({ x: m.col, y: m.row })]),
    chest: (c: MapChest) => anyEver([{ col: c.col, row: c.row }]),
    prop: (p: MapProp) => anyEver(cellsAroundPointIn({ x: p.col, y: p.row }, kind)),
    // Parede: aparece se alguma casa encostada nela (em qualquer canto do caminho) estiver revelada.
    wall: (w: Wall) => {
      const pts: GridPos[] = [];
      if (square) {
        // Pontas podem ser fracionadas (traço livre): um passo por casa, no mínimo um; o canto mais perto de cada passo.
        const steps = Math.max(1, Math.ceil(Math.max(Math.abs(w.to.col - w.from.col), Math.abs(w.to.row - w.from.row))));
        for (let i = 0; i <= steps; i++) {
          const col = Math.round(w.from.col + ((w.to.col - w.from.col) * i) / steps);
          const row = Math.round(w.from.row + ((w.to.row - w.from.row) * i) / steps);
          pts.push(...cellsAroundPoint(col, row));
        }
        return anyEver(pts);
      }
      // Hex (Passo 16): um ponto a cada meia casa do caminho e os hexes com o centro perto dele (o raio do hex mais
      // meio passo). Assim todo hex que a parede cruza entra, mesmo cortado só na ponta.
      const length = Math.hypot(w.to.col - w.from.col, w.to.row - w.from.row);
      const steps = Math.max(1, Math.ceil(length / 0.5));
      const reach = 1 / Math.sqrt(3) + 0.26;
      for (let i = 0; i <= steps; i++) {
        const point = { x: w.from.col + ((w.to.col - w.from.col) * i) / steps, y: w.from.row + ((w.to.row - w.from.row) * i) / steps };
        const cell = geometry.cellAt(point);
        for (const near of [cell, ...geometry.neighbors(cell)]) {
          const center = geometry.center(near);
          if (Math.hypot(center.x - point.x, center.y - point.y) <= reach) pts.push(near);
        }
      }
      return anyEver(pts);
    },
  };
}

/** Marcador liberado, montado de novo para o jogador (campo novo não vaza): sem a nota e, com a entrada do diário fechada, sem a ligação. */
function markerFor(store: Store, { id, col, row, icon, name, text, journalId }: SceneMarker): SceneMarker {
  const released = store.game.journal.some((entry) => entry.id === journalId && entry.shared);
  return { id, col, row, icon, name, text, shared: true, ...(released && { journalId }) };
}

/** Baús do andar que cada um recebe: o jogador não recebe o invisível nem o coberto; o conteúdo, só depois da primeira abertura. */
export function chestsFor(store: Store, storey: Storey, gm: boolean): MapChest[] {
  const { chests, fog, map } = storey;
  if (gm) return chests;
  const sight = inSight(fog, currentSight(store, storey), map.grid);
  return chests
    .filter((c) => !c.hidden && sight.chest(c))
    .map((c) => ({ ...c, loot: c.opened ? c.loot.map((entry) => (entry.kind === "item" ? withoutSecret(entry) : entry)) : [] }));
}

/**
 * Os jogadores recebem este combatente agora? Aliado sempre; mob e NPC, só fora da névoa e sem estar oculto (NPC já
 * encontrado conta) e num andar que alguém vê (B-88). Vale para o que diz o nome dele (log, avisos da mesa).
 */
export function seenByPlayers(store: Store, c: Combatant): boolean {
  if (c.type === "ally") return true;
  if (c.hidden) return false;
  const storey = homeOf(store, c);
  if (!storey) return true;
  return isWatched(store, storey) && outOfFog(store, storey, c);
}

/** Fora da névoa do andar em que está, ou NPC já encontrado. */
export function outOfFog(store: Store, storey: Storey, c: Combatant): boolean {
  const { fog, map } = storey;
  return inSight(fog, currentSight(store, storey), map.grid).combatant(c) || knownNpc(fog, c);
}

/** NPC já encontrado continua à vista, mesmo sem ninguém por perto. */
function knownNpc(fog: FogState, c: Combatant): boolean {
  return c.type === "npc" && fog.enabled && fog.vision && fog.foundNpcs.includes(c.id);
}

/** O efeito anda com alguém que os jogadores não veem agora. */
function followsUnseen(store: Store, e: MapEffect): boolean {
  const { mobs, npcs } = store.game.battle;
  const followed = [...mobs, ...npcs].find((c) => c.id === e.followId);
  return !!followed && !seenByPlayers(store, followed);
}

/** O efeito está na parte do mapa que os jogadores já viram? (Desligado é só do mestre e de quem o criou.) */
export function effectSeenByPlayers(store: Store, storey: Storey, e: MapEffect): boolean {
  const { fog, map } = storey;
  return e.active && isWatched(store, storey) && inSight(fog, currentSight(store, storey), map.grid).effect(e, map.feetPerCell, followsUnseen(store, e));
}

/** Quantas escadas dos outros andares levam a este. */
function stairsInto(storeys: readonly Storey[], target: Storey): number {
  return storeys.flatMap(({ stairs }) => stairs).filter(({ link }) => link?.storeyId === target.id).length;
}

/**
 * Os andares que a pessoa conhece (B-88): o mestre, todos; o jogador, o que ele vê e os que têm algum aliado. O nome de um
 * andar em que ninguém está entregaria que ele existe.
 */
function storeysFor(store: Store, player: ServerPlayer, seen: Storey): { seen: string; list: StoreyInfo[] } {
  const { allies, battle } = store.game;
  const gm = player.role === "gm";
  const known = gm ? battle.storeys : battle.storeys.filter((storey) => storey === seen || allies.some(({ storeyId }) => storeyId === storey.id));
  const list = known.map((storey) => ({
    id: storey.id,
    name: storey.name,
    characters: allies.filter(({ storeyId, summonerId }) => storeyId === storey.id && !summonerId).length,
    ...(gm && storey === entryStorey(battle) && { entry: true as const }),
    ...(gm && storey.indoor && { indoor: true as const }),
    ...(gm && { stairs: stairsInto(battle.storeys, storey) }),
  }));
  return { seen: seen.id, list };
}

/** O andar vizinho, para o contorno na tela do mestre (B-88): só o que serve para alinhar. */
function underneath(store: Store, seen: Storey): ClientState["battle"]["under"] {
  const neighbor = storeyToAlign(store.game.battle, seen);
  if (!neighbor) return undefined;
  const { wallStyle } = neighbor.map;
  return { storeyId: neighbor.id, walls: neighbor.walls, stairs: neighbor.stairs.map(({ link: _link, ...stair }) => stair), ...(wallStyle && { wallStyle }) };
}

/**
 * A escada que leva a outro andar (B-88): o jogador só sabe para onde, e só da que o mestre liberou. O id do andar e a casa
 * de chegada ficam com o mestre.
 */
function stairFor(store: Store, storey: Storey, { link, ...stair }: Stair, gm: boolean): StairView {
  const target = link && (gm || link.open) ? storeyById(store, link.storeyId) : undefined;
  if (!link || !target) return stair;
  const { storeys } = store.game.battle;
  const back = gm && stairBack(store, storey, { ...stair, link });
  const way = { name: target.name, up: storeys.indexOf(target) > storeys.indexOf(storey), ...(back && { back: true as const }) };
  return { ...stair, ...(gm && { link }), way };
}

/**
 * Estado filtrado por papel (ADR-05): jogadores nunca recebem a vida de mobs e NPCs,
 * nem mobs/NPCs ocultos ou de outro andar, nem a lista de magias de outros jogadores.
 */
export function viewFor(store: Store, player: ServerPlayer, host: HostInfo): ClientState {
  const { game } = store;
  const gm = player.role === "gm";
  const storey = storeyOf(store, player);
  const { image, ...map } = storey.map;
  const { fog } = storey;
  const visible = currentSight(store, storey);
  const sight = inSight(fog, visible, map.grid);
  const chests = chestsFor(store, storey, gm);
  const under = gm ? underneath(store, storey) : undefined;
  const seesChest = (id: string) => chests.some((c) => c.id === id);

  const foesFor = (list: Combatant[]) => (game.rules.hideFoeInitiative ? withoutInitiative(store, forPlayers(storey, list)) : forPlayers(storey, list));
  const mobs = gm ? game.battle.mobs.map((c) => seenFrom(storey, c)) : foesFor(game.battle.mobs.filter(sight.combatant));
  const npcs = gm ? game.battle.npcs.map((c) => seenFrom(storey, c)) : foesFor(game.battle.npcs.filter((c) => sight.combatant(c) || knownNpc(fog, c)));
  // Ataque com alvo (B-30): o jogador só recebe os ids de quem ele recebe (aliados sempre vão).
  const seen = new Set([...game.allies.map((a) => a.id), ...mobs.map((c) => c.id), ...npcs.map((c) => c.id)]);
  // A animação do ataque só se desenha no andar de quem ataca ou de quem leva (B-88).
  const elsewhere = new Set(game.allies.filter((ally) => isElsewhere(storey, ally)).map((ally) => ally.id));
  const near = new Set([...seen].filter((id) => !elsewhere.has(id)));
  // Efeito desligado fica guardado só para o mestre (E19) e para quem o criou, que pode religar. O próprio efeito chega
  // sempre, mesmo coberto, menos se anda com alguém que o jogador não vê.
  const effectShown = (e: MapEffect) => {
    const unseenCarrier = !!e.followId && !seen.has(e.followId);
    return (e.ownerId === player.id && !unseenCarrier) || (e.active && sight.effect(e, map.feetPerCell, unseenCarrier));
  };
  const effects = gm ? storey.effects : storey.effects.filter(effectShown).map((e) => effectFor(e, seen));
  const seenEffects = new Set(effects.map((e) => e.id));

  const players = [...store.players.values()].map(toPublic).sort((a, b) => Number(b.role === "gm") - Number(a.role === "gm") || a.name.localeCompare(b.name));

  return {
    self: toPublic(player),
    players,
    maxPlayers: store.maxPlayers,
    templates: gm ? game.templates : [],
    allies: game.allies.map((a) => allyFor(player, storey, a)),
    ...(game.battle.storeys.length > 1 && { storeys: storeysFor(store, player, storey) }),
    battle: {
      storeyId: storey.id,
      ...(under && { under }),
      map: { ...map, hasImage: image !== null },
      mobs,
      npcs,
      combat: combatFor(store, player),
      rolls: game.battle.rolls,
      effects,
      // Anotação só do mestre não vai para os jogadores.
      drawings: gm ? storey.drawings : storey.drawings.filter((d) => !d.hidden && sight.drawing(d, map)),
      // Porta secreta: para o jogador é a parede inteira, até o mestre revelar.
      walls: gm ? storey.walls : disguiseSecretDoors(storey.walls).filter(sight.wall),
      // Tocha na parte coberta nem chega: nem o desenho nem a luz entregam o lugar.
      torches: gm ? storey.torches : storey.torches.filter(sight.torch),
      // Marcador secreto ou coberto nem chega; o liberado vai sem a nota do mestre.
      markers: gm ? storey.markers : storey.markers.filter((m) => m.shared && sight.marker(m)).map((m) => markerFor(store, m)),
      // Zona com gatilho (B-93) é segredo sempre: nem a zona nem o cartão de quem entrou.
      zones: gm ? storey.zones.map(zoneView) : [],
      zoneAlerts: gm ? openZoneAlerts(store, storey) : [],
      // Baú invisível ou coberto nem chega; o conteúdo só depois da primeira abertura (surpresa).
      chests,
      // Objeto do cenário coberto pela névoa nem chega.
      props: gm ? storey.props : storey.props.filter(sight.prop),
      // Ponte vai para todos, como o chão (a névoa a cobre na tela do jogador).
      bridges: storey.bridges,
      // Navio também vai para todos: o convés é chão (ADR-26).
      ships: storey.ships,
      houses: storey.houses,
      // Escada também vai para todos, como as pontes; o destino, não.
      stairs: storey.stairs.map((stair) => stairFor(store, storey, stair, gm)),
      // Correnteza vai para todos, como o terreno (que não passa pela névoa): a água corre igual em cada tela.
      currents: storey.currents,
      // A disputa do loot vai para todos (o baú abre na tela de cada um).
      // ...mas só de baú que a pessoa recebe (coberto pela névoa, nem a disputa nem o resultado chegam).
      lootCount:
        store.lootCount && seesChest(store.lootCount.chestId)
          ? { chestId: store.lootCount.chestId, remainingMs: Math.max(0, store.lootCount.endsAt - Date.now()), wants: store.lootCount.wants }
          : null,
      turnClock: turnClockView(store.turnClock),
      lootResults: store.lootResults && seesChest(store.lootResults.chestId) ? store.lootResults : null,
      weather: weatherAt(game.battle.weather, storey),
      fog,
      sight: visible,
    },
    log: gm
      ? game.log
      : game.log
          .filter((e) => visibleEntry(e, player.id))
          .map(asChosen)
          .map((e) => seenTargets(withoutUnseen(seenTurn(e.secret && e.roll ? blindEntry(e) : e)), seen, near, seenEffects)),
    sceneId: game.sceneId,
    rules: game.rules,
    lootSeconds: game.lootSeconds,
    turnSeconds: game.turnSeconds,
    // Tabelas aleatórias (Passo 13): só o mestre (o conteúdo é surpresa).
    tables: gm ? game.tables : [],
    screens: gm ? store.screens.size : 0,
    kits: gm ? game.kits.map(kitSummary) : [],
    clock: game.clock,
    // Cenas preparadas são do mestre: os jogadores só veem a que está no mapa.
    scenes: gm
      ? game.scenes.map((s) => {
          const { map } = entryStorey(s.stored ?? game.battle);
          const { mobs } = s.stored ?? game.battle;
          return { id: s.id, name: s.name, hasImage: map.image !== null, mobs: mobs.length };
        })
      : undefined,
    // O telão não abre o mapa do mundo.
    worlds: store.screens.has(player.id) ? [] : worldsFor(store, gm),
    sound: store.sound,
    pause: store.pause,
    unsaved: gm && store.revision !== store.savedRevision,
    // A lista de arquivos é do mestre; os jogadores só recebem o que estiver tocando.
    soundLibrary: gm ? store.soundLibrary : undefined,
    host: gm ? host : undefined,
  };
}

/**
 * Efeito para um jogador: de quem ele não recebe (névoa, mob escondido, já saiu), chega como do ambiente, sem
 * conjurador, concentração nem token que ele acompanha. Vale também para o estado de antes de "Transformar".
 */
function effectFor({ followId, revertTo, ...effect }: MapEffect, seen: Set<string>): MapEffect {
  return {
    ...withSeenCaster(effect, seen),
    ...(followId && seen.has(followId) && { followId }),
    ...(revertTo && { revertTo: withSeenCaster(revertTo, seen) }),
  };
}

function withSeenCaster<T extends EffectState>(effect: T, seen: Set<string>): T {
  return effect.casterId && !seen.has(effect.casterId) ? { ...effect, casterId: null, concentration: false } : effect;
}

/**
 * Entrada do log que um jogador recebe: rolagem oculta do mestre e rolagem secreta só para quem rolou;
 * sussurro (Passo 6; entre jogadores, B-66) só para quem escreveu e quem recebe (o mestre recebe tudo, inclusive o
 * sussurro entre jogadores, e nem passa por aqui).
 */
function visibleEntry(e: LogEntry, playerId: string): boolean {
  if (e.onlyFor) return e.onlyFor.playerIds.includes(playerId);
  if (e.whisper) return e.authorId === playerId || e.whisper.to === playerId;
  if (e.hidden || e.secret) return e.authorId === playerId;
  return true;
}

/** Aviso particular (B-92) como o escolhido lê: o modelo dele, sem dizer quem mais recebeu. */
function asChosen(e: LogEntry): LogEntry {
  if (!e.onlyFor) return e;
  const { onlyFor, textParams, ...rest } = e;
  const { who: _who, ...ownParams } = textParams ?? {};
  return { ...rest, textKey: onlyFor.textKey, textParams: ownParams, text: fillMessage(onlyFor.textKey, ownParams) };
}

/**
 * Ataque com alvo (B-30) para um jogador: tira o atacante, os alvos e a área que ele não recebe (névoa, mob
 * escondido). Sem nenhum dos dois lados no andar da pessoa (`near`), o efeito some junto. A linha do log em si continua. Na cura (B-67), quem já
 * recebeu (`applied` e `shares`) passa pelo mesmo filtro dos alvos.
 */
function seenTargets(e: LogEntry, seen: Set<string>, near: Set<string>, seenEffects: Set<string>): LogEntry {
  if (!e.byId && !e.targetIds && !e.targetEffectId) return e;
  const { byId, targetIds, targetEffectId, fx, applied, shares, ...rest } = e;
  const keptIds = targetIds?.filter((id) => seen.has(id));
  const keptApplied = applied?.filter((id) => seen.has(id));
  const keptShares = shares && Object.entries(shares).filter(([id]) => seen.has(id));
  const keptBy = byId && seen.has(byId) ? byId : undefined;
  const keptEffect = targetEffectId && seenEffects.has(targetEffectId) ? targetEffectId : undefined;
  const drawn = (keptBy !== undefined && near.has(keptBy)) || (keptIds ?? []).some((id) => near.has(id)) || keptEffect !== undefined;
  return {
    ...rest,
    ...(keptBy && { byId: keptBy }),
    ...(keptIds?.length && { targetIds: keptIds }),
    ...(keptApplied?.length && { applied: keptApplied }),
    ...(keptShares?.length && { shares: Object.fromEntries(keptShares) }),
    ...(keptEffect && { targetEffectId: keptEffect }),
    ...(fx && drawn && { fx }),
  };
}

/** Rolagem aberta de quem os jogadores não viam: chega como do mestre, sem nome, cor nem combatente, mesmo se ele aparecer depois. */
function withoutUnseen(e: LogEntry): LogEntry {
  if (!e.unseen) return e;
  const { unseen: _unseen, as: _as, color: _color, byId: _byId, subjectId: _subjectId, ...rest } = e;
  return rest;
}

/** Cabeçalho da vez para um jogador: o nome como ele o via na hora (vazio = não via quem estava na vez). */
function seenTurn(e: LogEntry): LogEntry {
  if (e.turn?.seenName === undefined) return e;
  const { seenName, ...turn } = e.turn;
  return { ...e, turn: { ...turn, name: seenName } };
}

/** Rolagem secreta na tela de quem rolou: às cegas, sem os dados nem o total (nem no texto). */
function blindEntry(e: LogEntry): LogEntry {
  return { ...e, text: e.label ?? "", roll: { expr: e.roll!.expr, mode: e.roll!.mode, terms: [], total: 0 } };
}

/** Uma marca por terra: quem está com a janela aberta sabe que ela mudou. Não vai no arquivo de sessão. */
const landMarks = new WeakMap<WorldMap["ground"], string>();

function landMark(ground: WorldMap["ground"]): string {
  const mark = landMarks.get(ground) ?? randomUUID();
  landMarks.set(ground, mark);
  return mark;
}

/**
 * Mapas do mundo para quem vai receber, sem a terra (o cliente pede ao abrir). O mestre recebe todos; o jogador, só o
 * liberado, sem o nome dele e sem nome, lugar ou marcador que é só do mestre. Do marcador, também não recebe a cena a que
 * leva (as cenas preparadas são segredo) nem entrada do diário que não foi liberada.
 */
function worldsFor(store: Store, gm: boolean): WorldEntry[] {
  const { worlds, sharedWorldId, journal } = store.game;
  const released = (id: string | undefined) => id !== undefined && journal.some((entry) => entry.id === id && entry.shared);
  const forPlayer = (item: WorldLabel | WorldPlace | WorldPin) => !item.hidden;
  return worlds.flatMap(({ ground, name, ...world }): WorldEntry[] => {
    const shared = world.id === sharedWorldId;
    if (!gm && !shared) return [];
    const land = { land: landMark(ground), ...(isWorldPicture(ground) && { size: { cols: ground.cols, rows: ground.rows } }) };
    if (gm) return [{ ...world, ...land, name, shared }];
    return [
      {
        id: world.id,
        style: world.style,
        ...land,
        shared,
        labels: world.labels.filter(forPlayer),
        places: world.places.filter(forPlayer).map(({ sceneId: _sceneId, ...place }) => place),
        pins: world.pins.filter(forPlayer).map(({ sceneId: _sceneId, journalId, ...pin }) => (released(journalId) ? { ...pin, journalId } : pin)),
      },
    ];
  });
}

/**
 * Diário da campanha (Passo 14) para quem vai receber: o mestre lê tudo; o jogador só as entradas liberadas,
 * montadas de novo sem a nota do mestre (não basta esconder o campo).
 */
export function journalFor(store: Store, player: ServerPlayer): JournalEntry[] {
  if (player.role === "gm") return store.game.journal;
  return store.game.journal
    .filter((e) => e.shared)
    .map(({ id, title, tag, text, shared, done, day, updatedAt }) => ({
      id,
      title,
      tag,
      text,
      shared,
      updatedAt,
      ...(done && { done }),
      ...(day !== undefined && { day }),
    }));
}
