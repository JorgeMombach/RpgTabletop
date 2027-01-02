import { Badge, Button, CloseButton, Group, Paper, Portal, Progress, Stack, Text, UnstyledButton } from "@mantine/core";
import { IconCheck, IconChevronRight } from "@tabler/icons-react";
import { Fragment, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { useGmMode } from "../components/gmMode";
import { useQuestionOpen } from "../confirm";
import { useGameMenu } from "../gameMenu";
import { showRightTabOf } from "../components/rightTab";
import { useMobileLayout } from "../layout";
import { useShallow } from "zustand/react/shallow";
import { useT } from "../i18n";
import { usePalette } from "../palette/CommandPalette";
import { useApp } from "../store";
import { currentStep, dismissOffer, finishTrail, nextStep, resumeTrail, startTrail, stepDone, trailsFor, useTour } from "./runTrail";
import type { TourTarget } from "./trailList";

/*
 * Tela do tutorial guiado (B-34, docs/design/tutoriais.md): o destaque (recorte escuro em volta do lugar, escolha do
 * dono na página de teste), a caixa do passo ao lado dele, o botão do topo com a janela das trilhas e o aviso da
 * primeira vez. O recorte não bloqueia cliques; menus, janelas e avisos do app ficam acima dele (styles.css).
 */

const BOX_WIDTH = 300;
const GAP = 14;
/** Folga do recorte em volta do lugar. */
const PAD = 6;

function targetElement(target: TourTarget): HTMLElement | null {
  if (!target) return null;
  const selector = target.startsWith("panel:") ? `[data-panel="${target.slice(6)}"]` : `[data-tour="${target}"]`;
  return [...document.querySelectorAll<HTMLElement>(selector)].find((element) => element.getClientRects().length > 0) ?? null;
}

/** Texto do passo com **negrito**. */
function richText(text: string): ReactNode {
  return text.split("**").map((part, index) => (index % 2 ? <b key={index}>{part}</b> : <Fragment key={index}>{part}</Fragment>));
}

interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
}

/**
 * Pedaço visível do elemento: cortado pela tela e por quem rola em volta (a coluna). Um painel comprido, como o
 * Bestiário com o catálogo, passa muito da tela.
 */
function visibleRect(element: HTMLElement): Rect | null {
  const box = element.getBoundingClientRect();
  let left = Math.max(box.left, 0);
  let top = Math.max(box.top, 0);
  let right = Math.min(box.right, window.innerWidth);
  let bottom = Math.min(box.bottom, window.innerHeight);
  for (let parent = element.parentElement; parent; parent = parent.parentElement) {
    const { overflowX, overflowY } = getComputedStyle(parent);
    if (!/(auto|scroll|hidden)/.test(`${overflowX} ${overflowY}`)) continue;
    const clip = parent.getBoundingClientRect();
    left = Math.max(left, clip.left);
    top = Math.max(top, clip.top);
    right = Math.min(right, clip.right);
    bottom = Math.min(bottom, clip.bottom);
  }
  return right > left && bottom > top ? { left, top, width: right - left, height: bottom - top } : null;
}

const sameRect = (a: Rect | null, b: Rect | null) =>
  a === b || (!!a && !!b && a.left === b.left && a.top === b.top && a.width === b.width && a.height === b.height);

/**
 * Onde a caixa se encosta. Ferramenta da barra de construir: na barra inteira (ícones e a placa de opções), para a
 * caixa não cobrir as opções que o passo pede (a *Porta* de *Paredes*). No menu do jogo, na janela inteira, para não
 * cobrir os outros botões. O recorte continua só no lugar.
 */
function anchorRect(target: TourTarget, hole: Rect | null): Rect | null {
  const around = target?.startsWith("build-") ? ".build-rail, .build-options" : target?.startsWith("session-") ? ".game-menu" : null;
  if (!hole || !around) return hole;
  const parts = [...document.querySelectorAll<HTMLElement>(around)].map(visibleRect).filter((part): part is Rect => part !== null);
  if (parts.length === 0) return hole;
  const left = Math.min(hole.left, ...parts.map((part) => part.left));
  const top = Math.min(hole.top, ...parts.map((part) => part.top));
  const right = Math.max(hole.left + hole.width, ...parts.map((part) => part.left + part.width));
  const bottom = Math.max(hole.top + hole.height, ...parts.map((part) => part.top + part.height));
  return { left, top, width: right - left, height: bottom - top };
}

/**
 * Mede o lugar destacado (`hole`) e onde a caixa se encosta (`anchor`) enquanto a trilha está aberta: eles andam quando
 * um painel abre, a coluna muda ou a tela rola.
 */
function useTargetRect(target: TourTarget | undefined, fallback?: TourTarget): { hole: Rect | null; anchor: Rect | null } {
  const [rect, setRect] = useState<{ hole: Rect | null; anchor: Rect | null }>({ hole: null, anchor: null });
  useEffect(() => {
    if (target === undefined) return;
    const measure = () => {
      // Lugar fora da tela (o celular trocou de aba sozinho): vale a reserva.
      const primary = targetElement(target);
      const shown = primary || fallback === undefined ? target : fallback;
      const element = primary ?? (fallback === undefined ? null : targetElement(fallback));
      const hole = element ? visibleRect(element) : null;
      const anchor = anchorRect(shown, hole);
      setRect((prev) => (sameRect(prev.hole, hole) && sameRect(prev.anchor, anchor) ? prev : { hole, anchor }));
    };
    measure();
    // Só durante o tutorial, e leve: uma medida a cada 200 ms.
    const timer = window.setInterval(measure, 200);
    window.addEventListener("resize", measure);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("resize", measure);
    };
  }, [target, fallback]);
  return target === undefined ? { hole: null, anchor: null } : rect;
}

/**
 * Onde a caixa fica: à direita, à esquerda, embaixo ou em cima do lugar (o primeiro que couber). Lugar grande demais
 * (o mapa): dentro dele, no canto de baixo à direita. Sem lugar: no meio. A caixa e a seta miram no meio de `focus`
 * (o lugar destacado), mesmo quando ela se encosta num retângulo maior (a barra de construir).
 */
function boxPlace(
  rect: Rect | null,
  height: number,
  focus: Rect | null = rect,
): { left: number; top: number; arrow?: { side: "left" | "right" | "top" | "bottom"; at: number } } {
  const width = window.innerWidth;
  const screenHeight = window.innerHeight;
  if (!rect) return { left: width / 2 - BOX_WIDTH / 2, top: screenHeight * 0.4 - height / 2 };
  const clampTop = (top: number) => Math.max(8, Math.min(screenHeight - height - 8, top));
  const clampLeft = (left: number) => Math.max(8, Math.min(width - BOX_WIDTH - 8, left));
  const aim = focus ?? rect;
  const midY = aim.top + aim.height / 2;
  const midX = aim.left + aim.width / 2;
  const right = rect.left + rect.width;
  const bottom = rect.top + rect.height;
  if (right + GAP + BOX_WIDTH < width - 8) {
    const top = clampTop(midY - height / 2);
    return { left: right + GAP, top, arrow: { side: "left", at: Math.max(14, Math.min(height - 20, midY - top - 6)) } };
  }
  if (rect.left - GAP - BOX_WIDTH > 8) {
    const top = clampTop(midY - height / 2);
    return { left: rect.left - GAP - BOX_WIDTH, top, arrow: { side: "right", at: Math.max(14, Math.min(height - 20, midY - top - 6)) } };
  }
  if (bottom + GAP + height < screenHeight) {
    const left = clampLeft(midX - BOX_WIDTH / 2);
    return { left, top: bottom + GAP, arrow: { side: "top", at: Math.max(14, Math.min(BOX_WIDTH - 20, midX - left - 6)) } };
  }
  if (rect.top - GAP - height > 8) {
    const left = clampLeft(midX - BOX_WIDTH / 2);
    return { left, top: rect.top - GAP - height, arrow: { side: "bottom", at: Math.max(14, Math.min(BOX_WIDTH - 20, midX - left - 6)) } };
  }
  return { left: clampLeft(right - BOX_WIDTH - 16), top: clampTop(bottom - height - 16) };
}

/** Destaque e caixa do passo aberto. Montado uma vez no `Shell`; sem trilha aberta, não desenha nada. */
export function TourLayer() {
  const t = useT();
  const trailId = useTour((tour) => tour.trailId);
  const stepIndex = useTour((tour) => tour.step);
  const state = useApp((app) => app.state);
  const tool = useApp((app) => app.tool);
  const mode = useGmMode();
  const search = usePalette(useShallow((palette) => ({ open: palette.open, query: palette.query })));
  const signals = useTour((tour) => tour.signals);
  const scene = useTour((tour) => tour.scene);
  const mark = useTour((tour) => tour.mark);
  // O store muda o tempo todo durante o jogo: só conta os pedaços com uma trilha aberta.
  const terrainChunks = useApp((app) => (trailId ? Object.keys(app.terrain).length : 0));
  // O menu do jogo cobre a tela: o destaque sobe junto, menos com uma pergunta por cima dele.
  const menuOpen = useGameMenu((menu) => menu.open);
  const questionOpen = useQuestionOpen();
  const overMenu = menuOpen && !questionOpen ? " over-menu" : "";
  const mobile = useMobileLayout(state?.self.role === "gm");
  const current = trailId ? currentStep() : null;
  // No celular, o passo pode apontar para outro lugar (com o normal de reserva) e falar de toque em vez de mouse.
  const mobileTarget = mobile ? current?.step.mobileTarget : undefined;
  // Painel da coluna da direita: abre a aba onde ele mora.
  const panel = current?.step.target?.startsWith("panel:") ? current.step.target.slice(6) : null;
  useEffect(() => {
    if (panel) showRightTabOf(panel);
  }, [panel]);
  const { hole: rect, anchor } = useTargetRect(
    mobileTarget === undefined ? current?.step.target : mobileTarget,
    mobileTarget === undefined ? undefined : current?.step.target,
  );
  const boxRef = useRef<HTMLDivElement>(null);
  const [boxHeight, setBoxHeight] = useState(160);

  // Página recarregada no meio de uma trilha com cena de exemplo: continua de onde parou (B-84).
  const joined = state !== null;
  useEffect(() => {
    if (joined) resumeTrail();
  }, [joined]);

  // Passo com condição: avança sozinho quando ela vira verdadeira.
  const waitMet = !!current && !!state && stepDone(current.step, { state, tool, mode, search, terrainChunks, signals, scene, mark });
  useEffect(() => {
    if (waitMet) nextStep();
  }, [waitMet, trailId, stepIndex]);

  useLayoutEffect(() => {
    const height = boxRef.current?.offsetHeight;
    if (height && height !== boxHeight) setBoxHeight(height);
  });

  if (!current) return null;
  const { trail, step, index } = current;
  const total = trail.steps.length;
  const place = boxPlace(anchor, boxHeight, rect);
  const last = index + 1 === total;

  return (
    <Portal>
      {rect ? (
        <div
          className={`tour-hole${step.light ? " light" : ""}${overMenu}`}
          style={{ left: rect.left - PAD, top: rect.top - PAD, width: rect.width + PAD * 2, height: rect.height + PAD * 2 }}
        />
      ) : (
        !step.light && <div className={`tour-dim${overMenu}`} />
      )}
      <Paper
        ref={boxRef}
        className="tour-box plaque"
        p="sm"
        shadow="lg"
        style={{ left: place.left, top: place.top, width: BOX_WIDTH }}
        role="dialog"
        aria-label={t(trail.name)}
      >
        {place.arrow && (
          <span
            className={`tour-arrow ${place.arrow.side}`}
            style={place.arrow.side === "left" || place.arrow.side === "right" ? { top: place.arrow.at } : { left: place.arrow.at }}
          />
        )}
        <Group gap={6} wrap="nowrap">
          <Text className="heading-caps" c="bronze.4" truncate style={{ flex: 1 }}>
            {t(trail.name)}
          </Text>
          <Text size="xs" c="dimmed">
            {t("tour.stepOf", { n: index + 1, total })}
          </Text>
          <CloseButton size="sm" aria-label={t("tour.exit")} title={t("tour.exit")} onClick={() => void finishTrail(false)} />
        </Group>
        <Progress value={((index + 1) / total) * 100} size={3} color="bronze" mt={4} />
        <Text size="sm" mt={8} mb={10} lh={1.4}>
          {richText(t(mobile && step.mobileText ? step.mobileText : step.text))}
        </Text>
        <Group gap={6} wrap="nowrap">
          {step.wait ? (
            <>
              <Text size="xs" c="dimmed" className="tour-wait" style={{ flex: 1 }}>
                {t("tour.waiting")}
              </Text>
              <Button size="compact-xs" variant="subtle" color="gray" onClick={nextStep}>
                {t("tour.skip")}
              </Button>
            </>
          ) : (
            <>
              <span style={{ flex: 1 }} />
              <Button size="compact-sm" onClick={nextStep}>
                {t(last ? "tour.finish" : "tour.ok")}
              </Button>
            </>
          )}
        </Group>
      </Paper>
    </Portal>
  );
}

/** A tela *Tutoriais*, no menu do jogo: as trilhas do papel. */
export function TourTrails({ gm }: { gm: boolean }) {
  const t = useT();
  const done = useTour((tour) => tour.done);
  const busy = useTour((tour) => tour.busy);
  const inCombat = useApp((app) => !!app.state?.battle.combat.active);
  const trails = trailsFor(gm ? "gm" : "player");
  return (
    <>
      <Text size="sm" c="dimmed" mb="sm">
        {t("tour.intro")}
      </Text>
      <Stack gap={4}>
        {trails.map((trail, index) => {
          const blocked = !!trail.scene && inCombat;
          const finished = done.includes(trail.id);
          return (
            <UnstyledButton key={trail.id} className="tour-trail" disabled={blocked || busy} onClick={() => void startTrail(trail.id)}>
              <span className="setup-num" aria-hidden>
                {finished ? <IconCheck size={15} stroke={3} /> : index + 1}
              </span>
              <span style={{ flex: 1, minWidth: 0 }}>
                <Text size="sm" fw={700}>
                  {t(trail.name)}
                </Text>
                <Text size="xs" c="dimmed">
                  {blocked ? t("tour.inCombat") : `${t("tour.minutes", { n: trail.minutes })}${trail.scene ? ` · ${t("tour.sceneHint")}` : ""}`}
                </Text>
              </span>
              {finished ? (
                <Badge color="copper" variant="light" size="sm">
                  {t("tour.doneBadge")}
                </Badge>
              ) : (
                <IconChevronRight size={14} aria-hidden />
              )}
            </UnstyledButton>
          );
        })}
      </Stack>
    </>
  );
}

/** Aviso da primeira vez, no canto do mapa: oferece a primeira trilha do papel uma vez só (neste navegador). */
export function TourOffer({ gm }: { gm: boolean }) {
  const t = useT();
  const role = gm ? "gm" : "player";
  const offered = useTour((tour) => tour.offered.includes(role) || tour.trailId !== null);
  const first = trailsFor(role)[0];
  if (offered || !first) return null;
  return (
    <Paper className="tour-offer plaque" p="sm" shadow="md">
      <Text ff="heading" fw={700} size="sm" c="bronze.4" mb={4}>
        {t("tour.offerTitle")}
      </Text>
      <Text size="sm" mb="sm">
        {t("tour.offerText", { n: first.minutes })}
      </Text>
      <Group justify="flex-end" gap="xs">
        <Button size="compact-sm" variant="subtle" color="gray" onClick={() => dismissOffer(role)}>
          {t("tour.offerLater")}
        </Button>
        <Button size="compact-sm" onClick={() => void startTrail(first.id)}>
          {t("tour.offerStart")}
        </Button>
      </Group>
    </Paper>
  );
}
