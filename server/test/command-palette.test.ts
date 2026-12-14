import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { en } from "../../client/src/i18n/en";
import { es } from "../../client/src/i18n/es";
import { ptBR } from "../../client/src/i18n/pt-BR";
import { COMMANDS, TOOL_KEYS, hotkeyOf, type CommandId } from "../../client/src/palette/commandList";
import { matchScore } from "../../client/src/palette/search";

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
