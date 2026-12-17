import { useEffect, useRef } from "react";
import Konva from "konva";
import { Shape as KShape } from "react-konva";
import { drawLandingParticles, hasLandingParticles, onLandingParticles, stepLandingParticles } from "./tokenMove";

/**
 * Poeira, grãos e gotas do pouso dos tokens (B-29), embaixo deles. Uma forma só para todos os tokens; anima só
 * enquanto houver partícula viva (menos de 1 s depois de cada pouso) e para sozinha.
 */
export function LandingDust() {
  const ref = useRef<Konva.Shape>(null);
  useEffect(() => {
    let anim: Konva.Animation | null = null;
    const stopWaking = onLandingParticles(() => {
      const layer = ref.current?.getLayer();
      if (anim || !layer) return;
      const running = new Konva.Animation(() => {
        // o relógio da página (o `frame.time` do Konva conta de quando cada animação começou)
        stepLandingParticles(performance.now());
        if (!hasLandingParticles()) {
          running.stop();
          anim = null;
        }
        return true;
      }, layer);
      anim = running;
      running.start();
    });
    return () => {
      stopWaking();
      anim?.stop();
    };
  }, []);
  return <KShape ref={ref} listening={false} sceneFunc={(kctx) => drawLandingParticles(kctx._context)} />;
}
