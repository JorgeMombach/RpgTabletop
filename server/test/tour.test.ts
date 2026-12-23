import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { en } from "../../client/src/i18n/en";
import { es } from "../../client/src/i18n/es";
import { ptBR, type MessageKey } from "../../client/src/i18n/pt-BR";
import { TRAILS, type TourStep } from "../../client/src/tour/trailList";

// Tutorial guiado (B-34, docs/design/tutoriais.md): as trilhas são dado, e cada passo aponta para um lugar da tela.
// Um lugar que some numa refatoração deixaria o passo sem destaque, então o teste procura cada um no código do client.

const CLIENT_SRC = fileURLToPath(new URL("../../client/src", import.meta.url));

/** Arquivos .tsx do client, fora das ferramentas de medição e de desenvolvimento. */
function clientSources(dir = CLIENT_SRC): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return ["bench", "dev"].includes(entry.name) ? [] : clientSources(path);
    return entry.name.endsWith(".tsx") ? [path] : [];
  });
}

const source = clientSources()
  .map((path) => readFileSync(path, "utf8"))
  .join("\n");

/**
 * O lugar existe no client: `Panel` com a âncora, `data-tour` fixo, `data-tour` só em parte dos elementos
 * (`data-tour={forPlayers ? "invite-copy" : undefined}`), ou `data-tour` montado a partir de um prefixo.
 */
function targetExists(target: string): boolean {
  if (target.startsWith("panel:")) return source.includes(`anchor="${target.slice(6)}"`);
  if (source.includes(`data-tour="${target}"`)) return true;
  const conditional = [...source.matchAll(/data-tour=\{[^}]*\}/g)].some((match) => match[0].includes(`"${target}"`));
  if (conditional) return true;
  const prefixes = [...source.matchAll(/data-tour=\{`([\w-]+)\$\{/g)].map((match) => match[1] ?? "");
  return prefixes.some((prefix) => prefix && target.startsWith(prefix));
}

const isMessageKey = (key: string): key is MessageKey => key in ptBR;

describe("tutorial guiado: trilhas", () => {
  it("cada trilha tem id único e pelo menos um passo", () => {
    const ids = TRAILS.map((trail) => trail.id);
    assert.equal(new Set(ids).size, ids.length, "id de trilha repetido");
    for (const trail of TRAILS) assert.ok(trail.steps.length > 0, `${trail.id}: sem passos`);
  });

  it("todo lugar destacado existe no client", () => {
    for (const trail of TRAILS) {
      trail.steps.forEach((step: TourStep, index) => {
        if (step.target) assert.ok(targetExists(step.target), `${trail.id}, passo ${index + 1}: lugar "${step.target}" não existe no client`);
        if (step.mobileTarget)
          assert.ok(targetExists(step.mobileTarget), `${trail.id}, passo ${index + 1}: lugar no celular "${step.mobileTarget}" não existe no client`);
      });
    }
  });

  it("o teste de lugar não aceita um lugar inventado", () => {
    assert.equal(targetExists("panel:nao-existe"), false);
    assert.equal(targetExists("nao-existe"), false);
    assert.equal(targetExists("build-walls"), true);
    assert.equal(targetExists("invite-copy"), true);
    assert.equal(targetExists("tool-ruler"), true);
  });

  it("todo texto do tutorial tem as três línguas", () => {
    const keys = new Set<MessageKey>();
    for (const trail of TRAILS) {
      keys.add(trail.name);
      keys.add(trail.done);
      for (const step of trail.steps as readonly TourStep[]) {
        keys.add(step.text);
        if (step.mobileText) keys.add(step.mobileText);
      }
    }
    for (const key of Object.keys(ptBR)) if (key.startsWith("tour.") && isMessageKey(key)) keys.add(key);
    for (const key of keys) {
      assert.ok(ptBR[key], `falta "${key}" em pt-BR`);
      assert.ok(en[key], `falta "${key}" em inglês`);
      assert.ok(es[key], `falta "${key}" em espanhol`);
    }
  });

  it("o negrito dos passos fecha (** em par)", () => {
    for (const dict of [ptBR, en, es]) {
      for (const [key, text] of Object.entries(dict)) {
        if (key.startsWith("tour.") && text) assert.equal((text.match(/\*\*/g) ?? []).length % 2, 0, `"${key}" com ** sem par`);
      }
    }
  });
});
