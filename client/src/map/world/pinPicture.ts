import type { WorldPinIcon } from "@rpg/shared";
import { PIN_ICON_PATHS } from "./pinIcons";

// Marcador do mundo: um alfinete de bronze com a ponta no lugar. Tem tamanho de tela, então a imagem serve a todo zoom.

/** Meia largura do alfinete, em pixels de CSS; o do grupo é um pouco maior, para o mestre achar logo. */
const UNIT = 15;
const PARTY_UNIT = 18;
/** Meia largura, altura acima da ponta e sombra abaixo dela, em unidades. */
const SIDE = 1;
const ABOVE = 2.4;
const BELOW = 0.2;

type Metal = readonly [string, string, string];
const BRONZE: Metal = ["#e6c78f", "#a9844f", "#6d5130"];
/** O grupo tem a cor dos aliados. */
const PARTY: Metal = ["#a9d3f5", "#4c86bb", "#254a6d"];
const ICON_COLOR = "#ece4d4";

export interface PinPicture {
  canvas: HTMLCanvasElement;
  /** Em pixels de CSS, a partir da ponta. */
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface PinLook {
  icon: WorldPinIcon;
  /** A imagem do mestre já aberta; sem ela, o ícone. */
  image: HTMLImageElement | null;
  hidden: boolean;
  picked: boolean;
}

export function pinPicture({ icon, image, hidden, picked }: PinLook): PinPicture | null {
  const ratio = Math.max(1, Math.min(2, window.devicePixelRatio || 1));
  const unit = icon === "party" ? PARTY_UNIT : UNIT;
  const [width, height] = [unit * SIDE * 2, unit * (ABOVE + BELOW)];
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(width * ratio);
  canvas.height = Math.ceil(height * ratio);
  const context = canvas.getContext("2d");
  if (!context) return null;
  context.scale(ratio * unit, ratio * unit);
  context.translate(SIDE, ABOVE);

  // sombra no papel
  context.beginPath();
  context.ellipse(0, 0, 0.4, 0.15, 0, 0, Math.PI * 2);
  context.fillStyle = "rgba(0,0,0,.35)";
  context.fill();

  context.translate(0, -1.42);
  context.beginPath();
  context.moveTo(0, 1.4);
  context.bezierCurveTo(-0.2, 0.95, -0.8, 0.62, -0.8, 0);
  context.arc(0, 0, 0.8, Math.PI, 0);
  context.bezierCurveTo(0.8, 0.62, 0.2, 0.95, 0, 1.4);
  const metal = context.createLinearGradient(-0.6, -0.8, 0.5, 1);
  (icon === "party" ? PARTY : BRONZE).forEach((color, index) => metal.addColorStop(index / 2, color));
  context.fillStyle = metal;
  context.fill();
  context.lineWidth = picked ? 0.16 : 0.1;
  context.strokeStyle = picked ? "#fff1cf" : "#1c1420";
  context.stroke();

  context.beginPath();
  context.arc(0, 0, 0.58, 0, Math.PI * 2);
  context.fillStyle = "#1f1b25";
  context.fill();
  // tracejado = só o mestre vê
  if (hidden) {
    context.setLineDash([0.2, 0.14]);
    context.lineWidth = 0.08;
    context.strokeStyle = "#d8b47a";
    context.stroke();
    context.setLineDash([]);
  }
  if (image) {
    context.beginPath();
    context.arc(0, 0, 0.54, 0, Math.PI * 2);
    context.clip();
    const cover = 1.08 / Math.min(image.width, image.height);
    context.drawImage(image, (-image.width * cover) / 2, (-image.height * cover) / 2, image.width * cover, image.height * cover);
  } else {
    context.scale(0.036, 0.036);
    context.translate(-12, -12);
    context.lineWidth = 2;
    context.lineCap = "round";
    context.lineJoin = "round";
    context.strokeStyle = ICON_COLOR;
    context.stroke(new Path2D(PIN_ICON_PATHS[icon]));
  }
  return { canvas, left: -unit * SIDE, top: -unit * ABOVE, width, height };
}
