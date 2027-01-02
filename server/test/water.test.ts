import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  encodeLayer,
  fieldScale,
  paintTerrain,
  toHalfFloat,
  riverField,
  signedDistance,
  TERRAIN_CHUNK_SIDE,
  TERRAIN_FINE,
  waterBounds,
  waterField,
  waterHalfWidth,
  paintRelief,
  SHORE_BANK,
  SHORE_BEACH,
  SHORE_NONE,
  SHORE_ROCK,
  type ReliefChunks,
  type TerrainChunks,
  type TerrainId,
  type WaterCurrent,
} from "@rpg/shared";

// Água animada (docs/design/agua.md): máscara da água a partir do terreno, distância com sinal e coordenadas do rio.

/** Terreno com `terrain` em 255 nos pontos finos cujas casas (x, y) passam em `inside` (pode cruzar pedaços). */
function paint(chunks: TerrainChunks, terrain: TerrainId, inside: (col: number, row: number) => boolean, cols: number, rows: number) {
  const layers = new Map<string, Uint8Array>();
  for (let j = 0; j < rows * TERRAIN_FINE; j++) {
    for (let i = 0; i < cols * TERRAIN_FINE; i++) {
      if (!inside(i / TERRAIN_FINE, j / TERRAIN_FINE)) continue;
      const key = `${Math.floor(i / TERRAIN_CHUNK_SIDE)},${Math.floor(j / TERRAIN_CHUNK_SIDE)}`;
      const bytes = layers.get(key) ?? new Uint8Array(TERRAIN_CHUNK_SIDE * TERRAIN_CHUNK_SIDE);
      bytes[(j % TERRAIN_CHUNK_SIDE) * TERRAIN_CHUNK_SIDE + (i % TERRAIN_CHUNK_SIDE)] = 255;
      layers.set(key, bytes);
    }
  }
  for (const [key, bytes] of layers) chunks[key] = { ...chunks[key], [terrain]: encodeLayer(bytes) };
  return chunks;
}

const at = (values: Float32Array, width: number, x: number, y: number, stride = 1, channel = 0) => values[(y * width + x) * stride + channel];

describe("água: distância com sinal", () => {
  it("ponto e retângulo: distância exata", () => {
    const dot = new Uint8Array(81);
    dot[4 * 9 + 4] = 1;
    const sdfDot = signedDistance(dot, 9, 9);
    assert.equal(at(sdfDot, 9, 4, 4), 0.5);
    assert.ok(Math.abs(at(sdfDot, 9, 0, 0) + (Math.sqrt(32) - 0.5)) < 1e-4);

    const rect = new Uint8Array(40 * 30);
    for (let y = 10; y < 20; y++) for (let x = 10; x < 30; x++) rect[y * 40 + x] = 1;
    const sdfRect = signedDistance(rect, 40, 30);
    assert.equal(Math.max(...sdfRect), 4.5);
    assert.equal(at(sdfRect, 40, 20, 10), 0.5, "beira de dentro");
    assert.equal(at(sdfRect, 40, 20, 9), -0.5, "beira de fora");
  });

  it("tudo água ou nada de água: valores finitos", () => {
    const all = signedDistance(new Uint8Array(16).fill(1), 4, 4);
    const none = signedDistance(new Uint8Array(16), 4, 4);
    assert.ok(all.every((value) => Number.isFinite(value) && value > 0));
    assert.ok(none.every((value) => Number.isFinite(value) && value < 0));
  });
});

describe("água: máscara a partir do terreno", () => {
  it("água nas casas 2 a 5: dentro no meio, fora na beira; água funda marca o fundo", () => {
    const shallow = paint({}, "water", (x, y) => x >= 2 && x < 6 && y >= 2 && y < 6, 8, 8);
    const field = waterField(shallow, { col: 0, row: 0, cols: 8, rows: 8 }, 8);
    assert.equal(field.width, 64);
    assert.equal(field.height, 64);
    assert.ok(at(field.sdf, 64, 32, 32) > 0, "meio da água");
    assert.ok(at(field.sdf, 64, 4, 4) < 0, "casa 0 é terra");
    assert.ok(at(field.deep, 64, 32, 32) < 0.01);

    const deep = paint({}, "waterDark", (x, y) => x >= 2 && x < 6 && y >= 2 && y < 6, 8, 8);
    assert.ok(at(waterField(deep, { col: 0, row: 0, cols: 8, rows: 8 }, 8).deep, 64, 32, 32) > 0.99);
  });

  it("grupos de água separados viram retângulos separados; encostados, um só", () => {
    const apart = paint({}, "water", (x, y) => y < 3 && (x < 3 || (x >= 40 && x < 43)), 48, 4);
    const rects = waterBounds(apart, 2);
    assert.equal(rects.length, 2);
    assert.ok(rects.every((rect) => rect.cols >= 3 + 4 - 1 && rect.rows >= 3));
    const touching = paint({}, "water", (x, y) => y < 3 && x < 10, 48, 4);
    assert.equal(waterBounds(touching, 2).length, 1);
    assert.deepEqual(waterBounds({}, 2), []);
  });
});

describe("água: coordenadas do rio", () => {
  // Faixa de água horizontal de 4 casas de altura (linhas 4 a 8), 40 casas de comprimento; mais um lago grande à parte.
  const chunks = paint({}, "water", (x, y) => (y >= 4 && y < 8 && x < 40) || (x >= 44 && x < 64 && y >= 0 && y < 20), 64, 20);
  const field = waterField(chunks, { col: 0, row: 0, cols: 64, rows: 20 }, 4);
  const line: WaterCurrent = { id: "rio", points: [1, 6, 39, 6] };
  const river = riverField(field, [line]);
  const value = (cellX: number, cellY: number, channel: number) => at(river, field.width, Math.floor(cellX * 4), Math.floor(cellY * 4), 4, channel);

  it("ao longo cresce no sentido da linha; o lado tem sinal; força 1 na linha", () => {
    assert.ok(Math.abs(value(12.5, 6, 0) - value(10, 6, 0) - 10) < 0.6, "2,5 casas = 10 px do campo");
    assert.ok(value(10, 4.5, 1) * value(10, 7.5, 1) < 0, "lados opostos, sinais opostos");
    assert.equal(value(10, 6, 2), 1);
  });

  it("lago longe da linha: força zero; fim da linha: a força cai", () => {
    assert.equal(value(54, 10, 2), 0);
    assert.ok(value(38.5, 6, 2) < 0.3);
  });

  it("linha só em terra e linhas cruzadas não quebram", () => {
    const onLand = riverField(field, [{ id: "seco", points: [1, 15, 30, 15] }]);
    assert.ok(onLand.every((number) => Number.isFinite(number)));
    assert.equal(at(onLand, field.width, 40, 24, 4, 2), 0, "água do rio sem linha por perto");
    const crossed = riverField(field, [line, { id: "contra", points: [39, 5, 1, 7] }]);
    assert.ok(crossed.every((number) => Number.isFinite(number)));
  });
});

describe("água: limites (revisão final)", () => {
  it("escala do campo: 20 px por casa até o teto; grupo grande desce para caber", () => {
    assert.equal(fieldScale({ col: 0, row: 0, cols: 30, rows: 20 }, 20, 2048), 20);
    assert.equal(fieldScale({ col: 0, row: 0, cols: 160, rows: 40 }, 20, 2048), 12.8);
    assert.ok(fieldScale({ col: 0, row: 0, cols: 900, rows: 900 }, 20, 2048) * 900 <= 2048);
  });

  it("meia precisão arredonda para o mais perto (não trunca)", () => {
    // 1 + 3/4 do passo de 2^-10 fica mais perto de 1 + 2^-10 que de 1.
    const value = 1 + 0.75 * 2 ** -10;
    assert.equal(toHalfFloat(value), 0x3c01);
    assert.equal(toHalfFloat(1), 0x3c00);
    assert.equal(toHalfFloat(-2), 0xc000);
    assert.equal(toHalfFloat(0), 0);
    assert.equal(toHalfFloat(1e9), 0x7bff, "grande demais: o maior finito");
  });

  /** Faixas horizontais de água (linhas de `from` a `to`, inclusive) num campo de 80 × 120 px. */
  function strips(...rows: [number, number][]) {
    const width = 80;
    const height = 120;
    const inside = new Uint8Array(width * height);
    for (const [from, to] of rows) for (let y = from; y <= to; y++) for (let x = 0; x < width; x++) inside[y * width + x] = 1;
    return { width, height, sdf: signedDistance(inside, width, height) };
  }

  it("meia largura: no rio fino dá a meia largura dele; perto da margem de um largo, pelo menos o raio", () => {
    const { width, height, sdf } = strips([10, 17], [40, 99]);
    const half = waterHalfWidth(sdf, width, height, 16);
    const thinEdge = half[10 * width + 40];
    assert.ok(thinEdge > 3 && thinEdge <= 4.5, `rio fino: ${thinEdge}`);
    assert.ok(half[40 * width + 40] >= 15, "margem do largo: o raio inteiro");
    assert.equal(half[118 * width + 40], 0, "longe de qualquer água");
    assert.ok(half[20 * width + 40] > 3, "logo fora da margem do fino: a largura dele");
  });

  it("meia largura: encostado na borda do campo, não lê fora nem passa da maior distância", () => {
    const { width, height, sdf } = strips([0, 7]);
    const half = waterHalfWidth(sdf, width, height, 16);
    const most = Math.max(...sdf);
    for (const value of half) assert.ok(Number.isFinite(value) && value <= most + 1e-6);
    assert.ok(half[0] > 0, "a primeira linha é água");
  });

  it("meia largura: igual ao filtro de máximo ingênuo", () => {
    const width = 37;
    const height = 23;
    let seed = 7;
    const sdf = new Float32Array(width * height).map(() => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 10 - 3);
    const radius = 4;
    const fast = waterHalfWidth(sdf, width, height, radius);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        let most = 0;
        for (let dy = -radius; dy <= radius; dy++) {
          for (let dx = -radius; dx <= radius; dx++) {
            const nx = x + dx;
            const ny = y + dy;
            if (nx >= 0 && ny >= 0 && nx < width && ny < height) most = Math.max(most, sdf[ny * width + nx]);
          }
        }
        assert.equal(fast[y * width + x], most, `em ${x}, ${y}`);
      }
    }
  });
});

// Mar (docs/design/mar.md): borda aberta (sem margem onde a pintura acaba) e o tipo de costa pelo lado de terra.
describe("mar: campo da água", () => {
  const PER = 4;
  /** O campo do primeiro grupo de água (como o Worker faz). */
  function fieldOf(chunks: TerrainChunks, relief?: ReliefChunks) {
    const [rect] = waterBounds(chunks, 2);
    assert.ok(rect, "há água");
    return { rect, field: waterField(chunks, rect, PER, relief) };
  }
  /** O pixel do campo na casa (col, row) do mapa (o meio dela). */
  const pixel = (rect: { col: number; row: number }, width: number, col: number, row: number) =>
    Math.floor((row - rect.row + 0.5) * PER) * width + Math.floor((col - rect.col + 0.5) * PER);

  it("borda aberta: o mar pintado sozinho continua além da pintura, sem costa", () => {
    const chunks = paint({}, "sea", (col, row) => col >= 4 && col < 12 && row >= 4 && row < 12, 20, 20);
    const { rect, field } = fieldOf(chunks);
    // na última casa pintada e na primeira de fora: ainda água, ainda mar
    for (const col of [11, 12]) {
      const index = pixel(rect, field.width, col, 8);
      assert.ok(field.sdf[index] > 0, `água em ${col}`);
      assert.ok(field.sea[index] > 0.5, `mar em ${col}`);
    }
    assert.ok(
      field.shore.every((kind) => kind === SHORE_NONE),
      "sem costa nenhuma",
    );
  });

  it("borda aberta: o mar vai até a beira do campo (sem terra falsa na folga, que faria costa e espuma)", () => {
    const chunks = paint({}, "sea", (col, row) => col >= 4 && col < 12 && row >= 4 && row < 12, 20, 20);
    const { field } = fieldOf(chunks);
    const middle = Math.floor(field.height / 2) * field.width;
    for (let x = 0; x < field.width; x++) assert.ok(field.sdf[middle + x] > 0, `água no pixel ${x} de ${field.width}`);
  });

  it("borda aberta não é costa: neve em cima, nada embaixo nem dos lados (só a neve faz costa)", () => {
    // como no app: retângulos do pincel de terreno (borda macia)
    const chunks: TerrainChunks = {};
    paintTerrain(chunks, { terrain: "snow", radius: 1, strength: 1, points: [], rect: { from: { x: 2, y: 2 }, to: { x: 22, y: 6 } } });
    paintTerrain(chunks, { terrain: "sea", radius: 1, strength: 1, points: [], rect: { from: { x: 2, y: 6 }, to: { x: 22, y: 10 } } });
    const { rect, field } = fieldOf(chunks);
    const coastCells = (col: number, row: number) => field.sdf[pixel(rect, field.width, col, row)] / PER;
    // longe da neve (embaixo e nos lados), a distância até a costa não cai na beira do campo
    assert.ok(coastCells(12, rect.row + rect.rows - 1) > 2, "última linha embaixo");
    assert.ok(coastCells(rect.col + rect.cols - 1, 8) > 2, "última coluna à direita");
    assert.ok(coastCells(rect.col, 8) > 2, "primeira coluna à esquerda");
    // junto da neve, sim: costa
    assert.ok(coastCells(12, 6) < 1);
  });

  it("moldura: areia pintada fora dela não vira costa (o mar vai direto até a moldura)", () => {
    const chunks: TerrainChunks = {};
    paint(chunks, "sea", (col) => col < 12, 20, 20);
    paint(chunks, "sand", (col) => col >= 12, 20, 20);
    const [rect] = waterBounds(chunks, 2);
    assert.ok(rect);
    const loose = waterField(chunks, rect, PER);
    const framed = waterField(chunks, rect, PER, undefined, { cols: 12, rows: 20 });
    // sem moldura, a areia faz praia na coluna 11; com a moldura em 12, nada ali é costa e o mar segue além dela
    assert.equal(loose.shore[pixel(rect, loose.width, 11, 8)], SHORE_BEACH);
    assert.equal(framed.shore[pixel(rect, framed.width, 11, 8)], SHORE_NONE);
    assert.ok(framed.sdf[pixel(rect, framed.width, 12, 8)] > 0, "água logo depois da moldura");
  });

  it("moldura: lago que atravessa a moldura não ganha barranco na linha dela", () => {
    const chunks: TerrainChunks = {};
    paint(chunks, "water", (col, row) => col >= 4 && row >= 4 && row < 10, 20, 20);
    const [rect] = waterBounds(chunks, 2);
    assert.ok(rect);
    const framed = waterField(chunks, rect, PER, undefined, { cols: 12, rows: 20 });
    // a água segue além da moldura (a casa 12 já é fora): sem margem na coluna 11
    assert.ok(framed.sdf[pixel(rect, framed.width, 11, 7)] > PER, "longe da margem na beira da moldura");
    assert.ok(framed.sdf[pixel(rect, framed.width, 13, 7)] > 0, "água do lado de fora");
  });

  it("costa: areia dá praia, pedra e relevo dão pedra, grama plana dá margem", () => {
    const chunks: TerrainChunks = {};
    paint(chunks, "sea", (col) => col >= 10, 20, 24);
    paint(chunks, "sand", (col, row) => col < 10 && row < 8, 20, 24);
    paint(chunks, "stone", (col, row) => col < 10 && row >= 8 && row < 16, 20, 24);
    paint(chunks, "grass", (col, row) => col < 10 && row >= 16, 20, 24);
    const relief: ReliefChunks = {};
    paintRelief(relief, { level: 1, soft: false, radius: 2, points: [8, 22] });
    const { rect, field } = fieldOf(chunks, relief);
    const kindAt = (col: number, row: number) => field.shore[pixel(rect, field.width, col, row)];
    assert.equal(kindAt(9, 3), SHORE_BEACH);
    assert.ok(field.sdf[pixel(rect, field.width, 9, 3)] < 0, "a areia é terra (há costa)");
    assert.equal(kindAt(9, 11), SHORE_ROCK);
    assert.equal(kindAt(9, 18), SHORE_BANK, "grama plana");
    assert.equal(kindAt(9, 22), SHORE_ROCK, "grama com relevo: penhasco");
    // dentro do mar, perto da costa: o tipo da costa ao lado (onde a onda quebra)
    assert.equal(kindAt(10, 3), SHORE_BEACH, "mar junto à praia");
    assert.equal(kindAt(10, 11), SHORE_ROCK, "mar junto à pedra");
    assert.equal(kindAt(15, 3), SHORE_NONE, "mar longe da costa");
  });

  it("mar encostando em lago: água dos dois lados, sem costa entre eles", () => {
    const chunks: TerrainChunks = {};
    paint(chunks, "sea", (col, row) => col >= 10 && row >= 2 && row < 18, 24, 20);
    paint(chunks, "water", (col, row) => col >= 4 && col < 10 && row >= 6 && row < 14, 24, 20);
    const { rect, field } = fieldOf(chunks);
    for (const col of [9, 10]) assert.ok(field.sdf[pixel(rect, field.width, col, 10)] > 0, `água em ${col}`);
    assert.ok(field.sea[pixel(rect, field.width, 6, 10)] < 0.5, "o lago não é mar");
  });

  it("lago e rio: margem de pedra onde a terra em volta é pedra, pedra clara ou relevo mais alto; de terra no resto", () => {
    const chunks: TerrainChunks = {};
    paint(chunks, "water", (col, row) => col >= 6 && col < 14 && row >= 4 && row < 20, 20, 24);
    paint(chunks, "stone", (col, row) => col < 6 && row < 12, 20, 24);
    paint(chunks, "stoneLight", (col, row) => col >= 14 && row < 12, 20, 24);
    paint(chunks, "grass", (col, row) => (col < 6 || col >= 14) && row >= 12, 20, 24);
    const relief: ReliefChunks = {};
    paintRelief(relief, { level: 1, soft: false, radius: 2.2, points: [4, 18] });
    const { rect, field } = fieldOf(chunks, relief);
    const rockAt = (col: number, row: number) => field.rock[pixel(rect, field.width, col, row)];
    // na água junto da margem (onde fica o barranco) e na terra ao lado
    assert.ok(rockAt(6, 7) > 0.9, "lago junto à pedra");
    assert.ok(rockAt(13, 7) > 0.9, "lago junto à pedra clara");
    assert.ok(rockAt(13, 16) < 0.1, "lago junto à grama plana");
    assert.ok(rockAt(6, 18) > 0.9, "lago junto à grama com relevo");
    assert.ok(rockAt(5, 7) > 0.9, "a própria pedra");
    // longe de toda margem, nada a decidir: o valor não importa, mas a conta não pode estourar
    assert.ok(Array.from(field.rock).every((value) => value >= 0 && value <= 1));
  });

  it("margem de pedra não vale para o mar (lá quem decide é a costa)", () => {
    const chunks: TerrainChunks = {};
    paint(chunks, "sea", (col) => col >= 10, 20, 24);
    paint(chunks, "stone", (col) => col < 10, 20, 24);
    const { field } = fieldOf(chunks);
    assert.ok(field.rock.every((value) => value === 0));
  });

  it("rio que chega ao mar entre pedras: a margem é a do rio até a foz, sem virar costa do mar no caminho", () => {
    const chunks: TerrainChunks = {};
    paint(chunks, "stone", (col, row) => row < 12 && (col < 8 || col >= 12), 20, 20);
    paint(chunks, "water", (col, row) => row < 12 && col >= 8 && col < 12, 20, 20);
    paint(chunks, "sea", (_, row) => row >= 12, 20, 20);
    const { rect, field } = fieldOf(chunks);
    const at = (col: number, row: number) => pixel(rect, field.width, col, row);
    for (const row of [4, 8, 9, 10]) {
      assert.equal(field.shore[at(7, row)], SHORE_NONE, `ao lado do rio, linha ${row}: não é costa do mar`);
      assert.ok(field.rock[at(8, row)] > 0.5, `barranco de pedra na água, linha ${row}`);
    }
    assert.equal(field.shore[at(3, 11)], SHORE_ROCK, "longe do rio, a costa do mar continua");
  });

  it("lago sozinho: sem mar e sem costa (igual a antes)", () => {
    const chunks = paint({}, "water", (col, row) => col >= 4 && col < 12 && row >= 4 && row < 12, 20, 20);
    const { field } = fieldOf(chunks);
    assert.ok(field.sea.every((value) => value === 0));
    assert.ok(field.shore.every((kind) => kind === SHORE_NONE));
    assert.ok(field.sdf[0] < 0, "a folga em volta do lago é terra (há margem)");
  });
});
