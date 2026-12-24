import type Konva from "konva";

/** Mistura do CSS de uma camada (a luz multiplica, o brilho soma) no nome da mistura do canvas. */
function blendOf(element: HTMLCanvasElement): GlobalCompositeOperation {
  const mode = getComputedStyle(element).mixBlendMode;
  const modes: Record<string, GlobalCompositeOperation> = {
    multiply: "multiply",
    screen: "screen",
    overlay: "overlay",
    lighten: "lighten",
    darken: "darken",
    saturation: "saturation",
  };
  return modes[mode] ?? "source-over";
}

/**
 * O mapa num canvas só, na densidade da tela: o palco inteiro ou uma região dele, em pixels do palco. Junta as telas
 * como a página as mostra, na ordem: as camadas do Konva e as telas dos blocos do chão (B-20, docs/design/saidas.md),
 * cada uma no retângulo em que aparece (o `toDataURL` do Konva ignora a mistura do CSS que a névoa, a luz e o brilho
 * usam, e não vê os blocos).
 */
export function photographStage(
  stage: Konva.Stage,
  region: { x: number; y: number; width: number; height: number } = { x: 0, y: 0, width: stage.width(), height: stage.height() },
): HTMLCanvasElement {
  const content = stage.content;
  const screens = [...content.querySelectorAll("canvas")].filter((element) => getComputedStyle(element).display !== "none");
  const first = stage.getLayers()[0]?.getNativeCanvasElement();
  if (!first) throw new Error("O mapa não tem camadas desenhadas.");
  const ratio = first.width / stage.width();
  const photo = document.createElement("canvas");
  photo.width = Math.max(1, Math.round(region.width * ratio));
  photo.height = Math.max(1, Math.round(region.height * ratio));
  const context = photo.getContext("2d");
  if (!context) throw new Error("Sem canvas 2D para a foto.");
  context.fillStyle = getComputedStyle(stage.container().parentElement ?? document.body).backgroundColor;
  context.fillRect(0, 0, photo.width, photo.height);
  const box = content.getBoundingClientRect();
  for (const element of screens) {
    if (element.width === 0 || element.height === 0) continue;
    // onde a tela aparece no palco (o bloco do chão fica preso ao mapa por `transform`, e pode esticar)
    const shown = element.getBoundingClientRect();
    context.globalCompositeOperation = blendOf(element);
    context.globalAlpha = Number(getComputedStyle(element).opacity) || 1;
    context.drawImage(element, (shown.left - box.left - region.x) * ratio, (shown.top - box.top - region.y) * ratio, shown.width * ratio, shown.height * ratio);
  }
  return photo;
}
