// Menu do jogo (B-110): o que o Esc faz antes de abrir o menu, e os itens de cada papel.
import assert from "node:assert/strict";
import { test } from "node:test";
import { escapeGameMenu, escapeStep, menuItems, openGameMenu, sameMenu, useGameMenu, type EscapeScene } from "../../client/src/gameMenu";
import { PANEL_HOMES } from "../../client/src/components/gmLayout";
import { COMMANDS } from "../../client/src/palette/commandList";
import { letThrough } from "../../client/src/letThrough";
import { closesMenu, spendEscape, watchMenuEscape } from "../../client/src/menuEscape";
import { act, join, stateWhere, useServer } from "./helpers";

const { client } = useServer();

// Fase 2: o que foi para o menu não tem mais painel, e a busca continua achando.
test("sessão e convite moram só no menu, com comando na busca", () => {
  for (const anchor of ["session", "invite"]) assert.equal(PANEL_HOMES[anchor], undefined, anchor);
  const ids = new Set<string>(COMMANDS.map((command) => command.id));
  for (const id of ["general.menu", "general.invite", "general.save", "general.settings", "combat.clearField"]) assert.ok(ids.has(id), id);
});

const IDLE: EscapeScene = { aiming: false, tool: "move", waitingClick: false, selected: false };

test("Esc cancela uma coisa por vez, e só então abre o menu", () => {
  assert.equal(escapeStep({ aiming: true, tool: "ruler", waitingClick: true, selected: true }), "aim");
  assert.equal(escapeStep({ ...IDLE, tool: "ruler", selected: true }), "tool");
  assert.equal(escapeStep({ ...IDLE, waitingClick: true }), "waiting");
  assert.equal(escapeStep({ ...IDLE, waitingClick: true, selected: true }), "waiting");
  assert.equal(escapeStep({ ...IDLE, selected: true }), "selection");
  assert.equal(escapeStep(IDLE), "menu");
});

test("Esc que fecha uma janela não abre o menu logo em seguida", () => {
  const page = new EventTarget();
  let open = true;
  watchMenuEscape(page, (selector) => (open && selector.includes(".mantine-Modal-content") ? {} : null));
  const heard: boolean[] = [];
  page.addEventListener("keydown", (event) => {
    open = false;
    heard.push(closesMenu(event));
  });
  for (let press = 0; press < 2; press++) page.dispatchEvent(Object.assign(new Event("keydown"), { key: "Escape" }));
  assert.deepEqual(heard, [true, false]);
});

test("menu do jogo: o jogador não vê o que é do mestre, e os salvamentos automáticos são só do app", () => {
  const gmOnly = ["save", "load", "copies", "invite"] as const;
  const player = menuItems({ gm: false, app: false, host: false, tours: true, world: true, mobile: false });
  for (const item of gmOnly) assert.ok(!player.includes(item), item);
  assert.deepEqual(player, ["continue", "settings", "tours", "keys", "about", "leave"]);

  const app = menuItems({ gm: true, app: true, host: true, tours: true, world: true, mobile: false });
  assert.deepEqual(app, ["continue", "save", "load", "copies", "invite", "settings", "tours", "keys", "about", "leave"]);
  assert.ok(!menuItems({ gm: true, app: false, host: true, tours: true, world: true, mobile: false }).includes("copies"));
  assert.ok(!menuItems({ gm: true, app: true, host: false, tours: true, world: true, mobile: false }).includes("invite"));
});

test("menu do jogo: no celular não há atalhos de teclado, e entram o mapa do mundo e a tela de computador", () => {
  const phone = { gm: false, app: false, host: false, tours: true, world: true, mobile: true };
  assert.deepEqual(menuItems(phone), ["continue", "world", "settings", "tours", "desktop", "about", "leave"]);
  assert.deepEqual(menuItems({ ...phone, tours: false, world: false }), ["continue", "settings", "desktop", "about", "leave"]);
});

test("Esc já gasto no mapa não abre o menu, mesmo com uma dica aberta deixando a tecla passar", () => {
  const press = Object.assign(new Event("keydown"), { key: "Escape" });
  letThrough(press);
  spendEscape(press);
  assert.equal(closesMenu(press), true);
});

test("Esc no menu: da tela volta à lista; da lista, ou de quem foi direto à tela, fecha", () => {
  const menu = () => useGameMenu.getState();
  openGameMenu();
  openGameMenu("about");
  escapeGameMenu();
  assert.deepEqual([menu().open, menu().screen], [true, null]);
  escapeGameMenu();
  assert.equal(menu().open, false);
  openGameMenu("settings");
  escapeGameMenu();
  assert.equal(menu().open, false);
});

test("menu do jogo redesenha quando o mestre libera ou esconde o mapa do mundo, e não a cada envio", async () => {
  const gm = await client();
  await join(gm, "Mestre");
  const joined = stateWhere(gm, (state) => state.worlds.length === 0);
  await act(gm, "clock:advance", { minutes: 60 });
  const before = await joined;
  const generated = stateWhere(gm, (state) => state.worlds.length === 1);
  const result = await act(gm, "world:generate", {
    shape: "continents",
    sea: "normal",
    mountains: "normal",
    climate: "temperate",
    names: "pt-BR",
    seed: 42,
    name: "Eldora",
    style: "parchment",
  });
  assert.ok(result.ok);
  const after = { ...before, worlds: (await generated).worlds };
  assert.equal(sameMenu({ state: before }, { state: after }), false);
  assert.equal(sameMenu({ state: before }, { state: { ...before, log: [] } }), true);
});
