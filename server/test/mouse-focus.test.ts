import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { clickFreesFocus } from "../../client/src/components/focusRule";

/** O clique num seletor solta as setas do mapa (B-84 e pendências da 0.31). */
describe("foco depois do clique num seletor", () => {
  const onPanel = () => null;
  const inPopup = (selector: string) => (selector.includes(".mantine-Popover-dropdown") ? {} : null);

  it("o clique do mouse solta o foco; a troca pelas setas, não", () => {
    assert.equal(clickFreesFocus(1, onPanel), true);
    assert.equal(clickFreesFocus(0, onPanel), false);
  });

  it("numa janelinha o foco fica, para o Esc fechá-la", () => {
    assert.equal(clickFreesFocus(1, inPopup), false);
  });
});
