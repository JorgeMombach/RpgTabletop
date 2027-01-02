// Contrato dos eventos Socket.IO (ver SPEC.md §6).
import type { FloorChunks, FloorPart, FloorStroke } from "./floor";
import type { SessionMoment } from "./recap";
import type { SceneFile } from "./sceneFile";
import type { KitArea, KitFile } from "./sceneKit";
import type { ReliefChunks, ReliefStroke } from "./relief";
import type { TerrainChunk, TerrainChunks, TerrainStroke } from "./terrain";
import type {
  Abilities,
  Ability,
  BossPhase,
  ClientState,
  Coins,
  Drawing,
  Handout,
  TableRules,
  Recharge,
  Size,
  TurnAction,
  EffectDamage,
  EffectPreset,
  GameState,
  GridPos,
  MapConfig,
  SceneFrame,
  MapTorchStyle,
  MapTorchColor,
  PublicPlayer,
  Role,
  LightId,
  OutsideRolls,
  RollKind,
  RollShare,
  RollMode,
  AttackElement,
  AttackFx,
  AttackOutcome,
  SoundChannel,
  SoundSource,
  WeatherId,
  ChestStyle,
  ItemPrice,
  LootInput,
  WallStyle,
  PropKind,
  TableRow,
  JournalEntry,
  JournalTag,
  GameClock,
} from "./types";
import type { Bridge } from "./bridge";
import type { House } from "./house";
import type { Ship } from "./ship";
import type { Stair } from "./stair";
import type { FogRect } from "./fog";
import type { SheetCheckItem, SheetImportChoice, SheetKind } from "./sheetFile";
import type { CatalogCollection, CatalogDetails, CatalogLang, ItemDetails, ItemEntry, SpellDetails, SpellEntry } from "./catalog";
import type { SceneGenOptions } from "./sceneGen/options";
import type { WorldGround, WorldPicture, WorldPut, WorldStyle } from "./world";
import type { WorldGenOptions } from "./worldGen/options";
import type { SceneMarker } from "./marker";
import type { TriggerZoneDraft } from "./zone";

export interface JoinPayload {
  name: string;
  sessionToken?: string;
  /** Chave de mestre recebida pelo link `?gm=` (ADR-12). */
  gmKey?: string;
}

export type JoinError = "invalid_name" | "room_full";

export type JoinResult = { ok: true; self: PublicPlayer; sessionToken: string } | { ok: false; error: JoinError };

/** Entrada do telão (B-94): `screenToken` é o da entrada de antes, para a página que caiu tomar o próprio lugar. */
export interface ScreenJoinPayload {
  screenToken?: string;
}

export type ScreenJoinResult = { ok: true; screenToken: string } | ActionFailure;

export interface Toast {
  kind: "info" | "error";
  text: string;
}

/** Dados editáveis de um combatente (mob ou aliado). */
/** Ataque como vem do formulário: nome e bônus e/ou dano. */
export interface AttackInput {
  name: string;
  bonus?: number | null;
  damage?: string;
  /** B-30: efeito no mapa; `null` ou ausente = adivinhar pelo nome. */
  element?: AttackElement | null;
}

export interface CombatantInput {
  name: string;
  hpMax: number;
  /** Bônus de iniciativa. */
  dexMod: number;
  /** Classe de armadura; `null` apaga. */
  ac?: number | null;
  /** Atributos preenchidos (os que faltarem ficam vazios); `{}` apaga todos. */
  abilities?: Abilities;
  /** Tamanho (padrão: médio). */
  size?: Size;
  color?: string;
  /** dataURL já reduzido no cliente; `null` remove o avatar. */
  avatar?: string | null;
  /** Marca de animal (E21). */
  animal?: boolean;
  /** Chefe (mob/NPC): moldura de ouro no mapa e fita com o nome, para todos. */
  boss?: boolean;
  /** Visão no escuro (só personagens dos jogadores). */
  darkvision?: boolean;
  /** Ataques salvos (só o mestre, ao criar mob ou NPC e no template). No template, `[]` apaga. */
  attacks?: AttackInput[];
  /** Chefe: as próximas fases (só mob, NPC e template; só o mestre). `[]` apaga. */
  phases?: BossPhase[];
  /** Mob ou NPC já criado oculto (E21; ignorado em aliados). */
  hidden?: boolean;
  /** Descrição que todos veem; vazio apaga. */
  description?: string;
  /** Notas do mestre (só ele envia e só ele vê); vazio apaga. */
  gmNotes?: string;
}

/** Régua em células (as pontas ficam no centro dos quadrados). */
export interface Ruler {
  from: GridPos;
  to: GridPos;
}

/** Ping no mapa: ponto em células (com fração), efêmero, para todos verem por uns segundos. */
export interface MapPoint {
  col: number;
  row: number;
}

export interface PingBroadcast {
  playerId: string;
  name: string;
  at: MapPoint;
  /** "Olhem aqui" (Passo 7, só o mestre): o mapa de cada um desliza até o ping. */
  look?: boolean;
  /** Só para o mestre que chamou: os jogadores que estão em outro andar e não viram (B-88). */
  away?: string[];
  /** Cor do token do personagem de quem pingou (B-61); ausente = mestre ou jogador sem personagem. */
  color?: string;
}

/** O mestre levou alguém a outro andar (B-103): só para o dono. */
export interface StoreyTaken {
  names: string[];
  storey: string;
}

export interface RulerBroadcast {
  playerId: string;
  name: string;
  ruler: Ruler | null;
}

/** Formas de área do D&D 5e (E17). */
export type AreaKind = "cone" | "sphere" | "cylinder" | "line" | "cube";

/**
 * Área de magia, efêmera como a régua. Origem em células (múltiplos de 0,5: centro ou canto de
 * um quadrado), direção em radianos (0 = para a direita) e tamanho em pés: raio da esfera/cilindro,
 * comprimento do cone/linha, lado do cubo.
 */
export interface Area {
  kind: AreaKind;
  origin: { col: number; row: number };
  angle: number;
  feet: number;
}

export interface AreaBroadcast {
  playerId: string;
  name: string;
  area: Area | null;
  /** Magia de onde a área veio (B-98). Só a do jogador: a do mestre não sai dele. */
  spell?: string;
}

/** Terreno que chega ao cliente: `reset` = este é o terreno inteiro (troque o seu); senão, só estes pedaços (`null` = apagado). */
export interface TerrainBroadcast {
  reset: boolean;
  chunks: Record<string, TerrainChunk | null>;
}

/** Relevo: o inteiro (`reset`) ao entrar ou trocar de cena; depois, só os pedaços que mudaram (`null` = sem relevo). */
export interface ReliefBroadcast {
  reset: boolean;
  chunks: Record<string, string | null>;
}

/** Piso: como o relevo (o inteiro ao entrar ou trocar de cena; depois, só os pedaços que mudaram). */
export interface FloorBroadcast {
  reset: boolean;
  chunks: Record<string, string | null>;
}

export interface MapImagePayload {
  version: number;
  image: string | null;
}

/**
 * Cena que a página do mestre fotografa para a conversa com a IA (ADR-29), aberta na mesa ou não: o estado que o mestre
 * teria com ela aberta, só com o mapa, e a área em casas.
 */
export interface PhotoRequest {
  state: ClientState;
  image: string | null;
  terrain: TerrainChunks;
  relief: ReliefChunks;
  floors: FloorChunks;
  area: { col: number; row: number; cols: number; rows: number };
}

/** A foto em base64, ou por que não deu (a planta vai no lugar). */
export type PhotoAnswer = { ok: true; jpeg: string } | { ok: false };

/** Ajustes do mapa; `frame: null` tira a moldura. */
export type GridInput = Partial<
  Pick<MapConfig, "showGrid" | "cellPx" | "offsetX" | "offsetY" | "rotation" | "imageScale" | "wallStyle" | "tableStyle" | "gridColor" | "grid">
> & { frame?: SceneFrame | null };

export interface TemplateInput extends CombatantInput {
  /** Presente = edição; ausente = criação. */
  id?: string;
  notes?: string;
}

/** O andar em que a ação cria (B-88); ausente = o que a pessoa vê. O *Desfazer* sempre manda, porque ela pode já ter trocado. */
export interface InStorey {
  storeyId?: string;
}

/** Pedaços do chão como estavam (`null` = não existia). Com `after`, só volta o que ainda está como a passada deixou. */
interface Restored<Chunk> extends InStorey {
  chunks: Record<string, Chunk | null>;
  after?: Record<string, Chunk | null>;
}

/** Payload de cada ação que altera o estado. Toda ação responde com `ActionResult`. */
export interface ActionPayloads {
  /** Importa um arquivo de fichas (Fase 4); `choices`: o que fazer com cada ficha diferente da mesa, pelo id do arquivo. */
  "sheets:import": { file: unknown; choices?: Record<string, SheetImportChoice> };
  /** Mestre: volta a ficha que um jogador substituiu pela do arquivo. */
  "sheet:undo": { id: string };
  "template:upsert": TemplateInput;
  /**
   * Mestre: copia um monstro do catálogo para o bestiário (Passo 12), com o nome no idioma dele. `place`: quantos
   * mobs já pôr em campo. Se o monstro já está no bestiário, `place` usa o modelo de lá e `copy` cria outra cópia.
   */
  "catalog:add": { entryId: string; lang: CatalogLang; place?: number; copy?: boolean };
  /** Mestre: volta os números de um modelo copiado do catálogo aos originais (nome, cor e imagem ficam). */
  "template:restore": { id: string; lang: CatalogLang };
  "template:remove": { id: string };
  "mob:addFromTemplate": { templateId: string; qty: number; hidden?: boolean };
  "mob:add": CombatantInput;
  /** Remove um mob ou NPC (o "Desfazer" vale para os dois). */
  "mob:remove": { id: string };
  "mob:restore": { id: string };
  "npc:add": CombatantInput;
  /** Um NPC com os dados do template (sem número no nome). */
  "npc:addFromTemplate": { templateId: string; hidden?: boolean };
  /**
   * Conjura `qty` combatentes do lado de `summonerId` (E21): quem controla o conjurador controla os conjurados.
   * `near` (padrão): com o conjurador no mapa, aparecem nas casas livres mais perto dele; `false` = fora do mapa,
   * para quem conjurou escolher onde (alcance da magia: o app não limita).
   */
  "summon:add": CombatantInput & {
    summonerId: string;
    qty: number;
    concentration?: boolean;
    /** Duração em rounds; ausente ou `null` = sem duração. */
    rounds?: number | null;
    near?: boolean;
  };
  /** Oculta ou revela um mob/NPC (E21). Revelar com a iniciativa em andamento rola a dele. */
  "combatant:setHidden": { id: string; hidden: boolean };
  "ally:create": CombatantInput;
  "ally:remove": { id: string };
  /** Mestre: passa o personagem (com ficha, conjurados e efeitos dele) para outro jogador conectado (B-64). */
  /** `swap`: quem recebe já tem personagem, e os dois trocam (B-84). */
  /** Mestre: tira da lista *Na sessão* um jogador que já saiu. O personagem dele fica na mesa, sem dono. */
  "player:remove": { id: string };
  "ally:transfer": { id: string; playerId: string; swap?: boolean };
  "combatant:update": { id: string } & Partial<CombatantInput>;
  "hp:change": { id: string; delta: number };
  "hp:set": { id: string; value: number };
  "hp:full": { id: string };
  /** Desfaz a última mudança de vida, se nada mexeu nela depois (B-84). */
  "hp:undo": { id: string };
  /** Vida temporária: o valor novo substitui o anterior (não soma); 0 apaga. */
  "hp:temp": { id: string; value: number };
  /** Marca os testes contra a morte (0 a 3 cada) de quem está com 0 de vida. */
  "death:set": { id: string; successes: number; failures: number };
  /** Acende ou apaga a tocha do combatente. */
  "torch:set": { id: string; lit: boolean };
  /** Alcance/aura em pés em volta do token; null apaga. `color`: cor do círculo (null = a do token; ausente = mantém). */
  "aura:set": { id: string; feet: number | null; color?: string | null };
  /**
   * `hidden` e `asId` só valem para o mestre (rolagem oculta; rolar como um combatente).
   * Com combate ativo, jogador só rola na própria vez, num pedido do mestre ou na reação (E16).
   */
  /** `name`: o que rolou (arma, magia, habilidade), na frente do rótulo no log: "Bola de fogo · Dano". */
  "dice:roll": {
    expr: string;
    mode?: RollMode;
    hidden?: boolean;
    /** Jogador: rolagem às cegas, só o mestre vê o resultado. */ secret?: boolean;
    asId?: string | null;
    kind?: RollKind;
    crit?: boolean;
    check?: Ability;
    death?: boolean;
    name?: string;
    /** B-30: alvos (combatentes) e/ou área mirada, e como o efeito é desenhado; só em ataque, dano ou cura. */ targetIds?: string[];
    targetEffectId?: string;
    /** Área só marcada no mapa, sem ser um efeito fixado (B-97): no dano, quem está dentro vira alvo. Ignorada no resto. */
    targetArea?: Area;
    fx?: AttackFx;
  };
  /** B-30: acertou ou errou num ataque do log (quem rolou ou o mestre); `null` tira a marcação. */
  "roll:outcome": { logId: string; outcome: AttackOutcome | null };
  /**
   * B-67/B-87: resolve alvos de uma cura ou dano do log: o total (`share` ausente = "full"), metade (para baixo) ou
   * nada, este dois só em dano. Só quem edita todos os alvos, cada um uma vez; um inválido recusa a lista inteira.
   */
  "roll:apply": { logId: string; targetIds: string[]; share?: RollShare };
  /** Desfaz um alvo do `roll:apply` (B-98): devolve a vida, se nada mexeu nela depois, e a escolha na linha. */
  "roll:reopen": { logId: string; targetId: string };
  /** Mestre: pede uma rolagem fora da vez; `playerIds` vazio = todos os jogadores. */
  "roll:request": { label: string; playerIds: string[] };
  /** Mensagem no log; `to`: sussurro (jogador → "gm"; mestre → id do jogador). */
  "chat:send": { text: string; to?: string };
  /** Mestre: pausa o jogo para todos (com um aviso opcional) ou retoma (Passo 7). */
  "pause:set": { paused: boolean; message?: string };
  "roll:cancel": Record<string, never>;
  /** Mestre: rolagens dos jogadores fora de combate (livres, só com pedido ou travadas). */
  "roll:outside": { mode: OutsideRolls };
  /** Jogador: usa a reação do round (libera rolar até o turno mudar). */
  "reaction:use": Record<string, never>;
  "battle:setMap": { image: string | null };
  /**
   * Mapa do Dungeondraft e similares (Passo 9): imagem e grid de uma vez; `walls` (se vier) substitui as paredes
   * e portas da cena; `torches` (se vier) entra junto com as tochas que já estão. Tudo ou nada.
   */
  "map:importUvtt": {
    image: string;
    cellPx: number;
    walls?: { from: GridPos; to: GridPos; door?: { open: boolean } }[];
    torches?: { col: number; row: number }[];
  };
  "battle:grid": GridInput;
  /**
   * `pos: null` tira o token do mapa. `path` (B-85): as casas do caminho, da atual até `pos`; avisa do efeito com dano
   * que atravessou e soma no andado da vez. Sem ele, o token é largado direto em `pos`: não atravessa nada nem soma.
   */
  "token:move": { id: string; pos: GridPos | null; path?: GridPos[] };
  /**
   * Ações em lote (B-86, docs/design/selecao-multipla.md): conferem todos os `ids` e só então aplicam (tudo ou nada).
   * `group:move`: o líder (um dos `ids`) vai para `pos` e os outros mantêm a formação; quem não cabe vai para a casa
   * livre mais perto. `pos: null` tira todos do mapa. Permissão, pausa e vez como em `token:move`. Cada um soma o
   * andado em linha reta; com `direct` (Ctrl ao soltar), não soma, e o aviso vale só para a casa de chegada.
   */
  "group:move": { leaderId: string; ids: string[]; pos: GridPos | null; direct?: boolean };
  /**
   * Mestre: leva o grupo a outro andar (B-88), cada um na mesma casa ou na livre mais perto: vai inteiro ou não vai. Quem já
   * está lá fica onde está. Não conta como entrar em zona nem em efeito.
   */
  "group:storey": {
    ids: string[];
    storeyId: string;
    /** O primeiro da lista vai para esta casa, e quem saiu do mesmo andar mantém a formação em volta dele (B-104). */
    at?: GridPos;
  };
  /** Soma o mesmo valor à vida de todos (negativo = dano), como `hp:change`. */
  "group:hp": { ids: string[]; delta: number };
  /** Desfaz de uma vez o último `group:hp` de todos; recusa inteiro se a vida de algum mudou depois. */
  "group:hpUndo": { ids: string[] };
  /** Põe ou tira a condição pelo nome, sem diferenciar maiúsculas; ao tirar, quem não tem fica como está. */
  "group:condition": { ids: string[]; name: string; on: boolean; rounds?: number | null };
  /** Mestre: oculta ou revela mobs e NPCs. */
  "group:hidden": { ids: string[]; hidden: boolean };
  /** Mestre: remove mobs e NPCs (com os invocados deles), com o mesmo *Desfazer* de `mob:remove`. */
  "group:remove": { ids: string[] };
  "group:restore": { ids: string[] };
  /** Zera quanto o token andou na vez (andou errado e voltou). */
  "token:resetWalk": { id: string };
  /** Altura e direção do token (Passo 10); `null` volta ao chão / tira a direção. */
  "token:pose": { id: string; elevation?: number | null; facing?: number | null };
  /** Mestre: o grupo todo (personagens e conjurados) chega junto em volta desta casa (ao abrir uma cena). */
  "allies:gather": { at: GridPos };
  /** Rola d20 + mod. DES para um combatente. */
  "init:roll": { id: string };
  /** Mestre: rola para todos os mobs; `grouped` = uma rolagem por template. */
  "init:rollMobs": { grouped?: boolean };
  /** Valor digitado (dado físico); `null` tira da ordem. */
  "init:set": { id: string; value: number | null };
  /** Mestre: reordenação manual (desempate). */
  "init:move": { id: string; toIndex: number };
  /** Mestre: zera todas as iniciativas, rola mobs e NPCs e pausa o combate até os jogadores rolarem. */
  "init:rerollAll": { grouped?: boolean };
  "combat:start": Record<string, never>;
  "combat:next": Record<string, never>;
  "combat:prev": Record<string, never>;
  /** Encerra o combate: zera round e iniciativas, mantém os combatentes. */
  "combat:end": Record<string, never>;
  /** Quem está na vez (dono ou mestre) encerra a própria vez: o turno avança como no Próximo turno. */
  "combat:pass": Record<string, never>;
  /** Quem está na vez passa a agir depois de `afterId` (que ainda vai agir neste round). */
  "combat:delay": { afterId: string };
  /** Marca ou desmarca uma ação gasta na vez. */
  "turn:use": { id: string; what: TurnAction; used: boolean };
  /** Slots de um nível: máximo e/ou usados. Só aliados. */
  "slot:set": { id: string; level: number; max?: number; used?: number };
  /** Todos os slots disponíveis de novo. */
  "slots:restore": { id: string };
  /** Vida cheia + slots recuperados (o jogador decide quando). */
  "ally:restoreAll": { id: string };
  /** Com `spellId`, edita a magia (B-42); sem, cria. */
  "spell:add": {
    id: string;
    spellId?: string;
    name: string;
    level: number;
    note?: string;
    bonus?: number | null;
    damage?: string;
    element?: AttackElement | null;
  };
  /** Copia uma magia do catálogo para a ficha (B-90). `bonus` e `damage` são os da pessoa; sem `damage`, vale o do catálogo. */
  "spell:addFromCatalog": { id: string; entryId: string; lang: CatalogLang; bonus?: number | null; damage?: string };
  "spell:remove": { id: string; spellId: string };
  /** Recurso com usos: sem `resourceId` cria; com, edita. */
  "resource:upsert": { id: string; resourceId?: string; name: string; max: number; recharge: Recharge; rechargeOn?: number; damage?: string };
  /** Gasta (`delta` > 0) ou recupera (`delta` < 0) usos. */
  "resource:use": { id: string; resourceId: string; delta: number };
  "resource:remove": { id: string; resourceId: string };
  /** Descanso: curto recupera os recursos de descanso curto; longo recupera tudo (vida, slots, recursos) e zera a vida temporária. */
  /** Descanso de um combatente: o dono (fora de combate) ou o mestre. Vai para o log. */
  rest: { id: string; kind: "short" | "long" };
  /** Mestre: o mesmo descanso para todos os aliados (personagens e invocados). */
  "rest:all": { kind: "short" | "long" };
  "attack:upsert": AttackInput & { id: string; attackId?: string };
  "attack:remove": { id: string; attackId: string };
  /** Rolagem salva na ficha (Passo 8); com `rollId`, edita. */
  "savedRoll:upsert": { id: string; rollId?: string; name: string; expr: string };
  "savedRoll:remove": { id: string; rollId: string };
  /** Com `bonus` e/ou `damage`, o item é uma arma (pode ser empunhada); sem eles, item comum. */
  "item:upsert": {
    id: string;
    itemId?: string;
    name: string;
    qty: number;
    note?: string;
    bonus?: number | null;
    damage?: string;
    element?: AttackElement | null;
    /** CA, peso e preço (B-100): ausente fica como está; `null` (ou CA vazia) tira. */
    ac?: string | null;
    weight?: number | null;
    price?: ItemPrice | null;
  };
  /**
   * Cópia de um item do catálogo (B-100). `damage`: ausente = o do catálogo; vazio = sem dano. Repetir soma na
   * quantidade, se a cópia da ficha não foi editada.
   */
  "item:addFromCatalog": { id: string; entryId: string; lang: CatalogLang; qty: number; bonus?: number | null; damage?: string };
  /** Empunhar ou guardar uma arma do inventário: empunhada, entra nos ataques. */
  "item:wield": { id: string; itemId: string; wielded: boolean };
  "item:remove": { id: string; itemId: string };
  /** Mestre: o item não identificado passa a ser o que é de verdade, para o dono também. Não tem volta. */
  "item:identify": { id: string; itemId: string };
  /** B-67: usar item de cura (dano + efeito cura): rola a cura nos alvos (sem alvo, no dono) e tira 1 da quantidade. */
  "item:use": { id: string; itemId: string; targetIds?: string[]; fx?: AttackFx };
  /** Moedas: substitui as quantidades (vazio = 0). */
  "coins:set": { id: string; coins: Coins };
  /** `rounds` ausente ou `null` = sem duração (fica até alguém tirar). */
  "condition:add": { id: string; name: string; rounds?: number | null };
  "condition:remove": { id: string; conditionId: string };
  /**
   * Fixa uma área como efeito no mapa (E19). Jogador: `casterId` tem que ser um personagem dele.
   * `concentration` exige conjurador e dá a ele a condição *Concentração*, se ainda não tiver.
   */
  "effect:add": {
    name: string;
    preset: EffectPreset;
    color?: string;
    area: Area;
    casterId?: string | null;
    rounds?: number | null;
    concentration?: boolean;
    /** A área acompanha o token de quem conjurou. */
    follow?: boolean;
    /** Dano por turno de quem começa o turno ou entra na área (B-27). */
    damage?: EffectDamage | null;
  };
  /** Muda ou tira (`null`) o dano por turno do efeito (B-27): quem criou ou o mestre. */
  "effect:damage": { id: string; damage: EffectDamage | null };
  /**
   * Aviso de efeito no chão (B-27): rola o dano no servidor e tira da vida. `half` = metade (arredonda para baixo);
   * `value` = o valor digitado no lugar da rolagem. Mestre em qualquer um; jogador só nos próprios aliados.
   */
  "hazard:apply": { id: string; half?: boolean; value?: number };
  /** Ignora o aviso (não mexe na vida). */
  "hazard:dismiss": { id: string };
  /**
   * Leva o efeito para outra origem (B-60), em casas, livre (centésimos). Quem criou ou o mestre; na vez, se a regra
   * pedir. Pintura, névoa e efeito que anda com o token não se movem (`effectMovable`).
   */
  "effect:move": { id: string; origin: { col: number; row: number } };
  /** Prende o efeito ao token de quem conjurou (anda junto) ou solta. */
  "effect:follow": { id: string; follow: boolean };
  /**
   * Muda o estado de um efeito (E24): mesma área, outro tipo (ex.: Graxa → Fogo, Água → Eletrificado).
   * Qualquer um pode transformar um efeito ligado (é a magia de quem transforma); quem transforma passa a
   * controlar o efeito. `revert` = quando o novo estado acabar, volta ao de antes em vez de sumir.
   */
  "effect:transform": {
    id: string;
    preset: EffectPreset;
    name?: string;
    color?: string;
    casterId?: string | null;
    rounds?: number | null;
    concentration?: boolean;
    revert?: boolean;
    /** Dano por turno do estado novo (B-27); ausente = o estado novo não dá dano. */
    damage?: EffectDamage | null;
  };
  "effect:toggle": { id: string; active: boolean };
  /**
   * Mestre: pincel de efeitos. Pintar junta as casas na pintura ligada do mesmo tipo (e cor), ou cria uma.
   * `erase`: tira as casas das pinturas (só das do tipo, se vier `preset`); a que ficar sem casas some. Casas achatadas: col0, row0, col1, row1…
   */
  "effect:paint": InStorey & { cells: number[]; preset?: EffectPreset; color?: string; erase?: boolean };
  /** Mestre: toca em loop num canal (troca o que estava tocando). */
  "sound:play": { channel: SoundChannel; source: SoundSource };
  "sound:stop": { channel: SoundChannel };
  /** Mestre: volume do canal para a mesa toda (0–1). Cada pessoa ainda tem o próprio volume geral. */
  "sound:volume": { channel: SoundChannel | "sfx"; value: number };
  /** Mestre: relê a pasta de sons (arquivos copiados direto para lá). */
  "sound:refresh": Record<string, never>;
  /**
   * Mestre: clima e hora do dia do mapa (E26, B-31); só os campos enviados mudam. `kind: null` = sem clima. `minutes`: hora
   * do dia (0 a 1439), que é a hora do jogo (relógio único, B-32: muda a hora no mesmo dia). `light`: atalho para a hora
   * de uma luz (`LIGHT_PRESETS`). `indoor`: cena fechada (sempre escura).
   */
  "weather:set": { kind?: WeatherId | null; intensity?: number; wind?: number; minutes?: number; moon?: boolean; light?: LightId; indoor?: boolean };
  "effect:remove": { id: string };
  /**
   * Limpa o campo para a próxima batalha: tira mapa, mobs, NPCs, iniciativa e posições.
   * Mantém jogadores, aliados (vida/slots/magias), grid e log; templates se `keepTemplates`.
   */
  "battle:clear": { keepTemplates: boolean };
  /** Desenho no mapa (traço, seta, círculo). Jogador: só seta, e o servidor marca de quem é (`authorId`). */
  "draw:add": InStorey & Omit<Drawing, "id" | "authorId">;
  /** Mestre apaga qualquer desenho; jogador, só as próprias setas. */
  "draw:remove": { id: string };
  /** Mestre: apaga todos os desenhos. Jogador: apaga as próprias setas. */
  "draw:clear": Record<string, never>;
  /**
   * Borracha: apaga por onde passa o caminho `points` (x, y em pixels do mapa) com raio `radius`. Traço
   * livre é cortado; seta e círculo tocados somem inteiros. Jogador: só nas próprias setas.
   */
  "draw:erase": { points: number[]; radius: number };
  /** Mestre: linha de correnteza da água (x, y em casas, no sentido em que a água corre). */
  "current:add": InStorey & { points: number[] };
  /** Mestre: apaga linhas de correnteza. */
  "current:remove": { ids: string[] };
  /** Pontes (docs/design/pontes.md): pôr, mudar (pontas, largura ou tipo) e apagar. */
  "bridge:add": InStorey & Omit<Bridge, "id">;
  "bridge:update": { id: string } & Partial<Omit<Bridge, "id">>;
  "bridge:remove": { ids: string[] };
  /**
   * Mestre: navios (docs/design/navio.md): pôr, mudar e apagar. Sem `size`, a escuna grande; sem `rotation`, proa para a
   * direita; sem `seed`, sorteada; sem `rigging`, com mastros e velas.
   */
  "ship:add": InStorey & Pick<Ship, "kind" | "col" | "row"> & Partial<Omit<Ship, "id">>;
  "ship:update": { id: string } & Partial<Omit<Ship, "id">>;
  "ship:remove": { ids: string[] };
  /** Mestre: casas só de telhado (docs/design/gerador.md). Sem `cover`, telha de barro; sem `rotation`, reta; sem `seed`, sorteada; sem `blocks`, tapa a visão. */
  "house:add": InStorey & Pick<House, "model" | "col" | "row"> & Partial<Omit<House, "id">>;
  "house:update": { id: string } & Partial<Omit<House, "id">>;
  "house:remove": { ids: string[] };
  "stair:add": InStorey & Omit<Stair, "id">;
  "stair:update": { id: string } & Partial<Omit<Stair, "id">>;
  "stair:remove": { ids: string[] };
  /**
   * Mestre: liga a escada a outro andar (`to`; `null` desliga) e libera ou fecha para os jogadores (`open`, B-88). Muda só o
   * que vier. Liberar ou fechar vale também para a escada de volta: ninguém fica preso do outro lado.
   */
  "stair:link": { id: string; to?: { storeyId: string; pos: GridPos } | null; open?: boolean };
  /** Mestre: põe no andar de destino a escada de volta, já ligada a este. */
  "stair:linkBack": { id: string };
  /** O token que está na escada vai para o andar dela. Permissão, pausa e vez como em `token:move`; não soma no andado. */
  "stair:use": { id: string; combatantId: string };
  /** Troca os pontos de uma linha (continuar pela ponta; desfazer a continuação). */
  "current:update": { id: string; points: number[] };
  /** Mestre: parede (ou porta, fechada) de um canto do grid a outro. */
  /** Mestre: tocha fixa em qualquer ponto do mapa (em casas). */
  "maptorch:add": InStorey & { col: number; row: number; style: MapTorchStyle; color?: MapTorchColor; facing?: number; out?: true };
  /** Mestre: arrasta a tocha. */
  "maptorch:move": { id: string; col: number; row: number; facing?: number };
  /** Mestre: tira uma tocha (desfazer a que acabou de pôr). */
  "maptorch:remove": { id: string };
  /** Apaga ou reacende uma tocha do mapa, sem tirá-la do lugar. */
  "maptorch:light": { id: string; lit: boolean };
  /** Mestre: borracha nas tochas (`points` = col, row em casas): a tocha tocada some. */
  "maptorch:erase": { points: number[]; radius: number };
  /** Mestre: apaga todas as tochas da cena. */
  "maptorch:clear": Record<string, never>;
  /** Mestre: põe um marcador na cena ou, com `id`, troca o que existe por inteiro (B-91). */
  "marker:put": InStorey & Omit<SceneMarker, "id"> & { id?: string };
  "marker:remove": { id: string };
  /** Mestre: cria a zona com gatilho ou, com `id`, troca a que existe por inteiro (B-93). */
  "zone:put": InStorey & TriggerZoneDraft;
  "zone:remove": { id: string };
  /** Mestre: arma de novo a que já avisou, ou a deixa sem avisar. */
  "zone:arm": { id: string; armed: boolean };
  /** Mestre, no cartão de quem entrou (`id` do aviso): mostra à mesa o texto e a imagem da zona. */
  "zone:show": { id: string };
  /** Mestre, no cartão: leva quem entrou à casa da zona (`target`) ou de volta à entrada (`entrance`). */
  "zone:send": { id: string; to: "target" | "entrance" };
  "zone:dismiss": { id: string };
  /** Mestre: baú novo (nome "Baú", destrancado, visível, vazio) numa casa livre. */
  "chest:add": InStorey & { col: number; row: number; style: ChestStyle };
  /** Mestre: edita o baú; `loot` substitui o que tinha. */
  "chest:update": { id: string; name: string; style: ChestStyle; locked: boolean; hidden: boolean; loot: LootInput[] };
  /** Mestre (B-57): revela/esconde ou tranca/destranca o baú direto (do menu no mapa), sem mexer no resto. */
  "chest:set": { id: string; hidden?: boolean; locked?: boolean };
  "chest:move": { id: string; col: number; row: number };
  "chest:remove": { id: string };
  /** Abrir o baú (qualquer um; trancado, só o mestre): abre para todos e, na primeira vez, começa a contagem. */
  "chest:open": { id: string };
  /** Durante a contagem: marcar ou desmarcar interesse numa coisa do baú. */
  "loot:want": { chestId: string; lootId: string; want: boolean };
  /** Depois da contagem: levar (pilha: `qty` unidades; sem `qty`, tudo). */
  "loot:take": { chestId: string; lootId: string; qty?: number };
  /** Mestre, a qualquer hora: dar para um personagem (sai da disputa). */
  "loot:give": { chestId: string; lootId: string; to: string; qty: number };
  /** Mestre: encerrar a contagem agora. */
  "loot:end": Record<string, never>;
  /** Mestre: segundos para escolher o loot (0 = sem contagem). */
  "loot:seconds": { seconds: number };
  /** Mestre: segundos de cada vez dos jogadores em combate (0 = sem relógio). */
  "turn:seconds": { seconds: number };
  /** Mestre: cria (sem `id`) ou edita uma tabela aleatória (Passo 13). */
  "table:upsert": { id?: string; name: string; kind: "text" | "loot"; rows: TableRow[] };
  "table:remove": { id: string };
  /** Mestre: rola a tabela; `public` = todos veem (a tabela lembra a escolha). */
  "table:roll": { id: string; public: boolean };
  /**
   * Mestre: cria (sem `id`) ou edita uma entrada do diário (Passo 14). `recapUpTo`: a entrada nova é um resumo da sessão
   * (B-95) com os momentos até este, que saem da lista.
   */
  "journal:upsert": {
    id?: string;
    title: string;
    tag: JournalTag;
    text: string;
    note?: string;
    shared?: boolean;
    done?: boolean;
    day?: number | null;
    recapUpTo?: string;
  };
  /** Mestre: libera ou recolhe uma entrada para os jogadores. */
  "journal:share": { id: string; shared: boolean };
  "journal:remove": { id: string };
  /** Mestre: uma passada do pincel de terreno (criação de mapa). */
  "terrain:paint": TerrainStroke;
  /** Mestre: repõe pedaços do terreno como estavam (`null` = apagar o pedaço); usado pelo Desfazer. */
  "terrain:restore": Restored<TerrainChunk>;
  /** Mestre: apaga todo o terreno da cena. */
  "terrain:clear": Record<string, never>;
  /** Mestre: uma passada do pincel de relevo (docs/design/relevo.md). */
  "relief:paint": ReliefStroke;
  /** Mestre: repõe pedaços do relevo como estavam (`null` = apagar o pedaço); usado pelo Desfazer. */
  "relief:restore": Restored<string>;
  /** Mestre: aplaina todo o relevo da cena. */
  "relief:clear": Record<string, never>;
  /** Mestre: uma passada de piso (docs/design/pisos.md): pincel, retângulo ou cômodo. */
  "floor:paint": FloorStroke;
  /** Mestre: repõe pedaços do piso como estavam (`null` = apagar o pedaço); usado pelo Desfazer. */
  "floor:restore": Restored<string>;
  /** Mestre: apaga todo o piso da cena, ou só o de dentro ou só o calçamento. */
  "floor:clear": { only?: FloorPart };
  /** Mestre: acerta a hora do jogo (Passo 15) e se ela aparece no topo da mesa; a luz de todas as cenas segue (B-32). */
  "clock:set": { clock: GameClock };
  /** Mestre: avança a hora do jogo (descanso, viagem). */
  "clock:advance": { minutes: number };
  /** Mestre: traça parede, porta ou janela; porta e janela por cima de paredes alinhadas cortam essas paredes (docs/design/paredes.md). */
  "wall:add": InStorey & { from: GridPos; to: GridPos; door?: boolean; window?: boolean; thickness?: number; style?: WallStyle };
  /** Mestre: fecha ou abre a persiana da janela. */
  "window:set": { id: string; closed: boolean };
  /** Mestre: troca o desenho das paredes (e portas); `null` volta ao desenho da cena. */
  "wall:style": { ids: string[]; style: WallStyle | null };
  "wall:remove": { id: string };
  /** Mestre: borracha nas paredes (`points` = col, row em casas). Parede é cortada; porta tocada some inteira. */
  "wall:erase": { points: number[]; radius: number };
  /** Mestre: liga ou desliga a névoa de guerra da cena. */
  "fog:set": { enabled: boolean };
  /** Mestre: revela (ou cobre) retângulos de casas. */
  "fog:paint": { reveal: boolean; rects: FogRect[] };
  /** Mestre: revela (ou cobre) o cômodo da casa: até as paredes e portas fechadas. */
  "fog:room": { cell: GridPos; reveal: boolean };
  /** Mestre: liga ou desliga a visão dos personagens (os aliados revelam em volta deles). */
  "fog:vision": { enabled: boolean };
  /** Mestre: alcance da visão dos personagens na cena, em pés (`null` = pela luz do clima). */
  "fog:range": { feet: number | null };
  /** Mestre: cobre o mapa inteiro de novo (e esquece o que foi explorado). */
  "fog:reset": Record<string, never>;
  /** Mestre: liga ou desliga regras da mesa (só as que vierem). */
  "rules:set": Partial<TableRules>;
  /** Mestre: mostra para a mesa (abre na tela de todos); substitui o que estava sendo mostrado. `playerIds`: só para estes (B-92). */
  "handout:show": { title?: string; text?: string; image?: string; playerIds?: string[] };
  /** Mestre: para de mostrar (fecha na tela de todos). */
  "handout:close": Record<string, never>;
  /** Mestre: cena nova, vazia (mesmo grid da atual); não troca para ela. `frame`: `null` = sem moldura; ausente = a da atual. */
  "scene:add": { name: string; frame?: SceneFrame | null };
  /** Mestre: cena nova gerada (docs/design/gerador.md), a mesma da prévia; não troca para ela. */
  "scene:generate": SceneGenOptions & {
    name: string;
    /** Nasce coberta pela névoa (os jogadores não veem a planta). */
    fog?: boolean;
    /** Coberta, os personagens já revelam em volta deles (B-102); sem isto, os jogadores ficam no escuro até o mestre revelar. */
    vision?: boolean;
  };
  /** Mestre: mapa do mundo novo, gerado (docs/design/mundo.md), o mesmo da prévia. */
  "world:generate": WorldGenOptions & { name: string; style: WorldStyle };
  /** Mestre: mapa do mundo novo, com o mapa do mestre no lugar da terra gerada. */
  "world:import": WorldPicture & { name: string; style: WorldStyle };
  /** Mestre: qual mundo os jogadores abrem no botão *Mapa do mundo* (`null` = nenhum). */
  "world:share": { id: string | null };
  /** Mestre: outra imagem num mundo feito de imagem. Tudo fica; em outro formato, na mesma posição proporcional. */
  "world:image": WorldPicture & { id: string };
  "world:rename": { id: string; name: string };
  /** Mestre: apaga o mapa do mundo inteiro; as cenas a que ele levava ficam. */
  "world:delete": { id: string };
  /** Mestre: troca o desenho do mundo, sem mexer nele. */
  "world:style": { id: string; style: WorldStyle };
  /** Mestre: cria ou muda um nome, lugar ou marcador do mundo `id`. */
  "world:put": { id: string } & WorldPut;
  /** Mestre: apaga um nome, lugar ou marcador. */
  "world:remove": { id: string; itemId: string };
  /** Mestre: cópia de uma cena como preparo (B-89): criaturas novas em folha, nada dos jogadores; não troca para ela. */
  "scene:duplicate": { id: string };
  /** Mestre: cena nova a partir do arquivo de `scene:export` (validado inteiro antes); não troca para ela. */
  "scene:import": { file: unknown };
  /**
   * Mestre: guarda como conjunto (B-89) o que está na área, menos os ids de `without` e o que depende deles
   * (`kitPiecesIn`). Devolve o id do conjunto.
   */
  "kit:save": { name: string; area: KitArea; without?: string[] };
  "kit:rename": { id: string; name: string };
  "kit:remove": { id: string };
  /** Mestre: põe o conjunto na cena aberta, com a casa do meio em `at`: tudo ou nada. Devolve o id para o `kit:undo`. */
  "kit:place": { id: string; at: GridPos };
  /** Mestre: tira da cena o que veio nessa vez do conjunto. */
  "kit:undo": { placementId: string };
  /** Mestre: conjunto novo a partir do arquivo de `kit:export` (validado inteiro antes). */
  "kit:import": { file: unknown };
  "scene:rename": { id: string; name: string };
  /** Mestre: guarda a cena atual e carrega a outra. Só fora de combate (a iniciativa zera). */
  "scene:switch": { id: string };
  /**
   * Andares da cena aberta (B-88, docs/design/andares.md). Ver um andar: o mestre, qualquer um; o jogador, os que têm
   * personagem dele.
   */
  "storey:view": { id: string };
  /**
   * Mestre: andar vazio logo acima do que ele vê (`below`: logo abaixo), com o grid e a moldura dele. Abaixo da entrada do
   * grupo, nasce *lugar fechado*.
   */
  "storey:add": { name: string; below?: boolean };
  /** Mestre: cópia do andar, logo acima dele, sem quem está nele. */
  "storey:duplicate": { id: string };
  "storey:rename": { id: string; name: string };
  /** Mestre: muda a ordem; `to` é o lugar na lista, do mais baixo (0) ao mais alto. */
  "storey:move": { id: string; to: number };
  /** Mestre: o andar que vê quem está sem personagem no mapa. */
  "storey:entry": { id: string };
  /** Mestre: lugar fechado (sem luz do dia nem clima), em qualquer andar, sem trocar o que ele vê. */
  "storey:indoor": { id: string; indoor: boolean };
  /** Mestre: apaga um andar sem ninguém (o último não). */
  "storey:remove": { id: string };
  /** Mestre: apaga uma cena guardada (a ativa não). */
  "scene:remove": { id: string };
  /** Mestre: objeto no mapa (cenário). Sem semente, o servidor sorteia; camada e bloqueio vêm do tipo se não vierem. */
  "prop:add": InStorey & { kind: PropKind; col: number; row: number; size?: number; rotation?: number; seed?: number; above?: boolean; blocks?: boolean };
  /** Mestre: muda só o que vier. */
  "prop:update": { id: string; col?: number; row?: number; size?: number; rotation?: number; seed?: number; above?: boolean; blocks?: boolean };
  "prop:remove": { ids: string[] };
  /** Mestre: pincel de espalhar, a pincelada inteira num envio só (tudo ou nada). */
  "prop:addMany": InStorey & { items: { kind: PropKind; col: number; row: number; size?: number; rotation?: number; seed?: number }[] };
  /** Mestre: apaga todas as paredes e portas. */
  "wall:clear": Record<string, never>;
  /** Abrir/fechar: qualquer um, se não estiver trancada (nem for secreta). Trancar e secreta: só o mestre. */
  "door:set": { id: string; open?: boolean; locked?: boolean; secret?: boolean };
}

/** Identifica o arquivo de sessão do app (E18). */
export const SESSION_FILE_APP = "jamals-tabletop";
/** Versão do formato do arquivo: sobe quando o formato muda de um jeito que versões antigas não leem. */
// 2 (2.8): cenas guardadas. A 2.7 leria o arquivo e perderia as outras cenas sem avisar.
// 3 (2.26): andares (B-88). O mapa e as peças passaram para dentro de `storeys`.
export const SESSION_FILE_FORMAT = 3;

/**
 * Sessão salva em arquivo (ADR-17, E18). Os jogadores vão só com id e nome: quem entrar com o mesmo
 * nome reencontra o personagem. Tokens de sessão e a chave de mestre nunca vão para o arquivo.
 */
export interface SessionFile {
  app: typeof SESSION_FILE_APP;
  format: number;
  appVersion: string;
  savedAt: string;
  players: { id: string; name: string; role: Role }[];
  /** Último número usado por template ("Goblin 4"), para a numeração continuar. */
  mobCounters: Record<string, number>;
  game: GameState;
}

/**
 * Recusa: `error` em português, pronto para mostrar. Com parâmetros, vão também o modelo (`errorKey`,
 * a frase com `{nome}`) e os valores, para o cliente traduzir (sem eles, o modelo é o próprio `error`).
 */
export type ActionFailure = { ok: false; error: string; errorKey?: string; errorParams?: Record<string, string | number> };

/** `revision`: a alteração que está no arquivo; o cliente avisa (`session:saved`) quando o gravou de fato. */
export type SessionExportResult = { ok: true; file: SessionFile; revision: number } | ActionFailure;

/** Conferência de um arquivo de fichas antes de importar: o que é novo, igual ou diferente da mesa. */
export type SheetCheckResult = { ok: true; kind: SheetKind; items: SheetCheckItem[] } | ActionFailure;

export type ActionName = keyof ActionPayloads;

export type ActionResult = { ok: true; ids?: string[] } | ActionFailure;

type ActionEvents = {
  [K in ActionName]: (payload: ActionPayloads[K], ack?: (res: ActionResult) => void) => void;
};

export type ClientToServerEvents = ActionEvents & {
  /** Pergunta qual papel esta conexão receberia (loopback = mestre). */
  "session:probe": (payload: { gmKey?: string }, ack: (res: { role: Role }) => void) => void;
  "session:join": (payload: JoinPayload, ack: (res: JoinResult) => void) => void;
  /** Entra como telão (B-94): só recebe o que é de todos e não faz nada. Vale também no computador do mestre. */
  "screen:join": (payload: ScreenJoinPayload, ack: (res: ScreenJoinResult) => void) => void;
  /** Pede a imagem do mapa de novo (a do cliente ficou para trás ou não abriu): volta em `map:image`. */
  "map:imageRequest": () => void;
  /** Efêmero: repassado aos outros, não fica no estado. */
  "ruler:update": (ruler: Ruler | null) => void;
  /** Efêmero, como a régua. */
  "area:update": (area: Area | null, spell?: string) => void;
  /** Efêmero: "olhem aqui" no mapa, para todos (inclusive quem pingou). */
  "map:ping": (at: MapPoint & { look?: boolean }) => void;
  /** Sai da sessão (fica offline). A identidade continua: voltar com o mesmo token recupera o personagem. */
  "session:leave": () => void;
  /** Mestre: estado atual em formato de arquivo (E18). */
  "session:export": (ack: (res: SessionExportResult) => void) => void;
  /**
   * Mestre: substitui o estado atual pelo do arquivo (validado inteiro antes). Limitado ao tamanho de mensagem do socket:
   * o app carrega por `SESSION_ROUTE`, que faz o mesmo.
   */
  "session:import": (file: unknown, ack: (res: ActionResult) => void) => void;
  /** Mestre: o arquivo de `session:export` foi gravado (não cancelado); a mesa até essa alteração conta como salva. */
  "session:saved": (revision: number, ack: (res: ActionResult) => void) => void;
  /** Mestre: uma cena em formato de arquivo (B-89), com as notas dele. */
  "scene:export": (sceneId: string, ack: (res: { ok: true; file: SceneFile } | ActionFailure) => void) => void;
  /** Mestre: um conjunto em formato de arquivo (B-89): para baixar e para a silhueta ao pôr. */
  "kit:export": (kitId: string, ack: (res: { ok: true; file: KitFile } | ActionFailure) => void) => void;
  /** Mestre: o que houve desde o último resumo da sessão (B-95), para montar o rascunho do diário. */
  "journal:recap": (ack: (res: { ok: true; moments: SessionMoment[] } | ActionFailure) => void) => void;
  /**
   * Mestre: ver o mapa como um jogador (Passo 11), ou como quem entra sem personagem (`ANY_PLAYER`); `null` volta à visão do
   * mestre. Chega em `view:preview`.
   */
  "view:as": (playerId: string | null) => void;
  /** Mestre: as coleções do catálogo de monstros (Passo 12). */
  "catalog:list": (ack: (res: { ok: true; collections: CatalogCollection[] } | ActionFailure) => void) => void;
  /** Mestre: as habilidades de um monstro do catálogo (só quando ele abre; `null` = ainda sem texto). */
  "catalog:details": (id: string, ack: (res: { ok: true; details: CatalogDetails | null } | ActionFailure) => void) => void;
  /** Quem está na mesa: a lista de magias do catálogo (B-90). Aberta a todos: é o SRD, sem segredo. */
  "catalog:spells": (ack: (res: { ok: true; spells: SpellEntry[] } | ActionFailure) => void) => void;
  /** Quem está na mesa: a lista de itens do catálogo (B-100), aberta a todos como a de magias. */
  "catalog:items": (ack: (res: { ok: true; items: ItemEntry[] } | ActionFailure) => void) => void;
  /** O texto de um item do catálogo (vazio = só os números); `null` = não existe. */
  "catalog:item": (id: string, ack: (res: { ok: true; details: ItemDetails | null } | ActionFailure) => void) => void;
  /** O texto de uma magia do catálogo; `null` = não existe. */
  "catalog:spell": (id: string, ack: (res: { ok: true; details: SpellDetails | null } | ActionFailure) => void) => void;
  /** A terra de um mundo, para a janela *Mapa do mundo*: o jogador só recebe a do mundo que o mestre mostra. */
  "world:ground": (worldId: string, ack: (res: { ok: true; ground: WorldGround | WorldPicture } | ActionFailure) => void) => void;
  /** Mestre: rola uma tabela de loot `times` vezes e recebe o loot (Passo 13), para pôr num baú que está editando. */
  "table:rollLoot": (req: { tableId: string; times: number }, ack: (res: { ok: true; loot: LootInput[] } | ActionFailure) => void) => void;
  /** Mestre: a conexão com a IA dele (tela *Conectar uma IA*, ADR-29). A chave só sai daqui. */
  "mcp:status": (ack: (res: McpStatusResult) => void) => void;
  /** Mestre: liga ou desliga a conexão, ou troca a chave (a antiga para de valer na hora). */
  "mcp:set": (change: { on: boolean } | { newKey: true }, ack: (res: McpStatusResult) => void) => void;
  /** Confere um arquivo de fichas (valida e compara com a mesa), sem alterar nada. */
  "photo:offer": () => void;
  "sheets:check": (file: unknown, ack: (res: SheetCheckResult) => void) => void;
  /** Mestre: efeito sonoro para todos, uma vez (E25). Não fica no estado. */
  "sound:sfx": (source: SoundSource, ack: (res: ActionResult) => void) => void;
  /** Mestre: adiciona um arquivo de áudio à pasta de sons (E25). */
  "sound:upload": (file: { name: string; data: ArrayBuffer }, ack: (res: ActionResult) => void) => void;
};

/** A conexão com a IA do mestre (MCP, ADR-29). */
/** Nome do plugin do Claude Code, que aparece no comando de instalar e no atalho. */
export const CLAUDE_CODE_PLUGIN = "jamals-tabletop";

export interface McpStatus {
  on: boolean;
  /** Endereço nesta máquina: a IA tem que rodar no mesmo computador do servidor. */
  address: string;
  /** Chave da IA; `null` com a conexão desligada. */
  key: string | null;
  /** A chave vem da configuração do servidor (`MCP_KEY`): não troca pela tela. */
  fixedKey: boolean;
  /** A chave e o ligado/desligado continuam valendo na próxima vez que abrir. */
  kept: boolean;
  /** Pasta do plugin do Claude Code, já com a chave (só no app do mestre). */
  pluginFolder?: string;
  /** Estava ligada, mas não abriu. */
  problem?: ActionFailure;
}

export type McpStatusResult = { ok: true; mcp: McpStatus } | ActionFailure;

export interface ServerToClientEvents {
  /** Mestre vendo como um jogador (Passo 11): o estado que esse jogador recebe; `null` = acabou. */
  "view:preview": (state: ClientState | null) => void;
  "state:full": (state: ClientState) => void;
  /** A imagem do mapa vai separada do estado e só quando muda. */
  "map:image": (payload: MapImagePayload) => void;
  ruler: (payload: RulerBroadcast) => void;
  area: (payload: AreaBroadcast) => void;
  ping: (payload: PingBroadcast) => void;
  /** O que o mestre está mostrando para a mesa (`null` = nada); vem ao mudar e ao entrar. */
  handout: (handout: Handout | null) => void;
  /** Diário da campanha (Passo 14): vai à parte do estado, só quando muda e ao entrar; o jogador recebe só as liberadas, sem nota. */
  journal: (entries: JournalEntry[]) => void;
  /** Terreno pintado: o inteiro (`reset`) ao entrar ou trocar de cena; depois, só os pedaços que mudaram. */
  terrain: (payload: TerrainBroadcast) => void;
  /** Relevo: como o terreno, por evento próprio. */
  relief: (payload: ReliefBroadcast) => void;
  /** Piso: como o relevo, por evento próprio. */
  floors: (payload: FloorBroadcast) => void;
  toast: (toast: Toast) => void;
  "storey:taken": (taken: StoreyTaken) => void;
  /** Telão (B-94): outra janela entrou com o lugar desta, que para de receber a mesa. */
  "screen:moved": () => void;
  /** Efeito sonoro de uma vez, para todos (E25). */
  "sound:sfx": (source: SoundSource) => void;
  /**
   * Golpes e curas desde o último estado (L6): o número que sobe do token. Só o quanto mudou, nunca a vida;
   * cada um recebe só os tokens que enxerga.
   */
  "fx:hp": (hits: HpHit[]) => void;
  /** Só para a página do mestre que se ofereceu (`photo:offer`). */
  "photo:take": (request: PhotoRequest, ack: (answer: PhotoAnswer) => void) => void;
}

/** Quanto a vida (com a temporária) de um token mudou: negativo = dano, positivo = cura. */
export interface HpHit {
  id: string;
  delta: number;
}

export const NAME_MAX_LENGTH = 32;

/** *Ver como jogador* sem escolher ninguém (B-71, caso 11): o que vê quem entra na mesa sem personagem. Os ids são UUID. */
export const ANY_PLAYER = "any-player";

/** Rota HTTP (`POST`, só o mestre) que carrega o arquivo de sessão; a chave de mestre, se houver, vai em `x-gm-key`. */
export const SESSION_ROUTE = "/sessao";

export const LIMITS = {
  hpMax: { min: 1, max: 9999 },
  initiative: { min: -20, max: 60 },
  /** Slots por nível de magia (D&D 5e chega a 4; folga para regras da casa). */
  slotMax: 9,
  spells: 100,
  spellName: 60,
  spellNote: 200,
  /** Ficha: recursos, ataques salvos e inventário. */
  resources: 20,
  resourceMax: 99,
  attacks: 30,
  /** Rolagens salvas por ficha (Passo 8). */
  savedRolls: 30,
  items: 100,
  itemQty: 9999,
  /** Letras da CA de um item ("14 + DES (máx. 2)") e peso de uma unidade, em lb. */
  itemAc: 40,
  itemWeight: 99_999,
  coins: 9_999_999,
  dexMod: { min: -10, max: 20 },
  /** Classe de armadura e valor de atributo: sem teto de regra, só um limite de sanidade. */
  ac: { min: 0, max: 99 },
  abilityScore: { min: 1, max: 99 },
  aura: { min: 5, max: 300 },
  /** Quantidade de mobs criados de uma vez a partir de um template. */
  qty: { min: 1, max: 30 },
  notes: 500,
  description: 1000,
  conditionName: 32,
  /** Condições por combatente. */
  conditions: 12,
  conditionRounds: { min: 1, max: 100 },
  rollLabel: 32,
  /** Jogador: intervalo mínimo entre rolagens (antispam, E26). O mestre não tem. */
  rollCooldownMs: 1500,
  weatherIntensity: { min: 0.2, max: 1 },
  weatherWind: { min: -60, max: 60 },
  effectName: 32,
  /** Tipo do dano por turno de um efeito ("fogo"), em letras. */
  effectDamageType: 24,
  /** Efeitos no mapa ao mesmo tempo. */
  effects: 40,
  /** Desenhos do mestre no mapa ao mesmo tempo, números por desenho (x e y) e espessura do traço. */
  drawings: 150,
  drawingNumbers: 1200,
  /** Linhas de correnteza por cena e números (x, y) por linha (água animada). */
  currents: 60,
  currentNumbers: 400,
  drawingWidth: { min: 1, max: 24 },
  /** Coordenada máxima (pixels do mapa) de um ponto de desenho. */
  drawingCoord: 100_000,
  /** Setas de cada jogador no mapa: a mais antiga some quando ele passa disso. */
  playerArrows: 10,
  /** Borracha: números do caminho (x e y) por envio e raio (pixels do mapa no desenho, casas nas paredes). */
  eraserNumbers: 400,
  eraserRadius: { min: 1, max: 400 },
  wallEraserRadius: { min: 0.05, max: 3 },
  /** Cenas na sessão e tamanho do nome. */
  scenes: 20,
  /** Mobs por cena (e NPCs, à parte). */
  sceneCreatures: 500,
  /** Conjuntos guardados na sessão (B-89) e tamanho do nome. */
  kits: 40,
  /** Telões abertos ao mesmo tempo (B-94): não ocupam vaga de jogador. */
  screens: 2,
  kitName: 40,
  sceneName: 40,
  /** Andares de uma cena (B-88) e o nome de cada um. */
  storeys: 5,
  storeyName: 40,
  /** Fases de chefe depois da primeira. */
  phases: 5,
  handoutTitle: 80,
  handoutText: 2000,
  /** Paredes e portas no mapa e comprimento máximo de cada uma (em casas). */
  walls: 600,
  /** Tochas fixas no mapa, por cena. */
  mapTorches: 60,
  chests: 40,
  /** Objetos por cena e tamanho (escala do desenho). */
  props: 800,
  /** Pontes por cena e comprimento de uma ponte (casas). */
  bridges: 64,
  bridgeLength: { min: 1, max: 40 },
  /** Navios por cena: cada um tem textura própria na placa (até 19,4 MB). */
  ships: 4,
  /** Mapas do mundo na sessão (docs/design/mundo.md): cada um leva até 0,6 MB, ou a imagem do mestre. */
  worlds: 10,
  /** Em cada mundo: nomes, lugares e rios; letras de cada nome; números de um rio (x, y, água) e da linha de um nome. */
  worldLabels: 80,
  worldPlaces: 60,
  worldPins: 60,
  /** Imagem de marcador: vai no estado, então é pequena. */
  worldPinSide: 80,
  worldPinChars: 24_000,
  worldText: 60,
  worldRivers: 400,
  worldRiverNumbers: 900,
  worldPathNumbers: 80,
  /** Casas só de telhado por cena: as de mesmo formato, cobertura e variação dividem a textura. */
  houses: 80,
  /** Escadas por cena (docs/design/escadas.md): comprimento do caminho e pontos dele; comprimento da escada de mão (casas). */
  stairs: 64,
  stairLength: { min: 1, max: 40 },
  stairPoints: 16,
  ladderLength: { min: 1, max: 4 },
  propSize: { min: 0.25, max: 4 },
  /** Casas de uma pintura (pincel de efeitos) e números (col e row) por pincelada. */
  paintCells: 5000,
  paintNumbers: 10_000,
  /** Coisas diferentes num baú. */
  loot: 20,
  chestName: 40,
  /** Tabelas aleatórias (Passo 13): quantas, linhas por tabela, nome, texto da linha, peso, vezes no baú e tabelas dentro de tabelas. */
  tables: 50,
  tableRows: 100,
  tableName: 40,
  tableText: 200,
  tableWeight: 99,
  tableTimes: 10,
  tableDepth: 5,
  /** Diário da campanha (Passo 14): entradas, título, texto e nota (letras). */
  journal: 200,
  journalTitle: 80,
  journalText: 4000,
  journalNote: 2000,
  /** Resumo da sessão (B-95): momentos guardados e pessoas por combate. */
  moments: 400,
  momentPeople: 200,
  /** Marcadores por cena (B-91) e letras do nome, do texto e da nota: vão no estado, então o texto longo fica no diário. */
  sceneMarkers: 60,
  markerName: 60,
  markerText: 500,
  markerNote: 500,
  /** Zonas com gatilho por cena (B-93); casas, criaturas a revelar e textos de cada uma. As imagens somam no arquivo de sessão. */
  zones: 30,
  zoneCells: 1500,
  zoneReveal: 30,
  zoneName: 60,
  zoneNote: 500,
  zoneImageChars: 1_000_000,
  /** Terreno pintado: pedaços de 8 × 8 casas por cena, pontos de traço por passada, raio (casas) e força do pincel. */
  terrainChunks: 400,
  terrainStrokePoints: 2000,
  /** Lado máximo do retângulo de terreno (casas): a conta não pode travar o servidor. */
  terrainRectSide: 64,
  terrainRadius: { min: 0.5, max: 6 },
  terrainStrength: { min: 0.1, max: 1 },
  /** Hora do jogo (Passo 15): maior dia e maior avanço de uma vez (30 dias, em minutos). */
  clockDay: 99_999,
  clockAdvance: 43_200,
  lootSeconds: { min: 0, max: 120 },
  turnSeconds: { min: 0, max: 600 },
  /** Retângulos por pincelada da névoa e lado máximo de cada um (casas). */
  fogRects: 500,
  fogRectSide: 400,
  /** Maior cômodo que "revelar o cômodo" aceita (casas); passou disso, a área não fecha. */
  fogRoom: 4000,
  /** Alcance da visão por cena (pés). */
  visionFeet: { min: 5, max: 1000 },
  wallLength: 200,
  /** Arquivo de som (E25): cabe no limite do socket (50 MB) com folga. */
  soundBytes: 40 * 1024 * 1024,
  soundName: 120,
  soundLibrary: 500,
  dice: {
    exprLength: 100,
    terms: 20,
    /** Total de dados numa rolagem. */
    count: 200,
    faces: { min: 2, max: 1000 },
    constant: 10000,
  },
  /** Altura do token em pés (Passo 10). */
  elevation: { min: -1000, max: 10000 },
  /** Aviso da pausa (caracteres). */
  pauseMessage: 120,
  /** Tamanho de uma mensagem do chat (caracteres). */
  chatLength: 500,
  /** Entradas mantidas no log compartilhado. */
  logSize: 200,
  /**
   * Combatentes numa ação em lote (B-86). Folga sobre a maior cena prática (grupo com invocados mais algumas dezenas de
   * inimigos), sem deixar um envio só fazer trabalho sem limite.
   */
  batchTargets: 100,
  /** Alvos de um ataque (B-30). */
  attackTargets: 8,
  /** Alvos de um dano mirando uma área: quem está dentro entra sozinho (B-87). */
  areaTargets: 30,
  /** Tamanho máximo do dataURL (caracteres). */
  mapImageChars: 8_000_000,
  /** Arquivo de sessão, ao salvar e ao carregar. Com folga para as 20 cenas com a maior imagem de mapa. */
  sessionFileBytes: 250_000_000,
  avatarChars: 300_000,
  /** Lado máximo da imagem do mapa e do avatar após redução no cliente. */
  mapImageSide: 4096,
  avatarSide: 128,
  cellPx: { min: 8, max: 1000 },
  imageScale: { min: 0.1, max: 10 },
  areaFeet: { min: 5, max: 500 },
  /** Limite de coordenada de célula (evita tokens perdidos no infinito). */
  gridCoord: 10_000,
  /** Casas de um caminho do token (B-85), contando a de saída. */
  movePath: 1000,
  /** Casas andadas numa vez. */
  walked: 100_000,
  /** Moldura da cena: largura e altura em casas. */
  frameCells: { min: 4, max: 200 },
} as const;

export const DICE = [4, 6, 8, 10, 12, 20, 100] as const;
