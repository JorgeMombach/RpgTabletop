import { Tooltip } from "@mantine/core";
import {
  IconBug,
  IconCloudOff,
  IconCloudRain,
  IconCloudStorm,
  IconDoor,
  IconDroplet,
  IconFlame,
  IconFlower,
  IconGrain,
  IconLeaf,
  IconMist,
  IconSnowflake,
  IconSparkles,
  IconTemperature,
  IconWind,
  type Icon,
} from "@tabler/icons-react";
import { DAY_MINUTES, LIMITS, WEATHERS, lightBand, type WeatherId, type WeatherState } from "@rpg/shared";
import { useEffect, useId, useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { act } from "../actions";
import { clockTime } from "../components/ClockPanel";
import { useT, type MessageKey } from "../i18n";
import { weatherLabel } from "../labels";
import { setSkyDraft } from "./skyDraft";

/**
 * Hora do dia e clima num controle só (B-31, docs/design/hora-clima-teste.html, *Visual: Novo*): um medalhão no canto do
 * mapa mostra o céu de agora; o mestre clica e abre o relógio (astrolábio de 24 h, meio-dia em cima) com o anel dos
 * climas em volta. Arrastar o ponteiro ou rolar o mouse muda a hora; um clique no anel escolhe o clima; rolar no anel
 * muda a intensidade. O jogador só vê o medalhão.
 */

/** Ícone de cada clima (Tabler, contorno). */
const WEATHER_ICON: Record<WeatherId, Icon> = {
  rain: IconCloudRain,
  heavyRain: IconDroplet,
  storm: IconCloudStorm,
  hail: IconGrain,
  snow: IconSnowflake,
  blizzard: IconWind,
  fog: IconMist,
  leaves: IconLeaf,
  sand: IconWind,
  ash: IconGrain,
  embers: IconFlame,
  heat: IconTemperature,
  fireflies: IconBug,
  magic: IconSparkles,
  spores: IconGrain,
  petals: IconFlower,
  bloodRain: IconDroplet,
};

/** Fio de cor de cada grupo no anel (cores fixas do desenho aprovado). */
const GROUP_COLOR: Record<string, string> = { "Água e frio": "#6f93b8", Ar: "#9aa79a", "Fogo e terra": "#c27a45", "Mágico e sombrio": "#a07ac0" };

/** Cores do céu pela hora (mostrador e medalhão). */
const SKY: [number, string][] = [
  [0, "#0d1326"],
  [4.5, "#141a33"],
  [5.6, "#4a3456"],
  [6.3, "#b0607a"],
  [7.2, "#e2a86a"],
  [8.5, "#7fb0d8"],
  [12.5, "#9cc8ea"],
  [16.5, "#7fb0d8"],
  [18.2, "#e08a4a"],
  [19.2, "#8a4a6a"],
  [20.3, "#141a33"],
  [24, "#0d1326"],
];

const PERIODS: [number, MessageKey][] = [
  [4.5, "sky.lateNight"],
  [7, "sky.dawn"],
  [11, "sky.morning"],
  [14, "sky.noon"],
  [17.5, "sky.afternoon"],
  [19.5, "sky.dusk"],
  [24, "sky.night"],
];

/** Desenho em 360 × 360, mostrado com o tamanho de `DIAL_SIZE`. */
const BOX = 360;
const CX = 180;
const CY = 180;
const RIM = 176;
const RING_OUT = 170;
const RING_IN = 128;
const FACE = 120;
const DIAL_SIZE = 320;
/** Medalhão no canto de cima (os mesmos números de `.sky-clock` e `.sky-medal` em styles.css) e a folga até o vizinho. */
const MEDAL_SIZE = 52;
const MEDAL_TOP = 10;
const MEDAL_RIGHT = 12;
const MEDAL_GAP = 6;
const GROUP_GAP = 0.07;
/**
 * Intervalo entre os envios da hora ao arrastar (o último sempre vai). O mapa de quem gira segue a hora local
 * (`setSkyDraft`, no máximo a cada 120 ms); cada envio redesenha a tela de todos, então vai devagar (B-38).
 */
const SEND_MS = 500;
const STEP_MINUTES = 15;

const wrapMinutes = (minutes: number) => ((Math.round(minutes) % DAY_MINUTES) + DAY_MINUTES) % DAY_MINUTES;
const hourToAngle = (hour: number) => Math.PI / 2 + (hour / 24) * Math.PI * 2;
const angleToMinutes = (angle: number) => wrapMinutes(((angle - Math.PI / 2) / (Math.PI * 2)) * DAY_MINUTES);
const polar = (radius: number, angle: number, cx = CX, cy = CY): [number, number] => [cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius];
const isNight = (hour: number) => hour < 5.5 || hour >= 19.5;
const periodKey = (hour: number): MessageKey => PERIODS.find(([until]) => hour < until)?.[1] ?? "sky.night";

function wedge(inner: number, outer: number, from: number, to: number): string {
  const large = to - from > Math.PI ? 1 : 0;
  const [ax, ay] = polar(outer, from);
  const [bx, by] = polar(outer, to);
  const [qx, qy] = polar(inner, to);
  const [rx, ry] = polar(inner, from);
  return `M${ax} ${ay}A${outer} ${outer} 0 ${large} 1 ${bx} ${by}L${qx} ${qy}A${inner} ${inner} 0 ${large} 0 ${rx} ${ry}Z`;
}

function skyColorAt(hour: number): string {
  for (let index = 1; index < SKY.length; index++) {
    const [toHour, toColor] = SKY[index];
    if (hour > toHour) continue;
    const [fromHour, fromColor] = SKY[index - 1];
    const k = (hour - fromHour) / (toHour - fromHour);
    const from = [1, 3, 5].map((offset) => parseInt(fromColor.slice(offset, offset + 2), 16));
    const to = [1, 3, 5].map((offset) => parseInt(toColor.slice(offset, offset + 2), 16));
    return `rgb(${from.map((value, channel) => Math.round(value + (to[channel] - value) * k)).join(",")})`;
  }
  return SKY[0][1];
}

/** Estrelas fixas da metade da noite do mostrador. */
const STARS = Array.from({ length: 46 }, (_, index) => {
  const angle = Math.PI * (0.08 + 0.84 * ((index * 0.618) % 1));
  const radius = 26 + ((index * 37) % 88);
  return { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius, size: index % 7 === 0 ? 1.3 : 0.7, opacity: 0.35 + ((index * 1.7) % 3) * 0.18 };
});

/** Morros baixos na linha do horizonte (6h às 18h). */
const HILLS = (() => {
  let path = `M${CX - FACE} ${CY + 2}`;
  for (let step = 0; step <= 24; step++) {
    const x = CX - FACE + (step / 24) * FACE * 2;
    path += ` L${x} ${CY - 3 - Math.abs(Math.sin(step * 1.3)) * 6 - (step % 5 === 2 ? 4 : 0)}`;
  }
  return `${path} L${CX + FACE} ${CY + 6} L${CX - FACE} ${CY + 6} Z`;
})();

interface RingSlot {
  kind: WeatherId;
  from: number;
  to: number;
}

/**
 * Lugares do anel: os grupos em sequência, com folga entre eles (uma folga centrada embaixo). Não há lugar para
 * "sem clima": clicar de novo no clima escolhido para o clima (B-40).
 */
const RING = (() => {
  const groups = [...new Set(Object.values(WEATHERS).map((weather) => weather.group))];
  const runs = groups.map((group) => (Object.keys(WEATHERS) as WeatherId[]).filter((id) => WEATHERS[id].group === group));
  const total = runs.reduce((sum, run) => sum + run.length, 0);
  const slot = (Math.PI * 2 - runs.length * GROUP_GAP) / total;
  const slots: RingSlot[] = [];
  const arcs: { group: string; from: number; to: number }[] = [];
  let angle = Math.PI / 2 + GROUP_GAP / 2;
  for (const run of runs) {
    const runFrom = angle;
    for (const kind of run) {
      slots.push({ kind, from: angle, to: angle + slot });
      angle += slot;
    }
    arcs.push({ group: WEATHERS[run[0]].group, from: runFrom, to: angle });
    angle += GROUP_GAP;
  }
  return { slots, arcs };
})();

/**
 * Nome curto no miolo do relógio para os climas cujo nome inteiro não cabe nos 76 px do miolo (medido com a fonte do
 * app: "Tempestade de areia" tem 96 px). O nome inteiro continua no `aria-label` e na dica do medalhão.
 */
const SHORT_LABEL: Partial<Record<WeatherId, MessageKey>> = {
  storm: "sky.shortStorm",
  sand: "sky.shortSand",
  leaves: "sky.shortLeaves",
  heat: "sky.shortHeat",
};

/** Sol com brilho e raios, lua crescente ou (sem lua) só o contorno. */
function Celestial({ x, y, night, moon, ids, scale = 1 }: { x: number; y: number; night: boolean; moon: boolean; ids: { sunGlow: string; moonGlow: string; crescent: string }; scale?: number }) {
  if (!night) {
    return (
      <g>
        <circle cx={x} cy={y} r={30 * scale} fill={`url(#${ids.sunGlow})`} />
        {scale === 1 &&
          Array.from({ length: 8 }, (_, index) => {
            const angle = (index / 8) * Math.PI * 2;
            const [ax, ay] = polar(12, angle, x, y);
            const [bx, by] = polar(16, angle, x, y);
            return <line key={index} x1={ax} y1={ay} x2={bx} y2={by} stroke="#F3CF6A" strokeWidth={1.6} strokeLinecap="round" />;
          })}
        <circle cx={x} cy={y} r={9 * scale} fill="#F7DA86" stroke="#D8A040" strokeWidth={1.2 * scale} />
      </g>
    );
  }
  if (!moon) return <circle cx={x} cy={y} r={9 * scale} fill="rgba(20,22,40,.6)" stroke="rgba(200,210,240,.55)" strokeWidth={1.2 * scale} strokeDasharray={`${2 * scale} ${2 * scale}`} />;
  return (
    <g>
      <circle cx={x} cy={y} r={24 * scale} fill={`url(#${ids.moonGlow})`} />
      <g transform={`translate(${x} ${y}) scale(${scale})`}>
        <circle r={9.5} fill="#E9ECF7" mask={`url(#${ids.crescent})`} />
      </g>
    </g>
  );
}

/** Gradientes e máscaras com id próprio (podem existir dois relógios na tela: o mapa e o "ver como"). */
function SkyDefs({ ids }: { ids: Record<string, string> }) {
  return (
    <defs>
      <radialGradient id={ids.sunGlow}>
        <stop offset="0" stopColor="rgba(255,220,130,.75)" />
        <stop offset="1" stopColor="rgba(255,200,100,0)" />
      </radialGradient>
      <radialGradient id={ids.moonGlow}>
        <stop offset="0" stopColor="rgba(190,205,255,.45)" />
        <stop offset="1" stopColor="rgba(190,205,255,0)" />
      </radialGradient>
      <linearGradient id={ids.rim} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#E2C08A" />
        <stop offset=".5" stopColor="#A9844F" />
        <stop offset="1" stopColor="#6e5330" />
      </linearGradient>
      <mask id={ids.crescent} maskContentUnits="userSpaceOnUse">
        <circle r={10} fill="#fff" />
        <circle cx={4.5} cy={-3} r={8.5} fill="#000" />
      </mask>
    </defs>
  );
}

/** Relógios abertos (podem existir dois: o mapa e o "ver como"). */
const closeListeners = new Set<() => void>();

/** Fecha o relógio aberto: o mapa chama num clique simples no chão vazio (arrastar não conta). */
export function closeSkyClock() {
  for (const close of closeListeners) close();
}

export function SkyClock({ weather, gm }: { weather: WeatherState; gm: boolean }) {
  const t = useT();
  const rootRef = useRef<HTMLDivElement>(null);
  const dialRef = useRef<HTMLDivElement>(null);
  const uid = useId().replace(/:/g, "");
  const ids = { sunGlow: `${uid}sun`, moonGlow: `${uid}moon`, crescent: `${uid}cres`, rim: `${uid}rim`, face: `${uid}face`, slotOn: `${uid}on`, shade: `${uid}shade`, leather: `${uid}leather`, clip: `${uid}clip` };
  const [open, setOpen] = useState(false);
  const [dialTop, setDialTop] = useState(0);
  const [hover, setHover] = useState<WeatherId | null>(null);
  // Hora local enquanto arrasta ou rola (a tela responde na hora; o servidor recebe com intervalo).
  const [draft, setDraft] = useState<number | null>(null);
  const dragging = useRef(false);
  const pending = useRef<number | null>(null);
  const timer = useRef<number | null>(null);

  const minutes = draft ?? weather.minutes;
  const hour = minutes / 60;
  const night = isNight(hour);
  // A lua só conta na faixa da noite (a mesma do servidor): só então o mestre troca lua cheia / sem lua.
  const darkHour = ["night", "moon"].includes(lightBand(minutes, weather.moon));
  const kindName = weather.kind ? weatherLabel(weather.kind) : t("weather.none");
  const summary = `${clockTime(minutes)} · ${t(periodKey(hour))} · ${weather.kind ? `${kindName} ${Math.round(weather.intensity * 100)}%` : kindName}${weather.indoor ? ` · ${t("sky.indoor")}` : ""}`;

  useEffect(() => () => {
    if (timer.current !== null) window.clearTimeout(timer.current);
    setSkyDraft(null);
  }, []);

  function flush() {
    const value = pending.current;
    pending.current = null;
    if (value !== null) void act("weather:set", { minutes: value });
  }

  /** Soltou e tudo foi enviado: a hora local sai e vale a do servidor (que já recebeu a última). */
  function settle() {
    if (dragging.current || pending.current !== null || timer.current !== null) return;
    setDraft(null);
    setSkyDraft(null);
  }

  /** Um envio por `SEND_MS`; sem nada pendente, a corrente para e a hora local sai (se já soltou). */
  function tick() {
    if (pending.current === null) {
      timer.current = null;
      settle();
      return;
    }
    flush();
    timer.current = window.setTimeout(tick, SEND_MS);
  }

  function queueMinutes(value: number) {
    const next = wrapMinutes(value);
    setDraft(next);
    setSkyDraft(next);
    pending.current = next;
    if (timer.current !== null) return;
    flush();
    timer.current = window.setTimeout(tick, SEND_MS);
  }

  /**
   * Soltou o ponteiro: a última hora vai na hora (sem esperar o próximo envio). A hora local fica mais um intervalo,
   * até a resposta do servidor chegar (sair antes faria a mão voltar para a hora velha).
   */
  function release() {
    dragging.current = false;
    if (pending.current !== null && timer.current !== null) {
      window.clearTimeout(timer.current);
      flush();
      timer.current = window.setTimeout(tick, SEND_MS);
    }
    settle();
  }

  function setIntensity(delta: number) {
    if (!weather.kind) return;
    const { min, max } = LIMITS.weatherIntensity;
    const next = Math.round(Math.min(max, Math.max(min, weather.intensity + delta)) * 100) / 100;
    if (next !== weather.intensity) void act("weather:set", { intensity: next });
  }

  // Rolar o mouse: no medalhão e no mostrador muda a hora (Shift: 1 h); no anel, a intensidade. Ouvinte nativo para
  // poder impedir a rolagem da página e o zoom do mapa.
  const wheelRef = useRef<(event: WheelEvent) => void>(() => undefined);
  wheelRef.current = (event: WheelEvent) => {
    if (!gm) return;
    event.preventDefault();
    event.stopPropagation();
    const target = event.target as Element;
    if (target.closest("[data-sky-ring]")) setIntensity(event.deltaY > 0 ? -0.05 : 0.05);
    else queueMinutes(minutes + (event.deltaY > 0 ? STEP_MINUTES : -STEP_MINUTES) * (event.shiftKey ? 4 : 1));
  };
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const onWheel = (event: WheelEvent) => wheelRef.current(event);
    root.addEventListener("wheel", onWheel, { passive: false });
    return () => root.removeEventListener("wheel", onWheel);
  }, []);

  // Fecha com Esc, com um clique no miolo ou com um clique simples no chão vazio (`closeSkyClock`, B-40). Clicar fora
  // não fecha: arrastar o mapa, mexer nos painéis e abrir menus deixam o relógio aberto.
  useEffect(() => {
    if (!open) return;
    const close = () => setOpen(false);
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    closeListeners.add(close);
    document.addEventListener("keydown", onKey);
    return () => {
      closeListeners.delete(close);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  // Mapa estreito ou trilha de iniciativa larga: no canto de cima o medalhão cobriria a barra do mapa ou a trilha;
  // aí ele desce para o canto de baixo (a dica e a pausa ficam no meio, o fps à esquerda) e o relógio abre para cima.
  // Confere a cada desenho (a trilha entra e sai com o combate) e quando o mapa muda de tamanho.
  const [low, setLow] = useState(false);
  const placeMedal = useRef<() => void>(() => {});
  placeMedal.current = () => {
    const area = rootRef.current?.parentElement;
    if (!area) return;
    const areaRect = area.getBoundingClientRect();
    const medalRect = { left: areaRect.right - MEDAL_RIGHT - MEDAL_SIZE - MEDAL_GAP, top: areaRect.top + MEDAL_TOP, bottom: areaRect.top + MEDAL_TOP + MEDAL_SIZE + MEDAL_GAP };
    const blocked = [...area.querySelectorAll(".map-toolbar, .init-track")].some((element) => {
      const rect = element.getBoundingClientRect();
      return rect.width > 0 && rect.right > medalRect.left && rect.top < medalRect.bottom && rect.bottom > medalRect.top;
    });
    setLow(blocked);
  };
  useLayoutEffect(() => placeMedal.current());
  useEffect(() => {
    const area = rootRef.current?.parentElement;
    if (!area) return;
    const observer = new ResizeObserver(() => placeMedal.current());
    observer.observe(area);
    return () => observer.disconnect();
  }, []);

  // Mapa estreito: aberto no canto de cima, o relógio encostaria na barra do mapa; aí ele abre abaixo dela.
  useLayoutEffect(() => {
    if (!open || low) return;
    const root = rootRef.current;
    const toolbar = root?.parentElement?.querySelector(".map-toolbar");
    if (!root || !toolbar) return setDialTop(0);
    const rootRect = root.getBoundingClientRect();
    const toolbarRect = toolbar.getBoundingClientRect();
    const dialLeft = rootRect.right - DIAL_SIZE;
    setDialTop(dialLeft < toolbarRect.right + 8 ? toolbarRect.bottom - rootRect.top + 8 : 0);
  }, [open, low]);

  function minutesFromPointer(event: ReactPointerEvent | PointerEvent): number {
    const rect = dialRef.current!.getBoundingClientRect();
    const scale = rect.width / BOX;
    return angleToMinutes(Math.atan2(event.clientY - rect.top - CY * scale, event.clientX - rect.left - CX * scale));
  }

  function startDrag(event: ReactPointerEvent<SVGCircleElement>) {
    const dial = dialRef.current;
    if (!dial) return;
    dragging.current = true;
    dial.setPointerCapture(event.pointerId);
    queueMinutes(minutesFromPointer(event));
    const onMove = (moveEvent: PointerEvent) => queueMinutes(minutesFromPointer(moveEvent));
    const onUp = () => {
      release();
      dial.removeEventListener("pointermove", onMove);
      dial.removeEventListener("pointerup", onUp);
      dial.removeEventListener("pointercancel", onUp);
    };
    dial.addEventListener("pointermove", onMove);
    dial.addEventListener("pointerup", onUp);
    dial.addEventListener("pointercancel", onUp);
  }

  const medal = (
    <svg viewBox="0 0 56 56" className="sky-medal-art" aria-hidden>
      <SkyDefs ids={ids} />
      <defs>
        <clipPath id={ids.clip}>
          <circle cx={28} cy={28} r={23} />
        </clipPath>
      </defs>
      <circle cx={28} cy={28} r={27} fill="#1F1B25" stroke={`url(#${ids.rim})`} strokeWidth={2} />
      <g clipPath={`url(#${ids.clip})`}>
        <rect width={56} height={56} fill={skyColorAt(hour)} />
        {night && STARS.slice(0, 10).map((star, index) => <circle key={index} cx={28 + star.x * 0.2} cy={30 - Math.abs(star.y) * 0.18} r={0.7} fill="#fff" opacity={0.7} />)}
        <Celestial x={polar(15, hourToAngle(hour), 28, 30)[0]} y={polar(15, hourToAngle(hour), 28, 30)[1]} night={night} moon={weather.moon} ids={ids} scale={0.5} />
        <path d="M4 33 L12 30 L18 32 L26 28 L33 31 L40 29 L48 32 L54 31 L54 56 L4 56 Z" fill="#141218" opacity={0.92} />
      </g>
      <circle cx={28} cy={28} r={23} fill="none" stroke="rgba(0,0,0,.35)" strokeWidth={1.5} />
      <text x={28} y={45} textAnchor="middle" fontSize={10} fontWeight={700} fill="#ECE4D4" style={{ fontVariantNumeric: "tabular-nums" }}>
        {clockTime(minutes)}
      </text>
      {/* Cena fechada (B-32): o céu mostra a hora do jogo, mas o mapa fica escuro; a porta avisa. */}
      {weather.indoor && (
        <g>
          <circle cx={10} cy={10} r={9.5} fill="#1F1B25" stroke="#A9844F" strokeWidth={1.2} />
          <IconDoor x={4} y={4} size={12} stroke={2} color="#ECE4D4" />
        </g>
      )}
      {weather.kind &&
        (() => {
          const KindIcon = WEATHER_ICON[weather.kind];
          return (
            <g>
              <circle cx={46} cy={10} r={9.5} fill="#1F1B25" stroke="#A9844F" strokeWidth={1.2} />
              <KindIcon x={40} y={4} size={12} stroke={2} color="#ECE4D4" />
            </g>
          );
        })()}
    </svg>
  );

  const angle = hourToAngle(hour);
  const [tipX, tipY] = polar(FACE - 40, angle);
  const [baseX, baseY] = polar(46, angle);
  const [diamondX, diamondY] = polar(62, angle);
  const [frontX, frontY] = polar(7, angle, diamondX, diamondY);
  const [backX, backY] = polar(-7, angle, diamondX, diamondY);
  const [leftX, leftY] = polar(4, angle + Math.PI / 2, diamondX, diamondY);
  const [rightX, rightY] = polar(-4, angle + Math.PI / 2, diamondX, diamondY);
  const conic = SKY.map(([at, color]) => `${color} ${(at / 24) * 360}deg`).join(",");
  const ringLabel = (kind: WeatherId) => {
    const short = SHORT_LABEL[kind];
    return short ? t(short) : weatherLabel(kind);
  };
  // Sob o mouse, o clima escolhido avisa que o clique para (não há mais "sem clima" no anel, B-40).
  const stopping = hover !== null && hover === weather.kind;
  const info = stopping ? t("sky.stop") : hover ? ringLabel(hover) : weather.kind ? ringLabel(weather.kind) : t(periodKey(hour));

  return (
    <div ref={rootRef} className={low ? "sky-clock low" : "sky-clock"}>
      {!open &&
        (gm ? (
          <Tooltip label={summary} position="left">
            <button type="button" className="sky-medal" aria-label={`${t("sky.label")}: ${summary}`} onClick={() => setOpen(true)}>
              {medal}
            </button>
          </Tooltip>
        ) : (
          <Tooltip label={summary} position="left">
            <div className="sky-medal readonly" role="img" aria-label={`${t("sky.label")}: ${summary}`}>
              {medal}
            </div>
          </Tooltip>
        ))}
      {open && gm && (
        <div ref={dialRef} className="sky-dial" style={{ ...(low ? { bottom: 0 } : { top: dialTop }), width: DIAL_SIZE, height: DIAL_SIZE }} role="dialog" aria-label={t("sky.label")}>
          <svg viewBox={`0 0 ${BOX} ${BOX}`}>
            <SkyDefs ids={ids} />
            <defs>
              <clipPath id={ids.face}>
                <circle cx={CX} cy={CY} r={FACE} />
              </clipPath>
              <radialGradient id={ids.slotOn} cx="50%" cy="50%" r="70%">
                <stop offset="0" stopColor="#C79A5C" />
                <stop offset="1" stopColor="#7d5c32" />
              </radialGradient>
              <radialGradient id={ids.shade} cx="50%" cy="50%" r="50%">
                <stop offset=".7" stopColor="rgba(0,0,0,0)" />
                <stop offset="1" stopColor="rgba(0,0,0,.5)" />
              </radialGradient>
              <radialGradient id={ids.leather} cx="50%" cy="40%" r="60%">
                <stop offset="0" stopColor="#2a2431" />
                <stop offset="1" stopColor="#18151d" />
              </radialGradient>
            </defs>
            <circle cx={CX} cy={CY} r={RIM} fill={`url(#${ids.leather})`} stroke={`url(#${ids.rim})`} strokeWidth={2.5} />
            <circle cx={CX} cy={CY} r={RIM - 4} fill="none" stroke="#3D3446" />
            <g data-sky-ring>
              {RING.arcs.map((arc) => (
                <path key={arc.group} d={wedge(RING_OUT + 1, RING_OUT + 3.5, arc.from + 0.02, arc.to - 0.02)} fill={GROUP_COLOR[arc.group] ?? "#8A8073"} opacity={0.9} pointerEvents="none" />
              ))}
              {RING.slots.map((slot) => {
                const selected = slot.kind === weather.kind;
                // O escolhido sob o mouse mostra a nuvem riscada: o clique para o clima.
                const SlotIcon = selected && hover === slot.kind ? IconCloudOff : WEATHER_ICON[slot.kind];
                const [ix, iy] = polar((RING_IN + RING_OUT) / 2, (slot.from + slot.to) / 2);
                const label = weatherLabel(slot.kind);
                return (
                  <g key={slot.kind}>
                    <path
                      className={`sky-slot${selected ? " on" : ""}`}
                      d={wedge(RING_IN, RING_OUT, slot.from + 0.012, slot.to - 0.012)}
                      style={selected ? { fill: `url(#${ids.slotOn})` } : undefined}
                      stroke={selected ? "#F3CF6A" : "#3D3446"}
                      strokeWidth={selected ? 1.4 : 0.8}
                      role="button"
                      aria-label={selected ? `${label}: ${t("sky.stopHint")}` : label}
                      aria-pressed={selected}
                      onClick={() => void act("weather:set", { kind: selected ? null : slot.kind })}
                      onPointerEnter={() => setHover(slot.kind)}
                      onPointerLeave={() => setHover(null)}
                    >
                      {selected && <title>{t("sky.stopHint")}</title>}
                    </path>
                    <SlotIcon x={ix - 8.5} y={iy - 8.5} size={17} stroke={1.75} color={selected ? "#1F1B25" : "#ECE4D4"} pointerEvents="none" />
                  </g>
                );
              })}
            </g>
            <circle cx={CX} cy={CY} r={RING_IN - 2} fill="#141218" stroke={`url(#${ids.rim})`} strokeWidth={2} />
            <g clipPath={`url(#${ids.face})`} pointerEvents="none">
              <foreignObject x={CX - FACE} y={CY - FACE} width={FACE * 2} height={FACE * 2}>
                <div style={{ width: "100%", height: "100%", background: `conic-gradient(from 180deg, ${conic})` }} />
              </foreignObject>
              {STARS.map((star, index) => (
                <circle key={index} cx={CX + star.x} cy={CY + star.y} r={star.size} fill="#fff" opacity={star.opacity} />
              ))}
              <path d={HILLS} fill="rgba(20,18,24,.78)" />
              <line x1={CX - FACE} y1={CY + 4} x2={CX + FACE} y2={CY + 4} stroke="rgba(216,180,122,.35)" />
              <circle cx={CX} cy={CY} r={FACE} fill={`url(#${ids.shade})`} />
            </g>
            <g pointerEvents="none">
              {Array.from({ length: 24 }, (_, mark) => {
                const major = mark % 6 === 0;
                const [ax, ay] = polar(FACE - (major ? 11 : mark % 3 === 0 ? 7 : 4), hourToAngle(mark));
                const [bx, by] = polar(FACE - 1, hourToAngle(mark));
                return <line key={mark} x1={ax} y1={ay} x2={bx} y2={by} stroke={major ? "#D8B47A" : "rgba(236,228,212,.55)"} strokeWidth={major ? 2 : 1} strokeLinecap="round" />;
              })}
              {[0, 6, 12, 18].map((mark) => {
                const [lx, ly] = polar(FACE - 22, hourToAngle(mark));
                return (
                  <text key={mark} x={lx} y={ly + 4} textAnchor="middle" fontSize={11} fontWeight={700} fill="#ECE4D4" stroke="rgba(20,18,24,.7)" strokeWidth={3} style={{ paintOrder: "stroke" }}>
                    {mark}h
                  </text>
                );
              })}
              <circle cx={CX} cy={CY} r={FACE} fill="none" stroke="rgba(0,0,0,.4)" strokeWidth={2} />
              <line x1={baseX} y1={baseY} x2={tipX} y2={tipY} stroke="#D8B47A" strokeWidth={2} strokeLinecap="round" />
              <path d={`M${frontX} ${frontY}L${leftX} ${leftY}L${backX} ${backY}L${rightX} ${rightY}Z`} fill="#A9844F" stroke="#E2C08A" strokeWidth={0.8} />
              <Celestial x={tipX} y={tipY} night={night} moon={weather.moon} ids={ids} />
            </g>
            <circle className="sky-face" cx={CX} cy={CY} r={FACE} fill="transparent" onPointerDown={startDrag} role="slider" aria-label={t("sky.hour")} aria-valuemin={0} aria-valuemax={DAY_MINUTES - 1} aria-valuenow={minutes} aria-valuetext={clockTime(minutes)} />
            <g pointerEvents="none">
              <circle cx={CX} cy={CY} r={44} fill="rgba(20,18,24,.9)" stroke={`url(#${ids.rim})`} strokeWidth={1.6} />
              <circle cx={CX} cy={CY} r={40} fill="none" stroke="#3D3446" />
              <text x={CX} y={CY - 6} textAnchor="middle" fontSize={22} fontWeight={700} fill="#ECE4D4" style={{ fontVariantNumeric: "tabular-nums" }}>
                {clockTime(minutes)}
              </text>
              <text x={CX} y={CY + 10} textAnchor="middle" fontSize={12} fill={hover !== null ? "#D8B47A" : "#B9AE9C"}>
                {info}
              </text>
              {weather.kind &&
                Array.from({ length: 5 }, (_, bead) => {
                  const on = weather.intensity >= 0.2 + bead * 0.2 - 0.01;
                  return <circle key={bead} cx={CX - 20 + bead * 10} cy={CY + 24} r={3} fill={on ? "#D8B47A" : "#3D3446"} stroke={on ? "#F3CF6A" : "#4a4054"} strokeWidth={0.8} />;
                })}
            </g>
            {/* O miolo faz o papel do medalhão: um clique fecha o relógio (B-40). No centro o ângulo não diz hora nenhuma. */}
            <circle className="sky-hub" cx={CX} cy={CY} r={44} fill="transparent" role="button" aria-label={t("sky.close")} onClick={() => setOpen(false)}>
              <title>{t("sky.close")}</title>
            </circle>
            {weather.indoor ? (
              // Na cena fechada a lua não conta: no lugar dela, o aviso, que reabre a cena com um clique.
              <g className="sky-moon" role="button" aria-label={t("sky.indoorOpen")} onClick={() => void act("weather:set", { indoor: false })}>
                <title>{t("sky.indoorOpen")}</title>
                <rect x={CX - 44} y={CY + 60} width={88} height={17} rx={8.5} fill="#A9844F" stroke="#D8B47A" strokeWidth={0.8} />
                <text x={CX} y={CY + 72.5} textAnchor="middle" fontSize={11} fontWeight={700} fill="#1F1B25" pointerEvents="none">
                  {t("sky.indoor")}
                </text>
              </g>
            ) : darkHour && (
              <g className="sky-moon" role="button" aria-pressed={weather.moon} aria-label={t("sky.moonToggle")} onClick={() => void act("weather:set", { moon: !weather.moon })}>
                <rect x={CX - 30} y={CY + 60} width={60} height={17} rx={8.5} fill={weather.moon ? "#A9844F" : "#2B2433"} stroke="#D8B47A" strokeWidth={0.8} />
                <text x={CX} y={CY + 72.5} textAnchor="middle" fontSize={11} fontWeight={700} fill={weather.moon ? "#1F1B25" : "#ECE4D4"} pointerEvents="none">
                  {t(weather.moon ? "sky.moonFull" : "sky.moonNone")}
                </text>
              </g>
            )}
          </svg>
        </div>
      )}
    </div>
  );
}
