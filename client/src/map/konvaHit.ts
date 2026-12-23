import Konva from "konva";

/**
 * Camada que não escuta o mouse não refaz o canvas de clique (B-63).
 *
 * A cada desenho, o Konva limpa o canvas de clique de toda camada, até das com `listening={false}` (que nunca são
 * consultadas: `Layer.getIntersection` devolve nada sem escutar). Esse canvas fica na memória do processador
 * (`willReadFrequently`) e tem o tamanho da tela: no arraste, com ~15 camadas, eram ~15 telas inteiras limpas por quadro.
 * Numa tela 2560 × 1440, arrastar caía de 60 para 22–28 fps só por isso.
 *
 * Com um canvas passado (`can`, exportar ou guardar em cache), o desenho segue o do Konva. Uma camada que volta a escutar
 * é redesenhada inteira (o Konva redesenha ao mudar o atributo), então o canvas de clique dela volta certo.
 */
const drawHit = Konva.Layer.prototype.drawHit;
Konva.Layer.prototype.drawHit = function (this: Konva.Layer, can?: Parameters<typeof drawHit>[0], top?: Parameters<typeof drawHit>[1]) {
  if (!can && !this.listening()) return this;
  return drawHit.call(this, can, top);
};
