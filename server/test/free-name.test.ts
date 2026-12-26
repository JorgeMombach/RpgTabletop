import assert from "node:assert/strict";
import { it } from "node:test";
import { freeName } from "../../client/src/freeName";

it("nome sugerido pula os que já existem, sem diferenciar maiúsculas", () => {
  const nameOf = (number: number) => `Cena ${number}`;
  assert.equal(freeName([], 1, nameOf), "Cena 1");
  assert.equal(freeName(["Cena 1", "cena 3 "], 3, nameOf), "Cena 4");
  assert.equal(freeName(["Cripta"], 2, nameOf), "Cena 2");
});
