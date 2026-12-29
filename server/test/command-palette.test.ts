import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { effectCenter, INDOOR_MATERIALS, PROP_KINDS, STREET_MATERIALS, TERRAINS } from "@rpg/shared";
import { en } from "../../client/src/i18n/en";
import { es } from "../../client/src/i18n/es";
import { ptBR, type MessageKey } from "../../client/src/i18n/pt-BR";
import { COMMANDS, GAME_ITEM_COVERS, NOT_IN_PALETTE, TOOL_KEYS, hotkeyOf, type CommandId } from "../../client/src/palette/commandList";
import { gameNames, type GameName, type NameTexts } from "../../client/src/palette/gameNames";
import { matchScore, rankResults, RESULT_LIMIT } from "../../client/src/palette/search";
import { MODE_TABS, PANEL_HOMES, panelHome } from "../../client/src/components/gmLayout";
import { journalFor, viewFor } from "../src/view";
import { act, join as joinTable, useServer, type Client } from "./helpers";

// Registro único de comandos e busca Ctrl+K (B-32, docs/design/fluxos.md, direção D).
describe("busca de ações: registro de comandos", () => {
  it("cada comando tem id único e nome nos três idiomas", () => {
    const ids = COMMANDS.map((command) => command.id);
    assert.equal(new Set(ids).size, ids.length, "id repetido no registro");
    for (const command of COMMANDS) {
      assert.ok(ptBR[command.label], `${command.id}: falta "${command.label}" em pt-BR`);
      assert.ok(en[command.label], `${command.id}: falta "${command.label}" em inglês`);
      assert.ok(es[command.label], `${command.id}: falta "${command.label}" em espanhol`);
    }
  });

  it("a mesma tecla só serve a dois comandos nos casos combinados", () => {
    // Uma tecla com dois donos só onde o contexto decide: K = Condições com token escolhido, senão Piso; N = Próximo
    // turno em combate, senão Relevo.
    const shared = new Set(["k:token.conditions|tool.floor", "n:tool.relief|combat.next"]);
    const owners = new Map<string, CommandId[]>();
    for (const command of COMMANDS) {
      const hotkey = hotkeyOf(command.id);
      if (!hotkey || ("hintOnly" in command && command.hintOnly)) continue;
      const slot = `${hotkey.shift ? "shift+" : ""}${hotkey.key}`;
      owners.set(slot, [...(owners.get(slot) ?? []), command.id]);
    }
    for (const [slot, ids] of owners) {
      if (ids.length > 1) assert.ok(shared.has(`${slot}:${ids.join("|")}`), `tecla ${slot} repetida: ${ids.join(", ")}`);
    }
  });

  it("as teclas saem como o navegador manda", () => {
    assert.deepEqual(hotkeyOf("combat.prev"), { key: "n", shift: true });
    assert.deepEqual(hotkeyOf("token.remove"), { key: "Delete", shift: false });
    assert.deepEqual(hotkeyOf("view.zoomOut"), { key: "-", shift: false });
    assert.equal(hotkeyOf("token.step"), null, "setas são gesto, não uma tecla só");
    assert.equal(TOOL_KEYS.walls, "G");
    assert.equal(TOOL_KEYS.calibrate, undefined);
  });
});

/** Arquivos .ts/.tsx do client, fora das ferramentas de medição e de desenvolvimento e da própria busca. */
function clientSources(dir = CLIENT_SRC): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return ["bench", "dev", "palette"].includes(entry.name) ? [] : clientSources(path);
    return /\.tsx?$/.test(entry.name) ? [path] : [];
  });
}

const CLIENT_SRC = fileURLToPath(new URL("../../client/src", import.meta.url));

// "A busca tem que cobrir o sistema todo" (decisão do dono, B-32): toda ação do servidor que um botão, menu ou tecla
// chama tem um comando que chega até ela, ou está nas exceções com o motivo.
describe("busca de ações: cobertura do sistema", () => {
  const called = new Map<string, string>();
  for (const file of clientSources()) {
    for (const match of readFileSync(file, "utf8").matchAll(/\bact\("([a-zA-Z]+:[a-zA-Z]+)"/g)) called.set(match[1], relative(CLIENT_SRC, file));
  }
  const covered = new Set<string>([...COMMANDS.flatMap((command) => ("covers" in command ? [...command.covers] : [])), ...GAME_ITEM_COVERS]);

  it("acha as ações chamadas pelo client (a busca no código funciona)", () => {
    assert.ok(called.size > 100, `só ${called.size} ações achadas`);
    assert.ok(called.has("combat:next") && called.has("wall:add"));
  });

  it("toda ação chamada pelo client tem comando ou motivo para ficar fora", () => {
    const missing = [...called].filter(([action]) => !covered.has(action) && !(action in NOT_IN_PALETTE)).map(([action, file]) => `${action} (${file})`);
    assert.deepEqual(missing, [], "ação sem comando na busca: ponha em `covers` de um comando (commandList.ts) ou em NOT_IN_PALETTE");
  });

  it("tudo o que o grupo escolhido faz tem um comando próprio, não só o painel (B-86)", () => {
    const direct = new Set<string>(COMMANDS.flatMap((command) => (command.group === "token" && "covers" in command ? [...command.covers] : [])));
    // O desfazer da vida e o da remoção ficam onde a ação acabou de acontecer: no painel e no aviso.
    const groupActions = [...called.keys()].filter((action) => action.startsWith("group:") && action !== "group:hpUndo" && action !== "group:restore");
    assert.ok(groupActions.length >= 5);
    assert.deepEqual(
      groupActions.filter((action) => !direct.has(action)),
      [],
    );
  });

  it("exceção não sobra: nada coberto e fora ao mesmo tempo, nada que o client não chama mais", () => {
    for (const action of Object.keys(NOT_IN_PALETTE)) {
      assert.ok(!covered.has(action), `${action} tem comando e também está nas exceções`);
      assert.ok(called.has(action), `${action} está nas exceções, mas o client não chama mais`);
    }
  });

  it("todo painel com âncora tem comando para ir até ele", () => {
    const anchors = new Set<string>();
    for (const file of clientSources()) {
      for (const match of readFileSync(file, "utf8").matchAll(/\banchor="([a-z-]+)"/g)) anchors.add(match[1]);
    }
    const reached = new Set<string>(COMMANDS.flatMap((command) => ("panel" in command ? [command.panel.anchor] : [])));
    assert.deepEqual(
      [...anchors].filter((anchor) => !reached.has(anchor)),
      [],
    );
    assert.deepEqual(
      [...reached].filter((anchor) => !anchors.has(anchor)),
      [],
      "comando leva a um painel que não existe",
    );
  });

  it("toda ferramenta do mapa tem comando (menos a calibração, que é um passo do painel Mapa)", () => {
    const source = readFileSync(join(CLIENT_SRC, "map", "mapTool.ts"), "utf8");
    const tools = [...source.matchAll(/"([a-z]+)"/g)].map((match) => match[1]).filter((tool) => tool !== "calibrate");
    const withCommand = new Set<string>(COMMANDS.flatMap((command) => ("tool" in command ? [command.tool] : [])));
    assert.deepEqual(
      tools.filter((tool) => !withCommand.has(tool)),
      [],
    );
  });
});

// Modos Preparar e Jogar (B-32): quem leva a um painel do mestre lê a casa dele em gmLayout.ts.
describe("modos do mestre: onde mora cada painel", () => {
  const gmPanels = COMMANDS.flatMap((command) => ("panel" in command && "gm" in command && command.gm ? [command.panel.anchor] : []));

  it("todo painel do mestre tem casa, e toda casa é uma aba do modo dela", () => {
    assert.deepEqual(
      gmPanels.filter((anchor) => !PANEL_HOMES[anchor]),
      [],
    );
    for (const [anchor, homes] of Object.entries(PANEL_HOMES)) {
      for (const home of homes) assert.ok(MODE_TABS[home.mode].includes(home.tab), `${anchor}: aba ${home.tab} não é do modo ${home.mode}`);
    }
  });

  it("casa sem comando não existe (âncora antiga, painel removido)", () => {
    const panels = new Set<string>(COMMANDS.flatMap((command) => ("panel" in command ? [command.panel.anchor] : [])));
    assert.deepEqual(
      Object.keys(PANEL_HOMES).filter((anchor) => !panels.has(anchor)),
      [],
    );
  });

  it("Tabelas fica no modo aberto; o resto vai para a casa dele", () => {
    assert.deepEqual(panelHome("tables", "prepare"), { mode: "prepare", tab: "table" });
    assert.deepEqual(panelHome("tables", "play"), { mode: "play", tab: "scene" });
    assert.deepEqual(panelHome("bestiary", "play"), { mode: "prepare", tab: "bestiary" });
    assert.equal(panelHome("dice", "play"), null);
  });
});

describe("busca de ações: nota do texto digitado", () => {
  it("armadilha acha a zona, e ponto acha o marcador, nos três idiomas (B-98)", () => {
    const found = (texts: Partial<Record<MessageKey, string>>, query: string) =>
      COMMANDS.filter((command) => matchScore(query, texts[command.label] ?? "", ("words" in command && texts[command.words]) || "") >= 0).map(({ id }) => id);
    for (const query of ["armadilha", "emboscada"]) assert.ok(found(ptBR, query).includes("tool.zone"), query);
    for (const query of ["ponto", "local", "nota", "lembrete"]) assert.ok(found(ptBR, query).includes("tool.marker"), query);
    assert.ok(found(en, "note").includes("tool.marker"));
    assert.ok(found(es, "punto").includes("tool.marker"));
  });

  it("ignora acento e maiúscula", () => {
    assert.ok(matchScore("camera", "Câmera segue a vez", "Este dispositivo") > 0);
    assert.ok(matchScore("MOLDURA", "Moldura da cena", "Ferramentas do mapa") > 0);
  });

  it("começo do nome vem antes de palavra do meio, que vem antes de pedaço", () => {
    const start = matchScore("pau", "Pausar ou retomar o jogo", "Geral");
    const word = matchScore("ret", "Pausar ou retomar o jogo", "Geral");
    const inside = matchScore("sar", "Pausar ou retomar o jogo", "Geral");
    assert.ok(start > word && word > inside && inside >= 0, `${start} ${word} ${inside}`);
  });

  it("todas as palavras têm que aparecer, no nome ou no grupo", () => {
    assert.ok(matchScore("relevo mapa", "Relevo", "Ferramentas do mapa") >= 0);
    assert.equal(matchScore("relevo chuva", "Relevo", "Ferramentas do mapa"), -1);
  });
});

// B-72: com objetos, terrenos e fichas na busca, há muito mais nomes que comandos. Os comandos continuam achados.
describe("busca de ações: comandos e nomes na mesma lista", () => {
  const row = (label: string, detail?: string) => ({ label, detail });
  const groupOf = () => "Grupo";

  it("com a mesma nota, o comando vem antes do nome", () => {
    const ranked = rankResults("terr", [row("Terreno")], [row("Terra"), row("Terra batida")], groupOf);
    assert.deepEqual(
      ranked.map((item) => item.label),
      ["Terreno", "Terra", "Terra batida"],
    );
  });

  it("nome que começa com o texto vem antes de comando que só contém", () => {
    const ranked = rankResults("bar", [row("Mostrar a tabar")], [row("Barril")], groupOf);
    assert.equal(ranked[0].label, "Barril");
  });

  it("o corte não tira comando no meio de muitos nomes, nem some com os nomes", () => {
    const names = Array.from({ length: 200 }, (_, index) => row(`Pau ${index}`));
    const fewCommands = [row("Dar uma pausa"), row("Equipau")];
    const ranked = rankResults("pau", fewCommands, names, groupOf);
    assert.equal(ranked.length, RESULT_LIMIT);
    for (const command of fewCommands) assert.ok(ranked.includes(command), `${command.label} sumiu`);

    const manyCommands = Array.from({ length: 200 }, (_, index) => row(`Pausar ${index}`));
    const crowded = rankResults("pau", manyCommands, names, groupOf);
    assert.equal(crowded.length, RESULT_LIMIT);
    assert.ok(crowded.some((item) => names.includes(item)));
  });

  it("acha pelo detalhe (de quem é o item), depois de quem casa pelo nome", () => {
    const ranked = rankResults("thorin", [], [row("Corda", "Thorin"), row("Thorin")], groupOf);
    assert.deepEqual(
      ranked.map((item) => item.label),
      ["Thorin", "Corda"],
    );
    assert.equal(rankResults("corda lia", [], [row("Corda", "Thorin")], groupOf).length, 0);
  });
});

// B-72: os nomes saem do estado que o servidor já filtrou por papel, então o teste usa o estado de verdade.
describe("busca de ações: nomes do jogo para cada papel", () => {
  const { client, ctx } = useServer();
  const texts: NameTexts = { t: (key) => ptBR[key], effect: (effect) => effect.name };
  const labelsOf = (names: GameName[], kind: GameName["target"]["kind"]) => names.filter((name) => name.target.kind === kind).map((name) => name.label);

  const area = { kind: "sphere", origin: { col: 3, row: 3 }, feet: 20, angle: 0 } as const;

  /** Os nomes que a busca desta pessoa acha, com o estado e o diário que o servidor manda para ela. */
  function namesFor(playerName: string): GameName[] {
    const { store } = ctx.server;
    const player = [...store.players.values()].find((candidate) => candidate.name === playerName) ?? assert.fail(`sem ${playerName}`);
    return gameNames(viewFor(store, player, { port: 0, addresses: [], gmKey: "" }), journalFor(store, player), texts);
  }

  async function newAlly(owner: Client, name: string): Promise<string> {
    const created = await act(owner, "ally:create", { name, hpMax: 10, dexMod: 0, color: "#335577" });
    assert.ok(created.ok);
    return created.ids?.[0] ?? assert.fail(`sem o id de ${name}`);
  }

  async function table() {
    const gm = await client();
    await joinTable(gm, "Mestre");
    const ana = await client("10.0.0.2");
    const beto = await client("10.0.0.3");
    await joinTable(ana, "Ana");
    await joinTable(beto, "Beto");
    const lia = await newAlly(ana, "Lia");
    const thorin = await newAlly(beto, "Thorin");
    assert.ok((await act(ana, "item:upsert", { id: lia, name: "Corda de seda", qty: 1 })).ok);
    assert.ok((await act(beto, "item:upsert", { id: thorin, name: "Machado do avô", qty: 1 })).ok);
    assert.ok((await act(ana, "spell:add", { id: lia, name: "Bola de fogo", level: 3 })).ok);
    assert.ok((await act(beto, "spell:add", { id: thorin, name: "Bênção", level: 1 })).ok);
    assert.ok((await act(gm, "template:upsert", { name: "Ogro da ponte", hpMax: 10, dexMod: 0, color: "#335577" })).ok);
    return { gm, lia };
  }

  it("o mestre acha objetos, terrenos, pisos, bestiário, itens e magias de todos", async () => {
    const { lia } = await table();
    const names = namesFor("Mestre");
    assert.ok(labelsOf(names, "prop").includes("Barril"));
    assert.equal(labelsOf(names, "prop").length, PROP_KINDS.length);
    assert.equal(names.find((name) => name.key === "prop:barrel")?.detail, "Viagem e carga");
    assert.equal(labelsOf(names, "terrain").length, TERRAINS.length + STREET_MATERIALS.length);
    assert.ok(labelsOf(names, "terrain").includes("Paralelepípedo"), "o calçamento fica no Terreno");
    assert.equal(labelsOf(names, "floor").length, INDOOR_MATERIALS.length);
    assert.ok(labelsOf(names, "template").includes("Ogro da ponte"));
    assert.deepEqual(labelsOf(names, "sheet").sort(), ["Bola de fogo", "Bênção", "Corda de seda", "Machado do avô"].sort());
    const fireball = names.find((name) => name.label === "Bola de fogo");
    assert.deepEqual(fireball?.target, { kind: "sheet", id: lia, tab: "magic" });
    assert.equal(fireball?.detail, "Lia");
    assert.equal(new Set(names.map((name) => name.key)).size, names.length, "chave repetida");
  });

  it("o jogador só acha a própria ficha, os efeitos ligados e o diário liberado", async () => {
    const { gm } = await table();
    const effect = { preset: "fire", color: "#ff6600", area, casterId: null, rounds: null, concentration: false } as const;
    assert.ok((await act(gm, "effect:add", { ...effect, name: "Fogueira grande" })).ok);
    assert.ok((await act(gm, "effect:add", { ...effect, name: "Armadilha" })).ok);
    const trap = ctx.server.store.game.battle.storeys[0].effects.find((candidate) => candidate.name === "Armadilha") ?? assert.fail("sem Armadilha");
    assert.ok((await act(gm, "effect:toggle", { id: trap.id, active: false })).ok);
    assert.ok((await act(gm, "journal:upsert", { title: "A ponte caída", tag: "place", text: "…", shared: true })).ok);
    assert.ok((await act(gm, "journal:upsert", { title: "O traidor", tag: "npc", text: "…" })).ok);
    assert.deepEqual(labelsOf(namesFor("Mestre"), "journal").sort(), ["A ponte caída", "O traidor"]);
    assert.deepEqual(labelsOf(namesFor("Mestre"), "effect").sort(), ["Armadilha", "Fogueira grande"]);

    const names = namesFor("Ana");
    assert.deepEqual(labelsOf(names, "journal"), ["A ponte caída"]);
    assert.deepEqual(labelsOf(names, "effect"), ["Fogueira grande"]);
    assert.deepEqual(labelsOf(names, "sheet").sort(), ["Bola de fogo", "Corda de seda"]);
    for (const kind of ["prop", "terrain", "floor", "template"] as const) assert.deepEqual(labelsOf(names, kind), [], `${kind} é do mestre`);
  });
});

describe("busca de ações: para onde a câmera vai num efeito", () => {
  const base = { origin: { col: 4, row: 6 }, feet: 20, angle: 0 };
  it("círculo: o centro; cone: o meio da forma", () => {
    assert.deepEqual(effectCenter({ area: { ...base, kind: "sphere" } }, 5, "square"), { x: 4, y: 6 });
    const cone = effectCenter({ area: { ...base, kind: "cone" } }, 5, "square");
    assert.ok(cone.x > 4 && cone.x < 8 && Math.abs(cone.y - 6) < 1e-9);
  });
  it("pintura em dois lugares: vai para uma casa pintada, não para o vão entre elas", () => {
    const center = effectCenter({ area: { ...base, kind: "cube" }, cells: [0, 0, 1, 0, 20, 0] }, 5, "square");
    assert.deepEqual(center, { x: 1.5, y: 0.5 });
  });
});
