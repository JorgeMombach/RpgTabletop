import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  BRIDGE_KINDS,
  encodeLayer,
  FLOOR_MATERIALS,
  HOUSE_COVERS,
  HOUSE_MODELS,
  FRAME_STYLES,
  MAP_TORCH_COLORS,
  MAP_TORCH_STYLES,
  PROP_KINDS,
  SHIP_KINDS,
  STAIR_MATERIALS,
  STAIR_SHAPES,
  shipSizes,
  TABLE_STYLES,
  TERRAINS,
  WALL_STYLES,
  WEATHERS,
  WORLD_LABEL_KINDS,
  WORLD_LABEL_SIZES,
  WORLD_PIN_ICONS,
  WORLD_SYMBOLS,
  type TableStyle,
  type WeatherId,
} from "@rpg/shared";
import type {
  BossPhase,
  Combatant,
  FogState,
  Door,
  Drawing,
  InventoryItem,
  ItemSecret,
  MapChest,
  MapProp,
  Bridge,
  House,
  Ship,
  Stair,
  StairLink,
  MapTorch,
  SceneMarker,
  TriggerZone,
  ZoneShow,
  GameState,
  Resource,
  Scene,
  StoredScene,
  LogEntry,
  MapEffect,
  MobTemplate,
  SavedAttack,
  Spell,
  TableRules,
  SceneWeather,
  Storey,
  Wall,
  WallWindow,
  RollTable,
  TableLoot,
  GameClock,
  JournalEntry,
  KitPieces,
  SceneKit,
  FallMoment,
  FightMoment,
  FightPerson,
  LootMoment,
  NaturalMoment,
  RestMoment,
  WaterCurrent,
  WorldLabel,
  WorldMap,
  WorldPin,
  WorldPlace,
  WorldRiver,
} from "@rpg/shared";
import { LOSS_OF, SCENE_LOSSES } from "../../client/src/sceneLosses";
import { mapHandlers } from "../src/actions/map";
import { freshScene } from "../src/actions/sceneFiles";
import { emptyScene, storeActive } from "../src/actions/scenes";
import { exportSession, importSession } from "../src/session-file";
import { emptyStorey } from "../src/storey";
import { useServer } from "./helpers";

/** Camadas de mundo do tamanho certo, com conteúdo qualquer: a altura tem 640 × 400 pontos; as outras, 320 × 200. */
const layerOf = (length: number, value: number) => Buffer.alloc(length, value).toString("base64");
const WORLD_LAYERS = {
  elevation: layerOf(640 * 400, 90),
  moisture: layerOf(320 * 200, 7),
  temperature: layerOf(320 * 200, 120),
  mountain: layerOf(320 * 200, 0),
};

/*
 * Proteção do arquivo de sessão: um jogo com TODOS os campos preenchidos tem que voltar igual depois de
 * salvar e carregar. Os exemplos são tipados com `Required<…>`: campo novo nos tipos do jogo e esquecido
 * aqui quebra o typecheck; esquecido no arquivo de sessão (session-file.ts) quebra este teste.
 */

const { ctx } = useServer();
const PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";

/** Os andares do exemplo: o da cena aberta e o da guardada. */
const HALL = "andar-salao";
const CRYPT = "andar-cripta";
const ATTIC = "andar-sotao";

function fullGame(playerId: string, gmId: string): GameState {
  const spell: Required<Spell> = {
    id: "s1",
    name: "Raio ardente",
    level: 2,
    note: "3 raios",
    bonus: 7,
    damage: "2d6",
    element: "fogo",
    source: "srd:scorching-ray",
    concentration: true,
    area: { kind: "line", feet: 60 },
  };
  // Aliado não pode ser oculto (só mobs e NPCs): `hidden` e `keepNumber` são conferidos no mob abaixo.
  const thorin: Required<Omit<Combatant, "hidden" | "keepNumber">> = {
    id: "thorin",
    name: "Thorin",
    type: "ally",
    ownerId: playerId,
    templateId: "t1",
    hp: 22,
    hpMax: 30,
    tempHp: 5,
    aura: 10,
    description: "Anão de barba trançada, guardião do passo norte.",
    gmNotes: "Deve dinheiro à guilda.",
    auraColor: "#5ba3e6",
    deathSaves: { successes: 2, failures: 1 },
    turnUsed: ["action", "move"],
    walked: 4,
    dexMod: 1,
    ac: 18,
    abilities: { str: 16, dex: 12, con: 14, int: 8, wis: 13, cha: 10 },
    size: "small",
    avatar: PNG,
    color: "#5ba3e6",
    pos: { col: 2, row: 3 },
    storeyId: HALL,
    initiative: 18,
    initRoll: 17,
    spellSlots: {
      1: { max: 3, used: 1 },
      2: { max: 2, used: 0 },
      3: { max: 0, used: 0 },
      4: { max: 0, used: 0 },
      5: { max: 0, used: 0 },
      6: { max: 0, used: 0 },
      7: { max: 0, used: 0 },
      8: { max: 0, used: 0 },
      9: { max: 0, used: 0 },
    },
    spells: [spell],
    resources: [
      { id: "r1", name: "Fúria", max: 3, used: 1, recharge: "long" },
      { id: "r2", name: "Sopro de fogo", max: 1, used: 1, recharge: "dice", rechargeOn: 5, damage: "6d6" } satisfies Required<Resource>,
    ],
    attacks: [{ id: "a1", name: "Machado grande", bonus: 5, damage: "1d12+3" }],
    inventory: [
      { id: "i1", name: "Corda (15 m)", qty: 1, note: "de seda" },
      {
        id: "i2",
        name: "Adaga",
        qty: 2,
        note: "de prata",
        bonus: 4,
        damage: "1d4+2",
        element: "perfuracao",
        wielded: true,
        source: "srd:dagger",
        ac: "+1",
        weight: 1,
        price: { amount: 2, coin: "gp" },
        secret: {
          name: "Adaga Venenosa",
          note: "da guilda",
          bonus: 1,
          damage: "1d4+3",
          element: "veneno",
          source: "srd:dagger-of-venom",
          ac: "+2",
          weight: 1.5,
          price: { amount: 500, coin: "gp" },
        } satisfies Required<ItemSecret>,
      } satisfies Required<InventoryItem>,
    ],
    coins: { pp: 1, gp: 25, ep: 0, sp: 7, cp: 30 },
    rolls: [{ id: "r1", name: "Furtividade", expr: "2d20kh1+7" }],
    conditions: [
      { id: "c1", name: "Concentração", rounds: null },
      { id: "c2", name: "Abençoado", rounds: 3 },
    ],
    animal: true,
    darkvision: true,
    torch: true,
    elevation: 30,
    facing: 45,
    boss: true,
    // Fases de chefe valem para qualquer tipo no arquivo (a interface só oferece em mob e NPC).
    phases: [{ hpMax: 40 }],
    phase: 2,
    summonerId: "lia",
    summonConcentration: true,
    summonRounds: 10,
  };
  const lia: Combatant = {
    id: "lia",
    name: "Lia",
    type: "ally",
    ownerId: playerId,
    hp: 15,
    hpMax: 15,
    dexMod: 3,
    color: "#c94a52",
    pos: null,
    initiative: 12,
    initRoll: 9,
    conditions: [],
  };
  const lich: Combatant = {
    id: "lich",
    name: "Lich",
    type: "mob",
    templateId: "t1",
    hp: 90,
    hpMax: 135,
    dexMod: 3,
    color: "#7a5ba3",
    pos: { col: 8, row: 8 },
    storeyId: HALL,
    initiative: 20,
    initRoll: 17,
    conditions: [],
  };
  const sombra: Required<Combatant> = {
    ...thorin,
    id: "sombra",
    name: "Sombra",
    type: "mob",
    ownerId: gmId,
    hidden: true,
    keepNumber: true,
    summonerId: "lich",
    size: "huge",
    pos: { col: 10, row: 8 },
    storeyId: HALL,
    initiative: null,
    initRoll: null,
  };
  const guarda: Combatant = {
    id: "guarda",
    name: "Guarda",
    type: "npc",
    hp: 11,
    hpMax: 11,
    dexMod: 0,
    color: "#4fae8c",
    pos: { col: 1, row: 1 },
    storeyId: HALL,
    initiative: 5,
    initRoll: 5,
    conditions: [],
    hidden: true,
  };
  const template: Required<MobTemplate> = {
    id: "t1",
    name: "Lich",
    hpMax: 135,
    dexMod: 3,
    ac: 17,
    abilities: { int: 20, wis: 14 },
    size: "large",
    color: "#7a5ba3",
    avatar: PNG,
    description: "Mago morto-vivo de manto puído.",
    notes: "Filactéria escondida",
    animal: true,
    boss: true,
    phases: [{ hpMax: 80, name: "Lich desesperado", ac: 15 } satisfies Required<BossPhase>],
    attacks: [{ id: "ta1", name: "Toque gélido", bonus: 12, damage: "3d6", element: "frio" } satisfies Required<SavedAttack>],
    source: "srd:lich",
  };
  const effect: Required<MapEffect> = {
    id: "e1",
    name: "Graxa em chamas",
    preset: "fire",
    color: "#ff6a1a",
    area: { kind: "cube", origin: { col: 1, row: 1 }, angle: 0, feet: 10 },
    ownerId: playerId,
    casterId: "thorin",
    rounds: 3,
    concentration: true,
    damage: { dice: "2d6", type: "fogo" },
    active: false,
    revertTo: {
      name: "Graxa",
      preset: "grease",
      color: "#3b3a2a",
      ownerId: playerId,
      casterId: "lia",
      rounds: null,
      concentration: false,
      damage: { dice: "1d4", type: "" },
    },
    followId: "thorin",
    cells: [1, 1, 2, 1],
  };
  // A mesa em memória tem rolagens (com todos os campos); o arquivo não as leva (B-54).
  const roll: Required<LogEntry> = {
    id: "l1",
    ts: 1_790_000_000_000,
    authorId: playerId,
    author: "Ana",
    text: "Ataque: 1d20+5 = 22",
    hidden: true,
    system: true,
    label: "Ataque",
    roll: {
      expr: "1d20+5",
      mode: "adv",
      terms: [
        { kind: "dice", sign: 1, count: 2, faces: 20, rolls: [17, 4], keptIndex: 0 },
        { kind: "dice", sign: 1, count: 2, faces: 6, rolls: [6, 3, 2], explode: true, keep: { high: true, n: 1 }, dropped: [1, 2] },
        { kind: "dice", sign: 1, count: 2, faces: 3, rolls: [-1, 1], fate: true },
        { kind: "const", sign: 1, value: 5 },
      ],
      total: 22,
    },
    as: "Thorin",
    unseen: true,
    color: "#5ba3e6",
    kind: "attack",
    crit: true,
    turn: { seq: 4, round: 2, name: "Thorin" },
    textKey: "{who} usou a reação.",
    textParams: { who: "Thorin" },
    labelParts: [{ key: "Recarga de {name} ({n}–6)", params: { name: "Sopro", n: 5 } }, { key: "Secreto" }],
    subjectId: "thorin",
    gm: true,
    chat: true,
    whisper: { to: playerId, toName: "Ana" },
    secret: true,
    table: { id: "tab-encontro", name: "Encontro", die: "d8", value: 5 },
    byId: "thorin",
    targetIds: ["lia"],
    targetEffectId: "ef1",
    fx: { element: "fogo", form: "feixe" },
    outcome: "miss",
    applied: ["lia"],
    shares: { lia: "half" },
    onlyFor: { playerIds: [playerId], textKey: "O mestre mostrou algo só para você." },
  };
  // Hora igual à do relógio (a cena ativa recebe a hora do jogo ao carregar).
  const weather: Required<SceneWeather> = {
    kind: "storm",
    intensity: 0.8,
    wind: -20,
    minutes: 21 * 60 + 15,
    moon: true,
    startedAt: 1_790_000_000_000,
  };
  const hall: Required<Storey> = {
    id: HALL,
    name: "Salão",
    entry: true,
    indoor: true,
    map: {
      image: PNG,
      imageVersion: 3,
      showGrid: false,
      cellPx: 70,
      offsetX: 5,
      offsetY: -5,
      feetPerCell: 5,
      rotation: 90,
      imageScale: 1.5,
      wallStyle: "wood",
      tableStyle: "slate",
      gridColor: "#d8b47a",
      grid: "hexCols",
      frame: { cols: 30, rows: 20, style: "iron" },
    },
    effects: [effect],
    drawings: [
      { id: "d1", kind: "arrow", points: [10, 20.5, 300, 140], color: "#c94a52", width: 4, hidden: true, authorId: playerId } satisfies Required<Drawing>,
    ],
    markers: [
      {
        id: "mk1",
        col: 5.25,
        row: 2.5,
        icon: "danger",
        name: "Fosso",
        text: "Um buraco",
        note: "CD 13",
        journalId: "d1",
        shared: true,
      } satisfies Required<SceneMarker>,
    ],
    zones: [
      {
        id: "zo1",
        name: "Fosso",
        cells: [4, 4, 5, 4],
        note: "CD 15",
        spent: true,
        reveal: ["sombra"],
        sound: { kind: "gen", id: "gong" },
        show: {
          title: "O chão some",
          text: "Você cai.",
          image: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=",
        } satisfies Required<ZoneShow>,
        sendTo: { col: 9, row: 9 },
      } satisfies Required<Omit<TriggerZone, "always">>,
    ],
    torches: [{ id: "t1", col: 4.25, row: 6.2, style: "sconce", color: "blue", facing: 90, out: true } satisfies Required<MapTorch>],
    chests: [
      {
        id: "b1",
        col: 3,
        row: 7,
        name: "Baú do capitão",
        style: "ornate",
        locked: true,
        hidden: true,
        opened: true,
        loot: [
          { id: "l1", kind: "coins", coins: { gp: 120, sp: 30 } },
          { id: "l2", kind: "item", name: "Poção de cura", qty: 3, note: "2d4+2" },
          { id: "l3", kind: "weapon", name: "Machado de batalha", qty: 1, bonus: 5, damage: "1d8+3", note: "pesado" },
        ],
      } satisfies Required<MapChest>,
    ],
    walls: [
      { id: "w1", from: { col: 0, row: 0 }, to: { col: 4, row: 0 } },
      {
        id: "w2",
        from: { col: 4, row: 0 },
        to: { col: 4, row: 1 },
        thickness: 0.6,
        door: { open: true, locked: true, secret: true } satisfies Required<Door>,
        style: "iron",
      } satisfies Omit<Required<Wall>, "window">,
      {
        id: "w3",
        from: { col: 4, row: 1 },
        to: { col: 4, row: 2 },
        thickness: 0.3,
        window: { closed: true } satisfies Required<WallWindow>,
        style: "brick",
      } satisfies Omit<Required<Wall>, "door">,
    ],
    props: [{ id: "pr1", kind: "tree", col: 6.25, row: 3.5, size: 1.4, rotation: 30, seed: 1234, above: true, blocks: false } satisfies Required<MapProp>],
    bridges: [{ id: "br1", from: { x: 2, y: 3.5 }, to: { x: 8.25, y: 3.5 }, width: 2, kind: "stone" } satisfies Required<Bridge>],
    ships: [{ id: "sh1", kind: "schooner", size: "small", col: 8.25, row: 4, rotation: 90, seed: 77, rigging: false } satisfies Required<Ship>],
    houses: [{ id: "ho1", model: "lshape", cover: "slate", col: 20.5, row: 6, rotation: 90, seed: 31, blocks: false } satisfies Required<House>],
    stairs: [
      {
        id: "st1",
        shape: "path",
        points: [
          { x: 2, y: 2 },
          { x: 6, y: 2 },
          { x: 6, y: 5.5 },
        ],
        width: 2,
        material: "stone",
        exit: "down",
        link: { storeyId: ATTIC, pos: { col: 6, row: 5 }, open: true } satisfies Required<StairLink>,
      } satisfies Required<Stair>,
    ],
    currents: [{ id: "c1", points: [1, 2.5, 3.25, 4] } satisfies Required<WaterCurrent>],
    fog: {
      enabled: true,
      revealed: { "2": [0, 4, 6, 9], "3": [0, 4] },
      vision: true,
      explored: { "5": [1, 3] },
      lastSeen: [{ id: "lich", name: "Lich", pos: { col: 8, row: 8 }, span: 2 }],
      range: 60,
      foundNpcs: ["guarda"],
    } satisfies Required<FogState>,
    terrain: { "0,0": { grass: encodeLayer(new Uint8Array(1024).fill(200)), dirt: encodeLayer(new Uint8Array(1024).fill(55)) } },
    relief: { "0,0": encodeLayer(new Uint8Array(1024).fill(3)) },
    floors: { "0,0": encodeLayer(new Uint8Array(1024).fill(20)) },
  };
  const battle: Required<GameState["battle"]> = {
    // O sótão só existe para a escada do salão ter aonde levar.
    storeys: [hall, { ...emptyStorey({ ...hall.map, image: null, imageVersion: 2 }, "Sótão"), id: ATTIC }],
    mobs: [lich, sombra],
    npcs: [guarda],
    combat: { active: true, round: 2, turnIndex: 1, order: ["lich", "thorin", "lia"], turn: 4 },
    // Pedido e reações valem só no turno: não vão no arquivo. O modo fora de combate vai.
    rolls: { request: null, reactions: [], outside: "locked" },
    weather,
  };
  // Cena guardada: tudo o que muda de um mapa para outro, mais onde os aliados estavam nela.
  const crypt: Required<Storey> = {
    id: CRYPT,
    name: "Cripta",
    entry: true,
    indoor: true,
    // A versão da imagem de uma cena guardada não importa (zera ao carregar).
    map: { ...battle.storeys[0].map, image: null, imageVersion: 0 },
    effects: [{ ...effect, id: "e2", casterId: "thorin" }],
    drawings: [],
    walls: [{ id: "w3", from: { col: 2, row: 2 }, to: { col: 2, row: 5 } }],
    torches: [],
    markers: [{ id: "mk2", col: 1, row: 1, icon: "star", name: "", text: "" }],
    zones: [{ id: "zo2", name: "", cells: [1, 1], always: true, sound: { kind: "file", name: "queda.ogg" } }],
    props: [{ id: "pr2", kind: "crates", col: 1, row: 1, size: 1, rotation: 0, seed: 5, above: false, blocks: true }],
    bridges: [{ id: "br2", from: { x: 1, y: 1 }, to: { x: 1, y: 5 }, width: 1, kind: "rope" }],
    ships: [{ id: "sh2", kind: "schooner", size: "large", col: 9, row: 5.5, rotation: 0, seed: 11, rigging: true }],
    houses: [{ id: "ho2", model: "hut", cover: "thatch", col: 4, row: 3.5, rotation: 0, seed: 2, blocks: true }],
    stairs: [
      {
        id: "st2",
        shape: "ladder",
        points: [
          { x: 3, y: 3 },
          { x: 3, y: 1 },
        ],
        width: 1,
        material: "wood",
        exit: "up",
      },
    ],
    currents: [],
    chests: [],
    fog: { enabled: false, revealed: {}, vision: false, explored: {}, lastSeen: [], range: null, foundNpcs: [] },
    terrain: { "-1,2": { water: encodeLayer(new Uint8Array(1024).fill(90)) } },
    relief: { "-1,2": encodeLayer(new Uint8Array(1024).fill(11)) },
    floors: { "-1,2": encodeLayer(new Uint8Array(1024).fill(6)) },
  };
  const cripta: Required<StoredScene> = {
    storeys: [crypt],
    mobs: [{ ...guarda, id: "zumbi", name: "Zumbi", type: "mob", storeyId: CRYPT, initiative: null, initRoll: null }],
    npcs: [],
    weather,
    allyPos: { thorin: { col: 3, row: 3, storeyId: CRYPT } },
  };
  // Num conjunto, quem conjura é um mob dele: os aliados não vão.
  const kitEffect: Required<MapEffect> = { ...effect, casterId: "lich", followId: "lich", revertTo: { ...effect.revertTo, casterId: "lich" } };
  const offStorey = ({ storeyId: _storeyId, ...creature }: Combatant): Combatant => creature;
  const [mobs, npcs] = [battle.mobs.map(offStorey), battle.npcs.map(offStorey)];
  const { props, torches, chests, walls, houses, bridges, stairs: linkedStairs, ships } = structuredClone(hall);
  // O conjunto não é de nenhum andar: a escada vai sem o destino.
  const stairs = linkedStairs.map(({ link: _link, ...stair }) => stair);
  const kitPieces: Required<KitPieces> = { mobs, npcs, props, torches, chests, walls, houses, bridges, stairs, ships, effects: [kitEffect] };
  const scenes: Required<Scene>[] = [{ id: "cena-cripta", name: "Cripta", stored: cripta, ai: true }];
  const game: Required<GameState> = {
    templates: [template],
    allies: [thorin, lia],
    battle,
    log: [roll],
    scenes: [{ id: "cena-salao", name: "Salão" }, ...scenes],
    sceneId: "cena-salao",
    worlds: [
      {
        id: "mundo-1",
        name: "Eldora",
        style: "parchment",
        // camadas do tamanho certo, com conteúdo qualquer
        ground: { ...WORLD_LAYERS, rivers: [{ mouth: true, points: [10, 20.5, 300, 12.1, 22, 410] } satisfies Required<WorldRiver>] },
        labels: [
          {
            id: "m1-nome",
            kind: "range",
            text: "Serra Velha",
            x: 100.5,
            y: 80,
            size: "large",
            path: [90, 80, 110.5, 82],
            turn: -15,
            fixed: true,
            hidden: true,
          } satisfies Required<WorldLabel>,
        ],
        places: [
          { id: "m1-lugar", symbol: "port", text: "", x: 40, y: 50.5, seed: 9, sceneId: "s1", fixed: true, hidden: true } satisfies Required<WorldPlace>,
        ],
        pins: [
          {
            id: "m1-marcador",
            icon: "battle",
            image: "data:image/png;base64,iVBORw0KGgoA",
            text: "Ponte velha",
            x: 60,
            y: 70.5,
            sceneId: "cena-cripta",
            journalId: "d1",
            hidden: true,
          } satisfies Required<WorldPin>,
        ],
      } satisfies Required<WorldMap>,
      {
        id: "mundo-2",
        name: "Eldora",
        style: "parchment",
        // camadas do tamanho certo, com conteúdo qualquer
        ground: { ...WORLD_LAYERS, rivers: [{ mouth: true, points: [10, 20.5, 300, 12.1, 22, 410] } satisfies Required<WorldRiver>] },
        labels: [
          {
            id: "m2-nome",
            kind: "range",
            text: "Serra Velha",
            x: 100.5,
            y: 80,
            size: "large",
            path: [90, 80, 110.5, 82],
            turn: -15,
            fixed: true,
            hidden: true,
          } satisfies Required<WorldLabel>,
        ],
        places: [
          { id: "m2-lugar", symbol: "port", text: "", x: 40, y: 50.5, seed: 9, sceneId: "s1", fixed: true, hidden: true } satisfies Required<WorldPlace>,
        ],
        pins: [
          {
            id: "m1-marcador",
            icon: "battle",
            image: "data:image/png;base64,iVBORw0KGgoA",
            text: "Ponte velha",
            x: 60,
            y: 70.5,
            sceneId: "cena-cripta",
            journalId: "d1",
            hidden: true,
          } satisfies Required<WorldPin>,
        ],
      } satisfies Required<WorldMap>,
    ],
    sharedWorldId: "mundo-2",
    lootSeconds: 45,
    turnSeconds: 90,
    kits: [
      {
        id: "kit-1",
        name: "Acampamento",
        grid: "hexCols",
        anchor: { col: 4, row: 5 },
        // as peças da cena cheia: o que faltar no arquivo aparece aqui também
        pieces: kitPieces,
      } satisfies Required<SceneKit>,
    ],
    tables: [
      { id: "tab-encontro", name: "Encontro", kind: "text", rows: [{ weight: 3, text: "2d4 goblins e [Nomes]" }], public: true } satisfies Required<RollTable>,
      {
        id: "tab-loot",
        name: "Loot",
        kind: "loot",
        rows: [
          { weight: 1, loot: { kind: "coins", coin: "gp", amount: "3d6" } },
          { weight: 2, loot: { kind: "item", name: "Poção", qty: "1d2", note: "cura 2d4+2" } },
          {
            weight: 1,
            loot: { kind: "weapon", name: "Machado", qty: "1", bonus: 5, damage: "1d8+3", note: "pesado" } satisfies Required<
              Extract<TableLoot, { kind: "weapon" }>
            >,
          },
        ],
      },
    ],
    clock: { day: 12, minutes: 21 * 60 + 15, shown: true } satisfies Required<GameClock>,
    journal: [
      {
        id: "dia-1",
        title: "Amuleto do barão",
        tag: "quest",
        text: "O barão paga 200 po.\n\nPista: capas verdes.",
        note: "O cocheiro é espião.",
        shared: true,
        done: true,
        day: 3,
        updatedAt: 1730000000000,
      } satisfies Required<JournalEntry>,
      { id: "dia-2", title: "Torre de Kesh", tag: "place", text: "", updatedAt: 1730000000001 },
    ],
    moments: [
      {
        kind: "fight",
        id: "m1",
        scene: "Cripta",
        from: 2,
        to: 5,
        people: [{ id: "ally", name: "Lia", type: "ally" }, { id: "mob", name: "Espião", type: "mob", secret: true } satisfies Required<FightPerson>],
        open: true,
        continued: true,
      } satisfies Required<FightMoment>,
      {
        kind: "fall",
        id: "m2",
        who: "npc",
        name: "Barão",
        type: "npc",
        secret: true,
        fight: "m1",
        round: 3,
        up: true,
        upRound: 4,
        dead: true,
      } satisfies Required<FallMoment>,
      {
        kind: "natural",
        id: "m3",
        name: "Lia",
        value: 20,
        roll: "attack",
        what: "Arco",
        secret: true,
        fight: "m1",
        round: 3,
      } satisfies Required<NaturalMoment>,
      { kind: "loot", id: "m4", name: "Lia", what: "40 po", chest: "Baú" } satisfies Required<LootMoment>,
      { kind: "rest", id: "m5", rest: "long", names: ["Lia"] } satisfies Required<RestMoment>,
    ],
    rules: {
      moveOnTurn: true,
      summonOnTurn: true,
      effectOnTurn: true,
      hideFoeHits: true,
      hideFoeInitiative: true,
      darkReminder: true,
    } satisfies Required<TableRules>,
  };
  return structuredClone(game);
}

// B-89: lista nova da cena que ficasse com os ids da original teria a mesma coisa em duas cenas.
describe("cópia da cena", () => {
  const idsIn = (value: unknown): string[] =>
    value === null || typeof value !== "object"
      ? []
      : Object.entries(value).flatMap(([key, inner]) => (key === "id" && typeof inner === "string" ? [inner] : idsIn(inner)));

  it("nenhum id da original se repete na cópia, e nada do cenário se perde", () => {
    const { store } = ctx.server;
    const gm = store.createPlayer("Mestre", "gm");
    const game = fullGame(store.createPlayer("Ana", "player").id, gm.id);
    store.game = game;
    const original = game.scenes[1].stored;
    assert.ok(original);
    const before = structuredClone(original);
    const copy = freshScene(store, original, gm.id);
    assert.deepEqual(original, before, "a original não muda");
    const sceneIds = new Set([...idsIn({ ...original, mobs: [], npcs: [] }), ...original.mobs.map(({ id }) => id), ...original.npcs.map(({ id }) => id)]);
    assert.deepEqual(
      idsIn({ ...copy, mobs: copy.mobs.map(({ id }) => ({ id })), npcs: copy.npcs.map(({ id }) => ({ id })) }).filter((id) => sceneIds.has(id)),
      [],
    );
    assert.deepEqual(copy.weather, original.weather);
    assert.equal(copy.storeys.length, original.storeys.length);
    const [storey, originalStorey] = [copy.storeys[0], original.storeys[0]];
    assert.deepEqual(new Set(copy.mobs.map(({ storeyId }) => storeyId)), new Set([storey.id]), "a criatura vai para o andar da cópia");
    for (const key of ["name", "indoor", "map", "terrain", "relief", "floors"] as const) assert.deepEqual(storey[key], originalStorey[key], key);
    for (const key of ["walls", "torches", "markers", "zones", "chests", "props", "bridges", "ships", "houses", "stairs", "currents"] as const)
      assert.equal(storey[key].length, originalStorey[key].length, key);
  });
});

// B-84: o aviso citava 4 coisas e a ação apagava 19. Campo novo da cena sem linha no aviso quebra o typecheck (`LOSS_OF`).
describe("aviso de Limpar campo e de apagar cena", () => {
  it("tudo o que o aviso lista some mesmo, e nada da cena some sem estar na lista", () => {
    const store = ctx.server.store;
    const gm = store.createPlayer("Mestre", "gm");
    store.game = fullGame(store.createPlayer("Ana", "player").id, gm.id);
    // Os campos que podem faltar (terreno, relevo, pisos) vêm preenchidos no exemplo: a lista sai da cena cheia.
    const before = structuredClone(storeActive(store));
    mapHandlers["battle:clear"]!(store, gm, { keepTemplates: true });
    const after = storeActive(store);
    const empty = emptyScene(store);
    const { storeys: storeysBefore, ...sceneBefore } = before;
    const { storeys: storeysAfter, ...sceneAfter } = after;
    const { storeys: storeysEmpty, ...sceneEmpty } = empty;
    const { map: mapBefore, id: _idBefore, name: _nameBefore, entry: _entryBefore, ...contentBefore } = storeysBefore[0];
    const { map: mapAfter, id: _idAfter, name: _nameAfter, ...contentAfter } = storeysAfter[0];
    const { map: _emptyMap, id: _idEmpty, name: _nameEmpty, ...contentEmpty } = storeysEmpty[0];

    assert.ok(mapBefore.image, "o exemplo tem imagem");
    assert.equal(mapAfter.image, null);
    assert.deepEqual(contentAfter, contentEmpty, "o andar fica como o de uma cena vazia");
    assert.deepEqual(sceneAfter, { ...sceneEmpty, weather: sceneAfter.weather }, "e a cena também");
    assert.equal(sceneAfter.weather.kind, null);
    const listed = Object.keys(LOSS_OF).sort();
    assert.deepEqual(Object.keys({ map: mapBefore, ...contentBefore, ...sceneBefore }).sort(), listed);
    assert.deepEqual(new Set(Object.values(LOSS_OF)), new Set(SCENE_LOSSES), "cada coisa tem a sua linha no aviso");
  });
});

/** Tira da comparação a versão da imagem de cada andar, que sobe ao carregar. */
function sameImageVersions(loaded: GameState, before: GameState) {
  for (const [index, { map }] of loaded.battle.storeys.entries()) map.imageVersion = before.battle.storeys[index].map.imageVersion;
}

describe("proteção do arquivo de sessão", () => {
  it("todos os campos do jogo voltam iguais depois de salvar e carregar", () => {
    const store = ctx.server.store;
    const gm = store.createPlayer("Mestre", "gm");
    const ana = store.createPlayer("Ana", "player");
    store.game = fullGame(ana.id, gm.id);
    store.mobCounters.set("t1", 7);
    const before = structuredClone(store.game);

    const file = JSON.parse(JSON.stringify(exportSession(store)));
    importSession(store, gm, file);

    // A versão da imagem sobe de propósito (o servidor reenvia o mapa a todos).
    assert.equal(store.game.battle.storeys[0].map.imageVersion, before.battle.storeys[0].map.imageVersion + 1);
    sameImageVersions(store.game, before);
    // O log não vai no arquivo (B-54): a mesa carregada começa sem as rolagens da sessão anterior.
    assert.deepEqual(store.game, { ...before, log: [] });
    assert.deepEqual(file.game.log, []);
    assert.equal(store.mobCounters.get("t1"), 7);
  });

  // Os exemplos acima usam um valor de cada; aqui, todos os modelos que existem (tochas, objetos, terrenos, pisos,
  // climas...): um modelo novo que o arquivo de sessão recusasse ou trocasse aparece aqui.
  it("todos os modelos de cada coisa do mapa voltam iguais", () => {
    // a mesa de madeira é a padrão: não vai no arquivo
    const tableStyleSaved = (style: TableStyle) => (style === "wood" ? undefined : style);
    const store = ctx.server.store;
    const gm = store.createPlayer("Mestre", "gm");
    const ana = store.createPlayer("Ana", "player");
    const game = fullGame(ana.id, gm.id);
    const { battle } = game;
    // como o app guarda: a chama comum sem cor, a direção só na arandela
    battle.storeys[0].torches = MAP_TORCH_STYLES.flatMap((style, styleIndex) =>
      MAP_TORCH_COLORS.map((color, colorIndex) => ({
        id: `t-${style}-${color}`,
        col: styleIndex + 0.5,
        row: colorIndex + 0.5,
        style,
        ...(color !== "flame" && { color }),
        ...(style === "sconce" && { facing: 180 }),
      })),
    );
    battle.storeys[0].props = PROP_KINDS.map((kind, index) => ({
      id: `p-${kind}`,
      kind,
      col: index + 0.5,
      row: 12.5,
      size: 1,
      rotation: 0,
      seed: index,
      above: false,
      blocks: true,
    }));
    battle.storeys[0].bridges = BRIDGE_KINDS.map((kind, index) => ({
      id: `b-${kind}`,
      from: { x: 1, y: index * 3 + 1 },
      to: { x: 6, y: index * 3 + 1 },
      width: 2,
      kind,
    }));
    const shipLooks = SHIP_KINDS.flatMap((kind) => shipSizes(kind).map((size) => ({ kind, size })));
    battle.storeys[0].ships = shipLooks.map(({ kind, size }, index) => ({
      id: `n-${kind}-${size}`,
      kind,
      size,
      col: 10,
      row: index * 5 + 3,
      rotation: 0,
      seed: index,
      rigging: true,
    }));
    battle.storeys[0].houses = HOUSE_MODELS.flatMap((model, modelIndex) =>
      HOUSE_COVERS.map((cover, coverIndex) => ({
        id: `h-${model}-${cover}`,
        model,
        cover,
        col: coverIndex * 12 + 6,
        row: modelIndex * 8 + 4,
        rotation: 0,
        seed: coverIndex,
        blocks: coverIndex % 2 === 0,
      })),
    );
    // a escada de mão é sempre de madeira e com uma casa de largura
    battle.storeys[0].stairs = STAIR_SHAPES.flatMap((shape, shapeIndex) =>
      (shape === "ladder" ? (["wood"] as const) : STAIR_MATERIALS).map((material, materialIndex) => ({
        id: `s-${shape}-${material}`,
        shape,
        points: [
          { x: shapeIndex * 4 + 1, y: materialIndex * 4 + 1 },
          { x: shapeIndex * 4 + 3, y: materialIndex * 4 + 1 },
        ],
        width: shape === "ladder" ? 1 : 2,
        material,
        exit: "up" as const,
      })),
    );
    battle.storeys[0].walls = WALL_STYLES.map((style, index) => ({
      id: `w-${style}`,
      from: { col: index, row: 20 },
      to: { col: index + 1, row: 20 },
      thickness: 0.3,
      style,
    }));
    // todos os terrenos num pedaço (inclusive mar e neve) e todos os pisos, um em cada casa
    battle.storeys[0].terrain = {
      "0,0": Object.fromEntries(TERRAINS.map((terrain, index) => [terrain, encodeLayer(new Uint8Array(1024).fill(index * 20 + 10))])),
    };
    battle.storeys[0].floors = { "0,0": encodeLayer(Uint8Array.from({ length: 1024 }, (_, index) => index % (FLOOR_MATERIALS.length + 1))) };
    // o mundo tem teste próprio (é pesado para repetir a cada clima)
    game.worlds = [];
    game.sharedWorldId = null;
    store.game = game;
    for (const kind of Object.keys(WEATHERS) as WeatherId[]) {
      for (const [index, frameStyle] of FRAME_STYLES.entries()) {
        store.game.battle.weather = { ...store.game.battle.weather, kind };
        const { tableStyle: _previous, ...map } = store.game.battle.storeys[0].map;
        const tableStyle = tableStyleSaved(TABLE_STYLES[index % TABLE_STYLES.length]);
        store.game.battle.storeys[0].map = { ...map, frame: { cols: 30, rows: 20, style: frameStyle }, ...(tableStyle && { tableStyle }) };
        const before = structuredClone(store.game);
        importSession(store, gm, JSON.parse(JSON.stringify(exportSession(store))));
        // a versão da imagem sobe de propósito ao carregar
        sameImageVersions(store.game, before);
        assert.deepEqual(store.game, { ...before, log: [] }, `clima ${kind}, moldura ${frameStyle}`);
      }
    }
  });

  it("todos os tipos de nome, lugar e marcador do mundo voltam iguais", () => {
    const store = ctx.server.store;
    const gm = store.createPlayer("Mestre", "gm");
    store.game = fullGame(gm.id, gm.id);
    const world: WorldMap = {
      id: "mundo",
      name: "Eldora",
      style: "illustrated",
      ground: { ...WORLD_LAYERS, rivers: [] },
      labels: WORLD_LABEL_KINDS.flatMap((kind) => WORLD_LABEL_SIZES.map((size) => ({ id: `n-${kind}-${size}`, kind, size, text: "Nome", x: 5, y: 5 }))),
      places: WORLD_SYMBOLS.map((symbol, index) => ({ id: `l-${symbol}`, symbol, text: "", x: 5, y: 5, seed: index })),
      pins: WORLD_PIN_ICONS.map((icon) => ({ id: `m-${icon}`, icon, text: "", x: 5, y: 5 })),
    };
    store.game.worlds = [world];
    store.game.sharedWorldId = null;
    const before = structuredClone(world);
    importSession(store, gm, JSON.parse(JSON.stringify(exportSession(store))));
    assert.deepEqual(store.game.worlds, [before]);
  });

  it("donos são religados também no estado de antes de Transformar", () => {
    const store = ctx.server.store;
    const gm = store.createPlayer("Mestre", "gm");
    const ana = store.createPlayer("Ana", "player");
    store.game = fullGame(ana.id, gm.id);
    const file = JSON.parse(JSON.stringify(exportSession(store)));

    // Outra sessão: a Ana já está conectada com outro id.
    store.players.clear();
    const gm2 = store.createPlayer("Mestre", "gm");
    const ana2 = store.createPlayer("ana", "player");
    importSession(store, gm2, file);
    const e = store.game.battle.storeys[0].effects[0];
    assert.equal(e.ownerId, ana2.id);
    assert.equal(e.revertTo?.ownerId, ana2.id, "quando voltar a ser Graxa, continua da Ana");
  });
});
