import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { fitView, frameContent } from "../../client/src/map/fitView";

// Enquadrar o mapa inteiro: com imagem, a imagem; sem imagem e com moldura (cena gerada, B-35), a moldura.
describe("enquadrar o mapa", () => {
  it("cabe o conteúdo, centrado, com 5% de folga", () => {
    const view = fitView({ x: 0, y: 0, width: 1000, height: 500 }, { width: 500, height: 500 });
    assert.equal(view.scale, 0.475);
    assert.equal(view.x, (500 - 1000 * 0.475) / 2);
    assert.equal(view.y, (500 - 500 * 0.475) / 2);
  });

  it("conteúdo fora da origem: o canto dele vai para o lugar certo", () => {
    const view = fitView({ x: 100, y: 50, width: 200, height: 200 }, { width: 400, height: 400 });
    // o centro do conteúdo cai no centro da tela
    assert.equal(view.x + (100 + 100) * view.scale, 200);
    assert.equal(view.y + (50 + 100) * view.scale, 200);
  });

  it("a moldura, com uma casa de borda em volta (a madeira da moldura fica de fora)", () => {
    assert.deepEqual(frameContent({ cols: 45, rows: 30 }, { offsetX: 10, offsetY: 20, cellPx: 70 }), { x: -60, y: -50, width: 47 * 70, height: 32 * 70 });
  });
});
