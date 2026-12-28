import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { LIMITS, versionsOf, type LootEntry, type LootInput } from "@rpg/shared";
import {
  emptyRow,
  fromRows,
  isHealingRow,
  lootFromEntry,
  mergeLoot,
  toRows,
  weaponsOf,
  type ItemLoot,
  type ItemRow,
  type LootRow,
} from "../../client/src/lootRows";
import { parseLoot } from "../src/actions/chests";
import { catalogItem, ITEM_CATALOG } from "../src/catalog/srd51";

// Linhas do editor de baú (B-100): abrir, juntar e salvar sem perder o que veio do catálogo.
const LANGS = ["pt-BR", "en", "es"] as const;
const fromCatalog = (id: string, damage?: string, lang: (typeof LANGS)[number] = "pt-BR"): ItemLoot => {
  const entry = catalogItem(id) ?? assert.fail(`sem ${id}`);
  return lootFromEntry(entry, { lang, qty: 1, damage: damage ?? entry.damage ?? "" });
};
const withIds = (loot: LootInput[]): LootEntry[] => loot.map((entry, index) => ({ ...entry, id: `loot-${index}` }));
const rowsOf = (...loot: LootInput[]): LootRow[] => toRows(withIds(loot));
const itemRow = (row: LootRow | undefined): ItemRow => (row && row.kind !== "coins" ? row : assert.fail("não é item"));

describe("linhas do editor de baú", () => {
  it("abrir e salvar sem mexer devolve o mesmo loot", () => {
    const loot: LootInput[] = [
      { kind: "coins", coins: { gp: 90, sp: 5 } },
      fromCatalog("srd:shield"),
      { ...fromCatalog("srd:longsword"), kind: "weapon", bonus: 5, note: "do capitão" },
      { kind: "item", name: "Corda", qty: 2 },
      { kind: "weapon", name: "Clava", qty: 1, bonus: 0 },
    ];
    assert.deepEqual(fromRows(rowsOf(...loot)), loot);
  });

  it("editar nome, quantidade e nota guarda origem, CA, peso e preço", () => {
    const [row] = rowsOf(fromCatalog("srd:shield"));
    const [saved] = fromRows([{ ...itemRow(row), name: " Escudo do rei ", qty: "2", note: " brasão " }]);
    assert.deepEqual(saved, { ...fromCatalog("srd:shield"), name: "Escudo do rei", qty: 2, note: "brasão" });
  });

  it("linha em branco não inventa campo", () => {
    assert.deepEqual(fromRows([emptyRow("item"), emptyRow("weapon")]), [
      { kind: "item", name: "", qty: 1 },
      { kind: "weapon", name: "", qty: 1 },
    ]);
  });
});

describe("linha não identificada", () => {
  const LONGSWORD = "srd:weapon-plus/2/longsword";
  const hidden = (loot: ItemLoot, appearance: string): LootInput => {
    const { kind: _kind, qty, ...secret } = loot;
    return { kind: "item", name: appearance, qty, secret };
  };

  it("a linha mostra os dados reais, e o baú guarda a aparência com o resto no segredo", () => {
    const real = fromCatalog(LONGSWORD);
    const row: ItemRow = { ...itemRow(rowsOf(real)[0]), appearance: " Espada com runas " };
    assert.equal(row.name, "Espada Longa +2");
    const saved = fromRows([row]);
    assert.deepEqual(saved, [hidden(real, "Espada com runas")]);
    const [{ id: _id, ...opened }] = withIds(saved);
    assert.deepEqual(toRows([{ ...opened, id: "x" }]), [{ ...row, appearance: "Espada com runas" }], "volta como arma, com tudo");
  });

  it("abrir e salvar sem mexer devolve o mesmo, para arma, item, poção e bônus zero", () => {
    const loot: LootInput[] = [
      hidden({ ...fromCatalog(LONGSWORD), qty: 2, note: "do capitão" }, "Espada com runas"),
      hidden(fromCatalog("srd:shield"), "Escudo velho"),
      hidden({ kind: "item", name: "Anel de Proteção", qty: 1 }, "Anel de prata"),
      hidden({ kind: "weapon", name: "Clava", qty: 1, bonus: 0 }, "Pau"),
      hidden({ kind: "weapon", name: "Poção de cura", qty: 3, damage: "2d4+2", element: "cura" }, "Frasco vermelho"),
    ];
    const rows = rowsOf(...loot);
    assert.deepEqual(
      rows.map((row) => row.kind),
      ["weapon", "item", "item", "weapon", "weapon"],
    );
    assert.ok(isHealingRow(itemRow(rows[4])));
    assert.deepEqual(fromRows(rows), loot);
    assert.deepEqual(
      loot.map((entry) => parseLoot(entry)),
      loot,
      "o servidor guarda igual",
    );
  });

  it("desmarcar volta ao loot comum", () => {
    const real = fromCatalog(LONGSWORD);
    const row = itemRow(rowsOf(hidden(real, "Espada com runas"))[0]);
    assert.deepEqual(fromRows([{ ...row, appearance: null }]), [real]);
  });

  it("o do catálogo não some nela; só a igual em tudo, com a mesma aparência, soma", () => {
    const real = fromCatalog(LONGSWORD);
    const unidentified = hidden(real, "Espada com runas");
    const rows = rowsOf(unidentified);
    assert.equal(mergeLoot(rows, [real]).rows.length, 2);
    assert.equal(mergeLoot(rows, [hidden(real, "Outra espada")]).rows.length, 2);
    const { rows: summed } = mergeLoot(rows, [unidentified]);
    assert.deepEqual(
      summed.map((row) => itemRow(row).qty),
      [2],
    );
    assert.equal(mergeLoot(rowsOf(real), [unidentified]).rows.length, 2);
  });
});

describe("item do catálogo como loot", () => {
  it("com dano é arma, com o dano escolhido; sem dano é item", () => {
    assert.deepEqual(fromCatalog("srd:longsword", " 1d10 "), {
      kind: "weapon",
      name: "Espada Longa",
      qty: 1,
      damage: "1d10",
      element: "corte",
      source: "srd:longsword",
      weight: 3,
      price: { amount: 15, coin: "gp" },
    });
    assert.deepEqual(fromCatalog("srd:shield"), {
      kind: "item",
      name: "Escudo",
      qty: 1,
      source: "srd:shield",
      ac: "+2",
      weight: 6,
      price: { amount: 10, coin: "gp" },
    });
    assert.equal(fromCatalog("srd:blowgun").kind, "item", "arma sem dano no catálogo");
    assert.equal(fromCatalog("srd:acid-vial").kind, "weapon", "frasco que dá dano");
    const noDamage = fromCatalog("srd:longsword", "");
    assert.equal(noDamage.kind, "item");
    assert.equal("element" in noDamage, false, "sem dano, sem efeito");
  });

  it("poção de cura vai com dado, efeito, peso e origem, e é item de cura", () => {
    const potion = fromCatalog("srd:potion-of-healing/greater");
    assert.deepEqual(potion, {
      kind: "weapon",
      name: "Poção de Cura Maior",
      qty: 1,
      damage: "4d4+4",
      element: "cura",
      source: "srd:potion-of-healing/greater",
    });
    assert.equal(fromCatalog("srd:potion-of-healing/common").weight, 0.5);
    const [row] = rowsOf(potion);
    assert.equal(isHealingRow(itemRow(row)), true);
    assert.equal(isHealingRow(itemRow(rowsOf(fromCatalog("srd:weapon-plus/2/longsword"))[0])), false);
    assert.equal(isHealingRow(emptyRow("weapon")), false);
  });

  it("o servidor aceita todo item, em todas as versões, nos três idiomas, sem cortar nada", () => {
    for (const { id } of ITEM_CATALOG.flatMap((item) => versionsOf(item, catalogItem))) {
      for (const lang of LANGS) {
        const loot = fromCatalog(id, undefined, lang);
        assert.deepEqual(parseLoot(loot), loot, `${id} ${lang}`);
        assert.deepEqual(fromRows(rowsOf(loot)), [loot], `${id} ${lang}`);
      }
    }
  });
});

describe("juntar loot na lista", () => {
  it("igual em tudo soma; dano diferente ou item sem peso e preço, não", () => {
    const sword = fromCatalog("srd:longsword");
    const typed: LootInput = { kind: "weapon", name: "Espada Longa", qty: 1, damage: "1d8" };
    const { rows, left } = mergeLoot(rowsOf(sword), [sword, fromCatalog("srd:longsword", "1d10"), typed, typed]);
    assert.equal(left, 0);
    assert.deepEqual(
      rows.map((row) => [itemRow(row).qty, itemRow(row).damage, itemRow(row).kept.source]),
      [
        [2, "1d8", "srd:longsword"],
        [1, "1d10", "srd:longsword"],
        [2, "1d8", undefined],
      ],
    );
  });

  it("compara o que a pessoa digitou, sem os espaços; o bônus pode estar como texto", () => {
    const typed: ItemRow = { ...emptyRow("weapon"), name: "Clava ", bonus: "2", damage: " 1d4", qty: "3" };
    const { rows } = mergeLoot([typed], [{ kind: "weapon", name: "Clava", qty: 2, bonus: 2, damage: "1d4" }]);
    assert.deepEqual([rows.length, itemRow(rows[0]).qty], [1, 5]);
    assert.equal(typed.qty, "3", "a lista de antes não muda");
  });

  it("moedas somam numa linha só, que entra em cima", () => {
    const { rows } = mergeLoot(rowsOf({ kind: "item", name: "Corda", qty: 1 }), [
      { kind: "coins", coins: { gp: 5 } },
      { kind: "coins", coins: { gp: 7, cp: 1 } },
    ]);
    assert.deepEqual(fromRows(rows)[0], { kind: "coins", coins: { gp: 12, cp: 1 } });
    assert.equal(rows.length, 2);
  });

  it("lista cheia: item novo fica de fora e é contado; o repetido ainda soma, até o teto", () => {
    const stones = Array.from({ length: LIMITS.loot - 1 }, (_, index): LootInput => ({ kind: "item", name: `Pedra ${index}`, qty: 1 }));
    const full = rowsOf(fromCatalog("srd:shield"), ...stones);
    const { rows, left } = mergeLoot(full, [fromCatalog("srd:longsword"), { ...fromCatalog("srd:shield"), qty: 2 }]);
    assert.deepEqual([rows.length, left, itemRow(rows[0]).qty], [LIMITS.loot, 1, 3]);
    const capped = mergeLoot(rows, [{ ...fromCatalog("srd:shield"), qty: LIMITS.itemQty }]);
    assert.equal(itemRow(capped.rows[0]).qty, LIMITS.itemQty);
  });
});

describe("armas dos abatidos", () => {
  it("levam o efeito do ataque; só os iguais em tudo somam", () => {
    const scimitar = { id: "a", name: "Cimitarra", bonus: 4, damage: "1d6+2", element: "corte" } as const;
    const goblin = { attacks: [scimitar] };
    const burning = { attacks: [{ ...scimitar, element: "fogo" as const }] };
    const rows = weaponsOf([goblin, goblin, burning, {}]);
    assert.deepEqual(fromRows(rows), [
      { kind: "weapon", name: "Cimitarra", qty: 2, bonus: 4, damage: "1d6+2", element: "corte" },
      { kind: "weapon", name: "Cimitarra", qty: 1, bonus: 4, damage: "1d6+2", element: "fogo" },
    ]);
  });
});
