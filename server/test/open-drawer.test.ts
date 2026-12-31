import assert from "node:assert/strict";
import { test } from "node:test";
import { PANEL_HOMES } from "../../client/src/components/gmLayout";
import { drawerOf } from "../../client/src/components/open/drawers";

test("mapa aberto: todo painel do mestre tem gaveta, e a que já está aberta não troca à toa (ADR-32)", () => {
  for (const [anchor, homes] of Object.entries(PANEL_HOMES)) assert.equal(drawerOf(anchor, true, null), homes[0].tab, anchor);
  assert.equal(drawerOf("tables", true, "table"), "table");
  assert.equal(drawerOf("log", true, "combat"), "chat");
});

test("mapa aberto: os painéis do jogador têm gaveta; a ficha e os dados não moram em nenhuma", () => {
  assert.equal(drawerOf("allies", false, null), "party");
  assert.equal(drawerOf("players", false, null), "party");
  assert.equal(drawerOf("initiative", false, null), "combat");
  assert.equal(drawerOf("effects", false, null), "combat");
  assert.equal(drawerOf("log", false, null), "chat");
  assert.equal(drawerOf("selected", false, null), null);
});
