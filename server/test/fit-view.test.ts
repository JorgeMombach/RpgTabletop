import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { fitContent, fitView, frameContent, sceneContent } from "../../client/src/map/fitView";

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

describe("cena sem imagem e sem moldura", () => {
  const grid = { offsetX: 0, offsetY: 0, cellPx: 70 };

  it("o que está posto, com uma casa de folga; pedaço pintado vale as 8 casas dele", () => {
    assert.equal(sceneContent({ points: [], chunks: [] }, grid), null);
    assert.deepEqual(
      sceneContent(
        {
          points: [
            { col: 40, row: 30 },
            { col: 50, row: 34, reach: 1 },
          ],
          chunks: [],
        },
        grid,
      ),
      {
        x: 39 * 70,
        y: 29 * 70,
        width: 13 * 70,
        height: 7 * 70,
      },
    );
    assert.deepEqual(sceneContent({ points: [], chunks: ["-1,2"] }, grid), { x: -9 * 70, y: 15 * 70, width: 10 * 70, height: 10 * 70 });
  });

  it("sala pequena fica no tamanho natural, centrada; mapa grande cabe inteiro", () => {
    const small = fitContent({ x: 700, y: 700, width: 200, height: 100 }, { width: 1000, height: 600 });
    assert.deepEqual(small, { scale: 1, x: 500 - 800, y: 300 - 750 });
    assert.equal(fitContent({ x: 0, y: 0, width: 4000, height: 1000 }, { width: 1000, height: 600 }).scale, 0.2375);
  });
});
