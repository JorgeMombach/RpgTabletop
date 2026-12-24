import type { PhotoRequest } from "@rpg/shared";
import Konva from "konva";
import { useEffect, useState } from "react";
import { loadImage } from "../images";
import { BattleMap } from "../map/BattleMap";
import { useGroundOutputs } from "../map/ground/groundOutputs";
import { photographStage } from "../map/stagePhoto";
import { useApp } from "../store";
import { keepDrawing } from "./keepDrawing";
import { IS_PHOTO_WINDOW, type PhotoWindowMessage, type PhotoWindowOrder } from "./photoMode";

/** Lado maior da foto, em pixels: os programas de IA reduzem o que passa muito disto. */
const PHOTO_SIDE = 1400;
const PHOTO_QUALITY = 0.86;
/**
 * O mapa conta como pronto depois deste tempo sem desenhar nada novo: maior que a espera da água pelo relevo
 * (`RELIEF_SETTLE_MS` mais `SETTLE_MS`, em `GroundLayer.tsx`), a mais longa que não dá para perguntar.
 */
const QUIET_MS = 900;

if (IS_PHOTO_WINDOW) keepDrawing();

const nextFrame = () => new Promise((resolve) => window.requestAnimationFrame(resolve));

/** A tela que mostra a área inteira com o lado maior em `PHOTO_SIDE` pixels de verdade. */
function screenFor({ cols, rows }: PhotoRequest["area"]) {
  const perCell = PHOTO_SIDE / Math.max(cols, rows) / (window.devicePixelRatio || 1);
  return { width: Math.round(cols * perCell), height: Math.round(rows * perCell) };
}

/** Espera o desenho acabar; `false` = este aparelho não desenha o mapa na placa de vídeo. */
async function drawn(request: PhotoRequest): Promise<boolean> {
  if (request.image) await loadImage(request.image);
  const since = performance.now();
  for (;;) {
    await nextFrame();
    if (useApp.getState().groundFailed) return false;
    const quiet = useGroundOutputs.getState().settledFor?.() ?? null;
    if (quiet !== null && quiet >= QUIET_MS && performance.now() - since >= QUIET_MS) return true;
  }
}

function photographMap(): string {
  const stage = Konva.stages[0];
  if (!stage) throw new Error("O mapa não abriu.");
  // o Konva marca os desenhos dele para o próximo quadro da página, que pode não vir
  stage.draw();
  return photographStage(stage).toDataURL("image/jpeg", PHOTO_QUALITY).split(",")[1];
}

const tell = (message: PhotoWindowMessage) => window.parent.postMessage(message, location.origin);

/** O app dentro do quadro invisível (`photographer.ts`): recebe uma cena, desenha e devolve a foto. */
export function PhotoWindow() {
  const [order, setOrder] = useState<PhotoWindowOrder | null>(null);

  useEffect(() => {
    if (window.parent === window) return;
    const hear = ({ origin, source, data }: MessageEvent<PhotoWindowOrder>) => {
      if (origin !== location.origin || source !== window.parent || data.kind !== "photo:draw") return;
      const { state, image, terrain, relief, floors } = data.request;
      useApp.setState((before) => ({
        state,
        mapImage: { version: state.battle.map.imageVersion, image },
        terrain,
        terrainEpoch: before.terrainEpoch + 1,
        relief,
        reliefEpoch: before.reliefEpoch + 1,
        floors,
        floorEpoch: before.floorEpoch + 1,
        // parado: a foto é de um instante, e o mapa para de desenhar quando termina
        reduceFx: true,
      }));
      setOrder(data);
    };
    window.addEventListener("message", hear);
    tell({ kind: "photo:ready" });
    return () => window.removeEventListener("message", hear);
  }, []);

  useEffect(() => {
    if (!order) return;
    let current = true;
    drawn(order.request)
      .then((ready) => (ready ? photographMap() : null))
      .catch((err: unknown) => {
        console.error("[foto]", err);
        return null;
      })
      .then((jpeg) => current && tell({ kind: "photo:done", id: order.id, jpeg }));
    return () => {
      current = false;
    };
  }, [order]);

  if (!order) return null;
  return (
    <div style={{ ...screenFor(order.request.area), position: "relative", overflow: "hidden", display: "grid", grid: '"map" 100% / 100%' }}>
      <BattleMap state={order.request.state} readOnly photoArea={order.request.area} />
    </div>
  );
}
