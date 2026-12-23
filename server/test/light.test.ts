import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  blockersNear,
  lightBlockers,
  lightPolygon,
  sightVolumes,
  stopAtWall,
  sunShadows,
  windowSunPatches,
  type House,
  type LightPoint,
  type MapProp,
  type Segment,
  type Wall,
} from "@rpg/shared";

// Luz (docs/design/luz.md): o que segura a luz, o recorte de cada tocha pelas paredes e a sombra do sol.
const wall = (from: [number, number], to: [number, number], extra: Partial<Wall> = {}): Wall => ({
  id: `${from}-${to}`,
  from: { col: from[0], row: from[1] },
  to: { col: to[0], row: to[1] },
  ...extra,
});
const points = (flat: number[]) => Array.from({ length: flat.length / 2 }, (_, index) => ({ x: flat[index * 2], y: flat[index * 2 + 1] }));

describe("luz: geometria", () => {
  it("o que segura a luz: parede e porta fechada; porta aberta não; vazada marcada", () => {
    const blockers = lightBlockers([
      wall([0, 0], [2, 0], { style: "stone" }),
      wall([2, 0], [3, 0], { door: { open: false } }),
      wall([3, 0], [4, 0], { door: { open: true } }),
      wall([4, 0], [6, 0], { style: "fence" }),
    ]);
    assert.equal(blockers.length, 3);
    assert.deepEqual(
      blockers.map((segment) => segment.seeThrough),
      [false, false, true],
    );
    assert.deepEqual(blockers[0], { x1: 0, y1: 0, x2: 2, y2: 0, seeThrough: false });
  });

  it("sem paredes, o recorte é o círculo do alcance", () => {
    const polygon = points(lightPolygon({ x: 5, y: 5 }, 2, []));
    assert.equal(polygon.length, 48);
    for (const point of polygon) assert.ok(Math.abs(Math.hypot(point.x - 5, point.y - 5) - 2) < 1e-9);
  });

  it("parede entre a luz e o ponto: o recorte para nela", () => {
    const blockers: Segment[] = [{ x1: 6, y1: 3, x2: 6, y2: 7, seeThrough: false }];
    const polygon = points(lightPolygon({ x: 5, y: 5 }, 4, blockers));
    const past = polygon.filter((point) => point.y > 4 && point.y < 6 && point.x > 6.001);
    assert.deepEqual(past, []);
    assert.ok(
      polygon.some((point) => point.x < 1.5),
      "do outro lado, vai até o alcance",
    );
  });

  it("vazada não segura a luz", () => {
    const blockers: Segment[] = [{ x1: 6, y1: 3, x2: 6, y2: 7, seeThrough: true }];
    const polygon = points(lightPolygon({ x: 5, y: 5 }, 4, blockers));
    assert.ok(polygon.some((point) => point.y > 4 && point.y < 6 && point.x > 8.9));
  });

  it("sombra do sol: quadrilátero deslocado; vazada com um terço", () => {
    const solid: Segment = { x1: 0, y1: 0, x2: 2, y2: 0, seeThrough: false };
    const fence: Segment = { ...solid, seeThrough: true };
    assert.deepEqual(sunShadows([solid], { x: 0, y: 1 }, 3), [[0, 0, 2, 0, 2, 3, 0, 3]]);
    assert.deepEqual(sunShadows([fence], { x: 0, y: 1 }, 3), [[0, 0, 2, 0, 2, 1, 0, 1]]);
  });

  it("janela: aberta fica de fora do que segura a luz; fechada é sólida", () => {
    const blockers = lightBlockers([wall([0, 0], [2, 0], { window: {} }), wall([2, 0], [4, 0], { window: { closed: true } })]);
    assert.equal(blockers.length, 1);
    assert.equal(blockers[0].x1, 2);
    assert.equal(blockers[0].seeThrough, false);
  });

  it("tocha encostada na parede: a luz sai do lado da base, um tico antes da parede", () => {
    const wallAbove: Segment = { x1: 0, y1: 1, x2: 5, y2: 1, seeThrough: false };
    // Base logo abaixo da parede; a chama (desenho) fica acima dela.
    const origin = stopAtWall({ x: 2.5, y: 1.3 }, { x: 2.5, y: 0.8 }, [wallAbove]);
    assert.equal(origin.x, 2.5);
    assert.ok(origin.y > 1 && origin.y < 1.05, `ficou do lado certo: ${origin.y}`);
    // Sem parede no caminho, vai até o ponto pedido; parede vazada não segura.
    assert.deepEqual(stopAtWall({ x: 2.5, y: 3 }, { x: 2.5, y: 2.5 }, [wallAbove]), { x: 2.5, y: 2.5 });
    assert.deepEqual(stopAtWall({ x: 2.5, y: 1.3 }, { x: 2.5, y: 0.8 }, [{ ...wallAbove, seeThrough: true }]), { x: 2.5, y: 0.8 });
  });

  it("paredes ao alcance: uma porta longe não entra na conta da tocha", () => {
    const near: Segment = { x1: 1, y1: -1, x2: 1, y2: 1, seeThrough: false };
    const far: Segment = { x1: 20, y1: 0, x2: 21, y2: 0, seeThrough: false };
    const long: Segment = { x1: -30, y1: 3, x2: 30, y2: 3, seeThrough: false };
    assert.deepEqual(blockersNear({ x: 0, y: 0 }, 4, [near, far, long]), [near, long]);
  });

  it("sol pela janela: entra no cômodo do lado oposto ao sol, com o comprimento pedido", () => {
    const room = [0, 0, 4, 0, 4, 4, 0, 4];
    const window: Segment = { x1: 1, y1: 0, x2: 2, y2: 0, seeThrough: false };
    // Sombras caem para o sul (sol ao norte): a luz entra pela janela de cima.
    assert.deepEqual(windowSunPatches([window], [room], { x: 0, y: 1 }, 1.5), [[1, 0, 2, 0, 2, 1.5, 1, 1.5]]);
  });

  it("sol do lado de dentro: nenhum retângulo", () => {
    const room = [0, 0, 4, 0, 4, 4, 0, 4];
    assert.deepEqual(windowSunPatches([{ x1: 1, y1: 0, x2: 2, y2: 0, seeThrough: false }], [room], { x: 0, y: -1 }, 1.5), []);
  });

  it("janela sem cômodo de um lado só (sem cômodo, ou entre dois cômodos): nenhum retângulo", () => {
    const window: Segment = { x1: 1, y1: 0, x2: 2, y2: 0, seeThrough: false };
    assert.deepEqual(windowSunPatches([window], [], { x: 0, y: 1 }, 1.5), []);
    const north = [0, -4, 4, -4, 4, 0, 0, 0];
    const south = [0, 0, 4, 0, 4, 4, 0, 4];
    assert.deepEqual(windowSunPatches([window], [north, south], { x: 0, y: 1 }, 1.5), []);
  });
});

// Casa de telhado e objeto como volume (B-77, docs/design/nevoa.md): a luz e a névoa param neles.
describe("luz: casa de telhado e objeto", () => {
  /** Lote nas colunas 5 a 11 e linhas 5 a 9. */
  const cottage: House = { id: "h", model: "house", cover: "clay", col: 8, row: 7, rotation: 0, seed: 1, blocks: true };
  /** Até onde a luz vai no rumo do ponto. */
  const lightToward = (origin: LightPoint, target: LightPoint, houses: House[], props: MapProp[] = [], reach = 20) => {
    const wanted = Math.atan2(target.y - origin.y, target.x - origin.x);
    const turn = (point: LightPoint) =>
      Math.abs(
        Math.atan2(
          Math.sin(Math.atan2(point.y - origin.y, point.x - origin.x) - wanted),
          Math.cos(Math.atan2(point.y - origin.y, point.x - origin.x) - wanted),
        ),
      );
    const nearest = points(lightPolygon(origin, reach, [], sightVolumes(houses, props))).reduce((best, point) => (turn(point) < turn(best) ? point : best));
    return Math.hypot(nearest.x - origin.x, nearest.y - origin.y);
  };
  const street = { x: 8, y: 11 };

  it("a luz entra no telhado e para do outro lado da casa", () => {
    assert.ok(Math.abs(lightToward(street, { x: 8, y: 0 }, [cottage]) - 6) < 0.01, "acende o telhado inteiro, não a rua de trás");
    assert.ok(Math.abs(lightToward(street, { x: 8, y: 20 }, [cottage]) - 20) < 0.01, "para longe da casa, o alcance");
    assert.ok(Math.abs(lightToward(street, { x: 8, y: 0 }, [{ ...cottage, blocks: false }]) - 20) < 0.01, "com a opção desligada, passa");
  });

  it("em L, o corpo e o anexo contam como uma casa só, e o canto de fora é rua", () => {
    const ell: House = { ...cottage, model: "lshape", col: 10.5, row: 8 };
    // pelo anexo (linhas 5 a 11) até o fundo do corpo
    assert.ok(Math.abs(lightToward({ x: 12.5, y: 13 }, { x: 12.5, y: 0 }, [ell]) - 8) < 0.01);
    // pelo canto de fora: o corpo começa na linha 8
    assert.ok(Math.abs(lightToward({ x: 8, y: 13 }, { x: 8, y: 0 }, [ell]) - 8) < 0.01);
  });

  it("de cima do telhado a luz sai para os dois lados; bem na beira conta como rua", () => {
    assert.ok(Math.abs(lightToward({ x: 8, y: 7 }, { x: 8, y: 0 }, [cottage]) - 20) < 0.01);
    assert.ok(Math.abs(lightToward({ x: 8, y: 9 }, { x: 8, y: 0 }, [cottage]) - 4) < 0.01);
  });

  it("o objeto para a luz na beira do círculo", () => {
    const boulder: MapProp = { id: "p", kind: "boulder", col: 8, row: 7, size: 1, rotation: 0, seed: 1, above: false, blocks: true };
    const [circle] = sightVolumes([], [boulder]).circles;
    assert.ok(Math.abs(lightToward(street, { x: 8, y: 0 }, [], [boulder]) - (4 - circle.radius)) < 0.01);
  });

  it("chama encostada na fachada: a luz sai do lado da rua", () => {
    const origin = stopAtWall({ x: 8, y: 9.2 }, { x: 8, y: 8.6 }, [], sightVolumes([cottage], []));
    assert.ok(origin.y > 9 && origin.y < 9.05);
  });
});
