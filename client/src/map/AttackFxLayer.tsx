import { useEffect, useRef } from "react";
import Konva from "konva";
import { Shape as KShape } from "react-konva";
import { naturalD20, type AttackOutcome, type CombatantView, type LogEntry, type MapConfig } from "@rpg/shared";
import { clearAim } from "../aim";
import { useApp } from "../store";
import {
  areaAttack,
  attack,
  damage,
  draw,
  drawAreaMark,
  drawReticle,
  outcome,
  poseOf,
  posedIds,
  reduced,
  step,
  type FxArea,
  type FxBody,
  type Particle,
} from "./attackFx";
import { effectFxArea } from "./effectFxArea";
import { tokenBody } from "./fxBody";
import { poseBody } from "./poseBodies";

/** Diferença entre os alvos de um mesmo ataque (s): mísseis mágicos e quem ataca duas vezes saem um atrás do outro. */
const STAGGER = 0.12;
/** Numa área, os impactos nos tokens cabem todos neste tempo (s), com 2 ou com 30 alvos: o clarão pega todos juntos. */
const AREA_SPREAD = 0.3;
/** Espaço entre os impactos de quem está na área (s). */
const areaGap = (count: number) => Math.min(STAGGER * 0.5, AREA_SPREAD / Math.max(1, count));
/** Área com mais alvos que isto: cada token só acende. O estouro do elemento já vem do clarão da
 * área, e 30 tokens tremendo juntos redesenhavam a camada deles a cada quadro (p95 de 17 para 33 ms).  */
const AREA_FULL = 8;
/** Só a mira na tela (sem efeito tocando): ela gira devagar, então ~30 quadros por segundo bastam. */
const RETICLE_FRAME_MS = 33;

/**
 * Efeitos de ataque de um token no outro (B-30, docs/design/ataques.md), acima dos tokens e da luz: o que brilha
 * continua brilhando à noite. Toca quando chega uma linha de ataque ou dano com alvo (depois de os dados 3D pararem)
 * e quando alguém marca acertou ou errou. Linhas que já estavam no log ao abrir a mesa não tocam. Também desenha a
 * mira, só nesta tela. Anima só enquanto há efeito ou mira; o resto do tempo, nada roda.
 */
export function AttackFxLayer({ tokens, grid }: { tokens: CombatantView[]; grid: MapConfig }) {
  const ref = useRef<Konva.Shape>(null);
  const particles = useRef<Particle[]>([]);
  const anim = useRef<Konva.Animation | null>(null);
  const reticleTime = useRef(0);
  /** Resultado de cada linha já vista (para tocar acertou/errou quando muda); `null` = ainda não viu o log. */
  const seen = useRef<Map<string, AttackOutcome | undefined> | null>(null);
  /**
   * Linhas novas esperando os dados 3D pararem: o DiceOverlay marca a rolagem em `rolling` depois de o log chegar,
   * então cada uma espera aparecer lá (`true` = já apareceu) e sair.
   */
  const waiting = useRef(new Map<string, boolean>());
  const log = useApp((s) => s.state?.log);
  const rolling = useApp((s) => s.rolling);
  const reduceFx = useApp((s) => s.reduceFx);
  const diceAnim = useApp((s) => s.diceAnim);
  const aimIds = useApp((s) => s.aimIds);
  const aimEffectId = useApp((s) => s.aimEffectId);
  const effects = useApp((s) => s.state?.battle.effects);
  const turn = useApp((s) => s.state?.battle.combat.turn);
  // Área na mira (ataque em área), já na forma do clarão; some se a área sair do mapa ou for desligada.
  const aimEffect = aimEffectId ? effects?.find((effect) => effect.id === aimEffectId && effect.active) : undefined;
  const aimArea = aimEffect ? effectFxArea(aimEffect, grid) : null;
  // O que a animação lê fora do React.
  const live = useRef({ tokens, grid, aimIds, aimArea, reduceFx, effects });
  live.current = { tokens, grid, aimIds, aimArea, reduceFx, effects };

  /** Liga a animação (se não está rodando); ela para sozinha quando não sobra efeito, pose nem mira. */
  function run() {
    const layer = ref.current?.getLayer();
    if (anim.current || !layer) return;
    let last = performance.now();
    let lastDraw = 0;
    let posed = new Set<string>();
    const running = new Konva.Animation(() => {
      const now = performance.now();
      const list = particles.current;
      step(list, Math.min(0.05, (now - last) / 1000));
      last = now;
      // Quem avança, treme ou desvia: o corpo do token, na camada dele. Quem acabou volta para o lugar.
      const nowPosed = posedIds(list);
      for (const id of new Set([...posed, ...nowPosed])) {
        const body = poseBody(id);
        if (!body) continue;
        body.position(nowPosed.has(id) ? poseOf(list, id) : { x: 0, y: 0 });
        body.getLayer()?.batchDraw();
      }
      posed = nowPosed;
      const { aimIds: targets, aimArea: area, reduceFx: still } = live.current;
      const spinning = (targets.length > 0 || area !== null) && !still;
      if (list.length === 0 && posed.size === 0 && !spinning) {
        running.stop();
        anim.current = null;
        return true;
      }
      if (list.length === 0 && now - lastDraw < RETICLE_FRAME_MS) return false;
      lastDraw = now;
      if (spinning) reticleTime.current = now / 1000;
      return true;
    }, layer);
    anim.current = running;
    running.start();
  }

  useEffect(
    () => () => {
      anim.current?.stop();
      anim.current = null;
    },
    [],
  );

  // A mira gira enquanto há alvo; ao mudar a lista, redesenha.
  const aimKey = aimArea ? `${aimArea.kind}:${aimArea.x}:${aimArea.y}` : "";
  useEffect(() => {
    if ((aimIds.length > 0 || aimKey) && !reduceFx) run();
    else ref.current?.getLayer()?.batchDraw();
  }, [aimIds, aimKey, reduceFx]);

  // A mira limpa sozinha quando o turno passa.
  const lastTurn = useRef(turn);
  useEffect(() => {
    if (turn === lastTurn.current) return;
    lastTurn.current = turn;
    if (useApp.getState().aimIds.length > 0) clearAim();
  }, [turn]);

  useEffect(() => {
    if (!log) return;
    if (seen.current === null) {
      seen.current = new Map(log.map((entry) => [entry.id, entry.outcome]));
      return;
    }
    const known = seen.current;
    const fresh = log.filter((entry) => !known.has(entry.id));
    for (const entry of fresh) {
      known.set(entry.id, entry.outcome);
      // Sem dados 3D (desligados, aba escondida, rolagem às cegas), toca já.
      const dice = diceAnim && !document.hidden && !!entry.roll && entry.roll.terms.length > 0;
      if (entry.fx) waiting.current.set(entry.id, !dice);
    }
    for (const [id, sawRolling] of waiting.current) if (!sawRolling && rolling.includes(id)) waiting.current.set(id, true);
    // Dano novo no mesmo alvo marca acertou sozinho no servidor: o impacto do dano já mostra, sem repetir o acerto.
    const autoHit = new Set(fresh.filter((entry) => entry.kind === "damage" && entry.byId).map((entry) => entry.byId));
    let played = false;
    for (const entry of log) {
      if (waiting.current.get(entry.id) === true && !rolling.includes(entry.id)) {
        waiting.current.delete(entry.id);
        played = play(entry) || played;
        continue;
      }
      const before = known.get(entry.id);
      if (before === entry.outcome) continue;
      known.set(entry.id, entry.outcome);
      if (entry.outcome && !(entry.byId && autoHit.has(entry.byId)) && !waiting.current.has(entry.id)) played = playOutcome(entry, entry.outcome) || played;
    }
    // Linhas que saíram do log (ele guarda só as últimas) não ficam na memória.
    if (known.size > log.length * 2) {
      const ids = new Set(log.map((entry) => entry.id));
      for (const id of known.keys()) if (!ids.has(id)) known.delete(id);
      for (const id of waiting.current.keys()) if (!ids.has(id)) waiting.current.delete(id);
    }
    if (played) run();
  }, [log, rolling, diceAnim]);

  /** Forma do clarão da área atacada (ataque em área), se ela ainda está no mapa. */
  function areaOf(id: string | undefined): FxArea | null {
    if (!id) return null;
    const effect = live.current.effects?.find((candidate) => candidate.id === id);
    return effect ? effectFxArea(effect, live.current.grid) : null;
  }

  function bodyOf(id: string | undefined): FxBody | null {
    if (!id) return null;
    const c = live.current.tokens.find((token) => token.id === id);
    return c ? tokenBody(c, live.current.grid) : null;
  }

  /** Ataque, dano ou cura chegando. Devolve se algo foi posto para tocar. */
  function play(entry: LogEntry): boolean {
    const fx = entry.fx;
    if (!fx) return false;
    const list = particles.current;
    const from = bodyOf(entry.byId);
    const targets = (entry.targetIds ?? []).map(bodyOf).filter((body): body is FxBody => body !== null);
    const area = areaOf(entry.targetEffectId);
    if (area) return playArea(entry, area, from, targets);
    if (!from && targets.length === 0) return false;
    if (live.current.reduceFx) {
      // Cura em si mesmo (B-67): só o anel no token, sem a linha.
      (entry.targetIds ?? []).forEach((id) => {
        const to = bodyOf(id);
        if (to) reduced(list, { element: fx.element, from: entry.kind === "heal" && id === entry.byId ? null : from, to });
      });
      return targets.length > 0;
    }
    if (entry.kind === "attack") {
      const crit = !!entry.roll && naturalD20(entry.roll.terms) === 20;
      if (targets.length === 0 && from) attack(list, { form: fx.form, element: fx.element, from, to: from, see: { from: true, to: false } });
      targets.forEach((to, index) =>
        attack(list, { form: fx.form, element: fx.element, from: from ?? to, to, crit, delay: index * STAGGER, see: { from: from !== null, to: true } }),
      );
      return true;
    }
    if (entry.kind === "damage") {
      // Área só marcada (B-97) lista até 30: o mesmo ritmo e o impacto leve da área fixada.
      const brief = targets.length > AREA_FULL;
      const gap = brief ? areaGap(targets.length) : STAGGER;
      targets.forEach((to, index) => damage(list, { element: fx.element, from, to, crit: entry.crit === true, delay: index * gap, brief }));
      return targets.length > 0;
    }
    if (entry.kind === "heal") return playHeal(entry, from);
    return false;
  }

  /**
   * Cura rolada (B-67): a bola de cura vai de quem cura até cada alvo e solta as estrelinhas nele; em si mesmo (poção
   * bebida), ou sem ver quem cura, só as estrelinhas no alvo. A vida só sobe pelo *Aplicar* (o brilho vem com o "+N").
   */
  function playHeal(entry: LogEntry, from: FxBody | null): boolean {
    const fx = entry.fx;
    if (!fx) return false;
    const list = particles.current;
    let any = false;
    (entry.targetIds ?? []).forEach((id, index) => {
      const to = bodyOf(id);
      if (!to) return;
      any = true;
      const delay = index * STAGGER;
      if (!from || id === entry.byId) {
        damage(list, { element: fx.element, from: null, to, delay });
        return;
      }
      const arrive = attack(list, { form: fx.form, element: fx.element, from, to, delay, see: { from: true, to: true } });
      damage(list, { element: fx.element, from, to, delay: delay + arrive });
    });
    return any;
  }

  /**
   * Ataque em área (ataque ou dano com uma área na mira): do conjurador até a área e o clarão na forma dela; no dano, os
   * tokens na mira ainda levam o impacto do elemento quando o clarão chega. Sem ver o conjurador (névoa), a área estoura
   * sozinha, sem a viagem.
   */
  function playArea(entry: LogEntry, area: FxArea, from: FxBody | null, targets: FxBody[]): boolean {
    const fx = entry.fx;
    if (!fx) return false;
    const list = particles.current;
    const cell = live.current.grid.cellPx;
    if (live.current.reduceFx) {
      reduced(list, { element: fx.element, from, area });
      return true;
    }
    const origin = from ?? { x: area.x, y: area.y, r: cell * 0.4 };
    const start = areaAttack(list, { element: fx.element, from: origin, area, cell });
    const brief = targets.length > AREA_FULL;
    const gap = areaGap(targets.length);
    if (entry.kind === "damage")
      targets.forEach((to, index) => damage(list, { element: fx.element, from: null, to, crit: entry.crit === true, delay: start + 0.1 + index * gap, brief }));
    return true;
  }

  /** Acertou ou errou marcado no log. */
  function playOutcome(entry: LogEntry, result: AttackOutcome): boolean {
    if (!entry.fx || live.current.reduceFx) return false;
    const from = bodyOf(entry.byId);
    const targets = (entry.targetIds ?? []).map(bodyOf).filter((body): body is FxBody => body !== null);
    const element = entry.fx.element;
    targets.forEach((to, index) => outcome(particles.current, { element, from, to, hit: result === "hit", delay: index * STAGGER }));
    return targets.length > 0;
  }

  return (
    <KShape
      ref={ref}
      listening={false}
      sceneFunc={(kctx) => {
        const ctx = kctx._context;
        draw(ctx, particles.current);
        const { aimIds: targets, aimArea: area, tokens: present, grid: mapGrid } = live.current;
        if (area) drawAreaMark(ctx, area, mapGrid.cellPx * 0.45, reticleTime.current);
        for (const id of targets) {
          const c = present.find((token) => token.id === id);
          const body = c ? tokenBody(c, mapGrid) : null;
          if (body) drawReticle(ctx, body.x, body.y, body.r, reticleTime.current);
        }
      }}
    />
  );
}
