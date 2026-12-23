import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { PROP_KINDS, type MapProp } from "@rpg/shared";
import {
  leanVector,
  PROP_CAST,
  PROP_EXTENT,
  PropAtlas,
  propBounds,
  propRow,
  propSlotKey,
  SLOT_REACH,
  slotClassOf,
} from "../../client/src/map/props/propLayout";

/** Objetos na placa de vídeo (docs/design/objetos.md): a conta pura do atlas e das linhas. */

const tree: MapProp = { id: "a", kind: "tree", col: 5, row: 4, size: 2, rotation: 45, seed: 7, above: true, blocks: true };

describe("atlas das formas dos objetos", () => {
  it("a mesma chave fica no mesmo lugar; só a primeira vez precisa assar", () => {
    const atlas = new PropAtlas(2048, { small: 1, large: 1 });
    const first = atlas.slotFor("tree|7", "large", 1);
    const again = atlas.slotFor("tree|7", "large", 2);
    assert.ok(first && again);
    assert.equal(first.fresh, true);
    assert.equal(again.fresh, false);
    assert.deepEqual(again.slot, first.slot);
  });

  it("sementes diferentes ganham lugares diferentes", () => {
    const atlas = new PropAtlas(2048, { small: 1, large: 1 });
    const first = atlas.slotFor("tree|7", "large", 1);
    const second = atlas.slotFor("tree|8", "large", 1);
    assert.ok(first && second);
    assert.notDeepEqual(first.slot, second.slot);
  });

  it("cheio: sai a usada há mais tempo; se todas são deste quadro, não há lugar", () => {
    // lado grande na resolução 0 = 328 px: um atlas de 656 px tem 2 × 2 lugares
    const atlas = new PropAtlas(656, { small: 0, large: 1 });
    const keys = ["tree|1", "tree|2", "tree|3", "tree|4"];
    keys.forEach((key, index) => assert.ok(atlas.slotFor(key, "large", index + 1)));
    const reused = atlas.slotFor(keys[0], "large", 5);
    assert.ok(reused);
    // a 1 foi usada de novo no quadro 5; a 2 (quadro 2) é a mais antiga agora
    const newcomer = atlas.slotFor("tree|5", "large", 10);
    assert.ok(newcomer);
    assert.equal(newcomer.fresh, true);
    assert.equal(atlas.slotFor(keys[1], "large", 10)?.fresh, true, "a 2 saiu e volta assando de novo");
    // todos os lugares usados no quadro 11: não cabe mais
    const full = new PropAtlas(656, { small: 0, large: 1 });
    keys.forEach((key) => full.slotFor(key, "large", 11));
    assert.equal(full.slotFor("tree|9", "large", 11), null);
  });

  it("a resolução cai quando não cabe e volta com folga de 1/4", () => {
    const atlas = new PropAtlas(2048, { small: 1, large: 2 });
    assert.equal(atlas.tierFor({ small: 10, large: 10 }, 1), 0);
    // 2 camadas de 6 × 6 lugares grandes na resolução 0 = 72; de 12 × 12 na 1 = 288
    assert.equal(atlas.tierFor({ small: 10, large: 100 }, 1), 1);
    assert.equal(atlas.tierFor({ small: 10, large: 300 }, 1), 2);
    assert.equal(atlas.tierFor({ small: 10, large: 250 }, 1), 2, "sem folga ainda");
    assert.equal(atlas.tierFor({ small: 10, large: 200 }, 1), 1);
    assert.equal(atlas.tierFor({ small: 10, large: 60 }, 1), 1, "sem folga para a 0 ainda");
    assert.equal(atlas.tierFor({ small: 10, large: 40 }, 1), 0);
  });

  it("com poucos objetos na tela, a forma é guardada a 96 pontos por casa (B-28: letras, barras e quinas nítidas)", () => {
    const atlas = new PropAtlas(2048, { small: 1, large: 2 });
    assert.equal(atlas.tierFor({ small: 5, large: 5 }, 1), 0);
    assert.equal(atlas.sideOf("large"), 328);
    assert.equal(atlas.sideOf("small"), 192);
  });

  it("o lugar de cada resolução é 1/4 do da anterior e o alcance não muda (B-46)", () => {
    const atlas = new PropAtlas(2048, { small: 1, large: 2 });
    assert.deepEqual(
      [0, 1, 2].map((tier) => atlas.sideOf("large", tier)),
      [328, 164, 82],
    );
    assert.deepEqual(
      [0, 1, 2].map((tier) => atlas.sideOf("small", tier)),
      [192, 96, 48],
    );
    assert.ok(SLOT_REACH.large >= 1.7 && SLOT_REACH.small >= 1.0);
    for (const kind of PROP_KINDS) assert.ok(PROP_EXTENT[kind] <= SLOT_REACH[slotClassOf(kind)], kind);
  });
});

/** Assa as chaves que faltam no quadro, como o `bake` (até `budget` por quadro); devolve as assadas. */
function bakeFrame(atlas: PropAtlas, keys: string[], frame: number, budget = Infinity): string[] {
  const missing = keys.filter((key) => !atlas.touch(key, frame));
  const baked: string[] = [];
  for (const key of missing) {
    if (baked.length >= budget) break;
    const found = atlas.slotFor(key, "large", frame);
    if (!found) continue;
    atlas.baked(key);
    baked.push(key);
  }
  return baked;
}

const treeKeys = (count: number, from = 0) => Array.from({ length: count }, (_, index) => `tree|${from + index}`);

describe("troca de resolução sem piscar (B-46)", () => {
  it("dar zoom para fora: as formas antigas seguem desenháveis até as novas ficarem prontas", () => {
    const atlas = new PropAtlas(2048, { small: 1, large: 2 });
    const before = treeKeys(60);
    atlas.tierFor({ small: 0, large: before.length }, 1);
    bakeFrame(atlas, before, 1);
    // mais árvores na tela: a resolução cai e as novas são assadas 6 por quadro
    const after = treeKeys(100);
    let frame = 2;
    assert.equal(atlas.tierFor({ small: 0, large: after.length }, frame), 1);
    for (; frame < 40; frame++) {
      if (frame > 2) atlas.tierFor({ small: 0, large: after.length }, frame);
      bakeFrame(atlas, after, frame, 6);
      for (const key of before) assert.ok(atlas.drawable(key, frame), `${key} sumiu no quadro ${frame}`);
    }
    for (const key of after) assert.ok(atlas.touch(key, frame), `${key} não foi assada`);
  });

  it("dar zoom para dentro: o lugar novo não apaga forma velha de outra árvore ainda na tela", () => {
    const atlas = new PropAtlas(2048, { small: 1, large: 2 });
    const many = treeKeys(250);
    atlas.tierFor({ small: 0, large: many.length }, 1);
    bakeFrame(atlas, many, 1);
    // poucas na tela, espalhadas pelo atlas, assadas de trás para a frente (a primeira cairia em cima da 0): volta
    // para a resolução 0
    const few = many.filter((_, index) => index % 5 === 0).reverse();
    let frame = 2;
    assert.equal(atlas.tierFor({ small: 0, large: few.length }, frame), 0);
    for (; frame < 40; frame++) {
      if (frame > 2) atlas.tierFor({ small: 0, large: few.length }, frame);
      bakeFrame(atlas, few, frame, 6);
      for (const key of few) assert.ok(atlas.drawable(key, frame), `${key} sumiu no quadro ${frame}`);
    }
    for (const key of few) assert.ok(atlas.touch(key, frame), `${key} não foi assada`);
    assert.equal(atlas.settling, false, "pronta a troca, as velhas saem");
  });

  it("a sombra usa as formas velhas da faixa em volta sem travar o assar das da tela", () => {
    const atlas = new PropAtlas(2048, { small: 1, large: 2 });
    const many = treeKeys(280);
    atlas.tierFor({ small: 0, large: many.length }, 1);
    bakeFrame(atlas, many, 1);
    const few = many.filter((_, index) => index % 6 === 0).reverse();
    let frame = 2;
    for (; frame < 2 + 12; frame++) {
      atlas.tierFor({ small: 0, large: few.length }, frame);
      bakeFrame(atlas, few, frame, 6);
      for (const key of few) assert.ok(atlas.drawable(key, frame), `${key} sumiu no quadro ${frame}`);
      // a sombra pede todas (a faixa em volta da tela), depois do desenho
      for (const key of many) atlas.drawable(key, frame, false);
    }
    // 47 formas a 6 por quadro: prontas antes de a paciência (30 quadros) acabar
    for (const key of few) assert.ok(atlas.touch(key, frame), `${key} não foi assada`);
  });

  it("forma velha que ninguém pediu no quadro anterior sai", () => {
    const atlas = new PropAtlas(2048, { small: 1, large: 2 });
    atlas.tierFor({ small: 0, large: 60 }, 1);
    bakeFrame(atlas, treeKeys(60), 1);
    atlas.tierFor({ small: 0, large: 100 }, 2);
    assert.equal(atlas.settling, true);
    atlas.tierFor({ small: 0, large: 100 }, 4);
    assert.equal(atlas.settling, false);
    assert.equal(atlas.drawable("tree|0", 4), null);
  });
});

describe("linha de dados de cada objeto", () => {
  const slot = { layer: 1, x: 164, y: 328, side: 164 };

  it("leva posição, tamanho, giro em radianos, tipo, semente, base e o lugar no atlas", () => {
    const row = propRow({ prop: tree, base: 2.8, faded: false, floating: false, drag: null }, slot);
    assert.equal(row.length, 12);
    assert.deepEqual([...row.slice(0, 3)], [5, 4, 2]);
    assert.ok(Math.abs(row[3] - Math.PI / 4) < 1e-6);
    assert.equal(row[4], PROP_KINDS.indexOf("tree"));
    assert.equal(row[5], 7);
    assert.ok(Math.abs(row[6] - 2.8) < 1e-6);
    assert.equal(row[7], 0);
    assert.deepEqual([...row.slice(8)], [1, 164, 328, 164]);
  });

  it("arrastado usa a posição do arrasto; transparente vai como 1", () => {
    const row = propRow({ prop: tree, base: 0, faded: true, floating: false, drag: { col: 9, row: 1.5, size: 1, rotation: 90 } }, slot);
    assert.deepEqual([...row.slice(0, 3)], [9, 1.5, 1]);
    assert.ok(Math.abs(row[3] - Math.PI / 2) < 1e-6);
    assert.equal(row[7], 1);
  });

  it("boiando na água vai como 2 (transparente, só a copa, vale mais)", () => {
    assert.equal(propRow({ prop: tree, base: 0, faded: false, floating: true, drag: null }, slot)[7], 2);
    assert.equal(propRow({ prop: tree, base: 0, faded: true, floating: true, drag: null }, slot)[7], 1);
  });

  it("a caixa cobre o desenho inteiro girado", () => {
    const box = propBounds(tree, null);
    const half = PROP_EXTENT.tree * 2 * Math.SQRT2;
    assert.ok(Math.abs(box.left - (5 - half)) < 1e-6);
    assert.ok(Math.abs(box.right - (5 + half)) < 1e-6);
    assert.ok(Math.abs(box.top - (4 - half)) < 1e-6);
    assert.ok(Math.abs(box.bottom - (4 + half)) < 1e-6);
  });

  it("todo tipo tem altura de sombra definida", () => {
    for (const kind of PROP_KINDS) assert.ok(PROP_CAST[kind] > 0, kind);
    assert.equal(PROP_CAST.tree, 1.25);
    assert.equal(PROP_CAST.cart, 0.55);
  });
});

describe("objetos em pé giram com o objeto (B-28)", () => {
  it("cada giro de um objeto em pé é uma forma à parte; os deitados não dependem do giro", () => {
    assert.notEqual(propSlotKey("signpost", 3, 0), propSlotKey("signpost", 3, 90));
    assert.equal(propSlotKey("signpost", 3, 360), propSlotKey("signpost", 3, 0));
    assert.equal(propSlotKey("signpost", 3, -90), propSlotKey("signpost", 3, 270));
    assert.equal(propSlotKey("crate", 3, 0), propSlotKey("crate", 3, 90));
  });

  it("a subida da tela volta girada ao contrário do objeto", () => {
    const close = ([x, y]: [number, number], [ex, ey]: [number, number]) => assert.ok(Math.abs(x - ex) < 1e-9 && Math.abs(y - ey) < 1e-9, `${x}, ${y}`);
    close(leanVector(0), [0, -0.5]);
    // o desenho gira o objeto por mat2(c, s, -s, c): com 90°, o x do objeto vai para o +y do mapa; a tela sobe em -x
    close(leanVector(90), [-0.5, 0]);
    close(leanVector(180), [0, 0.5]);
  });
});
