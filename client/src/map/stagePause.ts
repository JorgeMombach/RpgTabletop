import Konva from "konva";

/**
 * Palco fora da vista (B-62): no celular, o mapa continua montado quando a pessoa está em outra aba, e as animações do
 * Konva (tocha do token, efeitos) redesenhavam as camadas dele sem ninguém ver. Pausado, o palco não desenha; ao voltar,
 * tudo é desenhado de uma vez, já com o que mudou. Os outros palcos (mapa do mundo) não param.
 */
const pausedStages = new WeakSet<Konva.Stage>();

const drawLayer = Konva.Layer.prototype.draw;
Konva.Layer.prototype.draw = function (this: Konva.Layer) {
  const stage = this.getStage();
  if (stage && pausedStages.has(stage)) return this;
  return drawLayer.call(this);
};

export function pauseStage(stage: Konva.Stage) {
  pausedStages.add(stage);
}

export function resumeStage(stage: Konva.Stage) {
  if (!pausedStages.delete(stage)) return;
  for (const layer of stage.getLayers()) layer.draw();
}
