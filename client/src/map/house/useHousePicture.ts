import { useEffect, useState } from "react";
import { useGroundOutputs } from "../ground/groundOutputs";
import { houseLookKey, type HouseLook } from "./houseLayout";

/** Espera entre os pedidos da imagem: cada um adianta uma faixa do desenho na placa. */
export const PICTURE_RETRY_MS = 40;

/** A imagem de uma casa sem giro feita pela placa de vídeo (`null` enquanto não fica pronta). */
export function useHousePicture(look: HouseLook): HTMLCanvasElement | null {
  const makePicture = useGroundOutputs((state) => state.housePicture);
  const [picture, setPicture] = useState<{ key: string; canvas: HTMLCanvasElement } | null>(null);
  const { model, cover, seed } = look;
  useEffect(() => {
    if (!makePicture) return;
    let timer = 0;
    const paint = () => {
      const asked = { model, cover, seed };
      const canvas = makePicture(asked);
      if (canvas) setPicture({ key: houseLookKey(asked), canvas });
      else timer = window.setTimeout(paint, PICTURE_RETRY_MS);
    };
    paint();
    return () => window.clearTimeout(timer);
  }, [makePicture, model, cover, seed]);
  return picture?.key === houseLookKey(look) ? picture.canvas : null;
}
