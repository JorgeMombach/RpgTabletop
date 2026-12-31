import { Tooltip, UnstyledButton } from "@mantine/core";
import { IconHourglass, IconStairs } from "@tabler/icons-react";
import { groupName, type ClientState, type CombatantView } from "@rpg/shared";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { leadOf } from "../../combatants";
import { allCombatants, conditionLabel, fmtCondition, hpColor, isDown } from "../../format";
import { useT } from "../../i18n";
import { CONDITION_ICONS, CONDITION_OTHER } from "../../map/gameIcons";
import { TokenCanvas, useFocus } from "../../map/InitiativeTrack";
import { storeyAway } from "../../map/storeys/storeyList";
import { useMapBridge } from "../../palette/mapBridge";
import { useApp, useInitHeld } from "../../store";
import { DieIcon } from "../DieIcon";
import { groupsOf } from "../InitiativePanel";
import { TurnClock } from "../TurnClock";
import { setDrawer } from "./openView";

const glideTo = ({ id }: CombatantView) => useMapBridge.getState().bridge?.glideTo(id);

/** Tamanho do token no pano (px): a vez e os outros. */
const FACE = { current: 60, other: 42 };
/** Acima disto os panos encolhem. */
const MANY = 9;
/** Condições à vista em cada pano; as outras ficam na dica. */
const SHOWN_CONDITIONS = 3;

/**
 * Iniciativa em estandartes (mapa aberto, ADR-32): um pano por quem age, na cor do token, na ordem da rodada. O da vez é
 * maior e tem brasa. Os mesmos dados da faixa das colunas (`map/InitiativeTrack.tsx`); aqui a ordem não gira, quem anda é
 * a vez, e a fila rola sozinha até ela.
 */
export function Pennants({ state }: { state: ClientState }) {
  const t = useT();
  const { combat } = state.battle;
  const rail = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: 0, end: 0 });

  const byId = new Map(allCombatants(state).map((c) => [c.id, c]));
  // Oculto fica fora (também para o mestre): é surpresa até ser revelado.
  const order = combat.order.map((id) => byId.get(id)).filter((c): c is CombatantView => !!c && !c.hidden);
  const blocks = groupsOf(order);
  const currentId = combat.order[combat.turnIndex];
  const delayed = combat.delayed?.round === combat.round ? new Set(combat.delayed.ids) : new Set<string>();
  const outside = state.self.role === "gm" ? allCombatants(state).filter((c) => !combat.order.includes(c.id)).length : 0;

  const measure = () => {
    const el = rail.current;
    if (!el) return;
    const cloths = [...el.children].filter((child): child is HTMLElement => child instanceof HTMLElement);
    const middle = ({ offsetLeft, offsetWidth }: HTMLElement) => offsetLeft + offsetWidth / 2;
    const start = cloths.filter((cloth) => middle(cloth) < el.scrollLeft).length;
    const end = cloths.filter((cloth) => middle(cloth) > el.scrollLeft + el.clientWidth).length;
    setEdges((now) => (now.start === start && now.end === end ? now : { start, end }));
  };
  useEffect(() => {
    const el = rail.current;
    const chosen = el?.querySelector<HTMLElement>("[aria-current=step]");
    if (el && chosen) el.scrollTo({ left: chosen.offsetLeft - (el.clientWidth - chosen.offsetWidth) / 2 });
    measure();
  }, [combat.turn, blocks.length]);
  useEffect(() => {
    if (!rail.current) return;
    const observer = new ResizeObserver(measure);
    observer.observe(rail.current);
    return () => observer.disconnect();
  }, []);

  if (blocks.length === 0) return null;
  const slide = (way: 1 | -1) => rail.current?.scrollBy({ left: way * rail.current.clientWidth * 0.8 });
  return (
    <nav className={`pennants${blocks.length > MANY ? " many" : ""}`} aria-label={t("track.label")}>
      <span className="pennant-round">
        <small>{t("track.round")}</small>
        {combat.round}
        <TurnClock />
      </span>
      <div className="pennant-window">
        <div className="pennant-rail" ref={rail} onScroll={measure} data-start={edges.start > 0 || undefined} data-end={edges.end > 0 || undefined}>
          {blocks.map(({ members }) => (
            <Pennant key={members[0].id} members={members} current={members.some((c) => c.id === currentId)} delayed={members.some((c) => delayed.has(c.id))} />
          ))}
        </div>
        {/* Quantos ficaram de fora de cada lado: só o esmaecido passava por enfeite (B-106). */}
        {edges.start > 0 && (
          <UnstyledButton className="pennant-hidden" data-side="start" aria-label={t("track.before", { n: edges.start })} onClick={() => slide(-1)}>
            ‹{edges.start}
          </UnstyledButton>
        )}
        {edges.end > 0 && (
          <UnstyledButton className="pennant-hidden" data-side="end" aria-label={t("track.after", { n: edges.end })} onClick={() => slide(1)}>
            +{edges.end}›
          </UnstyledButton>
        )}
      </div>
      {outside > 0 && (
        <UnstyledButton className="pennant-more" onClick={() => setDrawer("combat")}>
          {t("open.outsideCount", { n: outside })}
        </UnstyledButton>
      )}
    </nav>
  );
}

function Pennant({ members, current, delayed }: { members: CombatantView[]; current: boolean; delayed: boolean }) {
  const t = useT();
  const head = members[0];
  const selected = useApp((s) => members.some((c) => c.id === s.selectedId));
  const held = useInitHeld();
  const init = members.some((c) => held.has(c.id)) ? "…" : head.initHidden ? "—" : (head.initiative ?? "—");
  const name = members.length > 1 ? groupName(members.map((c) => c.name)) : head.name;
  // Vida: soma do grupo; só para quem a recebe (o jogador não vê a dos inimigos).
  const known = members.filter((c) => c.hp !== undefined && c.hpMax !== undefined);
  const hp = known.reduce((sum, c) => sum + Math.max(0, c.hp!), 0);
  const max = known.reduce((sum, c) => sum + c.hpMax!, 0);
  const ratio = max > 0 ? hp / max : null;
  const down = members.every(isDown);
  // Num grupo, a câmera e a mira vão para o primeiro de pé que está no mapa.
  const target = leadOf(members);
  const storey = useApp(({ state }) => (state ? storeyAway(state, target) : undefined));
  const conditions = [...new Map(members.flatMap((c) => c.conditions).map((condition) => [condition.name, condition])).values()];
  const tip = [
    head.initHidden ? name : t("track.tip", { name, init }),
    ...conditions.map(fmtCondition),
    delayed && t("track.delayed"),
    storey && t("row.storey", { storey }),
  ]
    .filter(Boolean)
    .join(" · ");
  const focus = useFocus(target, glideTo);
  const size = current ? FACE.current : FACE.other;

  return (
    <Tooltip label={tip}>
      <UnstyledButton
        className={`pennant${current ? " current" : ""}${selected ? " selected" : ""}${down ? " down" : ""}`}
        style={{ "--cloth": head.color } as CSSProperties}
        aria-label={tip}
        aria-current={current ? "step" : undefined}
        onClick={focus}
      >
        <span className="pennant-cloth" aria-hidden />
        <span className="pennant-body">
          <span className="pennant-face">
            <TokenCanvas c={head} size={size} down={down} />
            {members.length > 1 && <span className="init-chip-count">×{members.length}</span>}
          </span>
          <span className="pennant-name">{name}</span>
          {ratio !== null && (
            <>
              <span className="init-chip-hp" aria-hidden>
                <i style={{ width: `${ratio * 100}%`, background: hpColor(ratio) }} />
              </span>
              <span className="pennant-hp">
                <b>{hp}</b>/{max}
              </span>
            </>
          )}
        </span>
        <span className="pennant-init" aria-hidden>
          <DieIcon faces={20} size={28} value={init} />
        </span>
        <span className="pennant-marks" aria-hidden>
          {delayed && <IconHourglass size={12} />}
          {storey && <IconStairs size={12} />}
          {conditions.slice(0, SHOWN_CONDITIONS).map((condition) => (
            <svg key={condition.name} viewBox="0 0 512 512" width={12} height={12} data-condition={conditionLabel(condition.name)}>
              <path d={CONDITION_ICONS[condition.name] ?? CONDITION_OTHER} fill="currentColor" />
            </svg>
          ))}
        </span>
      </UnstyledButton>
    </Tooltip>
  );
}
