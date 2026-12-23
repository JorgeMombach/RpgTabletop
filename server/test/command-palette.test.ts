import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { en } from "../../client/src/i18n/en";
import { es } from "../../client/src/i18n/es";
import { ptBR } from "../../client/src/i18n/pt-BR";
import { COMMANDS, GAME_ITEM_COVERS, NOT_IN_PALETTE, TOOL_KEYS, hotkeyOf, type CommandId } from "../../client/src/palette/commandList";
import { matchScore } from "../../client/src/palette/search";
import { MODE_TABS, PANEL_HOMES, panelHome } from "../../client/src/components/gmLayout";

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
