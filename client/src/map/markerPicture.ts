import type { SceneMarkerIcon } from "@rpg/shared";
import { PIN_ICON_PATHS } from "./world/pinIcons";
import type { PinPicture } from "./world/pinPicture";

// Marcador da cena (B-91, desenho B de docs/design/marcadores-cena-teste.html): a forma do alfinete do mundo com um fio
// claro em volta, que o solta do chão escuro, e metal cinza com anel tracejado no que só o mestre vê.

/** Meia largura do alfinete e folga do contorno, em pixels de CSS. */
const UNIT = 15;
const MARGIN = 4;
const WIDTH = UNIT * 2 + MARGIN * 2;
const HEIGHT = UNIT * 2.6 + MARGIN * 2;
const BRONZE = ["#e6c78f", "#a9844f", "#6d5130"];
const GRAY = ["#a9a3b3", "#6d6678", "#443e4e"];

export interface MarkerLook {
  icon: SceneMarkerIcon;
  shared: boolean;
  picked: boolean;
}

function draw({ icon, shared, picked }: MarkerLook, ratio: number): PinPicture | null {
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(WIDTH * ratio);
  canvas.height = Math.ceil(HEIGHT * ratio);
  const context = canvas.getContext("2d");
  if (!context) return null;
  context.scale(ratio, ratio);
  context.translate(WIDTH / 2, MARGIN + UNIT * 2.4);
  context.scale(UNIT, UNIT);
  context.fillStyle = "rgb(0 0 0 / 0.35)";
  context.beginPath();
  context.ellipse(0, 0, 0.42, 0.16, 0, 0, Math.PI * 2);
  context.fill();

  context.translate(0, -1.42);
  const body = new Path2D("M0 1.4C-.2 .95 -.8 .62 -.8 0A.8 .8 0 0 1 .8 0C.8 .62 .2 .95 0 1.4Z");
  context.lineJoin = "round";
  context.lineWidth = picked ? 0.46 : 0.32;
  context.strokeStyle = picked ? "#ffd98a" : "#f3e6c8";
  context.stroke(body);
  context.lineWidth = 0.12;
  context.strokeStyle = "#1c1420";
  context.stroke(body);
  const metal = context.createLinearGradient(-0.6, -0.8, 0.5, 1);
  (shared ? BRONZE : GRAY).forEach((color, index) => metal.addColorStop(index / 2, color));
  context.fillStyle = metal;
  context.fill(body);

  context.fillStyle = "#1f1b25";
  context.beginPath();
  context.arc(0, 0, 0.6, 0, Math.PI * 2);
  context.fill();
  if (!shared) {
    context.setLineDash([0.2, 0.14]);
    context.lineWidth = 0.08;
    context.strokeStyle = "#ece4d4";
    context.stroke();
    context.setLineDash([]);
  }
  context.scale(0.038, 0.038);
  context.translate(-12, -12);
  context.lineWidth = 2.2;
  context.lineCap = "round";
  context.strokeStyle = "#fbf3e2";
  context.stroke(new Path2D(PIN_ICON_PATHS[icon]));
  return { canvas, left: -WIDTH / 2, top: -MARGIN - UNIT * 2.4, width: WIDTH, height: HEIGHT };
}

const pictures = new Map<string, PinPicture>();

/** O desenho pronto: marcadores iguais usam a mesma imagem (o tamanho é de tela, então ela serve a todo zoom). */
export function markerPicture(look: MarkerLook): PinPicture | null {
  const ratio = Math.max(1, Math.min(2, window.devicePixelRatio || 1));
  const key = `${look.icon}|${look.shared}|${look.picked}|${ratio}`;
  const known = pictures.get(key);
  if (known) return known;
  const picture = draw(look, ratio);
  if (picture) pictures.set(key, picture);
  return picture;
}
