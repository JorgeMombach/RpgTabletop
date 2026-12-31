import { useLayoutEffect, useState, type RefObject } from "react";
import { sideOfCard, type CardSide, type ScreenBox } from "./cardSide";

const EDGE = 12;
/** A barra de construção fica na borda esquerda (`.build-dock`). */
const DOCK_EDGE = 62;

/**
 * Escolhe o lado quando `moment` muda (o cartão abriu, outro cartão chegou, o mapa se enquadrou), e não a cada arrasto do mapa: um cartão que
 * troca de lugar debaixo do mouse faz clicar no botão errado.
 */
export function useCardSide(
  card: RefObject<HTMLElement | null>,
  home: CardSide,
  { moment, enabled, zones, others }: { moment: string; enabled: boolean; zones: () => ScreenBox[]; others: string },
): CardSide {
  const [side, setSide] = useState(home);
  useLayoutEffect(() => {
    const element = card.current;
    const map = element?.closest(".battle-map");
    if (!element || !map || !enabled) return setSide(home);
    const frame = map.getBoundingClientRect();
    // No mapa aberto os cartões ficam entre as placas (`.map-overlays`), não na borda do mapa.
    const free = element.closest(".map-overlays")?.getBoundingClientRect() ?? frame;
    const own = element.getBoundingClientRect();
    const otherCards = [...map.querySelectorAll(others)]
      .filter((other) => other !== element)
      .map((other) => other.getBoundingClientRect())
      .filter(({ height }) => height > 0)
      .map(({ left, top, right, bottom }) => ({ left: left - frame.left, top: top - frame.top, right: right - frame.left, bottom: bottom - frame.top }));
    const size = {
      top: own.top - frame.top,
      width: own.width,
      height: own.height,
      leftGap: free.left - frame.left + (map.querySelector(".build-dock") ? DOCK_EDGE : EDGE),
      rightGap: frame.right - free.right + EDGE,
    };
    setSide(sideOfCard(home, { width: frame.width }, size, zones(), otherCards));
    // Só no momento: `zones` lê a posição do mapa na hora.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [moment, enabled]);
  return side;
}
