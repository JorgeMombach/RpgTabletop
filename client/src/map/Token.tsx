import { useEffect, useLayoutEffect, useMemo, useRef, useState, memo } from "react";
import Konva from "konva";
import { shallow } from "zustand/shallow";
import { Circle, Group, Path, Rect, RegularPolygon, Shape as KShape, Text } from "react-konva";
import {
  endTrail,
  extendTrail,
  geometryOf,
  LIMITS,
  startTrail,
  type CombatantView,
  type GridPos,
  type MapConfig,
  type MapEffect,
  type MoveTrail,
} from "@rpg/shared";
import { cellAt, cellCenter, initials, sameCell, shapeOffset, TOKEN_FILL, tokenFill, tokenOffset, toCellUnits, toWorld } from "./geometry";
import { allCombatants, isDown } from "../format";
import { useT } from "../i18n";
import { toast } from "../notify";
import { useApp } from "../store";
import { TorchBadge } from "./Torch";
import { conditionFxOf, drawConditionFx } from "./conditionFx";
import { drawHealGlow } from "./healGlow";
import { HazardMark } from "./hazardMark";
import { dropHit, useHits, type FloatHit } from "./hits";
import {
  drawConditionMedal,
  drawHpBar,
  drawNamePlate,
  drawNumberShield,
  groupRingArt,
  drawSelection,
  drawTurnHalo,
  drawTurnRing,
  tokenArt,
  type TokenArt,
  tokenOutline,
  type FrameKind,
  type HpBarState,
  type PlateStyle,
} from "./tokenArt";
import { useImage } from "./useImage";
import { endTokenDrag, useTokenDrag } from "./dragFollow";
import { dragFollowers, formationCells, idsOnMap, NO_FOLLOWERS, straightTrail } from "./groupDrag";
import { eachToken, registerTokenHandle, type TokenHandle } from "./tokenHandles";
import { act } from "../actions";
import { endTokenTrail, useTokenTrail } from "./TokenTrail";
import { drawFacing, drawGroundShadow, drawHeightPill, edgeAt } from "./tokenPose";
import { registerPoseBody } from "./poseBodies";
import { landingGroundAt } from "./landingGround";
import { BOUNCE_TIME, DROP_TIME, drawLiftShadow, easeInQuad, emitLanding, LIFT_TIME, slideAt, slideDuration, tokenScale } from "./tokenMove";

/** Varinha do Tabler (IconWand, MIT), 24 × 24: selo de conjurado, o mesmo das listas (E21). */
const WAND =
  "M6 21l15 -15l-3 -3l-15 15l3 3M15 6l3 3M9 3a2 2 0 0 0 2 2a2 2 0 0 0 -2 2a2 2 0 0 0 -2 -2a2 2 0 0 0 2 -2M19 13a2 2 0 0 0 2 2a2 2 0 0 0 -2 2a2 2 0 0 0 -2 -2a2 2 0 0 0 2 -2";

/** Pata do Tabler (IconPaw, MIT), em caixa de 24 × 24: o mesmo ícone das listas (E21). */
const PAW =
  "M14.7 13.5c-1.1 -2 -1.441 -2.5 -2.7 -2.5c-1.259 0 -1.736 .755 -2.836 2.747c-.942 1.703 -2.846 1.845 -3.321 3.291c-.097 .265 -.145 .677 -.143 .962c0 1.176 .787 2 1.8 2c1.259 0 3 -1 4.5 -1s3.241 1 4.5 1c1.013 0 1.8 -.823 1.8 -2c0 -.285 -.049 -.697 -.146 -.962c-.475 -1.451 -2.512 -1.835 -3.454 -3.538" +
  "M20.188 8.082a1.039 1.039 0 0 0 -.406 -.082h-.015c-.735 .012 -1.56 .75 -1.993 1.866c-.519 1.335 -.28 2.7 .538 3.052c.129 .055 .267 .082 .406 .082c.739 0 1.575 -.742 2.011 -1.866c.516 -1.335 .273 -2.7 -.54 -3.052l-.001 0" +
  "M9.474 9c.055 0 .109 0 .163 -.011c.944 -.128 1.533 -1.346 1.32 -2.722c-.203 -1.297 -1.047 -2.267 -1.932 -2.267c-.055 0 -.109 0 -.163 .011c-.944 .128 -1.533 1.346 -1.32 2.722c.204 1.293 1.048 2.267 1.933 2.267" +
  "M16.456 6.733c.214 -1.376 -.375 -2.594 -1.32 -2.722a1.164 1.164 0 0 0 -.162 -.011c-.885 0 -1.728 .97 -1.93 2.267c-.214 1.376 .375 2.594 1.32 2.722c.054 .007 .108 .011 .162 .011c.885 0 1.73 -.974 1.93 -2.267" +
  "M5.69 12.918c.816 -.352 1.054 -1.719 .536 -3.052c-.436 -1.124 -1.271 -1.866 -2.009 -1.866c-.14 0 -.277 .027 -.407 .082c-.816 .352 -1.054 1.719 -.536 3.052c.436 1.124 1.271 1.866 2.009 1.866c.14 0 .277 -.027 .407 -.082";

interface Props {
  c: CombatantView;
  grid: MapConfig;
  selected: boolean;
  /** No grupo escolhido sem ser o principal (B-86): só o contorno. */
  grouped?: boolean;
  /** Turno atual (destacado para todos). */
  active?: boolean;
  /** Mob repetido ("Goblin 2" entre vários goblins): a placa mostra só o número. */
  plateNumber?: number;
  /** Sombrinha fixa da arte (sem a sombra pela luz da cena; `tokenGroundShadow`). */
  groundShadow?: boolean;
  /** Conta as trocas de turno: muda = a vez começou agora (onda dourada no token da vez). */
  turnKey?: number;
  /** Efeito com dano em que o token está (B-59): anel e selo na cor dele. */
  hazard?: Pick<MapEffect, "id" | "preset" | "color">;
  draggable: boolean;
  /** Por que o dono não arrasta agora (fora da vez, B-84): tentar mostra isto, em vez de só mover o mapa. */
  blockedHint?: string;
  /** Clique ou toque; o evento diz se veio com a tecla do grupo (B-86). */
  onSelect: (event: MouseEvent | TouchEvent) => void;
  /** Duplo clique: abre a ficha completa (quem pode, decide `openSheet`). */
  onOpen?: (event: MouseEvent) => void;
  /** Menu de contexto (L8): botão direito, ou tocar e segurar no celular. Posição na tela (clientX/Y). */
  onMenu?: (x: number, y: number) => void;
  /** `path`: as casas por onde passou; sem ele, foi largado direto. Devolve false se o servidor recusou (o token volta para o lugar). */
  onMove: (pos: GridPos, path: GridPos[] | undefined) => Promise<boolean>;
}

/**
 * O que anima em volta do token (L3), desenhado ao vivo e leve: por baixo da imagem pronta, o halo da vez;
 * por cima, o contorno aceso da vez e o tracejado da seleção. Parado com *Reduzir efeitos*.
 */
function TokenFx({ kind, boss, r, active, selected, over }: { kind: FrameKind; boss: boolean; r: number; active: boolean; selected: boolean; over: boolean }) {
  const ref = useRef<Konva.Shape>(null);
  const reduceFx = useApp((s) => s.reduceFx);
  const time = useRef(0);
  useEffect(() => {
    const node = ref.current;
    if (!node || reduceFx) return;
    let last = 0;
    const anim = new Konva.Animation((frame) => {
      if (!frame || frame.time - last < 33) return false;
      last = frame.time;
      time.current = frame.time / 1000;
      return true;
    }, node.getLayer());
    anim.start();
    return () => {
      anim.stop();
    };
  }, [reduceFx]);
  return (
    <KShape
      ref={ref}
      listening={false}
      sceneFunc={(kctx) => {
        const ctx = kctx._context;
        if (!over) {
          if (active) drawTurnHalo(ctx, r, time.current);
          return;
        }
        if (active) drawTurnRing(ctx, kind, boss, r, time.current);
        if (selected) drawSelection(ctx, kind, boss, r, time.current);
      }}
    />
  );
}

/**
 * Barra de vida do token (L4) com o dano fantasma: ao tomar dano, a vida desliza rápido e o pedaço perdido fica
 * claro por um instante e desce devagar; na cura, um brilho. Anima só enquanto muda; com *Reduzir efeitos*, salta.
 */
function TokenHpBar({ hp, max, temp, boss, y, w, h }: { hp: number; max: number; temp: number; boss: boolean; y: number; w: number; h: number }) {
  const ref = useRef<Konva.Shape>(null);
  const reduceFx = useApp((s) => s.reduceFx);
  const bar = useRef<HpBarState>({ shown: hp, ghost: hp, flash: 0, max, temp });
  const prev = useRef(hp);
  bar.current.max = max;
  bar.current.temp = temp;
  useEffect(() => {
    const s = bar.current;
    const was = prev.current;
    prev.current = hp;
    const node = ref.current;
    if (hp === was || reduceFx || !node) {
      s.shown = s.ghost = hp;
      s.flash = 0;
      node?.getLayer()?.batchDraw();
      return;
    }
    let hold = 0;
    if (hp < was) {
      s.ghost = Math.max(s.ghost, s.shown);
      hold = performance.now() + 450;
    } else {
      s.flash = 1;
      s.ghost = hp;
    }
    const anim = new Konva.Animation(() => {
      s.shown += (hp - s.shown) * 0.25;
      if (Math.abs(hp - s.shown) < 0.05) s.shown = hp;
      if (performance.now() > hold) {
        s.ghost += (s.shown - s.ghost) * 0.08;
        if (Math.abs(s.ghost - s.shown) < 0.05) s.ghost = s.shown;
      }
      s.ghost = Math.max(s.ghost, s.shown);
      s.flash = Math.max(0, s.flash - 0.04);
      if (s.shown === hp && s.ghost === hp && s.flash === 0) anim.stop();
      return true;
    }, node.getLayer());
    anim.start();
    return () => {
      anim.stop();
    };
  }, [hp, reduceFx]);
  return <KShape ref={ref} listening={false} sceneFunc={(kctx) => drawHpBar(kctx._context, y, w, h, bar.current, boss)} />;
}

/**
 * Golpe ou cura (L6): o número sobe do token e some ("−12" em sangue, "+8" em verde). No dano, o corpo do
 * token treme e pisca vermelho por um instante. Cada golpe é um destes; tira-se da fila ao acabar.
 */
function FloatNumber({
  id,
  hit,
  kind,
  boss,
  r,
  body,
  reduce,
}: {
  id: string;
  hit: FloatHit;
  kind: FrameKind;
  boss: boolean;
  r: number;
  body: React.RefObject<Konva.Group | null>;
  reduce: boolean;
}) {
  const ref = useRef<Konva.Shape>(null);
  const p = useRef(0);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const start = performance.now();
    const anim = new Konva.Animation(() => {
      p.current = Math.min(1, (performance.now() - start) / 1100);
      const b = body.current;
      if (b && hit.delta < 0) b.offsetX(p.current < 0.3 ? Math.sin(p.current * 90) * r * 0.1 * (1 - p.current / 0.3) : 0);
      if (p.current >= 1) {
        anim.stop();
        b?.offsetX(0);
        dropHit(id, hit.key);
      }
      return true;
    }, node.getLayer());
    anim.start();
    return () => {
      anim.stop();
      body.current?.offsetX(0);
    };
  }, [id, hit, r, body]);
  const damage = hit.delta < 0;
  return (
    <KShape
      ref={ref}
      listening={false}
      sceneFunc={(kctx) => {
        const ctx = kctx._context;
        const t = p.current;
        if (damage && t < 0.35) {
          ctx.save();
          ctx.globalAlpha = 0.5 * (1 - t / 0.35);
          ctx.fillStyle = "#e0392c";
          ctx.fill(tokenOutline(kind, boss, r));
          ctx.restore();
        }
        // Cura (B-67): o brilho verde-dourado subindo pelo token, junto do número.
        if (!damage) drawHealGlow(ctx, (radius) => tokenOutline(kind, boss, radius), r, t, reduce);
        // Sobe rápido e desacelera; aparece com um "pulo" e some no fim.
        const rise = 1 - (1 - t) * (1 - t);
        const pop = t < 0.15 ? 0.6 + (t / 0.15) * 0.5 : t < 0.25 ? 1.1 - ((t - 0.15) / 0.1) * 0.1 : 1;
        ctx.save();
        ctx.globalAlpha = t < 0.7 ? 1 : 1 - (t - 0.7) / 0.3;
        ctx.translate(0, -r * (0.9 + rise * 1.3));
        ctx.scale(pop, pop);
        ctx.font = `700 ${r * 1.05}px Cinzel, serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.lineJoin = "round";
        ctx.lineWidth = r * 0.2;
        ctx.strokeStyle = "rgba(12,6,4,.9)";
        const text = damage ? `−${-hit.delta}` : `+${hit.delta}`;
        ctx.strokeText(text, 0, 0);
        ctx.fillStyle = damage ? "#ff7a6e" : "#8fe3a0";
        ctx.fillText(text, 0, 0);
        ctx.restore();
      }}
    />
  );
}

/** Começo da vez (L6): uma onda dourada sai do token e se espalha. */
function TurnWave({ kind, boss, r }: { kind: FrameKind; boss: boolean; r: number }) {
  const ref = useRef<Konva.Shape>(null);
  const p = useRef(0);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const start = performance.now();
    const anim = new Konva.Animation(() => {
      p.current = Math.min(1, (performance.now() - start) / 900);
      if (p.current >= 1) anim.stop();
      return true;
    }, node.getLayer());
    anim.start();
    return () => {
      anim.stop();
    };
  }, []);
  return (
    <KShape
      ref={ref}
      listening={false}
      sceneFunc={(kctx) => {
        const t = p.current;
        if (t >= 1) return;
        const ctx = kctx._context;
        const ease = 1 - (1 - t) * (1 - t);
        ctx.save();
        ctx.globalAlpha = 1 - t;
        ctx.shadowColor = "#ffcf6a";
        ctx.shadowBlur = r * 0.4;
        ctx.strokeStyle = "#ffe4a0";
        ctx.lineWidth = r * 0.14 * (1 - t) + r * 0.02;
        ctx.stroke(tokenOutline(kind, boss, r * (1.05 + ease * 0.95)));
        ctx.restore();
      }}
    />
  );
}

/**
 * Partículas das condições (L6): bolhas, estrelas, corações, "Z". Cada token tem a sua fase, para os
 * envenenados lado a lado não borbulharem juntos. Anima enquanto estiver montado.
 */
function ConditionFx({ names, r, seed }: { names: string[]; r: number; seed: string }) {
  const ref = useRef<Konva.Shape>(null);
  const phase = useMemo(() => [...seed].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) % 997, 0) / 100, [seed]);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const anim = new Konva.Animation(() => true, node.getLayer());
    anim.start();
    return () => {
      anim.stop();
    };
  }, []);
  return <KShape ref={ref} listening={false} sceneFunc={(kctx) => drawConditionFx(kctx._context, names, r, performance.now() / 1000 + phase)} />;
}

/** Aliados são círculos; mobs, quadrados arredondados (SPEC F4); NPCs, hexágonos (E15). Moldura do kit visual (L3). */
/** Mostra o motivo se o dedo ou o mouse andar com o token preso. */
function explainDrag(hint: string, startX: number, startY: number) {
  const stop = () => {
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerup", stop);
    window.removeEventListener("pointercancel", stop);
  };
  const onMove = (event: PointerEvent) => {
    if (Math.hypot(event.clientX - startX, event.clientY - startY) < 12) return;
    stop();
    toast({ kind: "info", text: hint });
  };
  window.addEventListener("pointermove", onMove);
  window.addEventListener("pointerup", stop);
  window.addEventListener("pointercancel", stop);
}

/** Pixels de tela por unidade do mapa onde `ctx` está desenhando. */
function screenScale(ctx: CanvasRenderingContext2D): number {
  const transform = ctx.getTransform();
  return Math.hypot(transform.a, transform.b);
}

/** Desenha a imagem pronta com o meio no centro do token. */
function drawArt(ctx: CanvasRenderingContext2D, art: TokenArt) {
  ctx.drawImage(art.canvas, -art.extent, -art.extent, art.extent * 2, art.extent * 2);
}

/**
 * Mesmo desenho se nada do que o token mostra mudou: escolher um grupo não redesenha os outros. As funções ficam de
 * fora de propósito (o mapa as cria a cada redesenho): elas só podem depender do id do token e ler o resto na hora.
 */
function sameTokenProps(before: Props, after: Props): boolean {
  const { onSelect: _select, onOpen: _open, onMenu: menuBefore, onMove: _move, ...drawnBefore } = before;
  const { onSelect: _nextSelect, onOpen: _nextOpen, onMenu: menuAfter, onMove: _nextMove, ...drawnAfter } = after;
  return !menuBefore === !menuAfter && shallow(drawnBefore, drawnAfter);
}

export const Token = memo(TokenView, sameTokenProps);

function TokenView({
  c,
  grid,
  selected,
  grouped,
  active,
  plateNumber,
  turnKey,
  hazard,
  draggable,
  blockedHint,
  onSelect,
  onOpen,
  onMenu,
  onMove,
  groundShadow = true,
}: Props) {
  const reduceFx = useApp((s) => s.reduceFx);
  // Assinado aqui: em `memo`, o token não pode esperar o mapa para trocar de idioma.
  const t = useT();
  const hits = useHits((s) => s.byId[c.id]);
  const body = useRef<Konva.Group>(null);
  const avatar = useImage(c.avatar);
  const [hover, setHover] = useState(false);
  const [dragging, setDragging] = useState(false);
  const dragStart = useRef<GridPos | null>(null);
  /** Casas por onde a mão levou o token neste arraste (B-85). */
  const trail = useRef<MoveTrail | null>(null);
  /** Arrastando um grupo (B-86): os companheiros que vão junto. */
  const followers = useRef(NO_FOLLOWERS);
  /** Este token vai na mão de outro (companheiro de um grupo arrastado). */
  const held = useRef(false);
  const handle = useRef<TokenHandle | null>(null);
  useEffect(() => registerTokenHandle(c.id, handle), [c.id]);
  const groupRef = useRef<Konva.Group>(null);
  /**
   * Pegar e largar (B-29): quanto o token está erguido (0–1), a descida ao largar, o quique depois do toque e a
   * inclinação para o lado do movimento. Anima (no corpo do token) só enquanto algo muda; o resto do tempo, parado.
   */
  const pose = useRef({
    dragging: false,
    lift: 0,
    dropTime: -1,
    dropFrom: 0,
    sinceLanding: -1,
    tilt: 0,
    tiltTarget: 0,
    lastX: 0,
    /** Deslize até a casa nova (quem não arrastou aqui): segundos desde o começo; -1 = sem deslize. */
    slideTime: -1,
    slideDuration: 0,
    slideFrom: { x: 0, y: 0 },
    slideTo: { x: 0, y: 0 },
  });
  const poseAnim = useRef<Konva.Animation | null>(null);
  /** Raio do token para o pouso (o mesmo do desenho; guardado aqui porque a animação vive fora do render). */
  const poseRadius = useRef(0);
  /**
   * Onde o token estava desenhado quando chegou uma casa nova (lido antes de o Konva pôr a posição nova): de lá sai
   * o deslize. Se foi esta tela que o largou lá, já está na casa nova e não desliza.
   */
  const posKey = c.pos ? `${c.pos.col},${c.pos.row}` : null;
  // Personagens dos jogadores passam de uma cena para outra com outra casa: trocar de cena não é andar.
  const sceneId = useApp((s) => s.state?.sceneId);
  const shown = useRef({ posKey, sceneId });
  const slideFrom = useRef<{ x: number; y: number } | null>(null);
  if (posKey !== shown.current.posKey || sceneId !== shown.current.sceneId) {
    const node = groupRef.current;
    const walked = sceneId === shown.current.sceneId && shown.current.posKey !== null && posKey !== null;
    slideFrom.current = node && walked ? node.position() : null;
    shown.current = { posKey, sceneId };
  }
  // Tocar e segurar (celular) abre o menu: meio segundo quase parado (até 8 px); mexer mais o dedo cancela.
  const press = useRef<{ timer: number; x: number; y: number } | null>(null);
  const cancelPress = () => {
    if (press.current) window.clearTimeout(press.current.timer);
    press.current = null;
  };
  const cancelPressIfMoved = (touch: Touch | undefined) => {
    if (press.current && touch && Math.hypot(touch.clientX - press.current.x, touch.clientY - press.current.y) > 8) cancelPress();
  };
  useEffect(() => cancelPress, []);
  // Efeito de ataque (B-30): avançar, tremer e desviar mexem no corpo do token.
  useEffect(() => {
    const node = body.current;
    return node ? registerPoseBody(c.id, node) : undefined;
  }, [c.id]);
  useEffect(
    () => () => {
      poseAnim.current?.stop();
      poseAnim.current = null;
      // Sumiu no meio do deslize ou do arraste: quem o seguia não fica deslocado.
      if (pose.current.slideTime >= 0 || dragStart.current) endTokenDrag(c.id);
      eachToken(followers.current, (companion) => companion.home());
      followers.current = NO_FOLLOWERS;
      endTokenTrail(c.id);
    },
    [],
  );

  /** Desliza de `from` até `to` (pixels do mapa), com quem o segue já na casa nova. */
  function slide(from: { x: number; y: number }, to: { x: number; y: number }) {
    const node = groupRef.current;
    const cells = Math.hypot(to.x - from.x, to.y - from.y) / grid.cellPx;
    if (!node) return;
    if (cells < 0.05) return stopSlide();
    Object.assign(pose.current, { slideTime: 0, slideDuration: slideDuration(cells), slideFrom: from, slideTo: to, dropTime: -1, sinceLanding: -1 });
    node.position(from);
    holdFollowers(from.x - to.x, from.y - to.y);
    animatePose();
  }

  /**
   * O token já está onde tem que ficar: um deslize ainda aberto levaria para a casa por onde ele só passou. Acontece com
   * a aba em segundo plano, onde a animação não anda: ele vai e volta antes do primeiro quadro (B-97).
   */
  function stopSlide() {
    const state = pose.current;
    if (state.slideTime < 0) return;
    Object.assign(state, { slideTime: -1, dropFrom: state.lift, dropTime: 0 });
    endTokenDrag(c.id);
  }

  /** Pegou (B-29): o token sobe e ganha a sombra embaixo. Com *Reduzir efeitos*, fica como sempre. */
  function raise() {
    // Pegou no meio de um deslize: o deslize para onde está.
    pose.current.slideTime = -1;
    if (reduceFx) return;
    Object.assign(pose.current, { dragging: true, dropTime: -1, lastX: groupRef.current?.x() ?? 0 });
    animatePose();
  }

  /** Largou: o token desce na casa e, no toque, o chão reage (B-29). */
  function lower() {
    const state = pose.current;
    if (!state.dragging) return;
    state.dragging = false;
    state.tiltTarget = 0;
    state.dropFrom = state.lift;
    state.dropTime = 0;
    animatePose();
  }

  /** Liga a animação de pegar/largar (se ainda não está rodando); ela se desliga sozinha quando o token assenta. */
  function animatePose() {
    const node = body.current;
    const layer = groupRef.current?.getLayer();
    if (!node || !layer || poseAnim.current) return;
    const anim = new Konva.Animation((frame) => {
      const state = pose.current;
      const dt = Math.min(0.05, (frame?.timeDiff ?? 16) / 1000);
      const group = groupRef.current;
      if (state.slideTime >= 0) {
        state.slideTime += dt;
        const step = slideAt(state.slideFrom, state.slideTo, state.slideTime, state.slideDuration);
        group?.position({ x: step.x, y: step.y });
        state.lift = step.lift;
        if (step.done) {
          state.slideTime = -1;
          endTokenDrag(c.id);
          state.lift = 0;
          state.sinceLanding = 0;
          land();
        }
      } else if (state.dropTime >= 0) {
        state.dropTime += dt;
        const k = Math.min(1, state.dropTime / DROP_TIME);
        state.lift = state.dropFrom * (1 - easeInQuad(k));
        if (k >= 1) {
          state.dropTime = -1;
          state.lift = 0;
          state.sinceLanding = 0;
          land();
        }
      } else if (state.dragging) {
        state.lift = Math.min(1, state.lift + dt / LIFT_TIME);
      } else if (state.sinceLanding >= 0) {
        state.sinceLanding += dt;
        if (state.sinceLanding >= BOUNCE_TIME) state.sinceLanding = -1;
      }
      // Mão parada: a inclinação some aos poucos.
      state.tiltTarget *= Math.exp(-dt * 8);
      state.tilt += (state.tiltTarget - state.tilt) * Math.min(1, dt * 14);
      const scale = tokenScale(state.lift, state.sinceLanding);
      node.scale({ x: scale, y: scale });
      node.rotation((state.tilt * 180) / Math.PI);
      const settled = !state.dragging && state.slideTime < 0 && state.dropTime < 0 && state.sinceLanding < 0 && Math.abs(state.tilt) < 0.002;
      if (settled) {
        state.tilt = 0;
        node.scale({ x: 1, y: 1 });
        node.rotation(0);
        anim.stop();
        poseAnim.current = null;
      }
      return true;
    }, layer);
    poseAnim.current = anim;
    anim.start();
  }

  /**
   * Quem segue o token (sombra pela luz, aura, tocha, efeito fixo) fica na casa antiga durante o deslize e vai para a
   * nova no pouso, pelo mesmo caminho do arraste (`dragFollow`). Não anda quadro a quadro: cada passo redesenha o chão,
   * e na cena pesada o deslize caía de 60 para 30 quadros por segundo no notebook. Se outro token está sendo
   * arrastado, ele é o dono do caminho: os deste ficam na casa nova, como antes.
   */
  function holdFollowers(dx: number, dy: number) {
    const following = useTokenDrag.getState().id;
    if (following === null || following === c.id) useTokenDrag.setState({ id: c.id, dx, dy, followers: NO_FOLLOWERS });
  }

  /** O toque no chão: poeira (ou água) conforme o chão onde o token está agora (se o servidor recusou, já voltou). */
  function land() {
    const node = groupRef.current;
    const app = useApp.getState();
    const battle = app.state?.battle;
    if (!node || !battle) return;
    const at = node.position();
    const cells = { x: (at.x - grid.offsetX) / grid.cellPx, y: (at.y - grid.offsetY) / grid.cellPx };
    // Terreno e piso ficam no store (chegam em pedaços), fora do estado da cena.
    const ground = landingGroundAt(
      { terrain: app.terrain, floors: app.floors, bridges: battle.bridges, ships: battle.ships, houses: battle.houses },
      cells.x,
      cells.y,
    );
    emitLanding(ground, at.x, at.y, poseRadius.current);
  }

  // As iniciais usam a Cinzel: quando ela termina de carregar, redesenha (a imagem do token é refeita com ela).
  useEffect(() => {
    let alive = true;
    void document.fonts?.ready.then(() => alive && groupRef.current?.getLayer()?.batchDraw());
    return () => {
      alive = false;
    };
  }, []);

  // Chegou o estado com o token na casa nova: quem segue (efeito, aura) já está lá, sem deslocamento. Com o grupo ainda
  // na mão, o arraste continua.
  useLayoutEffect(() => {
    if (!followers.current.length) endTokenDrag(c.id);
  }, [c.id, c.pos?.col, c.pos?.row]);
  // Casa nova que não foi largada aqui (outro jogador, setas, painel): o token desliza da casa antiga (B-29). O Konva
  // já pôs a posição nova; ela volta para onde estava e anda até lá.
  useLayoutEffect(() => {
    const from = slideFrom.current;
    slideFrom.current = null;
    const node = groupRef.current;
    if (!node || !c.pos || dragStart.current) return;
    // O centro sai da casa, não do nó: o react-konva só reaplica a coordenada que mudou, e depois de um arraste de grupo
    // o nó pode estar noutra (quem não coube na coluna ou na linha prevista).
    const cell = cellCenter(c.pos, grid);
    const offset = tokenOffset(c.size, grid);
    const at = { x: cell.x + offset.x, y: cell.y + offset.y };
    // Outra pessoa o moveu com o grupo na mão: continua com a mão, a partir da casa nova.
    if (held.current) {
      const { dx, dy } = useTokenDrag.getState();
      node.position({ x: at.x + dx, y: at.y + dy });
      return;
    }
    if (!from) return;
    node.position(at);
    if (!reduceFx) slide(from, at);
  }, [posKey]);
  // Pausa ou vez que passa com o token (ou o grupo) na mão: o Konva larga sem avisar (o react-konva está trocando o `onDragEnd` nesta
  // hora). Ninguém anda, e todos voltam para onde o estado diz.
  useLayoutEffect(() => {
    if (draggable || !dragStart.current) return;
    const companions = followers.current;
    followers.current = NO_FOLLOWERS;
    dragStart.current = null;
    trail.current = null;
    setDragging(false);
    endTokenTrail(c.id);
    endTokenDrag(c.id);
    eachToken([c.id, ...companions], (token) => token.home());
  }, [draggable]);
  if (!c.pos) return null;
  const fxConditions = conditionFxOf(c.conditions.map((x) => x.name));
  // Tamanho (E26+): no quadrado `pos` é a casa de cima à esquerda e o token cobre `span` × `span` casas; no hex
  // (Passo 16) a forma é a da geometria e o token fica no meio dela, com `span` hexes de diâmetro.
  const geometry = geometryOf(grid.grid);
  const span = geometry.drawSpan(c.size);
  const off = tokenOffset(c.size, grid);
  const centerOf = (p: GridPos) => {
    const b = cellCenter(p, grid);
    return { x: b.x + off.x, y: b.y + off.y };
  };
  /** `pos` do token com centro em `p` (volta do meio da forma para a casa de referência). */
  const cornerAt = (p: { x: number; y: number }) => cellAt({ x: p.x - off.x, y: p.y - off.y }, grid);
  /** A mão levou o token até `p`: acrescenta as casas ao rastro. O rastro conta pelo meio da forma; o miúdo é desenhado fora dele. */
  const followHand = (p: { x: number; y: number }) => {
    if (!trail.current) return;
    const shape = shapeOffset(c.size, grid);
    const middle = toCellUnits({ x: p.x - off.x + shape.x, y: p.y - off.y + shape.y }, grid);
    trail.current = extendTrail(trail.current, middle, c.size, grid.grid);
  };
  const tokenPos = c.pos;
  const center = centerOf(tokenPos);
  // Conjurado: mesmo formato do lado de quem conjurou, um pouco menor e com selo (E21).
  const summon = !!c.summonerId;
  // Miúdo fica bem menor (divide a casa); conjurado, um pouco menor; grandes cobrem as casas todas.
  const size = grid.cellPx * span * tokenFill(c);
  /** Referência para textos e selos: não crescem com o bicho. */
  const ref = Math.min(size, grid.cellPx * TOKEN_FILL);
  const r = size / 2;
  poseRadius.current = r;
  const ring = ref * 0.07;
  const isMob = c.type === "mob";
  const isNpc = c.type === "npc";
  // Hexágono com a mesma área visual do círculo: o raio até a ponta é um pouco maior.
  const hexR = r * 1.08;
  const down = isDown(c);
  // Oculto (só o mestre recebe): translúcido e com contorno tracejado (E21).
  const hidden = c.hidden === true;
  const badgeR = grid.cellPx * TOKEN_FILL * 0.17;

  const kind: FrameKind = isNpc ? "npc" : isMob ? "mob" : "ally";
  const boss = c.boss === true && c.type !== "ally";
  const art = { kind, boss, r, color: c.color, avatar, initials: initials(c.name), down, groundShadow };
  // A moldura de chefe é sempre quadrada (também no NPC chefe): halo e seleção acompanham.
  const fxKind: FrameKind = boss ? "mob" : kind;
  const plateStyle: PlateStyle = boss ? "boss" : summon ? "pet" : kind;
  const barH = ref * 0.11;
  const hasBar = c.hp !== undefined && c.hpMax !== undefined;
  // A placa fica logo abaixo da barra de vida (ou do token, para quem não vê a vida).
  const plateY = hasBar ? r + ring * 0.8 + barH * (boss ? 1.4 : 1) + ref * 0.07 : r + ref * 0.1;
  // Placa com o nome: só no hover, selecionado ou arrastando (tokens lado a lado não se cobrem); o chefe, sempre.
  const focused = hover || selected || dragging;
  // Rótulo do hover: só o que não tem outro sinal (oculto). As condições têm os ícones; arrastando, o lugar é da
  // plaquinha do contador (`TokenTrail`).
  const label = hidden && !dragging ? `(${t("kind.hidden")})` : null;
  const labelSize = ref * 0.24;

  /** Área de clique: a forma do token. */
  const clip = (ctx: Konva.Context) => {
    ctx.beginPath();
    if (isNpc) {
      for (let i = 0; i < 6; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 3;
        ctx.lineTo(Math.cos(a) * hexR, Math.sin(a) * hexR);
      }
    } else if (isMob) {
      const k = r * 0.36;
      ctx.moveTo(-r + k, -r);
      ctx.arcTo(r, -r, r, r, k);
      ctx.arcTo(r, r, -r, r, k);
      ctx.arcTo(-r, r, -r, -r, k);
      ctx.arcTo(-r, -r, r, -r, k);
    } else {
      ctx.arc(0, 0, r, 0, Math.PI * 2);
    }
    ctx.closePath();
  };

  /**
   * Contorno de seleção/turno, afastado `gap` da borda. Calculado em vez de escalar a forma:
   * o retângulo escala a partir do canto, e o contorno dos mobs ficava deslocado.
   */
  const RingShape = (gap: number, extra: Konva.ShapeConfig) =>
    isNpc ? (
      // Distância até a ponta = distância até o lado ÷ cos 30°.
      <RegularPolygon sides={6} radius={hexR + gap / Math.cos(Math.PI / 6)} {...extra} />
    ) : isMob ? (
      <Rect x={-r - gap} y={-r - gap} width={size + gap * 2} height={size + gap * 2} cornerRadius={size * 0.18 + gap} {...extra} />
    ) : (
      <Circle radius={r + gap} {...extra} />
    );

  /** Onde o estado atual põe este token (pode ter mudado no meio do arraste). */
  const statePoint = () => {
    const state = useApp.getState().state;
    const pos = state && allCombatants(state).find((combatant) => combatant.id === c.id)?.pos;
    return pos ? centerOf(pos) : null;
  };
  // Como o arraste do grupo (B-86) mexe neste token quando ele é companheiro (e no líder, depois de largar).
  handle.current = {
    pick() {
      held.current = true;
      groupRef.current?.moveToTop();
      raise();
    },
    follow(dx, dy) {
      groupRef.current?.position({ x: center.x + dx, y: center.y + dy });
    },
    drop(cell) {
      held.current = false;
      lower();
      groupRef.current?.position(centerOf(cell));
    },
    home() {
      held.current = false;
      pose.current.slideTime = -1;
      lower();
      const at = statePoint();
      if (at) groupRef.current?.position(at);
      groupRef.current?.getLayer()?.batchDraw();
    },
    reconcile() {
      const node = groupRef.current;
      const at = statePoint();
      // Já deslizando: o estado novo chegou ao desenho antes da resposta.
      if (!node || !at || pose.current.slideTime >= 0) return;
      if (reduceFx) node.position(at);
      else slide(node.position(), at);
    },
  };

  /** Largou o grupo: todos encaixam na formação e uma ação só move os que ainda estão no mapa. */
  function dropGroup(from: GridPos, to: GridPos, companions: readonly string[], direct: boolean): boolean {
    const state = useApp.getState().state;
    const combatants = state ? allCombatants(state) : [];
    const leaderPos = combatants.find((combatant) => combatant.id === c.id)?.pos;
    const ids = idsOnMap(companions, combatants);
    const everyone = [c.id, ...companions];
    // O líder sumiu, ou foi largado onde estava: ninguém sai do lugar e nada é enviado.
    if (!leaderPos || sameCell(from, to)) {
      eachToken(everyone, (token) => token.home());
      endTokenDrag(c.id);
      return true;
    }
    // Ficou só o líder: segue o caminho de um token só.
    if (!ids.length) return false;
    const snapped = centerOf(to);
    const start = centerOf(leaderPos);
    const dx = snapped.x - start.x;
    const dy = snapped.y - start.y;
    const cells = formationCells(leaderPos, to, ids, combatants, grid.grid);
    groupRef.current?.position(snapped);
    eachToken(ids, (token, id) => {
      const cell = cells.get(id);
      if (cell) token.drop(cell);
    });
    // Quem segue fica nas casas novas até o estado chegar.
    useTokenDrag.setState({ id: c.id, dx, dy, followers: ids });
    void act("group:move", { leaderId: c.id, ids: [c.id, ...ids], pos: to, direct }).then((result) => {
      endTokenDrag(c.id);
      eachToken([c.id, ...ids], (token) => (result.ok ? token.reconcile() : token.home()));
    });
    return true;
  }

  function handleDragEnd(e: Konva.KonvaEventObject<DragEvent>) {
    const node = e.target;
    const companions = followers.current;
    followers.current = NO_FOLLOWERS;
    // O encaixe é abaixo, na hora.
    lower();
    const from = dragStart.current;
    dragStart.current = null;
    setDragging(false);
    const to = cornerAt(node.position());
    followHand(node.position());
    const walked = trail.current ? endTrail(trail.current, to, grid.grid) : [];
    trail.current = null;
    endTokenTrail(c.id);
    const ctrl = !!(e.evt?.ctrlKey || e.evt?.metaKey);
    if (companions.length && from && dropGroup(from, to, companions, ctrl)) return;
    // Ctrl ao soltar: vai direto para a casa, sem passar por nada nem somar (B-85). Caminho além do limite do servidor
    // também vai direto, em vez de ser recusado.
    const direct = ctrl || walked.length > LIMITS.movePath;
    const snapped = centerOf(to);
    node.position(snapped);
    /** De volta para onde o estado diz: outra pessoa pode tê-lo movido durante o arraste. */
    const goBack = () => node.position(statePoint() ?? snapped);
    if (sameCell(from, to)) {
      goBack();
      return endTokenDrag(c.id);
    }
    // Quem segue fica na casa nova (encaixada) até o estado chegar com ele no lugar.
    if (from) {
      const o = centerOf(from);
      useTokenDrag.setState({ id: c.id, dx: snapped.x - o.x, dy: snapped.y - o.y, followers: NO_FOLLOWERS });
    }
    void onMove(to, direct ? undefined : walked).then((ok) => {
      if (!ok) goBack();
      endTokenDrag(c.id);
    });
  }

  return (
    <Group
      ref={groupRef}
      name="token"
      x={center.x}
      y={center.y}
      draggable={draggable}
      opacity={hidden ? 0.45 : 1}
      onMouseEnter={(e) => {
        setHover(true);
        // O mapa desenha este token por último: o nome fica por cima dos vizinhos (E26).
        useApp.setState({ hoverId: c.id });
        const stage = e.target.getStage();
        if (stage) stage.container().style.cursor = draggable ? "grab" : "pointer";
      }}
      onMouseLeave={(e) => {
        setHover(false);
        if (useApp.getState().hoverId === c.id) useApp.setState({ hoverId: null });
        const stage = e.target.getStage();
        if (stage) stage.container().style.cursor = "";
      }}
      onClick={(e) => onSelect(e.evt)}
      onTap={(e) => onSelect(e.evt)}
      onDblClick={(e) => onOpen?.(e.evt)}
      onContextMenu={(e) => {
        e.evt.preventDefault();
        // O menu do mapa (chão, objetos) é do palco: o do token vale aqui.
        e.cancelBubble = true;
        if (onMenu) onMenu(e.evt.clientX, e.evt.clientY);
      }}
      onMouseDown={(e) => blockedHint && e.evt.button === 0 && explainDrag(blockedHint, e.evt.clientX, e.evt.clientY)}
      onTouchStart={(e) => {
        const touch = e.evt.touches[0];
        if (blockedHint && touch) explainDrag(blockedHint, touch.clientX, touch.clientY);
        if (!onMenu || !touch || e.evt.touches.length > 1) return cancelPress();
        const { clientX: x, clientY: y } = touch;
        press.current = {
          x,
          y,
          timer: window.setTimeout(() => {
            press.current = null;
            groupRef.current?.stopDrag();
            onMenu(x, y);
          }, 500),
        };
      }}
      onTouchMove={(e) => cancelPressIfMoved(e.evt.touches[0])}
      onTouchEnd={cancelPress}
      onDragStart={(e) => {
        dragStart.current = tokenPos;
        trail.current = startTrail(tokenPos, c.size, grid.grid);
        const { state, groupIds } = useApp.getState();
        followers.current = state ? dragFollowers(c.id, groupIds, allCombatants(state)) : NO_FOLLOWERS;
        eachToken(followers.current, (companion) => companion.pick());
        useTokenDrag.setState({ id: c.id, dx: 0, dy: 0, followers: followers.current });
        useTokenTrail.setState({ id: c.id, cells: trail.current.cells, direct: e.evt.ctrlKey || e.evt.metaKey });
        // Por último: quem está na mão fica por cima dos companheiros.
        e.target.moveToTop();
        setDragging(true);
        raise();
      }}
      onDragMove={(e) => {
        // Segundo dedo na tela (pinça, E23): é zoom, não arrastar o token. Volta para a casa de origem.
        const touches = (e.evt as unknown as TouchEvent).touches;
        // Arrastando, o Konva não manda mais o `touchmove` ao token: sem isto, o menu abria no meio de um arraste devagar.
        cancelPressIfMoved(touches?.[0]);
        if (touches && touches.length > 1 && dragStart.current) {
          e.target.position(centerOf(dragStart.current));
          e.target.stopDrag();
          return;
        }
        if (dragStart.current) {
          const p = e.target.position();
          followHand(p);
          // Só avisa quem desenha se mudou de casa ou de tecla. Em grupo, o fio é a linha reta que o servidor soma.
          const direct = e.evt.ctrlKey || e.evt.metaKey;
          const drawn = useTokenTrail.getState();
          const companions = followers.current;
          const cells = companions.length ? straightTrail(drawn.cells, dragStart.current, cornerAt(p), grid.grid) : (trail.current?.cells ?? []);
          if (drawn.cells !== cells || drawn.direct !== direct) useTokenTrail.setState({ cells, direct });
          const o = centerOf(dragStart.current);
          const dx = p.x - o.x;
          const dy = p.y - o.y;
          if (companions.length) eachToken(companions, (companion) => companion.follow(dx, dy));
          useTokenDrag.setState({ id: c.id, dx, dy, followers: companions });
          // Inclina de leve para o lado em que a mão vai (no máximo ~4,5°).
          const state = pose.current;
          if (state.dragging) {
            state.tiltTarget = Math.max(-0.08, Math.min(0.08, ((p.x - state.lastX) / r) * 0.18));
            state.lastX = p.x;
          }
        }
      }}
      onDragEnd={handleDragEnd}
    >
      {/* Hex (Passo 16): os hexes que a criatura grande ocupa, de leve, com o token escolhido ou sendo arrastado. */}
      {grid.grid && grid.grid !== "square" && span > 1 && (selected || grouped || dragging) && (
        <KShape
          listening={false}
          fill={`${c.color}26`}
          stroke={`${c.color}99`}
          strokeWidth={grid.cellPx * 0.025}
          sceneFunc={(kctx, shape) => {
            for (const cell of geometry.footprint(tokenPos, c.size)) {
              const corners = geometry.polygon(cell).map((corner) => toWorld(corner, grid));
              kctx.beginPath();
              kctx.moveTo(corners[0].x - center.x, corners[0].y - center.y);
              for (const corner of corners.slice(1)) kctx.lineTo(corner.x - center.x, corner.y - center.y);
              kctx.closePath();
              kctx.fillStrokeShape(shape);
            }
          }}
        />
      )}
      {active && <TokenFx kind={fxKind} boss={boss} r={r} active selected={false} over={false} />}

      {/* Voando (Passo 10): a sombra fica no chão, embaixo do token. */}
      {(c.elevation ?? 0) > 0 && <KShape listening={false} sceneFunc={(kctx) => drawGroundShadow(kctx._context, r, c.elevation!)} />}

      {/* Pego na mão (B-29): sombra macia embaixo, que vai junto no arraste; some quando assenta. */}
      {!reduceFx && (
        <KShape
          listening={false}
          sceneFunc={(kctx) => drawLiftShadow(kctx._context, r, pose.current.lift, `${kind}${boss ? " chefe" : ""}`, () => tokenOutline(kind, boss, r))}
        />
      )}

      <Group ref={body}>
        <KShape
          sceneFunc={(kctx) => {
            // Pixels de tela por unidade do mapa (zoom do mapa × densidade da tela): a imagem sai nítida.
            const ctx = kctx._context;
            drawArt(ctx, tokenArt(art, screenScale(ctx)));
          }}
          hitFunc={(kctx, shape) => {
            clip(kctx);
            kctx.fillStrokeShape(shape);
          }}
        />
      </Group>

      {(active || selected) && <TokenFx kind={fxKind} boss={boss} r={r} active={!!active} selected={selected} over />}
      {grouped && <KShape listening={false} sceneFunc={(kctx) => drawArt(kctx._context, groupRingArt(fxKind, boss, r, screenScale(kctx._context)))} />}

      {/* Dentro de efeito com dano (B-59): anel e selo; outro efeito remonta e pulsa de novo. */}
      {hazard && (
        <HazardMark
          key={hazard.id}
          kind={fxKind}
          boss={boss}
          r={r}
          badgeR={badgeR}
          preset={hazard.preset}
          color={hazard.color}
          turnKey={active ? turnKey : undefined}
        />
      )}

      {/* Direção e altura (Passo 10): setinha na borda e plaquinha em cima. */}
      {c.facing !== undefined && (
        <KShape listening={false} sceneFunc={(kctx) => drawFacing(kctx._context, edgeAt(fxKind, boss ? r * 1.1 : r, c.facing!), ref, c.facing!, c.color)} />
      )}
      {!!c.elevation && <KShape listening={false} sceneFunc={(kctx) => drawHeightPill(kctx._context, boss ? r * 1.12 : r, ref, c.elevation!)} />}

      {hidden && RingShape(ring * 0.9, { stroke: "#ece4d4", strokeWidth: ring * 0.6, dash: [ring * 1.5, ring * 1.5], listening: false })}

      {hasBar && c.hp !== undefined && c.hpMax !== undefined && (
        <TokenHpBar hp={c.hp} max={c.hpMax} temp={c.tempHp ?? 0} boss={boss} y={r + ring * 0.8} w={size * 0.9} h={barH} />
      )}

      {c.conditions.length > 0 && (
        // Condições em medalhões com ícone, em arco pelo lado direito, de cima para baixo (o canto de baixo é da
        // tocha). Passou do que cabe: o último vira "+N". Nomes e rodadas aparecem no rótulo (hover/seleção).
        <KShape
          listening={false}
          sceneFunc={(kctx) => {
            const ctx = kctx._context;
            const mr = badgeR * 0.95;
            const arc = (boss ? r * 1.1 : r) + mr * 0.15;
            const step = (2 * mr * 1.08) / arc;
            const slots = c.torch ? 3 : 4;
            const list = c.conditions;
            const shown = list.length > slots ? slots - 1 : list.length;
            for (let i = 0; i < Math.min(list.length, slots); i++) {
              const a = (-80 * Math.PI) / 180 + i * step;
              const x = Math.cos(a) * arc;
              const y = Math.sin(a) * arc;
              if (i < shown) drawConditionMedal(ctx, x, y, mr, list[i].name);
              else drawConditionMedal(ctx, x, y, mr, null, `+${list.length - shown}`);
            }
          }}
        />
      )}

      {c.animal && (
        // Selo de animal no canto oposto ao das condições (embaixo, se o de cima for do número do mob).
        <Group x={-r * 0.78} y={plateNumber !== undefined ? r * 0.78 : -r * 0.78} listening={false}>
          <Circle radius={badgeR} fill="#141218" stroke="#d8b47a" strokeWidth={ref * 0.03} />
          <Path
            data={PAW}
            x={-badgeR * 0.75}
            y={-badgeR * 0.75}
            scaleX={(badgeR * 1.5) / 24}
            scaleY={(badgeR * 1.5) / 24}
            stroke="#ece4d4"
            strokeWidth={2}
            lineCap="round"
            lineJoin="round"
          />
        </Group>
      )}

      {c.torch && (
        <Group x={r * 0.78} y={r * 0.78} listening={false}>
          <TorchBadge id={c.id} radius={badgeR * 1.2} />
        </Group>
      )}

      {summon && (
        <Group x={-r * 0.78} y={r * 0.78} listening={false}>
          <Circle radius={badgeR} fill="#141218" stroke="#d8b47a" strokeWidth={ref * 0.03} />
          <Path
            data={WAND}
            x={-badgeR * 0.75}
            y={-badgeR * 0.75}
            scaleX={(badgeR * 1.5) / 24}
            scaleY={(badgeR * 1.5) / 24}
            stroke="#ece4d4"
            strokeWidth={2}
            lineCap="round"
            lineJoin="round"
          />
        </Group>
      )}

      {plateNumber !== undefined && (
        // Mob repetido: escudinho com o número dentro do token, no canto de cima à esquerda (o da direita é das condições).
        <KShape
          x={-r * 0.78}
          y={-r * 0.78}
          listening={false}
          sceneFunc={(kctx) => {
            const u = (badgeR * 11) / 7.5;
            kctx._context.translate(0, -(u / 11) * 8.5);
            drawNumberShield(kctx._context, plateNumber, 0, u);
          }}
        />
      )}

      {(focused || boss) && <KShape listening={false} sceneFunc={(kctx) => void drawNamePlate(kctx._context, c.name, plateStyle, plateY, ref * 0.26)} />}

      {fxConditions.length > 0 && !reduceFx && <ConditionFx names={fxConditions} r={r} seed={c.id} />}
      {active && !reduceFx && <TurnWave key={turnKey} kind={fxKind} boss={boss} r={r} />}
      {hits?.map((h) => (
        <FloatNumber key={h.key} id={c.id} hit={h} kind={fxKind} boss={boss} r={r} body={body} reduce={reduceFx} />
      ))}

      {(hover || selected) && label && (
        <Group y={-(boss ? r * 1.3 : r) - ring * 2 - labelSize * 1.2} listening={false}>
          <Text
            text={label}
            lineHeight={1.2}
            fontSize={labelSize}
            fill="#ffffff"
            stroke="#000000"
            strokeWidth={ref * 0.05}
            fillAfterStrokeEnabled
            align="center"
            width={Math.max(size, ref * 4)}
            x={-Math.max(size, ref * 4) / 2}
          />
        </Group>
      )}
    </Group>
  );
}
