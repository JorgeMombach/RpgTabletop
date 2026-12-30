// Correções do QA de aparência (B-106): o que a tela decide sem precisar dela.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { ClientState } from "@rpg/shared";
import { restoreChatText, setChatDraft, useChatDraft } from "../../client/src/chatDraft";
import { fightComing, fightStep, owedInitiative } from "../../client/src/components/open/fightStep";
import { closesMenu, watchMenuEscape } from "../../client/src/menuEscape";

const key = (name: string) => Object.assign(new Event("keydown"), { key: name });

test("Esc com um menu aberto só fecha o menu; o seguinte já é do mapa", () => {
  const page = new EventTarget();
  let open: object | null = {};
  watchMenuEscape(page, () => open);
  // O menu some no caminho da tecla: quem ouve depois ainda tem que saber.
  const heard: boolean[] = [];
  page.addEventListener("keydown", (event) => {
    open = null;
    heard.push(closesMenu(event));
  });
  for (const name of ["Escape", "Escape"]) page.dispatchEvent(key(name));
  open = {};
  page.dispatchEvent(key("v"));
  assert.deepEqual(heard, [true, false, false]);
});

test("a mensagem não enviada mora fora do campo, e a recusada volta para ele", () => {
  setChatDraft({ to: "gm", text: "pela metade" });
  assert.deepEqual(useChatDraft.getState(), { to: "gm", text: "pela metade" });
  setChatDraft({ text: "" });
  restoreChatText("recusada");
  assert.equal(useChatDraft.getState().text, "recusada");
  setChatDraft({ text: "nova" });
  restoreChatText("recusada");
  assert.equal(useChatDraft.getState().text, "recusada nova");
});

test("mapa aberto: o botão da luta começa só com a ordem à vista e alguém nela", () => {
  assert.equal(fightStep([], false), "show");
  assert.equal(fightStep([], true), "show");
  assert.equal(fightStep(["a"], false), "show");
  assert.equal(fightStep(["a"], true), "start");
});

test("mapa aberto: o jogador é avisado da iniciativa que falta, só dos personagens dele", () => {
  const ally = (id: string, ownerId: string, initiative: number | null) => ({ id, ownerId, initiative });
  const table = (role: string, active: boolean, order: string[] = [], round = 0) =>
    ({
      self: { id: "ana", role },
      allies: [ally("lyra", "ana", null), ally("lobo", "ana", 12), ally("thorin", "beto", null)],
      battle: { combat: { active, order, round, turnIndex: 0 } },
    }) as unknown as ClientState;
  const owed = (state: ClientState) => owedInitiative(state).map(({ id }) => id);
  assert.deepEqual(owed(table("player", false)), ["lyra"]);
  assert.deepEqual(owed(table("player", true)), []);
  assert.deepEqual(owed(table("gm", false)), []);
  assert.equal(fightComing(table("player", false).battle), false);
  assert.equal(fightComing(table("player", false, ["lobo"]).battle), true);
  // *Iniciativa de novo* no meio da luta esvazia a ordem, mas a rodada fica.
  assert.equal(fightComing(table("player", false, [], 2).battle), true);
});
