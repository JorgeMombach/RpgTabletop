import { ActionIcon, Button, Group, Menu, Popover, SegmentedControl, Stack, Text, Tooltip, UnstyledButton } from "@mantine/core";
import {
  IconChevronDown,
  IconChevronUp,
  IconDots,
  IconEye,
  IconEyeOff,
  IconHeartPlus,
  IconPlayerTrackNext,
  IconShieldHalf,
  IconSparkles,
  IconSword,
  IconSwords,
} from "@tabler/icons-react";
import { DICE, elementFor, type ClientState, type RollMode } from "@rpg/shared";
import { useEffect, useRef, useState } from "react";
import { act } from "../../actions";
import { mainDie } from "../../dieShapes";
import { currentGroup, fmtMod } from "../../format";
import { useT } from "../../i18n";
import { AimButton, MarkedAreaHint } from "../AimButton";
import { CombatantAvatar } from "../CombatantAvatar";
import { AS_MASTER, MODES, OutsideControl, OutsideLock, QuickPick, RequestControl, TurnLock, useDicePanel, type QuickItem } from "../DicePanel";
import { DieIcon } from "../DieIcon";
import { CombatMenu } from "../InitiativePanel";
import { JoinFightBanner } from "../JoinFightBanner";
import { releaseMouseFocus } from "../releaseMouseFocus";
import { PassTurn, TurnChips } from "../TurnControls";
import { setDrawer } from "./openView";

type Dice = ReturnType<typeof useDicePanel>;

/**
 * Barra de quem age (mapa aberto, ADR-32): quem rola, o que já gastou, os ataques com acerto e dano num clique, os dados e
 * o fim da vez. A lógica é a do painel *Dados* (`useDicePanel`); os campos dele ficam em *Mais formas de rolar*. Selecionar um
 * alvo no mapa não troca quem rola: na luta, quem rola é quem está na vez.
 */
export function ActionBar({ state, onFold }: { state: ClientState; /** No *Preparar*: recolher. */ onFold?: () => void }) {
  const dice = useDicePanel(state, true);
  const { t, gm, combat, outside, quick, who, waiting, blocked, spells, savedRolls } = dice;
  const acting = currentGroup(state);
  const mine = acting.find((c) => gm || c.ownerId === state.self.id);
  const locked = !gm && combat.active && (!dice.myTurn || dice.requested);

  return (
    <section className="action-bar" data-panel="dice" aria-label={t("open.dice")}>
      <JoinFightBanner state={state} />
      {locked && (
        <div className="action-note">
          <TurnLock state={state} myTurn={dice.myTurn} requested={dice.requested} reactionOpen={dice.reactionOpen} reactionUsed={dice.reactionUsed} />
        </div>
      )}
      {!gm && !combat.active && outside !== "free" && (
        <div className="action-note">
          <OutsideLock state={state} requested={dice.requested} />
        </div>
      )}
      {gm && (dice.asking || state.battle.rolls.request) && (
        <div className="action-note">
          <RequestControl state={state} open={dice.asking} onOpen={dice.setAsking} />
        </div>
      )}
      <div className="action-row">
        <Who state={state} dice={dice} />
        {combat.active && mine && (
          <div className="action-spent" role="group" aria-label={t("open.actions")}>
            <TurnChips state={state} current={mine} />
          </div>
        )}
        <div className="action-attacks">
          {quick.map((item) => (
            <AttackCard key={item.id} item={item} dice={dice} />
          ))}
          {quick.length === 0 && (
            <Text size="sm" c="dimmed" className="action-empty">
              {t(who ? "open.noAttacks" : gm ? "open.nobody" : "open.noCharacter")}
            </Text>
          )}
          {dice.pickedSpell && <AttackCard key={dice.pickedSpell.id} item={dice.pickedSpell} dice={dice} spell />}
          {(spells.length > 0 || savedRolls.length > 0) && who && (
            <Stack gap={4} justify="center" className="action-picks">
              {spells.length > 0 && (
                <QuickPick
                  label={null}
                  placeholder={t("dice.pickSpell")}
                  icon={<IconSparkles size={14} />}
                  items={spells}
                  blocked={blocked}
                  onPick={(spell) => void dice.quickAttack(spell, true)}
                />
              )}
              {savedRolls.length > 0 && (
                <QuickPick
                  label={null}
                  placeholder={t("dice.pickRoll")}
                  icon={<DieIcon faces={20} size={16} />}
                  items={savedRolls}
                  blocked={blocked}
                  allRoll
                  onPick={dice.quickSaved}
                />
              )}
            </Stack>
          )}
        </div>
        <Loose dice={dice} />
        <TurnEnd state={state} mine={!gm && dice.myTurn} />
        {onFold && (
          <Tooltip label={t("open.closeDice")}>
            <ActionIcon onClick={onFold} aria-label={t("open.closeDice")}>
              <IconChevronDown size={18} />
            </ActionIcon>
          </Tooltip>
        )}
      </div>
      {waiting && (
        <Text size="xs" c="dimmed">
          {t("dice.waiting")}
        </Text>
      )}
    </section>
  );
}

/** Quem rola. O mestre troca aqui; o jogador rola pelo personagem dele. */
function Who({ state, dice }: { state: ClientState; dice: Dice }) {
  const { t, gm, combat, side, asId, setAs, who } = dice;
  const names = currentGroup(state)
    .map((c) => c.name)
    .join(", ");
  const note = !combat.active ? null : who && currentGroup(state).some((c) => c.id === who.id) ? t("open.acting") : names && t("dice.asTurn", { name: names });
  const face = who ? <CombatantAvatar c={who} size={52} /> : <IconShieldHalf size={44} color="var(--mantine-color-bronze-4)" aria-hidden />;
  const name = who?.name ?? (gm ? t("common.gm") : state.self.name);
  const label = (
    <span className="action-name" title={name}>
      {name}
    </span>
  );
  return (
    <div className="action-who">
      {face}
      <div style={{ minWidth: 0 }}>
        {gm && side.length > 0 ? (
          <Menu position="top-start" withinPortal>
            <Menu.Target>
              <UnstyledButton className="action-as" aria-label={`${t("dice.as")}: ${name}`}>
                {label}
                <IconChevronUp size={14} style={{ flex: "none" }} aria-hidden />
              </UnstyledButton>
            </Menu.Target>
            <Menu.Dropdown mah={360} style={{ overflowY: "auto" }}>
              <Menu.Label>{t("dice.as")}</Menu.Label>
              <Menu.Item leftSection={<IconShieldHalf size={20} />} aria-current={asId === AS_MASTER || undefined} onClick={() => setAs(AS_MASTER)}>
                {t("common.gm")}
              </Menu.Item>
              {side.map((c) => (
                <Menu.Item key={c.id} leftSection={<CombatantAvatar c={c} size={22} />} aria-current={asId === c.id || undefined} onClick={() => setAs(c.id)}>
                  {c.name}
                </Menu.Item>
              ))}
            </Menu.Dropdown>
          </Menu>
        ) : (
          label
        )}
        {note && (
          <Text size="xs" c="dimmed" truncate title={note}>
            {note}
          </Text>
        )}
      </div>
    </div>
  );
}

/** Um ataque: acerto de um lado, dano do outro. Sem um deles, a outra metade ocupa tudo. */
function AttackCard({ item, dice, spell = false }: { item: QuickItem; dice: Dice; spell?: boolean }) {
  const { t, blocked, critOf } = dice;
  const heals = elementFor({ name: item.name, element: item.element, spell }) === "cura";
  const crit = critOf === item.name;
  // A magia escolhida entra no fim da fila, que rola quando não cabe: vem à vista inteira, com o dano.
  const card = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (spell) card.current?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [spell]);
  return (
    <div ref={card} className="action-attack" data-crit={crit || undefined}>
      <span className="action-attack-name" title={item.name}>
        {spell ? <IconSparkles size={14} aria-hidden /> : <IconSword size={14} aria-hidden />}
        <span>{item.name}</span>
      </span>
      <span className="action-halves">
        {item.bonus !== undefined && (
          <UnstyledButton
            disabled={blocked}
            aria-label={`${t("dice.attackRoll", { name: item.name })} ${fmtMod(item.bonus)}`}
            onClick={() => void dice.quickAttack(item, spell)}
          >
            <DieIcon faces={20} size={26} />
            <span>
              <small>{t("open.hit")}</small>
              {fmtMod(item.bonus)}
            </span>
          </UnstyledButton>
        )}
        {item.damage && (
          <UnstyledButton
            disabled={blocked}
            aria-label={`${t(heals ? "open.heal" : "open.damage")}, ${item.name}: ${item.damage}`}
            onClick={() => void dice.quickDamage(item, spell)}
          >
            {heals ? <IconHeartPlus size={24} /> : <DieIcon faces={mainDie(item.damage) ?? 6} size={26} />}
            <span>
              <small>{crit ? t("dice.crit") : t(heals ? "open.heal" : "open.damage")}</small>
              {item.damage}
            </span>
          </UnstyledButton>
        )}
      </span>
    </div>
  );
}

/** Dados soltos, vantagem, mira, quem vê; o resto dos campos, num clique. */
function Loose({ dice }: { dice: Dice }) {
  const { t, gm, blocked, mode, setMode, hidden, setHidden, secret, setSecret, forms, changed } = dice;
  const [more, setMore] = useState(false);
  const covered = gm ? hidden : secret;
  // Quantidade e modificador valem para os dados daqui mesmo com a janelinha fechada: o botão e cada dado dizem.
  const moreTip = changed ? t("dice.moreOn", { what: changed }) : t("open.moreRolls");
  const eyeTip = gm ? t(hidden ? "open.hiddenOn" : "open.hiddenOff") : t("dice.secretTip");
  return (
    <div className="action-loose">
      <Group gap={4} wrap="nowrap">
        <SegmentedControl
          size="xs"
          data={MODES.map((option) => ({ value: option.value, label: t(option.label) }))}
          value={mode}
          onChange={(value) => setMode(value as RollMode)}
          onClick={releaseMouseFocus}
          aria-label={t("dice.mode")}
        />
        <Tooltip label={eyeTip} multiline maw={260}>
          <ActionIcon
            variant={covered ? "filled" : "default"}
            color="bronze"
            size={30}
            aria-pressed={covered}
            aria-label={t(gm ? "dice.hidden" : "dice.secret")}
            onClick={() => (gm ? setHidden(!hidden) : setSecret(!secret))}
          >
            {covered ? <IconEyeOff size={16} /> : <IconEye size={16} />}
          </ActionIcon>
        </Tooltip>
        <AimButton />
        <Popover opened={more} onChange={setMore} position="top-end" shadow="md" withinPortal trapFocus width={320}>
          <Popover.Target>
            <Tooltip label={moreTip} disabled={more}>
              <ActionIcon
                variant={changed ? "filled" : "default"}
                color="bronze"
                size={30}
                aria-label={moreTip}
                aria-expanded={more}
                onClick={() => setMore(!more)}
              >
                <IconDots size={16} />
              </ActionIcon>
            </Tooltip>
          </Popover.Target>
          <Popover.Dropdown p="md" mah="min(640px, calc(100vh - 160px))" style={{ overflowY: "auto" }}>
            <Stack gap="sm">
              {gm && (
                <Button
                  variant="default"
                  disabled={!dice.hasPlayers}
                  onClick={() => {
                    dice.setAsking(true);
                    setMore(false);
                  }}
                >
                  {t("dice.ask")}
                </Button>
              )}
              {gm && !dice.combat.active && <OutsideControl mode={dice.outside} />}
              {forms}
            </Stack>
          </Popover.Dropdown>
        </Popover>
      </Group>
      <div className="action-dice">
        {DICE.map((faces) => {
          const tip = t("dice.rollDie", { expr: changed ? dice.dieExpr(faces) : `d${faces}` });
          return (
            <Tooltip key={faces} label={tip}>
              <UnstyledButton className="action-die" disabled={blocked} onClick={() => dice.rollDie(faces)} aria-label={tip}>
                <DieIcon faces={faces} size={28} />
                <span aria-hidden>d{faces}</span>
              </UnstyledButton>
            </Tooltip>
          );
        })}
      </div>
      <MarkedAreaHint />
    </div>
  );
}

/** Fim da vez, no canto: o botão mais usado da luta. */
function TurnEnd({ state, mine }: { state: ClientState; mine: boolean }) {
  const t = useT();
  const { combat } = state.battle;
  if (state.self.role !== "gm") return mine ? <div className="action-end">{<PassTurn state={state} />}</div> : null;
  if (!combat.active)
    return (
      <div className="action-end">
        <Button size="md" leftSection={<IconSwords size={18} />} onClick={() => setDrawer("combat")}>
          {t(combat.order.length > 0 ? "open.initiative" : "open.setUp")}
        </Button>
      </div>
    );
  return (
    <div className="action-end">
      <Button data-tour="combat-next" size="md" rightSection={<IconPlayerTrackNext size={18} />} onClick={() => act("combat:next", {})}>
        {t("init.next")}
      </Button>
      <CombatMenu state={state} />
    </div>
  );
}
