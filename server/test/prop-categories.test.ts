import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { PROP_KINDS, type PropKind } from "@rpg/shared";
import { en } from "../../client/src/i18n/en";
import { es } from "../../client/src/i18n/es";
import { ptBR } from "../../client/src/i18n/pt-BR";
import {
  addRecentProp,
  findProps,
  PROP_CATEGORIES,
  PROP_CATEGORY,
  PROP_CATEGORY_LABEL,
  propsOfCategory,
  readPropCatalog,
  RECENT_PROPS,
} from "../../client/src/map/props/propCategories";
import { PROP_LABEL } from "../../client/src/map/props/propLabels";

// Objetos por categoria (B-76, docs/design/objetos.md).
describe("categorias dos objetos", () => {
  it("todo objeto aparece uma vez, e nenhuma categoria fica vazia", () => {
    const shown = PROP_CATEGORIES.flatMap((category) => propsOfCategory(category));
    assert.deepEqual([...shown].sort(), [...PROP_KINDS].sort());
    for (const category of PROP_CATEGORIES) assert.ok(propsOfCategory(category).length > 0, `${category} está vazia`);
  });

  it("nenhuma categoria passa das três fileiras de seis que o painel reserva", () => {
    for (const category of PROP_CATEGORIES) assert.ok(propsOfCategory(category).length <= 18, `${category} não cabe sem rolar`);
  });

  it("nome nos três idiomas", () => {
    for (const category of PROP_CATEGORIES) {
      const key = PROP_CATEGORY_LABEL[category];
      for (const texts of [ptBR, en, es]) assert.ok(texts[key], `falta ${key}`);
    }
  });
});

describe("busca no painel Objetos", () => {
  const find = (query: string) =>
    findProps(
      query,
      (kind) => ptBR[PROP_LABEL[kind]],
      (category) => ptBR[PROP_CATEGORY_LABEL[category]],
    );

  it("acha sem acento, em qualquer categoria, com quem começa pelo texto na frente", () => {
    assert.deepEqual(find("arvore"), ["tree"]);
    const found = find("barr");
    assert.deepEqual(new Set(found), new Set<PropKind>(["barrel", "barrelBroken", "aleCask", "tent", "marketStall"]));
    assert.equal(find("mesa")[0], "table");
    // no empate, o nome mais curto: Barril antes de Barris de chope
    assert.equal(found[0], "barrel");
  });

  it("o nome da categoria traz os objetos dela", () => {
    assert.deepEqual([...find("fazenda")].sort(), [...propsOfCategory("farm")].sort());
  });

  it("sem resultado, lista vazia", () => {
    assert.deepEqual(find("dragão"), []);
  });
});

describe("usados há pouco", () => {
  it("o novo entra na frente, e o mais antigo sai", () => {
    let recent: readonly PropKind[] = [];
    for (const kind of ["tree", "barrel", "crate", "table", "bed", "well", "cart"] as const) recent = addRecentProp(recent, kind);
    assert.equal(recent.length, RECENT_PROPS);
    assert.deepEqual(recent, ["cart", "well", "bed", "table", "crate", "barrel"]);
  });

  it("quem já está na linha não muda de lugar", () => {
    const recent: readonly PropKind[] = ["tree", "barrel", "crate"];
    assert.equal(addRecentProp(recent, "crate"), recent);
  });
});

describe("o que o navegador guardou do catálogo", () => {
  it("volta igual", () => {
    assert.deepEqual(readPropCatalog(JSON.stringify({ category: "city", recent: ["well", "tree"] })), { category: "city", recent: ["well", "tree"] });
  });

  it("nada, estragado ou de outra versão: usa o que servir e não quebra", () => {
    const fresh = { category: PROP_CATEGORIES[0], recent: [] };
    for (const saved of [null, "", "{", "null", "3", "[]", JSON.stringify({ category: "naves", recent: "tree" })])
      assert.deepEqual(readPropCatalog(saved), fresh, String(saved));
    const mixed = JSON.stringify({ category: "farm", recent: ["tree", "nave", 3, "tree", "barrel"] });
    assert.deepEqual(readPropCatalog(mixed), { category: "farm", recent: ["tree", "barrel"] });
  });

  it("a categoria de cada objeto é uma das do painel", () => {
    for (const kind of PROP_KINDS) assert.ok(PROP_CATEGORIES.includes(PROP_CATEGORY[kind]));
  });
});
