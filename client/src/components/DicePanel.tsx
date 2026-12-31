import {
  ActionIcon,
  Alert,
  Button,
  Checkbox,
  Code,
  Collapse,
  Divider,
  Group,
  Menu,
  MultiSelect,
  NumberInput,
  SegmentedControl,
  Select,
  SimpleGrid,
  Stack,
  Text,
  TextInput,
  Tooltip,
  UnstyledButton,
} from "@mantine/core";
import { IconChevronDown, IconHeartPlus, IconHelpCircle, IconMessage, IconSparkles, IconSword, IconWindowMaximize } from "@tabler/icons-react";
import {
  DICE,
  LIMITS,
  elementFor,
  type ActionPayloads,
  type AimSource,
  type ClientState,
  type CombatantView,
  type OutsideRolls,
  type RollMode,
  naturalD20,
  type SavedAttack,
} from "@rpg/shared";
import { memo, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { act } from "../actions";
import { useT, type MessageKey } from "../i18n";
import { bringLogBack, CAN_POP_OUT, popOutLog } from "../logWindow";
import { allCombatants, fmtMod, playerLabel } from "../format";
import { goToLog } from "../logSight";
import { offerDamage } from "../pendingNotice";
import { useApp } from "../store";
import { actorOf, currentGroup } from "../combatants";
import { useAskRoll } from "./askRoll";
import { Abbr } from "./Abbr";
import { Panel } from "./Panel";
import { rollLock, rollWaiting } from "../rollLock";
import { attacksOf } from "../weapons";
import { fieldsAtHand, type PickedAttack } from "../attackPick";
import { mainDie } from "../dieShapes";
import { LiveRollLog } from "./RollLog";
import { releaseMouseFocus } from "./releaseMouseFocus";
import { ChatBar } from "./ChatBar";
import { DieIcon } from "./DieIcon";
import { AimButton, MarkedAreaHint } from "./AimButton";
import { aimFields, healAimFields, keepAimFor } from "../aim";
import { buildExpr, quickRollOf } from "../quickRoll";

export const MODES: { value: RollMode; label: MessageKey }[] = [
  { value: "normal", label: "dice.normal" },
  { value: "adv", label: "dice.adv" },
  { value: "dis", label: "dice.dis" },
];

/** O log e a barra do chat assinam o que mostram: não redesenham junto com o painel a cada envio (B-70). */
const Log = { ChatBar: memo(ChatBar), LiveRollLog: memo(LiveRollLog) };

const ATTACK_KEY = "rpg.attack";
export const AS_MASTER = "__mestre";

/** Crítico: dobra só a quantidade de dados ("2d6+3" → "4d6+3"). O modificador não muda. */
export function doubleDice(expr: string): string {
  return expr.replace(/(\d*)\s*d\s*(\d+|%)/gi, (_, n: string, faces: string) => `${(Number(n) || 1) * 2}d${faces}`);
}

/** Último ataque e dano usados e de quem (`roller`), lembrados por navegador (ataques não ficam salvos no servidor). */
interface LastAttack {
  mod: number;
  damage: string;
  heals?: boolean;
  roller?: string;
  /** O ataque da ficha de onde vieram: se ela mudar com o painel fechado, o bônus muda junto (B-71). */
  attack?: string;
}

function readAttack(): LastAttack {
  try {
    const saved = JSON.parse(localStorage.getItem(ATTACK_KEY) ?? "{}");
    return {
      mod: Number(saved.mod) || 0,
      damage: typeof saved.damage === "string" ? saved.damage : "",
      heals: saved.heals === true,
      ...(typeof saved.roller === "string" && { roller: saved.roller }),
      ...(typeof saved.attack === "string" && { attack: saved.attack }),
    };
  } catch {
    return { mod: 0, damage: "" };
  }
}

function saveAttack(value: LastAttack) {
  try {
    localStorage.setItem(ATTACK_KEY, JSON.stringify(value));
  } catch {
    // ignora
  }
}

/** Combatentes que o mestre controla: mobs, NPCs e os aliados criados por ele. */
function gmSide(state: ClientState): CombatantView[] {
  return [...state.battle.mobs, ...state.battle.npcs, ...state.allies.filter((a) => a.ownerId === state.self.id)];
}

/** Magia de cura rolada como dano, porque a pessoa trocou o seletor: o golpe não leva o efeito de cura. */
const damageSource = (source: AimSource | undefined): AimSource => (source && elementFor(source) !== "cura" ? source : { spell: source?.spell ?? false });

/** Ataque salvo ou magia: o que o painel Dados sabe rolar. */
export type QuickItem = Pick<SavedAttack, "id" | "name" | "bonus" | "damage" | "element">;

/**
 * Escolher na lista (com busca) um ataque ou uma magia de quem rola. Funciona como botão: a escolha rola (ou
 * prepara o dano) e o campo volta vazio. Com as rolagens travadas, o que rola de cara fica apagado na lista.
 */
export function QuickPick({
  label,
  placeholder,
  icon,
  items,
  blocked,
  onPick,
  allRoll = false,
  hint,
}: {
  /** Linha abaixo do nome do campo. */ hint?: string;
  /** `null`: só o texto do campo vazio (barra do mapa aberto). */ label: string | null;
  placeholder: string;
  icon: ReactNode;
  items: QuickItem[];
  blocked: boolean;
  onPick: (item: QuickItem) => void;
  /** Tudo na lista rola (rolagens salvas): travado, tudo fica apagado. */ allRoll?: boolean;
}) {
  const t = useT();
  const [search, setSearch] = useState("");
  return (
    <Select
      label={label}
      aria-label={label ?? placeholder}
      placeholder={placeholder}
      description={hint}
      leftSection={icon}
      searchable
      // Digitou parte do nome: a primeira que bate já fica marcada e o Enter escolhe.
      selectFirstOptionOnChange
      value={null}
      searchValue={search}
      onSearchChange={setSearch}
      nothingFoundMessage={t("dice.pickNone")}
      data={items.map((i) => ({ value: i.id, label: i.name, disabled: blocked && (allRoll || quickRollOf(i) !== null) }))}
      renderOption={({ option }) => {
        const item = items.find((i) => i.id === option.value)!;
        return (
          <Group gap="xs" wrap="nowrap" w="100%" justify="space-between">
            <Text size="sm" truncate title={item.name}>
              {item.name}
            </Text>
            <RollStats item={item} />
          </Group>
        );
      }}
      onChange={(id) => {
        const item = items.find((i) => i.id === id);
        setSearch("");
        if (item) onPick(item);
      }}
      comboboxProps={{ withinPortal: true }}
    />
  );
}

/** O que o ataque rola, com o dado de cada parte: o d20 do acerto e o do dano. */
function RollStats({ item }: { item: QuickItem }) {
  return (
    <span className="roll-stats">
      {item.bonus !== undefined && (
        <span>
          <DieIcon faces={20} size={18} />
          {fmtMod(item.bonus)}
        </span>
      )}
      {item.damage && (
        <span>
          <DieIcon faces={mainDie(item.damage) ?? 6} size={18} />
          {item.damage}
        </span>
      )}
    </span>
  );
}

/** Até quantos ataques viram botão; com mais, a lista com busca aparece junto. */
const ATTACK_BUTTONS = 4;

/** O que `useDicePanel` devolve: a coluna e a barra do mapa aberto rolam pelo mesmo caminho. */
export type Dice = ReturnType<typeof useDicePanel>;

/** Um ataque em dois botões: acerto e dano (ou cura). `compact`: numa linha só, sem os nomes; o crítico sempre se diz. */
export function AttackHalves({ item, dice, spell = false, compact = false }: { item: QuickItem; dice: Dice; spell?: boolean; compact?: boolean }) {
  const { t, blocked, critOf } = dice;
  const heals = elementFor({ name: item.name, element: item.element, spell }) === "cura";
  const crit = critOf === item.name;
  const size = compact ? 18 : 26;
  const damageLabel = t(heals ? "open.heal" : "open.damage");
  const damageTitle = `${damageLabel}, ${item.name}: ${item.damage}`;
  const hitTitle = item.bonus === undefined ? "" : `${t("dice.attackRoll", { name: item.name })} ${fmtMod(item.bonus)}`;
  return (
    <span className="action-halves" data-compact={compact || undefined}>
      {item.bonus !== undefined && (
        <UnstyledButton disabled={blocked} aria-label={hitTitle} title={compact ? hitTitle : undefined} onClick={() => void dice.quickAttack(item, spell)}>
          <DieIcon faces={20} size={size} />
          <span>
            {!compact && <small>{t("open.hit")}</small>}
            {fmtMod(item.bonus)}
          </span>
        </UnstyledButton>
      )}
      {item.damage && (
        <UnstyledButton
          disabled={blocked}
          aria-label={damageTitle}
          title={compact ? damageTitle : undefined}
          onClick={() => void dice.quickDamage(item, spell)}
        >
          {heals ? <IconHeartPlus size={size - 2} /> : <DieIcon faces={mainDie(item.damage) ?? 6} size={size} />}
          <span>
            {(!compact || crit) && <small>{crit ? t("dice.crit") : damageLabel}</small>}
            {item.damage}
          </span>
        </UnstyledButton>
      )}
    </span>
  );
}

/** Um ataque da ficha à vista na coluna: o nome ou o acerto rolam o ataque; o dano tem botão próprio. */
function AttackRow({ item, dice, spell = false }: { item: QuickItem; dice: Dice; spell?: boolean }) {
  const { t, blocked, critOf } = dice;
  const Icon = spell ? IconSparkles : IconSword;
  return (
    <div className="attack-row" data-crit={critOf === item.name || undefined}>
      <UnstyledButton
        className="attack-btn"
        disabled={blocked && quickRollOf(item) !== null}
        aria-label={t("dice.attackRoll", { name: item.name })}
        title={item.name}
        onClick={() => void dice.quickAttack(item, spell)}
      >
        <Icon size={16} aria-hidden />
        <span>{item.name}</span>
      </UnstyledButton>
      <AttackHalves item={item} dice={dice} spell={spell} compact />
    </div>
  );
}

function SectionTitle({ children }: { children: ReactNode }) {
  return (
    <Text size="xs" fw={600} tt="uppercase" c="dimmed" style={{ letterSpacing: "0.04em" }}>
      {children}
    </Text>
  );
}

/** Fórmulas de outros sistemas (Passo 5): exemplos prontos; clicar põe no campo. */
const FORMULAS: { expr: string; key: MessageKey }[] = [
  { expr: "2d20kh1", key: "dice.formulaKh" },
  { expr: "3d20kh1", key: "dice.formulaOp" },
  { expr: "4d6kh3", key: "dice.formulaStats" },
  { expr: "2d20kl1", key: "dice.formulaKl" },
  { expr: "3d6!", key: "dice.formulaExplode" },
  { expr: "4dF", key: "dice.formulaFate" },
];

function FormulaHelp({ onPick, inside }: { onPick: (expr: string) => void; /** Dentro da janelinha que o abriu. */ inside: boolean }) {
  const t = useT();
  return (
    <Menu position="bottom-end" withinPortal={!inside} width={280}>
      <Menu.Target>
        <Tooltip label={t("dice.formulas")}>
          <ActionIcon variant="subtle" color="gray" aria-label={t("dice.formulas")}>
            <IconHelpCircle size={16} />
          </ActionIcon>
        </Tooltip>
      </Menu.Target>
      <Menu.Dropdown>
        <Menu.Label>{t("dice.formulas")}</Menu.Label>
        {FORMULAS.map(({ expr, key }) => (
          <Menu.Item key={expr} onClick={() => onPick(expr)} leftSection={<Code>{expr}</Code>}>
            <Text size="xs">{t(key)}</Text>
          </Menu.Item>
        ))}
      </Menu.Dropdown>
    </Menu>
  );
}

/**
 * Tudo o que rola: quem rola, os ataques, os campos e a trava. A coluna (`DicePanel`) e a barra do mapa aberto
 * (`open/ActionBar.tsx`) mostram a mesma coisa daqui. `turnFirst`: quem está na vez ganha de quem está selecionado.
 */
export function useDicePanel(state: ClientState, turnFirst = false) {
  // Só a barra do mapa aberto põe os campos numa janelinha: o que abre de dentro dela fica nela, senão o clique a fecharia.
  const floating = turnFirst;
  const t = useT();
  const gm = state.self.role === "gm";
  const { combat, rolls } = state.battle;
  const saved = useState(readAttack)[0];
  const [count, setCount] = useState<string | number>(1);
  const [mod, setMod] = useState<string | number>(0);
  const [mode, setMode] = useState<RollMode>("normal");
  const [expr, setExpr] = useState("");
  const [attackMod, setAttackMod] = useState<string | number>(saved.mod);
  const [damage, setDamage] = useState(saved.damage);
  // O que o campo rola, no botão e no Enter (B-102): dano ou cura. Volta a dano depois de rolar.
  const [heals, setHeals] = useState(saved.heals ?? false);
  const [crit, setCrit] = useState(false);
  const [more, setMore] = useState(false);
  const [asking, setAsking] = useState(false);
  const asked = useAskRoll((ask) => ask.asked);
  useEffect(() => {
    if (!asked || !gm) return;
    setAsking(true);
    useAskRoll.setState({ asked: false });
  }, [asked, gm]);
  // Mestre rola atrás do escudo por padrão (SPEC E16); desmarca para mostrar.
  const [hidden, setHidden] = useState(gm);
  // Jogador: rolagem às cegas, só o mestre vê o resultado (Passo 6).
  const [secret, setSecret] = useState(false);
  const selectedId = useApp((s) => s.selectedId);
  const rolling = useApp((s) => s.rolling);
  // Ataque salvo escolhido: o dano dele sai com o nome no log, enquanto o campo de dano não mudar. O efeito no mapa
  // (B-30) vem dele também: o elemento escolhido na ficha e se é magia.
  const [quickName, setQuickName] = useState<PickedAttack | null>(() =>
    saved.attack === undefined ? null : { name: saved.attack, bonus: saved.mod, damage: saved.damage, spell: false },
  );
  // Escolha manual do "rolar como" vale até a seleção ou o turno mudar.
  const asKey = turnFirst && combat.active ? String(combat.turn) : `${combat.turn}:${selectedId ?? ""}`;
  const [asChoice, setAsChoice] = useState<{ key: string; id: string } | null>(null);

  // Num grupo de iguais, quem age é o escolhido no mapa ou o primeiro de pé.
  const current = actorOf(currentGroup(state), selectedId);
  const side = gm ? gmSide(state) : [];
  // "Rolar como" (E26): o combatente selecionado do lado do mestre; senão, o da vez; senão, Mestre.
  const picked = side.find((c) => c.id === selectedId)?.id;
  const onTurn = side.find((c) => c.id === current?.id)?.id;
  const defaultAs = (turnFirst ? (onTurn ?? picked) : (picked ?? onTurn)) ?? AS_MASTER;
  const asId = asChoice && asChoice.key === asKey && (asChoice.id === AS_MASTER || side.some((c) => c.id === asChoice.id)) ? asChoice.id : defaultAs;

  // O selecionado ganha de quem está na vez (E26); como confundia, o painel diz de quem é a vez e troca num clique (B-84).
  const turnOf = current && current.id !== asId && side.some((c) => c.id === current.id) ? current : undefined;

  const hasPlayers = state.players.some((p) => p.role === "player");

  // Trava por turno: o servidor também recusa; aqui só desabilita e explica.
  const me = state.self.id;
  // O painel não redesenha quando só o log muda (B-38): o antispam, que lê o log, assina o próprio pedaço.
  const rollingMine = useApp((s) => (s.state ? rollWaiting(s.state, s.rolling) : false));
  const { myTurn, requested, reactionOpen, reactionUsed, waiting, blocked } = rollLock(state, rolling, rollingMine);
  const outside = rolls.outside;

  // Ataques salvos como botões rápidos (L8): de quem rola. Mestre: o "Rolar como"; jogador: o personagem dele
  // na vez, senão o selecionado, senão o primeiro (sem contar os invocados).
  const mine = allCombatants(state).filter((c) => c.type === "ally" && c.ownerId === me);
  const who = gm
    ? side.find((c) => c.id === asId)
    : (mine.find((c) => c.id === current?.id) ?? mine.find((c) => c.id === selectedId) ?? mine.find((c) => !c.summonerId));
  // O bônus e o dano digitados são de quem rola: trocou de criatura, os campos trocam junto (B-84).
  const roller = who?.id ?? asId;
  const typed = useRef(new Map<string, { attackMod: string | number; damage: string; heals: boolean; quickName: PickedAttack | null }>());
  const lastRoller = useRef(saved.roller ?? roller);
  const quick = who ? attacksOf(who) : [];
  // O botão grande já vem com um ataque da ficha (B-71), também se ela mudar com o painel aberto.
  const sheetKey = JSON.stringify(quick.map(({ name, bonus, damage, element }) => [name, bonus, damage, element]));
  useEffect(() => {
    if (lastRoller.current !== roller) return;
    const shown = { attackMod, damage, quickName };
    const fields = fieldsAtHand(quick, shown);
    if (fields === shown) return;
    setAttackMod(fields.attackMod);
    setDamage(fields.damage);
    setQuickName(fields.quickName);
  }, [sheetKey]);
  useEffect(() => {
    if (lastRoller.current === roller) return;
    typed.current.set(lastRoller.current, { attackMod, damage, heals, quickName });
    lastRoller.current = roller;
    const kept = typed.current.get(roller);
    const fields = fieldsAtHand(quick, kept ?? { attackMod: 0, damage: "", quickName: null });
    setAttackMod(fields.attackMod);
    setDamage(fields.damage);
    setHeals(kept?.heals ?? false);
    setQuickName(fields.quickName);
    setCrit(false);
  }, [roller, attackMod, damage, heals, quickName]);
  // Magias com algo a rolar (acerto e/ou dano), na ordem da ficha (por círculo).
  const spells: QuickItem[] = who && "spells" in who ? (who.spells ?? []).filter((s) => s.bonus !== undefined || s.damage) : [];

  // Rolagens salvas (Passo 8): a fórmula aparece no lugar do dano, na lista.
  const savedRolls: QuickItem[] = who && "rolls" in who ? (who.rolls ?? []).map((r) => ({ id: r.id, name: r.name, damage: r.expr })) : [];

  /** Rolagem salva escolhida: rola a fórmula; vantagem/desvantagem só se ela tem um 1d20 simples. */
  function quickSaved(r: QuickItem) {
    const expr = r.damage ?? "";
    const plainD20 = /(^|[+-])1d20(?![\d!kf])/i.test(expr.replace(/\s+/g, ""));
    void roll({ expr, mode: plainD20 ? mode : "normal", name: r.name });
  }

  /**
   * Ataque ou magia escolhidos. Com acerto: preenche bônus e dano e já rola o d20 (o dano fica pronto embaixo).
   * Sem acerto (B-42: magia de salvaguarda, truque só com dano): rola o dano direto, com o efeito na mira, e não
   * mexe nos campos de ataque.
   */
  async function quickAttack(a: QuickItem, spell: boolean) {
    const quickRoll = quickRollOf(a);
    const source = { name: a.name, element: a.element, spell };
    const healsNow = elementFor(source) === "cura";
    setCrit(false);
    if (quickRoll?.kind === "damage") {
      // Magia ou habilidade de cura (B-67): rola cura, nos alvos da mira ou em quem rola.
      if (healsNow) await roll({ expr: quickRoll.expr, kind: "heal", name: a.name, ...healTargets(source) });
      else await roll({ expr: quickRoll.expr, kind: "damage", name: a.name, ...aimFields(state, who, source) });
      return;
    }
    setAttackMod(a.bonus ?? 0);
    setDamage(a.damage ?? "");
    setHeals(healsNow);
    setQuickName({ name: a.name, bonus: a.bonus, damage: a.damage ?? "", element: a.element, spell });
    if (!quickRoll) return;
    saveAttack({ mod: a.bonus ?? 0, damage: a.damage ?? "", heals: healsNow, roller, attack: spell ? undefined : a.name });
    const res = await roll({ expr: quickRoll.expr, mode, kind: "attack", name: a.name, ...aimFields(state, who, source) });
    if (res.ok) afterAttack(res.ids?.[0], { expr: a.damage ?? "", heals: healsNow, name: a.name, source });
  }

  /**
   * Ataque rolado: marca o crítico de um 20 natural e oferece o dano num aviso (B-71). O dano do aviso fica pronto
   * agora, com quem rolou, a mira e o crítico deste ataque: trocar de personagem ou de alvo antes do clique não o muda.
   */
  function afterAttack(logId: string | undefined, next: { expr: string; heals: boolean; name?: string; source: AimSource }) {
    // O estado novo chega antes do ack: dá para ver se foi 20 natural.
    const entry = useApp.getState().state?.log.find((l) => l.id === logId);
    const natural20 = !!entry?.roll && naturalD20(entry.roll.terms) === 20;
    setCrit(natural20);
    // Rolagem pedida pelo mestre vale uma só: o dano seria recusado.
    if (!logId || !next.expr.trim() || requested) return;
    const doubled = natural20 && !next.heals;
    const payload = asRoller(
      next.heals
        ? { expr: next.expr, kind: "heal", name: next.name, ...healTargets(next.source) }
        : {
            expr: doubled ? doubleDice(next.expr) : next.expr,
            kind: "damage",
            crit: doubled,
            name: next.name,
            ...aimFields(state, who, damageSource(next.source)),
          },
    );
    offerDamage(logId, next.heals, () => {
      void act("dice:roll", payload).then((res) => res.ok && latest.current.clearDamage(roller));
    });
  }

  /** O dano já saiu: o campo de quem rolou volta vazio, para o próximo ataque não herdar este. */
  function clearDamage(of: string) {
    const kept = typed.current.get(of);
    if (of !== lastRoller.current) return void (kept && typed.current.set(of, { ...kept, damage: "", heals: false }));
    setCrit(false);
    setDamage("");
    chooseKind(false);
  }

  /** O dano (ou a cura) de um ataque da lista, sem passar pelo campo; depois de um 20 natural dele, já dobrado. */
  async function quickDamage(a: QuickItem, spell: boolean) {
    if (!a.damage) return;
    const source = { name: a.name, element: a.element, spell };
    const cures = elementFor(source) === "cura";
    const doubled = !cures && crit && quickName?.name === a.name;
    const res = cures
      ? await roll({ expr: a.damage, kind: "heal", name: a.name, ...healTargets(source) })
      : await roll({ expr: doubled ? doubleDice(a.damage) : a.damage, kind: "damage", crit: doubled, name: a.name, ...aimFields(state, who, source) });
    if (!res.ok) return;
    setCrit(false);
    setDamage("");
    chooseKind(false);
  }

  /** Alvos de uma cura (B-67): os da mira; sem mira, quem rola (o mestre como Mestre, sem ninguém, fica sem alvo). */
  function healTargets(source: AimSource) {
    return who ? healAimFields(state, who, source) : aimFields(state, who, { ...source, element: "cura" });
  }

  /** A rolagem com quem rola e quem vê, como o painel está agora. */
  function asRoller(payload: ActionPayloads["dice:roll"]): ActionPayloads["dice:roll"] {
    return { ...payload, hidden: gm && hidden, secret: !gm && secret, asId: gm && asId !== AS_MASTER ? asId : undefined };
  }

  async function roll(payload: ActionPayloads["dice:roll"]) {
    return act("dice:roll", asRoller(payload));
  }

  /** Vantagem/desvantagem só faz sentido num único d20. */
  const dieMode = (faces: number): RollMode => (faces === 20 ? mode : "normal");

  /** O que o botão do dado rola, com a quantidade e o modificador de *Mais opções*. */
  function dieExpr(faces: number) {
    const n = Math.max(1, Math.trunc(Number(count)) || 1);
    const m = Math.trunc(Number(mod)) || 0;
    return buildExpr(dieMode(faces) === "normal" ? n : 1, faces, m);
  }

  /** O nome do dado no botão: "d20", ou "3d20+5" com a quantidade e o modificador ligados (B-106). */
  function dieLabel(faces: number) {
    const rolled = dieExpr(faces);
    return rolled === `1d${faces}` ? `d${faces}` : rolled;
  }

  function rollDie(faces: number) {
    void roll({ expr: dieExpr(faces), mode: dieMode(faces) });
  }

  async function rollExpr(e: FormEvent) {
    e.preventDefault();
    if (!expr.trim()) return;
    const res = await roll({ expr, mode });
    if (res.ok) setExpr("");
  }

  /** *Dano* ou *Cura*: a mira fica só com quem serve para isso, e já se vê no nome ao lado dela. */
  function chooseKind(heal: boolean) {
    setHeals(heal);
    if (heal) setCrit(false);
    if (heal !== heals) keepAimFor(heal ? "heal" : "harm", state, who);
  }

  /** O nome do ataque da ficha que está nos campos, se o bônus e o dano ainda são os dele. */
  const sheetAttack = (bonus: number) =>
    quickName && !quickName.spell && quickName.bonus === bonus && (damage === "" || damage === quickName.damage) ? quickName.name : undefined;

  async function rollAttack(e: FormEvent) {
    e.preventDefault();
    const m = Math.trunc(Number(attackMod)) || 0;
    // O ataque da ficha, sem outro dano digitado: rola como o botão dele, e o dano dele vem depois.
    if (quickName?.bonus === m && !damage.trim()) return quickAttack({ id: quickName.name, ...quickName }, quickName.spell);
    saveAttack({ mod: m, damage, heals, roller, attack: sheetAttack(m) });
    // O mesmo ataque de novo, com o bônus dele no campo, continua com o nome no log (B-84).
    const source = quickName?.bonus === m ? quickName : undefined;
    const res = await roll({ expr: buildExpr(1, 20, m), mode, kind: "attack", name: source?.name, ...aimFields(state, who, source ?? { spell: false }) });
    // O dano só leva o nome e o efeito do ataque escolhido se o campo dele não mudou.
    const same = quickName && quickName.damage === damage ? quickName : undefined;
    if (res.ok) afterAttack(res.ids?.[0], { expr: damage, heals, name: same?.name, source: same ?? { spell: heals } });
  }

  /** O campo de dano, rolado como o seletor diz. A cura (B-67) sai sem crítico; o nome é o do ataque escolhido, se o campo não mudou. */
  async function rollDamage(e: FormEvent) {
    e.preventDefault();
    if (!damage.trim()) return;
    saveAttack({ mod: Math.trunc(Number(attackMod)) || 0, damage, heals, roller, attack: sheetAttack(Math.trunc(Number(attackMod)) || 0) });
    const source = quickName && quickName.damage === damage ? quickName : undefined;
    const name = source?.name;
    const res = await roll(
      heals
        ? { expr: damage, kind: "heal", name, ...healTargets(source ?? { spell: true }) }
        : { expr: crit ? doubleDice(damage) : damage, kind: "damage", crit, name, ...aimFields(state, who, damageSource(source)) },
    );
    if (!res.ok) return;
    // Rolado: o campo volta vazio (com o exemplo) e em dano, para o próximo ataque não herdar este.
    setCrit(false);
    setDamage("");
    chooseKind(false);
    saveAttack({ mod: Math.trunc(Number(attackMod)) || 0, damage: "", roller, attack: sheetAttack(Math.trunc(Number(attackMod)) || 0) });
  }

  // Os formulários (ataque, dano, dados livres) não mudam com a vida, o log ou a vez de ninguém: redesenhavam a cada
  // envio do servidor (~10 ms no build numa cena pesada, B-70). Ficam guardados enquanto o que mostram não muda; as
  // ações leem as funções mais novas (com o estado atual) pela referência.
  // Quantidade e modificador valem para os dados soltos mesmo com as opções recolhidas: o botão diz o que está mudado.
  const dice = Math.trunc(Number(count)) || 1;
  const changed = [dice > 1 ? t("dice.moreCount", { n: dice }) : null, Number(mod) ? fmtMod(Math.trunc(Number(mod))) : null].filter(Boolean).join(", ");
  const latest = useRef({ rollAttack, rollDamage, rollDie, rollExpr, chooseKind, clearDamage });
  latest.current = { rollAttack, rollDamage, rollDie, rollExpr, chooseKind, clearDamage };
  // Mirar vem antes de atacar (B-71): com ataques da ficha à vista, o botão fica na linha deles, e não aqui embaixo.
  const aimAbove = !floating && quick.length > 0;
  // O botão diz qual ataque da ficha rola; com outro bônus digitado, é uma rolagem solta.
  const attackLabel =
    quickName && quickName.bonus === (Math.trunc(Number(attackMod)) || 0) ? t("dice.attackRoll", { name: quickName.name }) : t("dice.rollAttack");
  const forms = useMemo(
    () => (
      <>
        <Group justify="space-between" gap="xs" wrap="nowrap">
          <SectionTitle>{t("dice.attack")}</SectionTitle>
          {!aimAbove && <AimButton />}
        </Group>
        <Group component="form" gap="xs" wrap="nowrap" align="flex-end" onSubmit={(e) => void latest.current.rollAttack(e)}>
          <Tooltip label={t("dice.attackBonusTip")}>
            <NumberInput
              w={84}
              leftSection={
                <Group gap={4} wrap="nowrap" c="dimmed">
                  <DieIcon faces={20} size={20} />+
                </Group>
              }
              leftSectionWidth={44}
              allowDecimal={false}
              value={attackMod}
              onChange={setAttackMod}
              aria-label={t("dice.attackBonus")}
            />
          </Tooltip>
          <Button type="submit" style={{ flex: 1, minWidth: 0 }} disabled={blocked} title={attackLabel} leftSection={<DieIcon faces={20} size={18} />}>
            <Text span inherit truncate>
              {attackLabel}
            </Text>
          </Button>
        </Group>
        <Tooltip label={t("dice.modeTip")}>
          <SegmentedControl
            data={MODES.map((m) => ({ value: m.value, label: t(m.label) }))}
            value={mode}
            onChange={(v) => setMode(v as RollMode)}
            aria-label={t("dice.mode")}
          />
        </Tooltip>

        <Group justify="space-between" gap="xs" wrap="nowrap">
          <SectionTitle>{t("dice.damageOrHeal")}</SectionTitle>
          <Tooltip label={t("dice.damageOrHealTip")} multiline w={260}>
            <SegmentedControl
              size="xs"
              data={[
                { value: "damage", label: t("dice.damage") },
                { value: "heal", label: t("element.cura") },
              ]}
              value={heals ? "heal" : "damage"}
              onChange={(kind) => latest.current.chooseKind(kind === "heal")}
              // Na janelinha o foco fica: sem ele, o Esc não a fecharia.
              onClick={floating ? undefined : releaseMouseFocus}
              aria-label={t("dice.damageOrHeal")}
            />
          </Tooltip>
        </Group>
        <Group component="form" gap="xs" wrap="nowrap" onSubmit={(e) => void latest.current.rollDamage(e)}>
          <TextInput
            style={{ flex: 1, minWidth: 0 }}
            value={damage}
            maxLength={LIMITS.dice.exprLength}
            onChange={(e) => setDamage(e.currentTarget.value)}
            placeholder={t("dice.damagePlaceholder")}
            aria-label={t(heals ? "element.cura" : "dice.damage")}
          />
          <Button
            type="submit"
            color={heals ? "copper" : undefined}
            disabled={blocked || !damage.trim()}
            leftSection={<DieIcon faces={mainDie(damage) ?? 6} size={18} />}
          >
            {t(heals ? "dice.rollHeal" : "dice.rollDamage")}
          </Button>
        </Group>
        <MarkedAreaHint />
        {!heals && (crit || damage.trim()) && (
          <Tooltip label={t("dice.critTip")}>
            <Checkbox
              checked={crit}
              onChange={(e) => setCrit(e.currentTarget.checked)}
              label={crit && damage.trim() ? t("dice.critWith", { expr: doubleDice(damage) }) : t("dice.crit")}
            />
          </Tooltip>
        )}

        <Divider label={t("dice.free")} labelPosition="left" />
        <SimpleGrid cols={4} spacing={6} verticalSpacing={6}>
          {DICE.map((f) => (
            <Tooltip key={f} label={t("dice.rollDie", { expr: dieExpr(f) })}>
              <UnstyledButton className={`die-btn${f === 20 ? " wide" : ""}`} disabled={blocked} onClick={() => latest.current.rollDie(f)}>
                <DieIcon faces={f} size={f === 20 ? 36 : 32} />
                <span data-changed={dieLabel(f) !== `d${f}` || undefined}>{dieLabel(f)}</span>
              </UnstyledButton>
            </Tooltip>
          ))}
        </SimpleGrid>

        {gm ? (
          <Checkbox
            checked={hidden}
            onChange={(e) => setHidden(e.currentTarget.checked)}
            label={t("dice.hidden")}
            description={hidden ? t("dice.hiddenHint") : undefined}
          />
        ) : (
          <Tooltip label={t("dice.secretTip")} multiline w={260}>
            <Checkbox checked={secret} onChange={(e) => setSecret(e.currentTarget.checked)} label={t("dice.secret")} w="fit-content" />
          </Tooltip>
        )}

        <Button
          variant="subtle"
          color="gray"
          justify="space-between"
          aria-expanded={more}
          rightSection={<IconChevronDown size={14} style={{ transform: more ? "rotate(180deg)" : undefined }} />}
          onClick={() => setMore((open) => !open)}
        >
          {changed ? t("dice.moreOn", { what: changed }) : t("dice.more")}
        </Button>
        <Collapse expanded={more}>
          <Stack gap="sm">
            <Group grow gap="sm" align="flex-start">
              <NumberInput
                label={<Abbr title={t("dice.countTitle")}>{t("dice.count")}</Abbr>}
                min={1}
                max={LIMITS.dice.count}
                allowDecimal={false}
                allowNegative={false}
                clampBehavior="strict"
                value={count}
                onChange={setCount}
              />
              <NumberInput label={t("dice.modifier")} allowDecimal={false} value={mod} onChange={setMod} />
            </Group>

            <Group component="form" gap="xs" wrap="nowrap" onSubmit={(e) => void latest.current.rollExpr(e)}>
              <TextInput
                style={{ flex: 1, minWidth: 0 }}
                value={expr}
                maxLength={LIMITS.dice.exprLength}
                onChange={(e) => setExpr(e.currentTarget.value)}
                placeholder={t("dice.exprPlaceholder")}
                aria-label={t("dice.expr")}
                rightSection={<FormulaHelp onPick={setExpr} inside={floating} />}
              />
              <Button type="submit" disabled={blocked || !expr.trim()}>
                {t("dice.roll")}
              </Button>
            </Group>
          </Stack>
        </Collapse>
      </>
    ),
    [t, gm, blocked, attackMod, mode, damage, heals, crit, count, mod, expr, hidden, secret, more, changed, floating, aimAbove, attackLabel],
  );
  // Magia com acerto já escolhida: a barra do mapa aberto a mostra como os ataques, para o dano ficar à mão.
  const pickedSpell = quickName?.spell ? spells.find((s) => s.name === quickName.name && s.bonus !== undefined && s.damage) : undefined;

  const setAs = (id: string) => setAsChoice({ key: asKey, id });
  return {
    ...{ t, gm, combat, outside, side, asId, setAs, turnOf, who, quick, spells, savedRolls, mode, setMode, hidden, setHidden, secret, setSecret },
    ...{ asking, setAsking, hasPlayers, myTurn, requested, reactionOpen, reactionUsed, waiting, blocked, critOf: crit ? quickName?.name : undefined },
    ...{ quickAttack, quickDamage, quickSaved, rollDie, dieExpr, dieLabel, changed, pickedSpell, forms },
  };
}

/** `inline` = tela de celular (E23): o log fica sempre no painel, sem janela flutuante. */
export function DicePanel({ state, inline = false }: { state: ClientState; inline?: boolean }) {
  const dice = useDicePanel(state);
  const { t, gm, combat, outside, side, asId, setAs, turnOf, who, quick, spells, savedRolls, asking, setAsking, hasPlayers } = dice;
  const { myTurn, requested, reactionOpen, reactionUsed, waiting, blocked, quickAttack, quickSaved, pickedSpell, forms } = dice;
  return (
    <Panel
      title={t("dice.title")}
      anchor="dice"
      aside={
        gm && !state.battle.rolls.request ? (
          <Tooltip label={t("dice.askTip")}>
            <Button variant="subtle" size="compact-sm" disabled={!hasPlayers} aria-expanded={asking} onClick={() => setAsking((open) => !open)}>
              {t("dice.ask")}
            </Button>
          </Tooltip>
        ) : inline ? (
          <Button variant="subtle" size="compact-sm" leftSection={<IconMessage size={14} />} onClick={goToLog}>
            {t("dice.goToLog")}
          </Button>
        ) : undefined
      }
    >
      {gm && side.length > 0 && (
        <Tooltip label={t("dice.asTip")}>
          <Select
            label={t("dice.as")}
            data={[{ value: AS_MASTER, label: t("common.gm") }, ...side.map((c) => ({ value: c.id, label: c.name }))]}
            value={asId}
            onChange={(v) => v && setAs(v)}
            allowDeselect={false}
            comboboxProps={{ withinPortal: true }}
          />
        </Tooltip>
      )}

      {gm && turnOf && (
        <Group gap="xs" wrap="nowrap" justify="space-between">
          <Text size="xs" c="dimmed" truncate title={turnOf.name}>
            {t("dice.asTurn", { name: turnOf.name })}
          </Text>
          <Button size="compact-xs" variant="default" style={{ flex: "none", maxWidth: "60%" }} onClick={() => setAs(turnOf.id)}>
            {t("dice.asTurnUse", { name: turnOf.name })}
          </Button>
        </Group>
      )}

      {!gm && combat.active && (!myTurn || requested) && (
        // Sempre em cima, também quando o log sobe: o *Usar reação* não pode ficar embaixo da lista.
        <div style={{ order: -2 }}>
          <TurnLock state={state} myTurn={myTurn} requested={requested} reactionOpen={reactionOpen} reactionUsed={reactionUsed} />
        </div>
      )}
      {!gm && !combat.active && outside !== "free" && <OutsideLock state={state} requested={requested} />}
      {gm && !combat.active && <OutsideControl mode={outside} />}
      {gm && <RequestControl state={state} open={asking} onOpen={setAsking} />}
      {waiting && (
        <Text size="xs" c="dimmed">
          {t("dice.waiting")}
        </Text>
      )}

      {who && quick.length > 0 && (
        <>
          <Group justify="space-between" gap="xs" wrap="nowrap">
            <SectionTitle>{t("dice.quickAttacks", { name: who.name })}</SectionTitle>
            <AimButton />
          </Group>
          <Stack gap={4}>
            {quick.slice(0, ATTACK_BUTTONS).map((item) => (
              <AttackRow key={item.id} item={item} dice={dice} />
            ))}
          </Stack>
        </>
      )}
      {who && quick.length > ATTACK_BUTTONS && (
        <QuickPick
          label={t("dice.quickAttacks", { name: who.name })}
          placeholder={t("dice.pickAttack")}
          icon={<IconSword size={14} />}
          hint={t("dice.pickRolls")}
          items={quick}
          blocked={blocked}
          onPick={(a) => void quickAttack(a, false)}
        />
      )}
      {who && spells.length > 0 && (
        <QuickPick
          label={t("dice.quickSpells", { name: who.name })}
          placeholder={t("dice.pickSpell")}
          icon={<IconSparkles size={14} />}
          items={spells}
          blocked={blocked}
          onPick={(s) => void quickAttack(s, true)}
        />
      )}
      {who && pickedSpell && <AttackRow item={pickedSpell} dice={dice} spell />}

      {who && savedRolls.length > 0 && (
        <QuickPick
          label={t("dice.quickRolls", { name: who.name })}
          placeholder={t("dice.pickRoll")}
          icon={<DieIcon faces={20} size={16} />}
          items={savedRolls}
          blocked={blocked}
          allRoll
          onPick={quickSaved}
        />
      )}

      {forms}

      {inline && (
        // Travado (fora da vez), os campos não servem: o chat e o log sobem para antes deles.
        <Stack gap="sm" data-log-box style={{ order: blocked ? -1 : undefined }}>
          <Divider label={t("dice.goToLog")} labelPosition="left" />
          <Log.ChatBar />
          <Log.LiveRollLog selfId={state.self.id} />
        </Stack>
      )}
    </Panel>
  );
}

/** Chat e log na coluna da direita: aba própria, para não ficarem no fim do painel de dados (B-106). */
export function LogPanel({ selfId, shown }: { selfId: string; shown: boolean }) {
  const t = useT();
  const logDetached = useApp((s) => s.logDetached);
  const logOut = useApp((s) => s.logOut);
  const away = logOut || logDetached;
  return (
    <Panel
      title={t("dice.goToLog")}
      anchor="log"
      aside={
        // Destacar o log numa janela (E22). Animar rolagens fica em Configurações → Este dispositivo (B-32).
        !away && (
          <Tooltip label={t(CAN_POP_OUT ? "logWindow.detachTip" : "logWindow.floatTip")}>
            <ActionIcon size={24} aria-label={t(CAN_POP_OUT ? "logWindow.open" : "logWindow.float")} onClick={() => popOutLog()}>
              <IconWindowMaximize size={16} />
            </ActionIcon>
          </Tooltip>
        )
      }
    >
      {logOut ? (
        <Group gap="xs" wrap="nowrap" justify="space-between">
          <Text size="xs" c="dimmed">
            {t("logWindow.isOut")}
          </Text>
          <Button variant="default" onClick={bringLogBack} style={{ flex: "none" }}>
            {t("logWindow.bringBack")}
          </Button>
        </Group>
      ) : logDetached ? (
        <Text size="xs" c="dimmed">
          {t("dice.logFloating")}
        </Text>
      ) : (
        <Stack gap="sm" data-log-box>
          <Log.ChatBar />
          {/* Com a aba fechada, a lista não é montada: cada rolagem não redesenha o que ninguém vê. */}
          {shown && <Log.LiveRollLog selfId={selfId} />}
        </Stack>
      )}
    </Panel>
  );
}

/** Jogador em combate: de quem é a vez e o que pode rolar fora dela. */
export function TurnLock(props: { state: ClientState; myTurn: boolean; requested: boolean; reactionOpen: boolean; reactionUsed: boolean }) {
  const { state, myTurn, requested, reactionOpen, reactionUsed } = props;
  const t = useT();
  if (myTurn && !requested) return null;
  if (requested)
    return (
      <Alert variant="light" color="bronze" p="xs" title={t("dice.requested", { label: state.battle.rolls.request?.label ?? "" })}>
        <Text size="xs">{t("dice.rollOnce")}</Text>
      </Alert>
    );
  if (reactionOpen)
    return (
      <Alert variant="light" color="bronze" p="xs" title={t("dice.reactionOpen")}>
        <Text size="xs">{t("dice.reactionUntil")}</Text>
      </Alert>
    );
  return (
    <Group gap="xs" wrap="nowrap" justify="space-between">
      <Text size="xs" c="dimmed" style={{ minWidth: 0 }}>
        {t("dice.offTurn")}
      </Text>
      <Tooltip label={reactionUsed ? t("dice.reactionUsed") : t("dice.reactionTip")}>
        <Button variant="default" disabled={reactionUsed} onClick={() => act("reaction:use", {})} style={{ flex: "none" }}>
          {t("dice.useReaction")}
        </Button>
      </Tooltip>
    </Group>
  );
}

const OUTSIDE: { value: OutsideRolls; label: MessageKey }[] = [
  { value: "free", label: "dice.outsideFree" },
  { value: "request", label: "dice.outsideRequest" },
  { value: "locked", label: "dice.outsideLocked" },
];

/**
 * Mestre, fora de combate (E26): só avisa quando as rolagens dos jogadores estão limitadas. Mudar a regra é em
 * Configurações → Mesa (B-32: a regra não ocupa o painel de dados o tempo todo).
 */
export function OutsideControl({ mode }: { mode: OutsideRolls }) {
  const t = useT();
  if (mode === "free") return null;
  const label = OUTSIDE.find((o) => o.value === mode)?.label ?? "dice.outsideFree";
  return (
    <Tooltip label={t("dice.outsideWhere")}>
      <Text size="xs" c="dimmed" w="fit-content">
        {t("dice.outsideNow", { mode: t(label) })}
      </Text>
    </Tooltip>
  );
}

/** Jogador fora de combate com as rolagens limitadas pelo mestre (E26). */
export function OutsideLock({ state, requested }: { state: ClientState; requested: boolean }) {
  const t = useT();
  if (requested)
    return (
      <Alert variant="light" color="bronze" p="xs" title={t("dice.requested", { label: state.battle.rolls.request?.label ?? "" })}>
        <Text size="xs">{t("dice.rollOnce")}</Text>
      </Alert>
    );
  return (
    <Text size="xs" c="dimmed">
      {state.battle.rolls.outside === "locked" ? t("dice.lockedByGm") : t("dice.waitRequest")}
    </Text>
  );
}

/** Mestre: pedir uma rolagem fora da vez (ex.: "Resistência DES") a todos ou a alguns jogadores. */
export function RequestControl({ state, open, onOpen }: { state: ClientState; open: boolean; onOpen: (open: boolean) => void }) {
  const t = useT();
  const [label, setLabel] = useState("");
  const [who, setWho] = useState<string[]>([]);
  const request = state.battle.rolls.request;
  const players = state.players.filter((p) => p.role === "player");
  const nameOf = (id: string) => playerLabel(state, id);

  if (request)
    return (
      <Alert variant="light" color="bronze" p="xs" title={t("dice.request", { label: request.label })}>
        <Stack gap={6}>
          <Text size="xs">{request.playerIds.map((id) => `${request.done.includes(id) ? "✓" : "…"} ${nameOf(id)}`).join(" · ")}</Text>
          <Button variant="default" onClick={() => act("roll:cancel", {})}>
            {t("dice.cancelRequest")}
          </Button>
        </Stack>
      </Alert>
    );

  if (!open) return null;

  async function submit(e: FormEvent) {
    e.preventDefault();
    const res = await act("roll:request", { label, playerIds: who });
    if (res.ok) {
      onOpen(false);
      setLabel("");
      setWho([]);
    }
  }

  return (
    <Stack component="form" gap="xs" onSubmit={submit}>
      <TextInput
        autoFocus
        placeholder={t("dice.askPlaceholder")}
        maxLength={LIMITS.rollLabel}
        value={label}
        onChange={(e) => setLabel(e.currentTarget.value)}
        aria-label={t("dice.askWhat")}
      />
      <MultiSelect
        placeholder={who.length === 0 ? t("dice.allPlayers") : undefined}
        data={players.map((p) => ({ value: p.id, label: nameOf(p.id) }))}
        value={who}
        onChange={setWho}
        aria-label={t("dice.askWho")}
        comboboxProps={{ withinPortal: true }}
      />
      <Group justify="flex-end" gap="xs">
        <Button variant="default" onClick={() => onOpen(false)}>
          {t("common.close")}
        </Button>
        <Button type="submit" disabled={!label.trim()}>
          {t("dice.askSend")}
        </Button>
      </Group>
    </Stack>
  );
}
