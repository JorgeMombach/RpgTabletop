// Fluxos da B-71 que a tela decide sem precisar dela: o convite de dano e para quem serve cada endereço.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { ActionResult } from "@rpg/shared";
import { offerIsOver } from "../../client/src/damageOffer";
import { inviteReach } from "../../client/src/inviteReach";
import { act, join, useServer } from "./helpers";
import { viewFor } from "../src/view";

const { ctx, client } = useServer();

function idOf(result: ActionResult): string {
  assert.ok(result.ok, result.ok ? "" : result.error);
  const [id] = result.ids ?? [];
  assert.ok(id);
  return id;
}

/** O que o mestre recebe agora. */
function seenByGm() {
  const { store } = ctx.server;
  const gm = [...store.players.values()].find(({ role }) => role === "gm");
  assert.ok(gm);
  return structuredClone(viewFor(store, gm, { port: 0, addresses: [], gmKey: "" }));
}

/** Um ataque do mestre num goblin, com a luta andando, e o convite de dano dele. */
async function attacked() {
  const gm = await client();
  await join(gm, "Mestre");
  const player = await client("10.53.0.1");
  await join(player, "Ana");
  const [goblin, orc] = [
    idOf(await act(gm, "mob:add", { name: "Goblin", hpMax: 7, dexMod: 0 })),
    idOf(await act(gm, "mob:add", { name: "Orc", hpMax: 15, dexMod: 0 })),
  ];
  for (const [id, value] of [[goblin, 20] as const, [orc, 10] as const]) assert.ok((await act(gm, "init:set", { id, value })).ok);
  assert.ok((await act(gm, "combat:start", {})).ok);
  const logId = idOf(await act(gm, "dice:roll", { expr: "1d20+4", kind: "attack", targetIds: [goblin] }));
  const state = seenByGm();
  const offer = { logId, authorId: state.self.id, turn: state.battle.combat.turn };
  assert.equal(offerIsOver(state, offer), false);
  return { gm, player, goblin, offer };
}

describe("convite de dano depois do ataque (B-71)", () => {
  it("continua com dado solto e chat, e acaba com o dano", async () => {
    const { gm, goblin, offer } = await attacked();
    assert.ok((await act(gm, "dice:roll", { expr: "1d6" })).ok);
    assert.equal(offerIsOver(seenByGm(), offer), false);
    assert.ok((await act(gm, "dice:roll", { expr: "1d6", kind: "damage", targetIds: [goblin] })).ok);
    assert.equal(offerIsOver(seenByGm(), offer), true);
  });

  it("acaba quando o ataque é marcado como erro", async () => {
    const { gm, offer } = await attacked();
    assert.ok((await act(gm, "roll:outcome", { logId: offer.logId, outcome: "hit" })).ok);
    assert.equal(offerIsOver(seenByGm(), offer), false);
    assert.ok((await act(gm, "roll:outcome", { logId: offer.logId, outcome: "miss" })).ok);
    assert.equal(offerIsOver(seenByGm(), offer), true);
  });

  it("acaba quando a vez passa", async () => {
    const { gm, offer } = await attacked();
    assert.ok((await act(gm, "combat:next", {})).ok);
    assert.equal(offerIsOver(seenByGm(), offer), true);
  });
});

describe("para quem serve o endereço do convite (B-71)", () => {
  it("separa a rede de casa, a VPN e o configurado", () => {
    const reach = (label: string) => inviteReach({ label, url: "http://192.168.0.10:3000" });
    assert.deepEqual(["Ethernet", "Wi-Fi", "Tailscale (tun0)", "Radmin VPN", "ZeroTier One [abc]", "Configurado"].map(reach), [
      "home",
      "home",
      "vpn",
      "vpn",
      "vpn",
      "set",
    ]);
  });
});
