// Mestre automático do circuito `jogador-novo`: monta a mesa, chama a luta quando um personagem de jogador entra no mapa e
// joga por todos os outros. Só fala com o app da avaliação (porta 3996). Para sozinho depois de 45 minutos.
import { io } from "socket.io-client";

const URL = process.argv[2] ?? "http://127.0.0.1:3996";
const GM_KEY = "mestre-de-teste-ux";
const TURN_MS = 5000;
const LIMIT_MS = 45 * 60_000;

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const say = (text) => console.log(new Date().toLocaleTimeString("pt-BR"), text);

const socket = io(URL, { transports: ["websocket"] });
let state = null;
socket.on("state:full", (next) => {
  state = next;
});
socket.on("connect_error", (error) => say(`sem conexão: ${error.message}`));

async function act(action, payload) {
  const result = await socket.timeout(5000).emitWithAck(action, payload);
  if (!result.ok) say(`recusado ${action}: ${result.error}`);
  return result;
}

const created = (result) => {
  if (!result.ok) throw new Error(result.error);
  return result.ids[0];
};

/** Espera o estado ficar como a condição pede. */
async function until(condition) {
  while (!state || !condition(state)) await pause(500);
  return state;
}

/** Ataque e dano, com tempo para os dados pararem. `apply`: o mestre já tira a vida; sem isso, fica para quem cuida do alvo. */
async function strike(asId, targetId, name, bonus, damage, apply) {
  const base = { asId, targetIds: [targetId], name, hidden: false };
  await act("dice:roll", { ...base, expr: `1d20+${bonus}`, kind: "attack" });
  await pause(TURN_MS);
  const hit = created(await act("dice:roll", { ...base, expr: damage, kind: "damage" }));
  await pause(TURN_MS);
  if (apply) await act("roll:apply", { logId: hit, targetIds: [targetId] });
}

setTimeout(() => process.exit(0), LIMIT_MS).unref();
await new Promise((resolve) => socket.once("connect", resolve));
const joined = await socket.timeout(5000).emitWithAck("session:join", { name: "Marcos", gmKey: GM_KEY });
if (!joined.ok) throw new Error(joined.error);
await until(() => true);

const thorin = created(await act("ally:create", { name: "Thorin", hpMax: 24, dexMod: 0, ac: 16 }));
await act("attack:upsert", { id: thorin, name: "Machado", bonus: 5, damage: "1d8+3" });
await act("token:move", { id: thorin, pos: { col: 6, row: 6 } });
const goblins = [];
for (const [name, row] of [["Goblin 1", 5], ["Goblin 2", 8]]) {
  const goblin = created(await act("mob:add", { name, hpMax: 60, dexMod: 2, ac: 12 }));
  await act("token:move", { id: goblin, pos: { col: 11, row } });
  goblins.push(goblin);
}
for (const [col, row] of [[3, 3], [4, 10], [13, 3], [14, 9], [9, 2]]) await act("prop:add", { kind: "tree", col, row });
say("mesa pronta");

const others = new Set([thorin]);
const heroOf = ({ allies }) => allies.find((ally) => !others.has(ally.id) && ally.pos);
const hero = heroOf(await until(heroOf));
say(`${hero.name} entrou no mapa`);
await pause(3000);
await act("init:set", { id: goblins[0], value: 6 });
await act("init:set", { id: goblins[1], value: 4 });
await act("init:set", { id: thorin, value: 2 });
await act("chat:send", { text: "Os goblins atacam! Rolem a iniciativa." });
await until((now) => (now.allies.find((ally) => ally.id === hero.id)?.initiative ?? null) !== null);
say("iniciativa do jogador chegou");
await act("combat:start", {});

let hurt = false;
while (true) {
  const { battle } = await until((now) => now.battle.combat.active);
  const actor = battle.combat.order[battle.combat.turnIndex];
  if (actor === hero.id) {
    await pause(500);
    continue;
  }
  say(`rodada ${battle.combat.round}: vez de ${actor === thorin ? "Thorin" : "goblin"}`);
  await pause(2000);
  if (actor === thorin) await strike(thorin, goblins[1], "Machado", 12, "1d8+3", true);
  else if (actor === goblins[0] && !hurt) {
    hurt = true;
    // Bônus alto: o acerto não depende da sorte.
    await strike(goblins[0], hero.id, "Cimitarra", 15, "1d4+2", false);
  } else await pause(TURN_MS);
  if (state.battle.combat.order[state.battle.combat.turnIndex] === actor) await act("combat:next", {});
  await pause(500);
}
