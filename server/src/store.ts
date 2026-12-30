import { randomUUID } from "node:crypto";
import {
  LIMITS,
  type Combatant,
  type GameState,
  type Handout,
  type HazardWarning,
  type TriggerZone,
  type ZoneAlert,
  type PublicPlayer,
  type Role,
  type SoundState,
  type LootResults,
  type CharacterSheet,
} from "@rpg/shared";
import type { HpChange } from "./actions/combatants";
import { emptyStorey, sceneWeather } from "./storey";
import { defaultWeather } from "./weather";
import { defaultClock } from "./actions/clock";
import type { TurnClock } from "./turnClock";

/** Pedaços do chão que mudaram desde o último envio, pelo id do andar. */
export type GroundMarks = Map<string, Set<string> | "all">;

/** Mob ou NPC removido recentemente, guardado para o "Desfazer". */
export interface RemovedMob {
  mob: Combatant;
  list: "mobs" | "npcs";
  index: number;
  orderIndex: number | null;
  at: number;
  /** Conjurados que saíram junto (E21): o "Desfazer" do conjurador traz todos. */
  summonIds?: string[];
  /** Era a vez dele: a rodada, o turno logo depois da remoção e se a vez passou a outro (o "Desfazer" devolve a vez). */
  turn?: { round: number; after: number; passed: boolean };
  /** Efeitos que andavam com ele: a remoção solta, o "Desfazer" prende de novo. */
  followerIds: string[];
}

export interface ServerPlayer {
  id: string;
  name: string;
  role: Role;
  /** Segredo usado para reconectar; nunca sai do servidor exceto para o próprio dono. */
  token: string;
  sockets: Set<string>;
  /** Veio de um arquivo de sessão (E18): o primeiro jogador que entrar com este nome assume. */
  claimByName?: boolean;
  /** O andar que escolheu ver (B-88); quem decide qual vale é `storeyOf`. Não vai no arquivo. */
  storeyId?: string;
  /** Hora da última rolagem (antispam dos jogadores, E26). */
  lastRollAt?: number;
}

export function createGame(): GameState {
  const sceneId = randomUUID();
  return {
    templates: [],
    allies: [],
    battle: {
      storeys: [
        emptyStorey({
          image: null,
          imageVersion: 0,
          showGrid: true,
          cellPx: 50,
          offsetX: 0,
          offsetY: 0,
          feetPerCell: 5,
          rotation: 0,
          imageScale: 1,
          // Jogo novo: tapete de couro, o mesmo da tela de entrada. Sem o campo (arquivos antigos) continua madeira.
          tableStyle: "leather",
        }),
      ],
      mobs: [],
      npcs: [],
      combat: { active: false, round: 0, turnIndex: 0, order: [], turn: 0 },
      rolls: { request: null, reactions: [], outside: "free" },
      weather: sceneWeather(defaultWeather()),
    },
    log: [],
    scenes: [{ id: sceneId, name: "Cena 1" }],
    sceneId,
    worlds: [],
    sharedWorldId: null,
    lootSeconds: 20,
    turnSeconds: 0,
    tables: [],
    kits: [],
    journal: [],
    moments: [],
    clock: defaultClock(),
    rules: { moveOnTurn: false, summonOnTurn: false, effectOnTurn: false, hideFoeHits: false, hideFoeInitiative: false, darkReminder: false },
  };
}

/** Todo o estado da sessão, em memória (ADR-04). */
export class Store {
  players = new Map<string, ServerPlayer>();
  game: GameState = createGame();
  removedMobs = new Map<string, RemovedMob>();
  /** O que cada conjunto pôs na cena aberta (B-89), pelos ids, para o *Desfazer*. */
  kitPlacements = new Map<string, ReadonlySet<string>>();
  /** Cartões das zonas com gatilho (B-93), da cena aberta: só do mestre, fora do arquivo de sessão. */
  zoneAlerts: ZoneAlert[] = [];
  /** Zonas apagadas da cena aberta, para o *Desfazer* trazer de volta com a imagem. */
  removedZones = new Map<string, { zone: TriggerZone; storeyId: string }>();
  /** Quem o mestre acabou de levar a outro andar, e a qual (B-103): o dono lê no próximo envio, e só nele. */
  taken = new Map<string, string>();
  /** Turno devolvido por um "Desfazer": quem vinha depois (`id`) já teve o começo da vez rodado. */
  startedTurn: { turn: number; id: string } | null = null;
  /**
   * Começos de turno já rodados que o *Voltar turno* desfez só na ordem (B-84): ao avançar de novo, não rodam outra vez.
   * `hazards`: os avisos de efeito no chão que estavam abertos nessa vez e voltam com ela.
   */
  rewound: { round: number; id: string; hazards?: HazardWarning[] }[] = [];
  /** A vida de cada um antes da última mudança, para o *Desfazer* (B-84): `before` volta enquanto a vida for a de `after`. `logId`: veio de uma rolagem do log, que reabre junto (B-98). */
  lastHpChange = new Map<string, HpChange>();
  /** O mesmo, da última mudança em lote de cada um (B-86; `group:hp` ou `roll:apply` em vários): `batch` diz quem mudou junto, inclusive quem ficou igual. */
  lastBatchHp = new Map<string, HpChange & { batch: string }>();
  /** Rolagens aplicadas que não mexeram na vida do alvo (já estava com 0, ou cheia), por `rollTargetKey`: reabrem sem devolver nada (B-98). */
  idleApplies = new Set<string>();
  /** Último número usado por template ("Goblin 4" → 4), para não repetir nomes. */
  mobCounters = new Map<string, number>();
  /** Som da mesa (E25). Fica fora do jogo: não vai no arquivo de sessão nem some ao limpar o campo. */
  sound: SoundState = { music: null, ambient: null, ambient2: null, volume: { music: 0.6, ambient: 0.5, ambient2: 0.5, sfx: 0.8 } };
  /** Pasta de sons do mestre (E25); `null` = não configurada. */
  soundsDir: string | null = null;
  /** O que o mestre está mostrando para a mesa; a versão sobe a cada mudança (o servidor reenvia a todos). */
  handout: Handout | null = null;
  handoutVersion = 0;
  /** Diário da campanha (Passo 14): a versão sobe a cada mudança (o servidor reenvia a cada um o que ele pode ler). */
  journalVersion = 0;
  /**
   * Alterações do que vai no arquivo de sessão: sobe a cada ação aceita (menos as de `UNSAVED_ACTIONS`). Igual a
   * `savedRevision` = nada a salvar (mesa recém-aberta, logo depois de salvar ou de carregar um arquivo).
   */
  revision = 0;
  savedRevision = 0;
  /** Terreno pintado a mandar no próximo envio, por andar: só estes pedaços, ou o inteiro (`"all"`). */
  terrainDirty: GroundMarks = new Map();
  /** Relevo a mandar no próximo envio (como o terreno). */
  reliefDirty: GroundMarks = new Map();
  /** Piso a mandar no próximo envio (como o relevo). */
  floorsDirty: GroundMarks = new Map();
  /** Arquivos de áudio da pasta (lista lida no começo e quando o mestre atualiza). */
  soundLibrary: string[] | null = null;
  /** Antispam dos jogadores (E26); os testes zeram para rolar em sequência. */
  rollCooldownMs: number = LIMITS.rollCooldownMs;
  /** Disputa do loot em andamento (uma por vez; não vai no arquivo). `wants`: lootId → ids de jogadores. */
  lootCount: { chestId: string; endsAt: number; wants: Record<string, string[]> } | null = null;
  /** Resultado da última disputa, para a janela de loot. */
  lootResults: LootResults | null = null;
  /** Testes: duração da contagem em ms (no lugar de `game.lootSeconds`). */
  lootMsOverride: number | null = null;
  /** Ficha de antes de um jogador substituir a do personagem pelo arquivo (Fase 4), para o mestre desfazer. Só em memória. */
  sheetUndo = new Map<string, CharacterSheet>();
  /** Relógio da vez (B-96). Fora do jogo: um arquivo carregado no meio do combate começa a contar de novo. */
  turnClock: TurnClock | null = null;
  /** Jogo pausado (Passo 7). Fica fora do jogo: não vai no arquivo de sessão. */
  pause: { message: string } | null = null;
  /** Chamar depois de um tempo; o app troca por um que também manda o estado novo a todos. */
  schedule: (ms: number, fn: () => void) => void = (ms, fn) => {
    setTimeout(fn, ms).unref?.();
  };

  /**
   * Telões (B-94), à parte dos jogadores: quem procura uma pessoa em `players` não os acha, e por isso nenhuma ação,
   * lista, contagem ou arquivo de sessão os alcança. Somem ao desconectar.
   */
  screens = new Map<string, ServerPlayer>();
  /** O andar que todos os telões mostram (`screenStorey.ts` escolhe); o de outra cena não vale. */
  screenStoreyId?: string;

  constructor(readonly maxPlayers: number) {}

  /** O papel é o de jogador, sem personagem: todo filtro que esconde algo dos jogadores esconde do telão. */
  createScreen(): ServerPlayer {
    const screen: ServerPlayer = { id: randomUUID(), name: "Telão", role: "player", token: randomUUID(), sockets: new Set() };
    this.screens.set(screen.id, screen);
    return screen;
  }

  findScreen(token: string): ServerPlayer | undefined {
    for (const screen of this.screens.values()) if (screen.token === token) return screen;
  }

  createPlayer(name: string, role: Role): ServerPlayer {
    const player: ServerPlayer = {
      id: randomUUID(),
      name,
      role,
      token: randomUUID(),
      sockets: new Set(),
    };
    this.players.set(player.id, player);
    return player;
  }

  findGm(): ServerPlayer | undefined {
    for (const p of this.players.values()) if (p.role === "gm") return p;
  }

  findByToken(token: string): ServerPlayer | undefined {
    for (const p of this.players.values()) if (p.token === token) return p;
  }

  /** Jogador importado de um arquivo, ainda sem dono, com este nome (E18). */
  findClaimable(name: string): ServerPlayer | undefined {
    const key = name.toLocaleLowerCase("pt-BR");
    for (const p of this.players.values()) {
      if (p.claimByName && p.sockets.size === 0 && p.name.toLocaleLowerCase("pt-BR") === key) return p;
    }
  }

  connectedPlayerCount(): number {
    let n = 0;
    for (const p of this.players.values()) if (p.role === "player" && p.sockets.size > 0) n++;
    return n;
  }
}

export function toPublic(p: ServerPlayer): PublicPlayer {
  return { id: p.id, name: p.name, role: p.role, connected: p.sockets.size > 0 };
}
