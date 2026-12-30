// Modelo de dados compartilhado entre servidor e cliente (ver SPEC.md §4).
import type { KitSummary, SceneKit } from "./sceneKit";
import type { Area, AreaKind } from "./events";
import type { FogState } from "./fog";
import type { Bridge } from "./bridge";
import type { House } from "./house";
import type { Ship } from "./ship";
import type { Stair, StairView } from "./stair";
import type { FloorChunks } from "./floor";
import type { ReliefChunks } from "./relief";
import type { TerrainChunks } from "./terrain";
import type { WorldEntry, WorldMap } from "./world";
import type { SceneMarker } from "./marker";
import type { TriggerZone, TriggerZoneView, ZoneAlertView } from "./zone";
import type { SessionMoment } from "./recap";

export type Role = "gm" | "player";

export interface PublicPlayer {
  id: string;
  name: string;
  role: Role;
  connected: boolean;
}

export type SpellLevel = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;

export interface SpellSlot {
  max: number;
  used: number;
}

export interface Spell {
  id: string;
  name: string;
  /** 0 = truque. */
  level: number;
  note?: string;
  /** Acerto da magia (bônus de ataque mágico): escolhida no painel Dados, rola d20 + bônus, como um ataque. Sem ele (teste de resistência), só o dano. */
  bonus?: number;
  /** Dano rolável (2d6+3), com botão na ficha; o resto continua no campo aberto `note`. */
  damage?: string;
  /** Efeito do ataque no mapa (B-30); sem ele, o app adivinha pelo nome. */
  element?: AttackElement;
  /** De que magia do catálogo veio ("srd:fireball", B-90): é por ela que se abre o texto completo, que não fica na ficha. */
  source?: string;
  /** Pede concentração. O app só lembra; ninguém ganha a condição sozinho (ADR-06). */
  concentration?: true;
  /** Área que a magia cobre, para abrir a ferramenta *Área* já no tamanho. */
  area?: SpellArea;
}

/** Forma e tamanho em pés, como em `Area`: raio, comprimento ou lado. */
export interface SpellArea {
  kind: AreaKind;
  feet: number;
}

export const SPELL_LEVELS: SpellLevel[] = [1, 2, 3, 4, 5, 6, 7, 8, 9];

export interface GridPos {
  col: number;
  row: number;
}

/** Condição em um combatente (atordoado, concentração…). O app não aplica efeito (ADR-06). */
export interface Condition {
  id: string;
  name: string;
  /** Rounds restantes; desconta 1 no início do turno de quem tem. `null` = até alguém tirar. */
  rounds: number | null;
}

export const CONCENTRATION = "Concentração";

export function isConcentration(name: string): boolean {
  return name.toLocaleLowerCase("pt-BR") === CONCENTRATION.toLocaleLowerCase("pt-BR");
}

/** Condições do 5e mais concentração. O campo também aceita texto livre. */
export const CONDITIONS = [
  "Agarrado",
  "Amedrontado",
  "Atordoado",
  "Caído",
  "Cego",
  "Concentração",
  "Contido",
  "Enfeitiçado",
  "Envenenado",
  "Exausto",
  "Incapacitado",
  "Inconsciente",
  "Invisível",
  "Paralisado",
  "Petrificado",
  "Surdo",
];

/** Aliado = de um jogador (ou do mestre); mob = inimigo; NPC = neutro, controlado pelo mestre. */
export type CombatantType = "ally" | "mob" | "npc";

/**
 * Tamanho da criatura: quantas casas de lado ela ocupa no grid. Miúdo divide a casa com outros
 * (não bloqueia nem é bloqueado). Ausente = médio.
 */
export const SIZES = { tiny: 1, small: 1, medium: 1, large: 2, huge: 3, gargantuan: 4 } as const;
export type Size = keyof typeof SIZES;

/** Os seis atributos (ids estáveis; o nome mostrado vem da tradução). */
export const ABILITIES = ["str", "dex", "con", "int", "wis", "cha"] as const;
export type Ability = (typeof ABILITIES)[number];
/** Valores dos atributos; o que faltar não foi preenchido (atributos são opcionais). */
export type Abilities = Partial<Record<Ability, number>>;

/** Modificador de um atributo, como no 5e: (valor − 10) ÷ 2, para baixo. 10 → +0; 12 → +1; 20 → +5. Sem teto. */
export function abilityMod(score: number): number {
  return Math.floor((score - 10) / 2);
}

/**
 * Quando um recurso volta: descanso curto (volta também no longo), só no longo, só à mão,
 * no começo da vez de quem tem (ações lendárias) ou rolando um d6 no começo da vez (recarga 5–6).
 */
export type Recharge = "short" | "long" | "none" | "turn" | "dice";

/** Recurso com usos ("Fúria 3/3", "Ki 5/5", "Inspiração de Bardo 4/4"): só contagem, sem regra. */
export interface Resource {
  id: string;
  name: string;
  max: number;
  used: number;
  recharge: Recharge;
  /** Recarga no d6 (`recharge: "dice"`): volta tirando este valor ou mais (5 = "recarga 5–6"). */
  rechargeOn?: number;
  /** Dano rolável da habilidade (sopro 6d6), com botão na ficha. */
  damage?: string;
}

/** Ataque salvo ("Espada longa: +5 / 1d8+3"): rola com um clique. `bonus` ausente = sem rolagem de ataque (ex.: só dano). */
export interface SavedAttack {
  id: string;
  name: string;
  bonus?: number;
  damage?: string;
  /** Efeito do ataque no mapa (B-30); sem ele, o app adivinha pelo nome. */
  element?: AttackElement;
}

/** Rolagem salva na ficha (Passo 8): um nome e uma fórmula ("Furtividade", "1d20+7"). */
export interface SavedRoll {
  id: string;
  name: string;
  expr: string;
}

export interface InventoryItem {
  id: string;
  name: string;
  qty: number;
  note?: string;
  /** Arma (com bônus e/ou dano, como um ataque salvo): empunhada, aparece nos ataques do personagem. */
  bonus?: number;
  damage?: string;
  /** Efeito do ataque no mapa (B-30); sem ele, o app adivinha pelo nome. */
  element?: AttackElement;
  wielded?: true;
  /** De onde veio no catálogo ("srd:longsword", B-100); editar o item não a tira. */
  source?: string;
  /** Classe de armadura como texto ("14 + DES (máx. 2)", "+2"): só informação, nada soma na ficha (ADR-06). */
  ac?: string;
  /** Peso de uma unidade, em lb (nos três idiomas, como as distâncias em ft). */
  weight?: number;
  /** Preço de uma unidade. */
  price?: ItemPrice;
  /** Não identificado (B-100): os outros campos são só a aparência. O jogador nunca recebe este (server/src/view.ts). */
  secret?: ItemSecret;
}

/** O que o item é de verdade, enquanto o mestre não o identifica. */
export type ItemSecret = Omit<InventoryItem, "id" | "qty" | "wielded" | "secret">;

/** Moedas: platina, ouro, electro, prata e cobre (o padrão do 5e). */
export const COINS = ["pp", "gp", "ep", "sp", "cp"] as const;
export type Coin = (typeof COINS)[number];
export type Coins = Partial<Record<Coin, number>>;

export interface ItemPrice {
  amount: number;
  coin: Coin;
}

/** O que se gasta na vez (5e): ação, ação bônus, movimento e reação. Só marcação. */
export const TURN_ACTIONS = ["action", "bonus", "move", "reaction"] as const;
export type TurnAction = (typeof TURN_ACTIONS)[number];

export interface DeathSaves {
  successes: number;
  failures: number;
}

export interface Combatant {
  id: string;
  name: string;
  type: CombatantType;
  /** Jogador dono (aliados). */
  ownerId?: string;
  templateId?: string;
  hp: number;
  hpMax: number;
  /** Vida temporária: o dano tira dela primeiro. Ausente = nenhuma. Jogadores não recebem a de mob/NPC. */
  tempHp?: number;
  /** Ações já gastas na vez (marcadas por quem joga); zeram no começo da vez dele. */
  turnUsed?: TurnAction[];
  /** Casas andadas na vez (B-85): só a soma, sem limite (ADR-06). Zera no começo da vez dele. Jogadores não recebem a de mob/NPC. */
  walked?: number;
  /** Testes contra a morte de quem está com 0 de vida (só marcação; a mesa decide). Zeram ao voltar a ter vida. */
  deathSaves?: DeathSaves;
  /** Bônus de iniciativa (d20 + este valor; desempata a ordem). Com DES preenchida, o formulário propõe o modificador dela. */
  dexMod: number;
  /** Classe de armadura. Ausente = não informada (arquivos antigos); jogadores não recebem a de mob/NPC. */
  ac?: number;
  /** Atributos opcionais; jogadores não recebem os de mob/NPC. */
  abilities?: Abilities;
  /** Ausente = médio. `pos` é a casa de cima à esquerda do espaço que ocupa. */
  size?: Size;
  /** Alcance ou aura em pés (ex.: 10 ft de alcance, aura de 30 ft): círculo leve em volta do token, só visual. */
  aura?: number;
  /** Descrição que todos veem ("dragão ancião de neve, guardião do passo…"). */
  description?: string;
  /** Notas do mestre: só ele vê (o servidor não envia aos jogadores, nem ao dono). */
  gmNotes?: string;
  /** Cor do círculo do alcance/aura; ausente = a cor do token. */
  auraColor?: string;
  avatar?: string;
  color: string;
  pos: GridPos | null;
  /** O andar em que está (B-88): só quem está no mapa tem. Ao client só chega o de quem está em outro andar, e sem `pos`. */
  storeyId?: string;
  initiative: number | null;
  initRoll: number | null;
  spellSlots?: Record<SpellLevel, SpellSlot>;
  spells?: Spell[];
  /** Ficha pessoal: só o dono e o mestre veem (como as magias). */
  resources?: Resource[];
  attacks?: SavedAttack[];
  inventory?: InventoryItem[];
  coins?: Coins;
  /** Rolagens salvas (Passo 8): ficha pessoal, como os ataques. */
  rolls?: SavedRoll[];
  conditions: Condition[];
  /** Marca de animal (ícone de pata); o formato continua dizendo o lado (E21). */
  animal?: boolean;
  /** Personagem com visão no escuro: não recebe o lembrete de escuridão (regra da mesa). */
  darkvision?: boolean;
  /** Tocha acesa: ilumina em volta (20 ft de luz forte e 20 de meia-luz). */
  torch?: boolean;
  /** Altura em pés (Passo 10): positiva voando, negativa escavando. Só visual (ADR-06). Ausente = no chão. */
  elevation?: number;
  /** Para onde o token olha, em graus (0 = para cima, sentido horário). Só visual. Ausente = sem direção. */
  facing?: number;
  /** Chefe (mob/NPC): moldura de ouro e fita com o nome no mapa. Todos veem (as fases, não). */
  boss?: boolean;
  /** Chefe (mob/NPC): fases que ainda vão começar, em ordem. Só o mestre recebe (têm vida). */
  phases?: BossPhase[];
  /** Fase atual de um chefe (ausente = 1). */
  phase?: number;
  /** Mob ou NPC oculto (furtividade, sala escura): só o mestre recebe; fora da iniciativa até ser revelado (E21). */
  hidden?: boolean;
  /** Oculto com a iniciativa em andamento: os jogadores já conheciam o número dele, que não muda (B-97). Só em quem está oculto. */
  keepNumber?: true;
  /** Conjurado (familiar, esqueleto…): quem conjurou. Fica do lado dele e com o mesmo controle (E21). */
  summonerId?: string;
  /** Conjurado que some quando o conjurador perde a Concentração. */
  summonConcentration?: boolean;
  /** Rounds que faltam (conta no início do turno de quem conjurou, como os efeitos); ausente = sem duração. */
  summonRounds?: number;
}

/** Como um combatente chega ao cliente: jogadores não recebem vida, CA nem atributos de mobs e NPCs. */
export type CombatantView = Omit<Combatant, "hp" | "hpMax"> & {
  hp?: number;
  hpMax?: number;
  /** Caído (vida zerada): o que o jogador sabe de um mob ou NPC sem receber a vida. */
  down?: boolean;
  /**
   * Iniciativa escondida pela regra da mesa (B-98): `initiative` e `initRoll` vêm `null`. O valor só diz quem age junto
   * (igual em todos do grupo), porque sem o número o grupo não se reconhece.
   */
  initHidden?: string;
};

/** Próxima fase de um chefe: começa quando a vida da fase atual zera. Nome e CA novos são opcionais. */
export interface BossPhase {
  hpMax: number;
  name?: string;
  ac?: number;
}

export interface MobTemplate {
  id: string;
  name: string;
  hpMax: number;
  dexMod: number;
  ac?: number;
  abilities?: Abilities;
  size?: Size;
  color: string;
  avatar?: string;
  /** Descrição pública: vai para os mobs e NPCs criados com o template. */
  description?: string;
  /** Notas do mestre: vão para as notas do mestre dos mobs e NPCs criados com o template. */
  notes?: string;
  /** Mobs e NPCs criados com o template já vêm com a marca de animal. */
  animal?: boolean;
  /** Mobs e NPCs criados com o template já vêm marcados como chefe. */
  boss?: boolean;
  /** Chefe: fases depois da primeira (que é a vida/nome/CA do próprio template). */
  phases?: BossPhase[];
  /** Ataques que os mobs e NPCs criados com o template já trazem (cada um com cópia própria). */
  attacks?: SavedAttack[];
  /** Copiado do catálogo (Passo 12): a origem ("srd:goblin"), para a etiqueta e o Restaurar original. */
  source?: string;
}

/**
 * Grade da cena (Passo 16): quadrado; hex de pontas para cima, com linhas ímpares meio hex à direita
 * ("odd-r"); ou hex de lado reto em cima, com colunas ímpares meio hex para baixo ("odd-q").
 */
export const GRID_KINDS = ["square", "hexRows", "hexCols"] as const;
export type GridKind = (typeof GRID_KINDS)[number];

export interface MapConfig {
  showGrid: boolean;
  cellPx: number;
  offsetX: number;
  offsetY: number;
  feetPerCell: number;
  /** Rotação da imagem (0, 90, 180 ou 270 graus, sentido horário). O grid e os tokens não giram. */
  rotation: number;
  /** Escala da imagem (1 = tamanho original), para casar os quadrados do desenho com o grid. */
  imageScale: number;
  /** Como as paredes desta cena são desenhadas (L5). Ausente = pedra lavrada. */
  wallStyle?: WallStyle;
  /** A mesa em volta do mapa (L5): o que aparece fora da imagem. Ausente = madeira; jogo novo começa em couro. */
  tableStyle?: TableStyle;
  /** Cor das linhas do grid desta cena (#rrggbb, desenhada meio transparente). Ausente = preto. */
  gridColor?: string;
  /** Grade da cena (Passo 16). Ausente = quadrado (arquivos antigos abrem iguais). */
  grid?: GridKind;
  /** Moldura da cena (docs/design/moldura.md): a área de jogo; fora é a mesa e nada é posto lá. Ausente = sem moldura. */
  frame?: SceneFrame;
}

/** Desenhos de moldura: madeira entalhada, bronze dourado, ferro com rebites e pedra. */
export const FRAME_STYLES = ["wood", "bronze", "iron", "stone"] as const;
export type FrameStyle = (typeof FRAME_STYLES)[number];

/** Moldura da cena: da casa 0, 0 até `cols` × `rows` casas. */
export interface SceneFrame {
  cols: number;
  rows: number;
  style: FrameStyle;
}

/** Mesa em volta do mapa: madeira escura, tapete de couro (padrão de jogo novo) ou ardósia. */
export const TABLE_STYLES = ["wood", "leather", "slate"] as const;
export type TableStyle = (typeof TABLE_STYLES)[number];

/** Espessura padrão da parede (casas) e os limites da escolha do mestre. */
export const WALL_THICKNESS = { default: 0.18, min: 0.1, max: 1 };

/** Estilos de parede: pedra lavrada (masmorra, castelo), rocha bruta (caverna, ruína) e madeira (casa, paliçada). */
/**
 * Desenhos de parede. Os três primeiros são os de sempre; os outros vieram com o cenário (docs/design/cenario.md).
 * Cada parede pode ter o seu; sem ele, vale o da cena (`MapConfig.wallStyle`, só os que bloqueiam a visão).
 */
export const WALL_STYLES = ["stone", "rock", "wood", "brick", "palisade", "rampart", "fence", "iron", "barbed", "hedge", "lowstone", "battlement"] as const;
export type WallStyle = (typeof WALL_STYLES)[number];

/** Desenhos que só marcam o limite e deixam ver através (cerca, grade, arame, sebe, muro baixo, ameias), mesmo com o portão fechado. */
export const SEE_THROUGH_WALLS: readonly WallStyle[] = ["fence", "iron", "barbed", "hedge", "lowstone", "battlement"];

export function seeThrough(style: WallStyle | undefined): boolean {
  return !!style && SEE_THROUGH_WALLS.includes(style);
}

export interface CombatState {
  active: boolean;
  round: number;
  turnIndex: number;
  order: string[];
  /** Conta cada troca de turno (iniciar, próximo, anterior): identifica "este turno" para pedidos e reações. */
  turn: number;
  /**
   * Quem atrasou a vez neste round: quando chegar a vez dele de novo, o começo do turno (descontar
   * condições e efeitos, zerar as ações) não roda outra vez. Grupo de mobs iguais atrasa junto (vários ids).
   * Não vai no arquivo de sessão.
   */
  delayed?: { ids: string[]; round: number };
  /**
   * Avisos de efeito no chão (B-27) esperando rolar ou ignorar. Somem quando a vez passa. Jogador recebe só os dos
   * próprios aliados (`view.ts`). Não vai no arquivo de sessão.
   */
  hazards?: HazardWarning[];
}

/**
 * Aviso de efeito no chão (B-27): o combatente começou o turno dentro da área (`start`) ou entrou nela (`enter`).
 * Guarda o nome e o dano do efeito de quando apareceu, para valer mesmo se o efeito mudar ou sair.
 */
export interface HazardWarning {
  id: string;
  combatantId: string;
  effectId: string;
  /** Nome próprio do efeito; vazio = a tela mostra o tipo (`preset`) no idioma de quem vê. */
  effectName: string;
  preset: EffectPreset;
  damage: EffectDamage;
  reason: "start" | "enter";
}

/** Pedido do mestre para jogadores rolarem fora da vez (ex.: "Resistência DES"). Cada um rola uma vez. */
export interface RollRequest {
  id: string;
  label: string;
  playerIds: string[];
  /** Quem já rolou. */
  done: string[];
}

/** Reação usada por um jogador: 1 por round; libera a rolagem só durante o turno em que foi usada. */
export interface ReactionUse {
  playerId: string;
  round: number;
  turn: number;
}

/**
 * Rolagens dos jogadores fora de combate (E26): livres, só com pedido do mestre ou travadas.
 * Em combate vale a trava por turno de sempre.
 */
export type OutsideRolls = "free" | "request" | "locked";

export interface RollsState {
  request: RollRequest | null;
  reactions: ReactionUse[];
  outside: OutsideRolls;
}

/** Bloco de rolagem usado no combate (E16); cura (B-67) é aplicada pelo log, não sozinha. */
export type RollKind = "attack" | "damage" | "heal";

/**
 * Efeito de ataque no mapa (B-30, docs/design/ataques.md): só desenho, o app não aplica nada (ADR-06).
 * Elemento: os 13 tipos de dano do 5e mais cura. Forma: como o efeito vai do atacante ao alvo.
 */
export const ATTACK_ELEMENTS = [
  "corte",
  "perfuracao",
  "impacto",
  "fogo",
  "frio",
  "relampago",
  "acido",
  "veneno",
  "necrotico",
  "radiante",
  "forca",
  "trovao",
  "psiquico",
  "cura",
] as const;
export type AttackElement = (typeof ATTACK_ELEMENTS)[number];
export const ATTACK_FORMS = ["golpe", "projetil", "feixe", "toque"] as const;
export type AttackForm = (typeof ATTACK_FORMS)[number];
export interface AttackFx {
  element: AttackElement;
  form: AttackForm;
}
export const isAttackElement = (value: unknown): value is AttackElement => ATTACK_ELEMENTS.some((element) => element === value);
export const isAttackForm = (value: unknown): value is AttackForm => ATTACK_FORMS.some((form) => form === value);
/** Resultado do ataque, marcado por quem rolou ou pelo mestre (o app não compara com a CA). */
export type AttackOutcome = "hit" | "miss";

export type RollMode = "normal" | "adv" | "dis";

export type RollTerm =
  | {
      kind: "dice";
      sign: 1 | -1;
      count: number;
      faces: number;
      rolls: number[];
      /** Com vantagem/desvantagem: índice do dado que valeu (o outro é descartado). */
      keptIndex?: number;
      /** `kh`/`kl`: fica com os `n` maiores (`high`) ou menores; os outros dados não somam. */
      keep?: { high: boolean; n: number };
      /** Índices dos dados descartados pelo `keep` (aparecem riscados no log). */
      dropped?: number[];
      /** `!`: dado que tira o máximo rola de novo; as rolagens extras vêm depois, em `rolls`. */
      explode?: true;
      /** `dF`: dados Fate, valem −1, 0 ou +1 (`faces` = 3). */
      fate?: true;
    }
  | { kind: "const"; sign: 1 | -1; value: number };

export interface RollResult {
  /** Expressão normalizada, ex.: "2d6+1d4+3". */
  expr: string;
  mode: RollMode;
  terms: RollTerm[];
  total: number;
}

export interface LogEntry {
  id: string;
  ts: number;
  authorId: string;
  author: string;
  text: string;
  hidden?: boolean;
  /** Aviso da mesa (ex.: condição que acabou), sem autor humano. */
  system?: boolean;
  /**
   * Aviso que só estes jogadores leem (B-92), com o próprio modelo (sem o `who`): ninguém fica sabendo quem mais
   * recebeu. Só o mestre recebe este campo.
   */
  onlyFor?: { playerIds: string[]; textKey: string };
  /** Contexto da rolagem, ex.: "Iniciativa · Thorin". */
  label?: string;
  roll?: RollResult;
  /**
   * Personagem que rolou: o combatente escolhido pelo mestre ou o personagem do jogador.
   * O log mostra "Personagem (autor)" (E26); o autor do mestre é sempre "Mestre".
   */
  as?: string;
  /** Só o mestre recebe: rolagem aberta de quem os jogadores não viam na hora; para eles, chega sem o nome (B-84). */
  unseen?: true;
  /** Cor de quem rolou (token do combatente), usada nos dados 3D (E22); ausente = bronze do mestre. */
  color?: string;
  kind?: RollKind;
  /** Dano de crítico (dados dobrados). */
  crit?: boolean;
  /**
   * Turno do combate em que a rolagem aconteceu, para o log agrupar. `name` vazio = o jogador não via quem estava na
   * vez. `seenName` (só o mestre recebe): o nome como os jogadores o viam na hora, quando é outro.
   */
  turn?: { seq: number; round: number; name: string; seenName?: string };
  /**
   * Aviso automático com valores: o modelo em português (`{nome}` no lugar dos valores) e os valores,
   * para cada um ler no próprio idioma. Sem eles, o modelo é o próprio `text` (ou é texto de alguém).
   */
  textKey?: string;
  textParams?: Record<string, string | number>;
  /** Rótulo da rolagem em pedaços ("Reação", "Ataque", "Secreto"), cada um traduzível; `label` é a versão pronta. */
  labelParts?: LogPart[];
  /** Quem rolou é o mestre (o nome aparece como "Mestre" no idioma de cada um). */
  gm?: boolean;
  /** Combatente da rolagem de iniciativa: o valor dele só aparece quando os dados param. */
  subjectId?: string;
  /** Mensagem de texto de alguém (Passo 6), não rolagem nem aviso da mesa. */
  chat?: true;
  /** Sussurro (mestre ↔ jogador): só o autor, `to` e o mestre veem. `toName` é o nome de quem recebe. */
  whisper?: { to: string; toName: string };
  /**
   * Rolagem secreta do jogador (às cegas): só o mestre vê o resultado. Quem rolou recebe `roll` só com a
   * expressão (`terms` vazio, `total` 0) e o texto sem o total; os outros jogadores nem recebem.
   */
  secret?: true;
  /**
   * Rolagem numa tabela aleatória (Passo 13): qual tabela, o dado ("d8", ou "1–7" quando os pesos não fecham
   * num dado) e o valor sorteado. O texto da linha sorteada, já com os dados resolvidos, vai em `text`.
   */
  table?: { id: string; name: string; die: string; value: number };
  /** Ataque ou dano com alvo (B-30): o combatente que rolou, de onde o efeito sai. */
  byId?: string;
  /** Combatentes mirados (até `LIMITS.attackTargets`; no dano em área, os de dentro também, até `LIMITS.areaTargets`). O jogador só recebe os ids de quem ele vê (view.ts). */
  targetIds?: string[];
  /** Área de efeito mirada (ataque em área): o efeito sai do atacante até ela. */
  targetEffectId?: string;
  /** Como o efeito é desenhado no mapa. */
  fx?: AttackFx;
  /** Acertou ou errou, marcado depois (só em ataque); rolar o dano no mesmo alvo marca acertou. */
  outcome?: AttackOutcome;
  /** Cura ou dano (B-67, B-87): os alvos já resolvidos (`roll:apply`), cada um uma vez. Filtrado como `targetIds`. */
  applied?: string[];
  /** Como foram resolvidos os alvos de `applied` que não levaram o total inteiro (B-87). Filtrado como `targetIds`. */
  shares?: Record<string, Exclude<RollShare, "full">>;
}

/** Quanto de um dano rolado vai num alvo (B-87). A mesa escolhe: o app não sabe quem passou no teste (ADR-06). */
export type RollShare = "full" | "half" | "none";

/** Pedaço de texto do log: modelo em português e valores. */
export interface LogPart {
  key: string;
  params?: Record<string, string | number>;
}

/** Efeitos predefinidos (cada um tem textura própria no mapa); "custom" = só a cor escolhida. */
export const EFFECT_PRESETS = {
  fire: { label: "Fogo", color: "#ff6a1a" },
  water: { label: "Água", color: "#3b8fd9" },
  wet: { label: "Solo molhado", color: "#4a6b8a" },
  electric: { label: "Eletrificado", color: "#7fd4ff" },
  steam: { label: "Vapor", color: "#e8eef2" },
  mud: { label: "Lama", color: "#6b4a2b" },
  burnt: { label: "Chão chamuscado", color: "#3a2a22" },
  toxic: { label: "Gás tóxico", color: "#8fd14f" },
  acid: { label: "Ácido", color: "#b6e03a" },
  grease: { label: "Graxa", color: "#5a4a32" },
  web: { label: "Teia", color: "#e6e6e6" },
  plants: { label: "Plantas", color: "#3f9a3a" },
  roots: { label: "Raízes", color: "#8a5a32" },
  fog: { label: "Névoa", color: "#c9d1d9" },
  ice: { label: "Gelo", color: "#9fdcf0" },
  darkness: { label: "Escuridão", color: "#1a1424" },
  holy: { label: "Luz sagrada", color: "#ffd98a" },
  custom: { label: "Personalizado", color: "#d4a24c" },
} as const;

export type EffectPreset = keyof typeof EFFECT_PRESETS;

/**
 * Mudanças de estado mais comuns (E24), sugeridas primeiro em "Transformar". Qualquer outra também vale:
 * o app não aplica regra (ADR-06), só mostra.
 */
export const EFFECT_TRANSITIONS: Partial<Record<EffectPreset, EffectPreset[]>> = {
  grease: ["fire"],
  web: ["fire"],
  plants: ["fire"],
  roots: ["fire"],
  ice: ["wet", "water"],
  water: ["electric", "ice", "steam", "mud"],
  wet: ["electric", "ice", "steam", "mud"],
  mud: ["wet", "ice"],
  fire: ["burnt", "steam", "wet"],
  toxic: ["fog"],
  acid: ["toxic", "wet"],
  electric: ["water", "wet"],
  steam: ["fog", "wet"],
};

/**
 * Dano por turno de um efeito no chão (B-27): quem começa o turno ou entra na área recebe o aviso, com o atalho
 * de rolar e aplicar. O app não decide quem toma (ADR-06): só lembra e rola o que está escrito.
 */
export interface EffectDamage {
  /** Expressão de dado como o app escreve ("2d6+1"); o servidor rola. */
  dice: string;
  /** Tipo livre ("fogo"); vazio = sem tipo. */
  type: string;
}

/** O que muda numa transformação (e o que volta com "volta a ser o anterior"). */
export interface EffectState {
  name: string;
  preset: EffectPreset;
  color: string;
  ownerId: string;
  casterId: string | null;
  rounds: number | null;
  concentration: boolean;
  /** Dano por turno (B-27); ausente = o efeito não dá dano. */
  damage?: EffectDamage;
}

/**
 * Efeito persistente no mapa (E19): uma área que fica até acabar a duração, alguém remover
 * ou, se for de concentração, o conjurador perder a *Concentração*.
 */
export interface MapEffect {
  id: string;
  /** Nome próprio ("Lago do vale"); vazio = sem nome, a tela mostra o tipo no idioma de quem vê. */
  name: string;
  preset: EffectPreset;
  color: string;
  area: Area;
  /** Jogador que criou (quem pode mexer, além do mestre). */
  ownerId: string;
  /** Combatente que conjurou: a duração desconta no turno dele. Sem conjurador = no início de cada round. */
  casterId: string | null;
  rounds: number | null;
  concentration: boolean;
  /** Dano por turno (B-27); ausente = o efeito não dá dano. */
  damage?: EffectDamage;
  /** Desligado = fica guardado, mas só o mestre vê. */
  active: boolean;
  /** Combatente que o efeito acompanha (aura, Espíritos Guardiões): a área anda junto quando o token anda. */
  followId?: string;
  /** Estado de antes de "Transformar", se for para voltar a ele quando este acabar (duração ou concentração). */
  revertTo?: EffectState;
  /**
   * Pintura do mestre (pincel de efeitos): as casas cobertas, achatadas (col0, row0, col1, row1…). Com elas, o
   * formato é este, e `area` só marca a primeira casa. Pintura não tem conjurador nem duração e não anda com token.
   */
  cells?: number[];
}

export const DRAWING_KINDS = ["free", "arrow", "circle"] as const;
/** Traço à mão livre, seta ou círculo. */
export type DrawingKind = (typeof DRAWING_KINDS)[number];

/**
 * Desenho do mestre no mapa (setas, círculos, marcações): fica até ele apagar.
 * Pontos em pixels do mapa (acompanham a imagem, não o grid): x0, y0, x1, y1…;
 * na seta e no círculo, só o começo e o fim (centro e borda).
 */
export interface Drawing {
  id: string;
  kind: DrawingKind;
  points: number[];
  color: string;
  width: number;
  /** Só o mestre vê (anotação de preparo: armadilha, porta secreta). */
  hidden?: boolean;
  /** Seta de jogador: quem desenhou (ele apaga as próprias; o mestre, todas). Ausente = do mestre. */
  authorId?: string;
}

/** Porta numa parede: abre e fecha com um clique; trancada só o mestre abre; secreta só o mestre vê. */
export interface Door {
  open: boolean;
  locked?: boolean;
  secret?: boolean;
}

/**
 * Parede ou porta traçada pelo mestre, de um canto do grid a outro (`col`/`row` contam cantos:
 * o canto de cima à esquerda da casa (c, r) é (c, r)). Só visual: não bloqueia movimento (ADR-06).
 */
export interface Wall {
  id: string;
  from: GridPos;
  to: GridPos;
  /** Espessura do desenho, em casas (0,1 a 1; L5). Ausente = a de sempre (`WALL_THICKNESS`). Bloqueia pela linha do meio. */
  thickness?: number;
  door?: Door;
  /** Janela (docs/design/paredes.md); uma parede é porta, janela ou nenhuma das duas. */
  window?: WallWindow;
  /** Desenho desta parede; sem ele, o da cena. */
  style?: WallStyle;
}

/** Janela: deixa ver e passar a luz; com a persiana fechada (`closed`), não. Não impede passar (registro, ADR-06). */
export interface WallWindow {
  closed?: boolean;
}

/**
 * Modelos de fonte de luz fixa (docs/design/luzes.md): as tochas (fincada, de ferro, braseiro), a arandela presa à
 * parede, fogueira, lanterna, castiçal com velas, candelabro de pé, lamparina a óleo e orbe mágico.
 */
export const MAP_TORCH_STYLES = ["stick", "iron", "brazier", "sconce", "campfire", "lantern", "candles", "candelabra", "oilLamp", "orb"] as const;
export type MapTorchStyle = (typeof MAP_TORCH_STYLES)[number];

/** Cores da luz: chama comum (o padrão), azul (fogo mágico), verde (fogo-fátuo), roxo e branco frio. */
export const MAP_TORCH_COLORS = ["flame", "blue", "green", "purple", "white"] as const;
export type MapTorchColor = (typeof MAP_TORCH_COLORS)[number];

/** Fonte de luz fixa no mapa, em qualquer ponto (em casas, fracionadas). */
export interface MapTorch {
  id: string;
  col: number;
  row: number;
  style: MapTorchStyle;
  /** Cor da luz; sem campo, a chama comum. */
  color?: MapTorchColor;
  /** Só na arandela: para onde ela aponta, saindo da parede (graus, 0 = direita, 90 = baixo). */
  facing?: number;
  /** Apagada: fica no lugar, sem chama nem luz, até o mestre acender de novo. */
  out?: true;
}

/** Desenhos de baú que o mestre escolhe: arca de madeira, baú de ferro ou arca ornamentada. */
export const CHEST_STYLES = ["wood", "iron", "ornate"] as const;
export type ChestStyle = (typeof CHEST_STYLES)[number];

/** O que o loot leva para a ficha sem mudar: origem no catálogo, CA, peso e preço (B-100). */
type LootInfo = Pick<InventoryItem, "source" | "ac" | "weight" | "price">;

/**
 * O que vai num baú: moedas, item (vai para a aba Itens) ou arma (item com bônus e/ou dano, que se empunha).
 * O não identificado é sempre "item", só com nome e quantidade: "weapon" já diria que é uma arma.
 */
export type LootEntry =
  | { id: string; kind: "coins"; coins: Coins }
  | ({ id: string; kind: "item"; name: string; qty: number; note?: string; secret?: ItemSecret } & LootInfo)
  | ({ id: string; kind: "weapon"; name: string; qty: number; bonus?: number; damage?: string; element?: AttackElement; note?: string } & LootInfo);

/**
 * Tabela aleatória do mestre (Passo 13, docs/design/tabelas.md). Linha de texto aceita dados ("2d4 goblins") e
 * outra tabela entre colchetes ("[Nomes de goblin]"); linha de loot é como no baú, com dado no lugar dos números.
 */
export interface RollTable {
  id: string;
  name: string;
  kind: "text" | "loot";
  rows: TableRow[];
  /** Última escolha de quem vê a rolagem: todos (`true`) ou só o mestre (ausente). */
  public?: true;
}

/** Linha da tabela: peso (chance relativa) e o texto ou o loot. */
export type TableRow = { weight: number; text: string } | { weight: number; loot: TableLoot };

/** Loot de uma linha de tabela: quantidades são dados ("3d6") ou números ("2"). */
export type TableLoot =
  | { kind: "coins"; coin: Coin; amount: string }
  | { kind: "item"; name: string; qty: string; note?: string }
  | { kind: "weapon"; name: string; qty: string; bonus?: number; damage?: string; note?: string };

/** Entrada de loot como o mestre manda (sem o id). */
export type LootInput = LootEntry extends infer E ? (E extends LootEntry ? Omit<E, "id"> : never) : never;

/**
 * Baú no mapa (Fase 6, docs/design/baus.md): uma casa, com nome e desenho. Trancado, só o mestre abre;
 * invisível, só o mestre vê. O jogador recebe `loot` vazio até a primeira abertura.
 */
/**
 * Objetos do cenário (passo 2, docs/design/cenario.md), desenhados por código no cliente; da estátua em diante, a
 * segunda leva; pinheiro, palmeira e grama alta vieram com o vento nas plantas.
 */
export const PROP_KINDS = [
  "tree",
  "bush",
  "boulder",
  "stones",
  "log",
  "stump",
  "rubble",
  "barrel",
  "crate",
  "crates",
  "planks",
  "table",
  "pillar",
  "statue",
  "bones",
  "altar",
  "tent",
  "cart",
  "well",
  "shelf",
  "bed",
  "sacks",
  "mushrooms",
  "flowers",
  // Vento nas plantas (docs/design/vento.md).
  "pine",
  "palm",
  "tallGrass",
  // 2.18 (B-28), lote A: na água e restos de batalha (docs/design/objetos.md).
  "rowboat",
  "sailboat",
  "wreckage",
  "skeleton",
  "sword",
  "axe",
  "spear",
  "shield",
  "arrows",
  "blood",
  // 2.18 (B-28), lote B: acampamento e masmorra (docs/design/objetos.md).
  "campfireOut",
  "cartTipped",
  "barrelBroken",
  "crateBroken",
  "fence",
  "signpost",
  "bedroll",
  "shackles",
  "cage",
  "coins",
  "pottery",
  "tapestry",
  // 2.19 (B-49): mobília de taverna, salão (docs/design/objetos.md).
  "counter",
  "bench",
  "stool",
  "longTable",
  "roundTable",
  // 2.19 (B-49): paredes e cozinha da taverna.
  "bottleShelf",
  "aleCask",
  "fireplace",
  "kitchenStove",
  "kitchenTable",
  "tableware",
  // 2.20 (B-68): deserto (docs/design/objetos.md).
  "cactus",
  "dryBush",
  "carcass",
  // 2.20 (B-68): fazenda; as três plantações são faixas de 2 × 1 casas que se encostam.
  "wheat",
  "corn",
  "vegetables",
  "haystack",
  "hayBales",
  "trough",
  "scarecrow",
  // 2.20 (B-68): portões da cidade.
  "marketStall",
  "banner",
  "weaponRack",
  "ballista",
  "pillory",
  // 2.20 (B-68): cidade.
  "fountain",
  "clothesline",
] as const;
export type PropKind = (typeof PROP_KINDS)[number];

/**
 * O que cada tipo traz de saída: camada (`above` = por cima dos tokens, como a copa da árvore), se bloqueia a
 * visão, o raio do "pé" em casas (o contorno que tapa a visão, no tamanho 1) e o tamanho com que entra no mapa
 * (B-15: os pequenos, como cogumelos e flores, entram menores; o espalhar multiplica o sorteio dele por este).
 */
export const PROP_DEFAULTS: Record<PropKind, { above: boolean; blocks: boolean; foot: number; size: number }> = {
  tree: { above: true, blocks: true, foot: 0.3, size: 1 },
  bush: { above: false, blocks: false, foot: 0.35, size: 1 },
  boulder: { above: false, blocks: true, foot: 0.5, size: 1 },
  stones: { above: false, blocks: false, foot: 0.3, size: 0.8 },
  log: { above: false, blocks: false, foot: 0.3, size: 1 },
  stump: { above: false, blocks: false, foot: 0.25, size: 1 },
  rubble: { above: false, blocks: false, foot: 0.4, size: 1 },
  barrel: { above: false, blocks: false, foot: 0.3, size: 1 },
  crate: { above: false, blocks: false, foot: 0.35, size: 1 },
  crates: { above: false, blocks: true, foot: 0.6, size: 1 },
  planks: { above: false, blocks: false, foot: 0.4, size: 1 },
  table: { above: false, blocks: false, foot: 0.5, size: 1 },
  pillar: { above: false, blocks: true, foot: 0.45, size: 1 },
  statue: { above: false, blocks: true, foot: 0.4, size: 1 },
  bones: { above: false, blocks: false, foot: 0.3, size: 0.8 },
  altar: { above: false, blocks: false, foot: 0.6, size: 1 },
  tent: { above: false, blocks: true, foot: 0.8, size: 1 },
  cart: { above: false, blocks: false, foot: 0.6, size: 1 },
  well: { above: false, blocks: false, foot: 0.5, size: 1 },
  shelf: { above: false, blocks: true, foot: 0.6, size: 1 },
  bed: { above: false, blocks: false, foot: 0.5, size: 1 },
  sacks: { above: false, blocks: false, foot: 0.4, size: 1 },
  mushrooms: { above: false, blocks: false, foot: 0.25, size: 0.6 },
  flowers: { above: false, blocks: false, foot: 0.3, size: 0.7 },
  pine: { above: true, blocks: true, foot: 0.25, size: 1 },
  palm: { above: true, blocks: false, foot: 0.15, size: 1 },
  tallGrass: { above: false, blocks: false, foot: 0.3, size: 0.8 },
  rowboat: { above: false, blocks: false, foot: 0.6, size: 1 },
  sailboat: { above: false, blocks: false, foot: 0.7, size: 1 },
  wreckage: { above: false, blocks: false, foot: 0.5, size: 1 },
  skeleton: { above: false, blocks: false, foot: 0.4, size: 1 },
  sword: { above: false, blocks: false, foot: 0.3, size: 1 },
  axe: { above: false, blocks: false, foot: 0.3, size: 1 },
  spear: { above: false, blocks: false, foot: 0.4, size: 1 },
  shield: { above: false, blocks: false, foot: 0.3, size: 1 },
  arrows: { above: false, blocks: false, foot: 0.25, size: 1 },
  blood: { above: false, blocks: false, foot: 0.4, size: 1 },
  campfireOut: { above: false, blocks: false, foot: 0.35, size: 1 },
  cartTipped: { above: false, blocks: false, foot: 0.6, size: 1 },
  barrelBroken: { above: false, blocks: false, foot: 0.35, size: 1 },
  crateBroken: { above: false, blocks: false, foot: 0.4, size: 1 },
  fence: { above: false, blocks: false, foot: 0.5, size: 1 },
  signpost: { above: false, blocks: false, foot: 0.15, size: 1 },
  bedroll: { above: false, blocks: false, foot: 0.4, size: 1 },
  shackles: { above: false, blocks: false, foot: 0.3, size: 1 },
  cage: { above: false, blocks: false, foot: 0.4, size: 1 },
  coins: { above: false, blocks: false, foot: 0.3, size: 1 },
  pottery: { above: false, blocks: false, foot: 0.35, size: 1 },
  tapestry: { above: false, blocks: false, foot: 0.5, size: 1 },
  // O balcão é um pedaço de uma casa (os pedaços se encostam); a mesa comprida e o banco têm o pé curto para os bancos
  // caberem dos lados (o pé é um círculo).
  counter: { above: false, blocks: false, foot: 0.45, size: 1 },
  bench: { above: false, blocks: false, foot: 0.25, size: 1 },
  stool: { above: false, blocks: false, foot: 0.25, size: 1 },
  longTable: { above: false, blocks: false, foot: 0.45, size: 1 },
  roundTable: { above: false, blocks: false, foot: 0.5, size: 1 },
  bottleShelf: { above: false, blocks: true, foot: 0.55, size: 1 },
  aleCask: { above: false, blocks: false, foot: 0.55, size: 1 },
  fireplace: { above: false, blocks: true, foot: 0.6, size: 1 },
  kitchenStove: { above: false, blocks: false, foot: 0.5, size: 1 },
  kitchenTable: { above: false, blocks: false, foot: 0.55, size: 1 },
  tableware: { above: false, blocks: false, foot: 0.2, size: 1 },
  // Entre as costelas da ossada se enxerga: ela não tapa a visão.
  cactus: { above: false, blocks: false, foot: 0.3, size: 1 },
  dryBush: { above: false, blocks: false, foot: 0.35, size: 1 },
  carcass: { above: false, blocks: false, foot: 1, size: 1 },
  // As faixas de plantação têm o pé da largura delas (uma casa): encostam lado a lado e de ponta a ponta.
  wheat: { above: false, blocks: false, foot: 0.45, size: 1 },
  corn: { above: false, blocks: false, foot: 0.45, size: 1 },
  vegetables: { above: false, blocks: false, foot: 0.45, size: 1 },
  haystack: { above: false, blocks: false, foot: 0.75, size: 1 },
  hayBales: { above: false, blocks: false, foot: 0.7, size: 1 },
  trough: { above: false, blocks: false, foot: 0.55, size: 1 },
  scarecrow: { above: false, blocks: false, foot: 0.25, size: 1 },
  marketStall: { above: false, blocks: false, foot: 0.9, size: 1 },
  banner: { above: false, blocks: false, foot: 0.3, size: 1 },
  weaponRack: { above: false, blocks: false, foot: 0.65, size: 1 },
  ballista: { above: false, blocks: false, foot: 0.75, size: 1 },
  pillory: { above: false, blocks: false, foot: 0.75, size: 1 },
  fountain: { above: false, blocks: false, foot: 1.3, size: 1 },
  clothesline: { above: false, blocks: false, foot: 1.2, size: 1 },
};

/**
 * Tipos com desenhos de jeito diferente escolhidos pela semente (o desenho lê `semente % 997 % variações`): o balcão é
 * um pedaço de uma casa (0 = meio, 1 = ponta esquerda, 2 = ponta direita), a banqueta é alta (0) ou baixa (1) e a louça
 * vai na mesa redonda (0), na comprida (1) ou no balcão (2), na altura do tampo de cada um. A horta tem repolhos (0) ou
 * abóboras (1).
 */
export const PROP_VARIANTS: Partial<Record<PropKind, number>> = { counter: 3, stool: 2, tableware: 3, vegetables: 2 };

/**
 * Objeto no mapa (mestre): centro em casas (centésimos), tamanho (escala do desenho), giro em graus (0–359) e a
 * semente da variação (a mesma árvore sai sempre igual). Coberto pela névoa, o jogador não recebe.
 */
export interface MapProp {
  id: string;
  kind: PropKind;
  col: number;
  row: number;
  size: number;
  rotation: number;
  seed: number;
  /** Por cima dos tokens (copa): o token passa por baixo. */
  above: boolean;
  /** Atrapalha a visão dos personagens, pelo pé (`PROP_DEFAULTS.foot` × tamanho). */
  blocks: boolean;
}

export interface MapChest {
  id: string;
  col: number;
  row: number;
  name: string;
  style: ChestStyle;
  locked?: true;
  hidden?: true;
  opened?: true;
  loot: LootEntry[];
}

/** Relógio da vez (B-96, não vai no arquivo): `key` muda a cada relógio novo; `remainingMs` 0 = acabou, e a vez continua. */
export interface TurnClockView {
  key: string;
  remainingMs: number;
  paused: boolean;
}

/** Contagem da escolha do loot (não vai no arquivo): quanto falta e quem quer cada coisa (lootId → ids de jogadores). */
export interface LootCountView {
  chestId: string;
  remainingMs: number;
  wants: Record<string, string[]>;
}

/** O que a última disputa deu, para a janela mostrar por alguns segundos. `name` vazio = moedas. */
export interface LootResults {
  chestId: string;
  at: number;
  lines: { lootId: string; name: string; rolls: { who: string; d20: number }[]; gave: { who: string; qty: number; coins?: Coins }[] }[];
}

/**
 * Linha de correnteza (água animada, docs/design/agua.md): o mestre risca no sentido em que a água corre. Pares x, y
 * em casas (centésimos). A água perto da linha corre seguindo a curva; longe de toda linha, é lago.
 */
export interface WaterCurrent {
  id: string;
  points: number[];
}

/** O que é de cada andar da cena (B-88, docs/design/andares.md): o mapa, as peças e a névoa. */
export interface StoreyContent {
  map: MapConfig & { image: string | null; imageVersion: number };
  effects: MapEffect[];
  drawings: Drawing[];
  walls: Wall[];
  torches: MapTorch[];
  /** Marcadores do mestre (B-91, docs/design/marcadores-cena.md). */
  markers: SceneMarker[];
  /** Zonas com gatilho (B-93, docs/design/zonas-com-gatilho.md): só o mestre recebe. */
  zones: TriggerZone[];
  chests: MapChest[];
  props: MapProp[];
  /** Pontes (docs/design/pontes.md). */
  bridges: Bridge[];
  /** Navios (docs/design/navio.md). */
  ships: Ship[];
  /** Casas só de telhado (docs/design/gerador.md). */
  houses: House[];
  /** Escadas (docs/design/escadas.md). */
  stairs: Stair[];
  /** Linhas de correnteza da água (água animada). */
  currents: WaterCurrent[];
  /** Névoa de guerra do andar (G). */
  fog: FogState;
  /** Terreno pintado do andar (criação de mapa). Ausente = sem terreno. */
  terrain?: TerrainChunks;
  /** Relevo do andar (docs/design/relevo.md). Ausente = chão plano. */
  relief?: ReliefChunks;
  /** Piso do andar (docs/design/pisos.md). Ausente = sem piso. */
  floors?: FloorChunks;
  /** Lugar fechado (B-32): a hora anda, mas a luz é a da noite sem lua. Ausente = aberto. */
  indoor?: true;
}

export interface Storey extends StoreyContent {
  id: string;
  name: string;
  /** O andar de entrada: o que vê quem está sem personagem no mapa. Sem a marca em nenhum, é o primeiro. */
  entry?: true;
}

/** Um andar na lista de quem recebe a cena. */
export interface StoreyInfo {
  id: string;
  name: string;
  /** Quantos personagens há nele, sem contar os invocados. */
  characters: number;
  /** Só para o mestre. */
  entry?: true;
  /** Lugar fechado; só para o mestre. */
  indoor?: true;
  /** Quantas escadas de outros andares levam a ele: apagar o andar as deixa só no desenho. Só para o mestre. */
  stairs?: number;
}

/** Nome do andar com que toda cena começa. */
export const FIRST_STOREY_NAME = "Térreo";

/** O clima da cena: vale para todos os andares. O *lugar fechado* e a luz que sai dele são de cada andar. */
export type SceneWeather = Omit<WeatherState, "indoor" | "light">;

/** O que muda de uma cena para outra: os andares, as criaturas (cada uma sabe em que andar está) e o clima. */
export interface SceneContent {
  /** Do mais baixo ao mais alto. Sempre há pelo menos um. */
  storeys: Storey[];
  mobs: Combatant[];
  /** NPCs neutros: saem ao limpar o campo, como os mobs. */
  npcs: Combatant[];
  weather: SceneWeather;
}

/** Uma casa e o andar dela. */
export interface StoreyPos extends GridPos {
  storeyId: string;
}

/** Cena guardada (não ativa): o conteúdo dela e onde cada aliado estava nela. */
export interface StoredScene extends SceneContent {
  allyPos: Record<string, StoreyPos>;
}

/**
 * Mapa preparado pelo mestre. A cena ativa vive em `battle` (sem `stored`); as outras ficam guardadas
 * e voltam inteiras ao trocar. Aliados, iniciativa zerada e log são da mesa, não da cena.
 */
export interface Scene {
  id: string;
  name: string;
  stored?: StoredScene;
  /** Feita pela IA do mestre (MCP, ADR-29), do zero ou como cópia: só nestas ela mexe. */
  ai?: true;
}

/**
 * O que o mestre está mostrando para a mesa (carta, retrato, mapa do tesouro): abre na tela de todos.
 * Fica fora do jogo (não vai no arquivo de sessão) e viaja num evento próprio, por causa da imagem.
 */
export interface Handout {
  id: string;
  title?: string;
  text?: string;
  /** dataURL já reduzido no cliente. */
  image?: string;
  /** Só para estes jogadores (B-92); ausente = a mesa toda. Só o mestre recebe a lista. */
  playerIds?: string[];
}

/**
 * Regras da mesa: opções que o mestre liga. Desligadas, vale o de sempre (movimento livre, ADR-06).
 * O mestre nunca é travado por elas.
 */
export interface TableRules {
  /** Em combate, o jogador só move os próprios tokens na sua vez. */
  moveOnTurn: boolean;
  /** Em combate, o jogador só invoca na sua vez. */
  summonOnTurn: boolean;
  /** Em combate, o jogador só fixa ou transforma efeitos de mapa na sua vez. */
  effectOnTurn: boolean;
  /** Os jogadores não veem os números de dano e cura que sobem dos mobs e NPCs (o mestre continua vendo). */
  hideFoeHits: boolean;
  /** Os jogadores veem a ordem, mas não o número nem o d20 da iniciativa de mobs e NPCs (B-98). */
  hideFoeInitiative: boolean;
  /** Com a luz em Noite ou Luar, avisa quem não tem visão no escuro. Só informa. */
  darkReminder: boolean;
}

export const RULE_KEYS = [
  "moveOnTurn",
  "summonOnTurn",
  "effectOnTurn",
  "hideFoeHits",
  "hideFoeInitiative",
  "darkReminder",
] as const satisfies readonly (keyof TableRules)[];

/** Estado do jogo mantido em memória no servidor (sem jogadores). */
export interface GameState {
  templates: MobTemplate[];
  allies: Combatant[];
  /** A cena aberta. Iniciativa e rolagens são uma só para todos os andares. */
  battle: SceneContent & { combat: CombatState; rolls: RollsState };
  log: LogEntry[];
  /** Cenas da sessão, na ordem do painel; a ativa é `sceneId` (o conteúdo dela está em `battle`). */
  scenes: Scene[];
  sceneId: string;
  /** Mapas do mundo (docs/design/mundo.md): da campanha, não da cena. */
  worlds: WorldMap[];
  /** O mundo que os jogadores abrem no botão *Mapa do mundo* (`null` = nenhum). */
  sharedWorldId: string | null;
  /** Regras da mesa (valem para todas as cenas). */
  rules: TableRules;
  /** Segundos para escolher o loot ao abrir um baú (0 = sem contagem). */
  lootSeconds: number;
  /** Segundos de cada vez dos jogadores em combate (B-96; 0 = sem relógio). */
  turnSeconds: number;
  /** Tabelas aleatórias do mestre (Passo 13): da campanha, não da cena. */
  tables: RollTable[];
  /** Conjuntos prontos do mestre (B-89): da campanha, não da cena. */
  kits: SceneKit[];
  /** Calendário e hora do jogo (Passo 15): sempre existe e manda na luz de todas as cenas (B-32, relógio único). */
  clock: GameClock;
  /** Diário da campanha (Passo 14): não vai no `state:full`, segue em evento próprio (`journal`), filtrado por jogador. */
  journal: JournalEntry[];
  /** O que houve desde o último resumo da sessão (B-95): não vai no estado de ninguém; o mestre pede (`journal:recap`). */
  moments: SessionMoment[];
}

/** Etiquetas das entradas do diário (Passo 14). */
export const JOURNAL_TAGS = ["session", "quest", "npc", "place", "other"] as const;
export type JournalTag = (typeof JOURNAL_TAGS)[number];

/**
 * Entrada do diário da campanha (Passo 14, docs/design/diario.md). O jogador recebe só as liberadas (`shared`),
 * sempre sem `note`. Campos opcionais ficam ausentes quando vazios ou falsos.
 */
export interface JournalEntry {
  id: string;
  title: string;
  tag: JournalTag;
  /** O que os jogadores leem quando a entrada é liberada. */
  text: string;
  /** Nota só do mestre: nunca vai para os jogadores. */
  note?: string;
  shared?: true;
  /** Só em missão (`quest`): concluída. */
  done?: true;
  /** Dia do jogo (como o da Hora do jogo). */
  day?: number;
  /** Hora da última mudança (ms): ordena e marca novidade. */
  updatedAt: number;
}

/**
 * Hora do jogo (Passo 15): "Dia 3, 14:00". Relógio único (B-32): é a hora da aventura e a da luz do mapa; o relógio do
 * céu só a mostra e a gira. A hora de cada cena (`WeatherState.minutes`) é cópia desta, posta pelo servidor.
 */
export interface GameClock {
  day: number;
  /** Minutos desde a meia-noite (0 a 1439). */
  minutes: number;
  /** Dia e hora aparecem no topo da mesa (antes do relógio único, era "ligar a hora do jogo"). */
  shown: boolean;
}

export interface HostInfo {
  port: number;
  addresses: { label: string; url: string }[];
  /** Chave de mestre: só vai para o mestre, para abrir o app como mestre em outro dispositivo. */
  gmKey: string;
}

/** Estado já filtrado para um cliente específico. */
/**
 * Sons gerados pelo próprio app (E25), sem arquivo: ambientes em loop e efeitos de uma vez.
 * O id é o que viaja; o nome aparece para o mestre.
 */
export const GEN_SOUNDS = {
  ambient: {
    rain: "Chuva",
    storm: "Tempestade",
    wind: "Vento",
    campfire: "Fogueira",
    cave: "Caverna (gotas)",
    sea: "Mar",
    stream: "Riacho",
    night: "Noite (grilos)",
    dungeon: "Masmorra",
    heartbeat: "Batimento cardíaco",
  },
  sfx: {
    thunder: "Trovão",
    explosion: "Explosão",
    sword: "Golpe de espada",
    bell: "Sino",
    gong: "Gongo",
    drum: "Tambores",
    arrow: "Flecha",
    magic: "Magia",
    zap: "Raio elétrico",
    coins: "Moedas",
  },
} as const;

export type GenAmbientId = keyof typeof GEN_SOUNDS.ambient;
export type GenSfxId = keyof typeof GEN_SOUNDS.sfx;

/** De onde vem o som: arquivo da biblioteca do mestre ou gerado pelo app. */
export type SoundSource = { kind: "file"; name: string } | { kind: "gen"; id: GenAmbientId | GenSfxId };

/**
 * Canais que ficam tocando (em loop). Efeitos (`sfx`) tocam uma vez e não ficam no estado.
 * Dois ambientes ao mesmo tempo (chuva e taverna), com a música por cima.
 */
export const SOUND_CHANNELS = ["music", "ambient", "ambient2"] as const;
export type SoundChannel = (typeof SOUND_CHANNELS)[number];

export interface SoundTrack {
  source: SoundSource;
  /** Hora do servidor (ms) em que começou: quem entra depois começa no mesmo ponto. */
  startedAt: number;
}

/** O que a mesa está ouvindo (E25). Só o mestre muda; volumes de 0 a 1, aplicados para todos. */
export interface SoundState {
  music: SoundTrack | null;
  ambient: SoundTrack | null;
  ambient2: SoundTrack | null;
  volume: { music: number; ambient: number; ambient2: number; sfx: number };
}

/**
 * Clima sobre o mapa inteiro (E26), escolhido pelo mestre e visto por todos. O id é o que viaja.
 * `sound`: ambiente gerado (E25) sugerido no painel para combinar com o clima.
 */
export const WEATHERS = {
  rain: { label: "Chuva", group: "Água e frio", sound: "rain" },
  heavyRain: { label: "Chuva forte", group: "Água e frio", sound: "rain" },
  // Tempestade e granizo sugerem a chuva: o trovão vem com os relâmpagos do clima, no mesmo instante para todos.
  storm: { label: "Tempestade (relâmpagos)", group: "Água e frio", sound: "rain" },
  hail: { label: "Granizo", group: "Água e frio", sound: "rain" },
  snow: { label: "Neve", group: "Água e frio", sound: "wind" },
  blizzard: { label: "Nevasca", group: "Água e frio", sound: "wind" },
  fog: { label: "Névoa", group: "Ar", sound: null },
  leaves: { label: "Vento com folhas", group: "Ar", sound: "wind" },
  sand: { label: "Tempestade de areia", group: "Ar", sound: "wind" },
  ash: { label: "Cinzas caindo", group: "Fogo e terra", sound: "campfire" },
  embers: { label: "Brasas subindo", group: "Fogo e terra", sound: "campfire" },
  heat: { label: "Calor (miragem)", group: "Fogo e terra", sound: null },
  fireflies: { label: "Vagalumes", group: "Mágico e sombrio", sound: "night" },
  magic: { label: "Luzes mágicas", group: "Mágico e sombrio", sound: null },
  spores: { label: "Esporos", group: "Mágico e sombrio", sound: "cave" },
  petals: { label: "Pétalas", group: "Mágico e sombrio", sound: "wind" },
  bloodRain: { label: "Chuva de sangue", group: "Mágico e sombrio", sound: "rain" },
} as const satisfies Record<string, { label: string; group: string; sound: GenAmbientId | null }>;

export type WeatherId = keyof typeof WEATHERS;

/** Luz da cena (E26), separada do clima e combinável com ele. */
export const LIGHTS = { day: "Dia", dusk: "Entardecer", night: "Noite", moon: "Luar" } as const;
export type LightId = keyof typeof LIGHTS;

export interface WeatherState {
  kind: WeatherId | null;
  /** 0,2 a 1: quantidade de partículas, densidade da névoa… */
  intensity: number;
  /** Direção do vento em graus: 0 = cai reto; negativo = para a esquerda; positivo = para a direita. */
  wind: number;
  /**
   * Hora do dia na cena (B-31), em minutos desde a meia-noite (0 a 1439): a luz do mapa é contínua por ela. Desde o
   * relógio único (B-32) é cópia de `GameClock.minutes`, posta pelo servidor ao mudar a hora e ao abrir a cena.
   */
  minutes: number;
  /** Noite de lua cheia (luar) ou sem lua (escuro). */
  moon: boolean;
  /** Cena fechada (caverna, masmorra; B-32): a hora anda, mas a luz é a da noite sem lua. Ausente = aberta. */
  indoor?: true;
  /** Faixa de luz, calculada pelo servidor da hora, da lua e da cena fechada (`lightBand`): alcance da visão na névoa. */
  light: LightId;
  /** Hora do servidor em que o clima começou: semente dos relâmpagos, iguais para todos. */
  startedAt: number;
}

export interface ClientState {
  self: PublicPlayer;
  players: PublicPlayer[];
  maxPlayers: number;
  templates: MobTemplate[];
  allies: Combatant[];
  /** Só com mais de um andar (B-88): o que a pessoa vê, e os que ela conhece. O mestre conhece todos; o jogador, os que têm aliado. */
  storeys?: { seen: string; list: StoreyInfo[] };
  battle: {
    /** O andar de tudo o que vem aqui (B-88). */
    storeyId: string;
    /** Só para o mestre: o andar vizinho, para o contorno que ajuda a alinhar as paredes. Ausente com um andar só. */
    under?: { storeyId: string; walls: Wall[]; stairs: Stair[]; wallStyle?: WallStyle };
    /** A imagem do mapa vai num evento separado (`map:image`). */
    map: MapConfig & { imageVersion: number; hasImage: boolean };
    mobs: CombatantView[];
    npcs: CombatantView[];
    combat: CombatState;
    rolls: RollsState;
    effects: MapEffect[];
    drawings: Drawing[];
    walls: Wall[];
    torches: MapTorch[];
    /** Marcadores do mestre (B-91). O jogador só recebe os liberados e já descobertos, sem a nota. */
    markers: SceneMarker[];
    /** Zonas com gatilho (B-93) e os cartões de quem entrou: só o mestre recebe; para os outros, sempre vazias. */
    zones: TriggerZoneView[];
    zoneAlerts: ZoneAlertView[];
    chests: MapChest[];
    props: MapProp[];
    /** Pontes (docs/design/pontes.md). */
    bridges: Bridge[];
    /** Navios (docs/design/navio.md). */
    ships: Ship[];
    /** Casas só de telhado (docs/design/gerador.md). */
    houses: House[];
    /** Escadas (docs/design/escadas.md). */
    stairs: StairView[];
    /** Linhas de correnteza: todos recebem (a água corre na tela de cada um; a linha só aparece para o mestre). */
    currents: WaterCurrent[];
    lootCount: LootCountView | null;
    /** Só na vez de um jogador, com o relógio ligado. */
    turnClock: TurnClockView | null;
    lootResults: LootResults | null;
    weather: WeatherState;
    fog: FogState;
    /** Casas que os aliados veem agora (visão dos personagens); vazio sem ela. Calculado, não guardado. */
    sight: Record<string, number[]>;
  };
  log: LogEntry[];
  /** Cena ativa (todos) e a lista de cenas (só o mestre: nome, se tem imagem e quantos mobs). */
  sceneId: string;
  scenes?: { id: string; name: string; hasImage: boolean; mobs: number }[];
  /** Mundos que a pessoa pode abrir na janela *Mapa do mundo*. */
  worlds: WorldEntry[];
  rules: TableRules;
  /** Segundos para escolher o loot ao abrir um baú (0 = sem contagem). */
  lootSeconds: number;
  /** Segundos de cada vez dos jogadores em combate (B-96; 0 = sem relógio). */
  turnSeconds: number;
  /** Tabelas aleatórias (Passo 13): só o mestre recebe; jogador recebe lista vazia. */
  tables: RollTable[];
  /** Telões abertos agora (B-94): só o mestre recebe; os outros recebem 0. */
  screens: number;
  /** Conjuntos prontos (B-89), sem as peças: só o mestre recebe; jogador recebe lista vazia. */
  kits: KitSummary[];
  /** Hora do jogo (Passo 15): todos recebem (a luz do mapa já a mostra); o topo só exibe com `shown`. */
  clock: GameClock;
  /** Som da mesa (E25): o mesmo para todos. */
  sound: SoundState;
  /** Jogo pausado pelo mestre (Passo 7): aviso na tela de todos e tokens dos jogadores parados. Não vai no arquivo de sessão. */
  pause: { message: string } | null;
  /** Há alteração desde o último arquivo salvo ou carregado (o aviso ao fechar). Só o mestre; jogador recebe `false`. */
  unsaved: boolean;
  /** Só para o mestre: arquivos da pasta de sons (E25); `null` = pasta não configurada. */
  soundLibrary?: string[] | null;
  /** Só para o mestre: endereços para passar aos jogadores. */
  host?: HostInfo;
}
