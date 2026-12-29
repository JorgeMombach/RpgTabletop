import { randomUUID } from "node:crypto";
import {
  COINS,
  LIMITS,
  isAttackElement,
  isConcentration,
  isHealingItem,
  itemFromEntry,
  sameItemFields,
  type AttackElement,
  type Coins,
  type Combatant,
  type InventoryItem,
  type ItemSecret,
  type Recharge,
  type SavedAttack,
} from "@rpg/shared";
import { catalogItem, needsVersion } from "../catalog/srd51";
import { roll } from "../dice";
import { noteHp, noteRest } from "../moments";
import type { ServerPlayer, Store } from "../store";
import { endConcentration } from "./effects";
import { fail, isRecord, requireInt, requireString } from "../validate";
import { langOf } from "./catalog";
import { editable, requireGm } from "./combatants";
import { logOnlyFor, logRoll, logSystem, rollDice } from "./dice";
import type { HandlerMap } from "./types";
import { normalizeExpression } from "../dice";

/*
 * Ficha pessoal: recursos com usos, ataques salvos, inventário e moedas. Só registro (ADR-06):
 * o app conta e rola o que a pessoa cadastrou, sem saber de regra de classe ou item.
 * Quem edita: o dono e o mestre (que também usa em mobs e NPCs, ex.: "Mordida +5 / 2d6+3").
 */

const RECHARGES: Recharge[] = ["short", "long", "none", "turn", "dice"];

/** Texto de uma linha, aparado e cortado; vazio recusa com a mensagem. */
function line(raw: unknown, max: number, empty: string): string {
  const s = typeof raw === "string" ? raw.replace(/\s+/g, " ").trim().slice(0, max) : "";
  return s || fail(empty);
}

function optLine(raw: unknown, max: number): string | undefined {
  return typeof raw === "string" ? raw.replace(/\s+/g, " ").trim().slice(0, max) || undefined : undefined;
}

/** Item de uma lista do combatente pelo id, ou recusa. */
function findIn<T extends { id: string }>(list: T[] | undefined, raw: unknown, what: string): T {
  const id = requireString(raw, what);
  return list?.find((x) => x.id === id) ?? fail("{what} não encontrado.", { what });
}

/** Tira um item de uma das listas; a lista vazia some do combatente. */
function removeFrom(c: Combatant, key: "resources" | "attacks" | "inventory" | "rolls", raw: unknown, what: string) {
  const list: { id: string }[] | undefined = c[key];
  const target = findIn(list, raw, what);
  const rest = list!.filter((x) => x !== target);
  if (rest.length > 0) Object.assign(c, { [key]: rest });
  else delete c[key];
}

/** Expressão de dano ou cura: só o formato (o dado é rolado pelo servidor na hora de rolar). */
export function damageOf(raw: unknown): string | undefined {
  const s = optLine(raw, LIMITS.dice.exprLength);
  if (s && !/^[\d\sdD+\-%]+$/.test(s)) fail("Dados inválidos: use algo como 1d8+3.");
  return s;
}

function bonusOf(raw: unknown): number | undefined {
  return raw === undefined || raw === null ? undefined : requireInt(raw, "Bônus de ataque", -20, 40);
}

/** CA, peso e preço de um item (B-100): só informação. Campo vazio (ausente, `null` ou texto em branco) não vem na resposta. */
export function itemInfoOf({ ac, weight, price }: { ac?: unknown; weight?: unknown; price?: unknown }): Pick<InventoryItem, "ac" | "weight" | "price"> {
  const acText = optLine(ac, LIMITS.itemAc);
  return { ...(acText && { ac: acText }), ...weightOf(weight), ...priceOf(price) };
}

/** De onde o item veio no catálogo (B-100): texto curto, como no arquivo de sessão; vazio = sem origem. */
export function sourceOf(raw: unknown): Pick<InventoryItem, "source"> {
  const source = optLine(raw, 64);
  return source ? { source } : {};
}

function weightOf(raw: unknown): Pick<InventoryItem, "weight"> {
  if (raw === undefined || raw === null) return {};
  if (typeof raw !== "number" || !Number.isFinite(raw) || raw < 0 || raw > LIMITS.itemWeight) fail("Peso inválido.");
  return { weight: Math.round(raw * 1000) / 1000 };
}

function priceOf(raw: unknown): Pick<InventoryItem, "price"> {
  if (raw === undefined || raw === null) return {};
  if (!isRecord(raw)) fail("Preço inválido.");
  const { amount } = raw;
  const coin = COINS.find((candidate) => candidate === raw.coin);
  if (!coin || typeof amount !== "number" || !Number.isInteger(amount) || amount < 0 || amount > LIMITS.coins) fail("Preço inválido.");
  return { price: { amount, coin } };
}

/** Efeito do ataque no mapa (B-30): vazio = o app adivinha pelo nome. Fica fora de `attackFields`: cada um que o aceita o pede. */
export function elementOf(raw: unknown): { element: AttackElement } | undefined {
  if (raw === undefined || raw === null || raw === "") return undefined;
  if (!isAttackElement(raw)) fail("Efeito do ataque inválido.");
  return { element: raw };
}

/** O que um item não identificado é de verdade (B-100), do editor do baú ou de um arquivo. Ausente = item comum. */
export function secretOf(raw: unknown): Pick<InventoryItem, "secret"> {
  if (raw === undefined || raw === null) return {};
  if (!isRecord(raw)) fail("Item inválido.");
  const note = optLine(raw.note, LIMITS.spellNote);
  const bonus = bonusOf(raw.bonus);
  const damage = damageOf(raw.damage);
  return {
    secret: {
      name: line(raw.name, LIMITS.spellName, "Informe o nome do item."),
      ...(note && { note }),
      ...(bonus !== undefined && { bonus }),
      ...(damage && { damage }),
      ...elementOf(raw.element),
      ...sourceOf(raw.source),
      ...itemInfoOf(raw),
    },
  };
}

/** O item identificado: vale o que ele é, com a observação e o bônus de ataque que o jogador anotou no caminho. */
function identified({ id, qty, wielded, ...seen }: InventoryItem, secret: ItemSecret): InventoryItem {
  const note = [secret.note, seen.note].filter(Boolean).join(" · ").slice(0, LIMITS.spellNote);
  const bonus = secret.bonus ?? (secret.damage ? seen.bonus : undefined);
  const item: InventoryItem = { id, qty, ...secret, ...(note && { note }), ...(bonus !== undefined && { bonus }) };
  const isWeapon = bonus !== undefined || (!!item.damage && !isHealingItem(item));
  return { ...item, ...(wielded && isWeapon && { wielded }) };
}

/** Nome, bônus e dano de um ataque (ficha e template): precisa de um dos dois números. */
export function attackFields(raw: unknown) {
  const a = (raw ?? {}) as Record<string, unknown>;
  const name = line(a.name, LIMITS.spellName, "Informe o nome do ataque.");
  const bonus = bonusOf(a.bonus);
  const damage = damageOf(a.damage);
  if (bonus === undefined && !damage) fail("Informe o bônus de ataque, o dano ou os dois.");
  return { name, ...(bonus !== undefined && { bonus }), ...(damage && { damage }) };
}

/** Lista de ataques de um formulário (template, mob ou NPC novo), com ids novos. `undefined` = não veio. */
export function attacksOf(raw: unknown): SavedAttack[] | undefined {
  if (raw === undefined) return undefined;
  if (!Array.isArray(raw)) fail("Ataques inválidos.");
  if (raw.length > LIMITS.attacks) fail("Limite de {n} ataques.", { n: LIMITS.attacks });
  return raw.map((attack: unknown) => ({
    id: randomUUID(),
    ...attackFields(attack),
    ...elementOf(typeof attack === "object" && attack !== null && "element" in attack ? attack.element : undefined),
  }));
}

function restKind(raw: unknown): "short" | "long" {
  return raw === "short" || raw === "long" ? raw : fail("Descanso curto ou longo?");
}

/** Descanso longo: vida cheia, slots de volta, sem vida temporária, testes contra a morte nem Concentração. Os dois: recursos. */
function applyRest(store: Store, c: Combatant, kind: "short" | "long") {
  recharge(c, kind);
  if (kind === "short") return;
  const before = c.hp;
  c.hp = c.hpMax;
  noteHp(store, c, before);
  for (const slot of Object.values(c.spellSlots ?? {})) slot.used = 0;
  delete c.tempHp;
  delete c.deathSaves;
  // Os efeitos e conjurados que dependiam dela somem junto (B-84).
  if (!c.conditions.some((condition) => isConcentration(condition.name))) return;
  c.conditions = c.conditions.filter((condition) => !isConcentration(condition.name));
  endConcentration(store, c.id);
}

/** Recupera os recursos que voltam neste descanso. */
function recharge(c: Combatant, kind: "short" | "long") {
  for (const r of c.resources ?? []) if (r.recharge === "short" || (kind === "long" && r.recharge === "long")) r.used = 0;
}

/**
 * Começo da vez de quem tem os recursos: os de "começo da vez" (ações lendárias) voltam; os de recarga
 * gastos rolam o d6 (no log, oculto se for mob/NPC) e voltam tirando o valor pedido ou mais.
 */
export function rechargeOnTurn(store: Store, c: Combatant) {
  for (const r of c.resources ?? []) {
    if (r.recharge === "turn") r.used = 0;
    if (r.recharge !== "dice" || r.used === 0) continue;
    const result = roll("1d6", "normal");
    const back = result.total >= (r.rechargeOn ?? 6);
    if (back) r.used = 0;
    logRoll(store, gmOf(store), result, {
      label: [{ key: back ? "Recarga de {name} ({n}–6): voltou" : "Recarga de {name} ({n}–6)", params: { name: r.name, n: r.rechargeOn ?? 6 } }],
      as: c.name,
      hidden: c.type !== "ally",
      color: c.color,
    });
  }
}

/** Autor das rolagens automáticas da mesa (recarga): o mestre, como se ele tivesse rolado. */
function gmOf(store: Store): ServerPlayer {
  return store.findGm() ?? ({ id: "system", name: "Mesa", role: "gm", token: "", sockets: new Set() } as ServerPlayer);
}

export const sheetHandlers: HandlerMap = {
  "resource:upsert": (store, player, payload) => {
    const c = editable(store, player, payload?.id);
    const name = line(payload.name, LIMITS.spellName, "Informe o nome do recurso.");
    const max = requireInt(payload.max, "Usos", 1, LIMITS.resourceMax);
    const kind = RECHARGES.includes(payload.recharge) ? payload.recharge : fail("Quando o recurso volta?");
    const rechargeOn = kind === "dice" ? requireInt(payload.rechargeOn, "Recarga", 2, 6) : undefined;
    const damage = damageOf(payload.damage);
    if (payload.resourceId !== undefined) {
      const r = findIn(c.resources, payload.resourceId, "Recurso");
      delete r.rechargeOn;
      delete r.damage;
      Object.assign(r, { name, max, recharge: kind, used: Math.min(r.used, max) }, rechargeOn && { rechargeOn }, damage && { damage });
      return [r.id];
    }
    const resources = (c.resources ??= []);
    if (resources.length >= LIMITS.resources) fail("Limite de {n} recursos.", { n: LIMITS.resources });
    const r = { id: randomUUID(), name, max, used: 0, recharge: kind, ...(rechargeOn && { rechargeOn }), ...(damage && { damage }) };
    resources.push(r);
    return [r.id];
  },

  "resource:use": (store, player, payload) => {
    const c = editable(store, player, payload?.id);
    const r = findIn(c.resources, payload.resourceId, "Recurso");
    const delta = requireInt(payload.delta, "Usos", -LIMITS.resourceMax, LIMITS.resourceMax);
    r.used = Math.max(0, Math.min(r.max, r.used + delta));
  },

  "resource:remove": (store, player, payload) => {
    removeFrom(editable(store, player, payload?.id), "resources", payload.resourceId, "Recurso");
  },

  rest: (store, player, payload) => {
    const c = editable(store, player, payload?.id);
    const kind = restKind(payload?.kind);
    // Ninguém descansa no meio da luta (e um clique sem querer não enche a vida de ninguém). O mestre pode tudo.
    if (player.role !== "gm" && store.game.battle.combat.active) fail("Descanso só fora de combate.");
    applyRest(store, c, kind);
    // No log, para a mesa ver quem descansou. De mob/NPC, só o mestre vê.
    const who = player.role === "gm" ? `${c.name} (Mestre)` : c.name === player.name ? c.name : `${c.name} (${player.name})`;
    logSystem(store, kind === "short" ? "{who} fez um descanso curto." : "{who} fez um descanso longo.", { who }, c.type !== "ally");
    if (c.type === "ally") noteRest(store, kind, [c.name]);
  },

  "rest:all": (store, player, payload) => {
    requireGm(player);
    const kind = restKind(payload?.kind);
    const { allies } = store.game;
    if (allies.length === 0) fail("Nenhum aliado na mesa.");
    for (const a of allies) applyRest(store, a, kind);
    logSystem(store, kind === "short" ? "Mestre: descanso curto para o grupo ({names})." : "Mestre: descanso longo para o grupo ({names}).", {
      names: allies.map((a) => a.name).join(", "),
    });
    noteRest(
      store,
      kind,
      allies.filter((ally) => !ally.summonerId).map((ally) => ally.name),
    );
  },

  "attack:upsert": (store, player, payload) => {
    const c = editable(store, player, payload?.id);
    const fields = { ...attackFields(payload), ...elementOf(payload.element) };
    if (payload.attackId !== undefined) {
      const a = findIn(c.attacks, payload.attackId, "Ataque");
      delete a.bonus;
      delete a.damage;
      delete a.element;
      Object.assign(a, fields);
      return [a.id];
    }
    const attacks = (c.attacks ??= []);
    if (attacks.length >= LIMITS.attacks) fail("Limite de {n} ataques.", { n: LIMITS.attacks });
    const a = { id: randomUUID(), ...fields };
    attacks.push(a);
    return [a.id];
  },

  "attack:remove": (store, player, payload) => {
    removeFrom(editable(store, player, payload?.id), "attacks", payload.attackId, "Ataque");
  },

  // Rolagens salvas (Passo 8): nome e fórmula, validada como a rolagem livre.
  "savedRoll:upsert": (store, player, payload) => {
    const c = editable(store, player, payload?.id);
    const name = line(payload.name, LIMITS.spellName, "Informe o nome da rolagem.");
    const expr = normalizeExpression(payload.expr);
    if (payload.rollId !== undefined) {
      const r = findIn(c.rolls, payload.rollId, "Rolagem");
      Object.assign(r, { name, expr });
      return [r.id];
    }
    const rolls = (c.rolls ??= []);
    if (rolls.length >= LIMITS.savedRolls) fail("Limite de {n} rolagens salvas.", { n: LIMITS.savedRolls });
    const r = { id: randomUUID(), name, expr };
    rolls.push(r);
    return [r.id];
  },

  "savedRoll:remove": (store, player, payload) => {
    removeFrom(editable(store, player, payload?.id), "rolls", payload.rollId, "Rolagem");
  },

  "item:upsert": (store, player, payload) => {
    const c = editable(store, player, payload?.id);
    const name = line(payload.name, LIMITS.spellName, "Informe o nome do item.");
    const qty = requireInt(payload.qty, "Quantidade", 0, LIMITS.itemQty);
    const note = optLine(payload.note, LIMITS.spellNote);
    const bonus = bonusOf(payload.bonus);
    const damage = damageOf(payload.damage);
    const fields = {
      name,
      qty,
      ...(note && { note }),
      ...(bonus !== undefined && { bonus }),
      ...(damage && { damage }),
      ...elementOf(payload.element),
      ...itemInfoOf(payload),
    };
    if (payload.itemId !== undefined) {
      const item = findIn(c.inventory, payload.itemId, "Item");
      const wielded = item.wielded && (bonus !== undefined || damage);
      for (const k of ["note", "bonus", "damage", "element", "wielded"] as const) delete item[k];
      // CA, peso e preço que não vieram ficam: quem só muda a quantidade não os conhece.
      for (const infoKey of ["ac", "weight", "price"] as const) if (payload[infoKey] !== undefined) delete item[infoKey];
      Object.assign(item, fields, wielded && { wielded: true });
      return [item.id];
    }
    const inventory = (c.inventory ??= []);
    if (inventory.length >= LIMITS.items) fail("Limite de {n} itens.", { n: LIMITS.items });
    const item = { id: randomUUID(), ...fields };
    inventory.push(item);
    return [item.id];
  },

  "item:addFromCatalog": (store, player, payload) => {
    const combatant = editable(store, player, payload?.id);
    const entryId = requireString(payload.entryId, "Item");
    const entry = catalogItem(entryId) ?? fail(needsVersion(entryId) ? "Escolha a versão do item." : "Esse item não está no catálogo.");
    const qty = requireInt(payload.qty, "Quantidade", 1, LIMITS.itemQty);
    const bonus = bonusOf(payload.bonus);
    const { damage: usual, element, ...copied } = itemFromEntry(entry, langOf(payload.lang));
    // Campo apagado na janela = sem dano (e sem o efeito dele); campo que não veio = o do catálogo.
    const damage = payload.damage === undefined ? usual : damageOf(payload.damage);
    const fields = { ...copied, ...(bonus !== undefined && { bonus }), ...(damage && { damage, ...(element && { element }) }) };

    const inventory = combatant.inventory ?? [];
    const same = inventory.find((item) => sameItemFields(item, fields));
    if (same) {
      if (same.qty + qty > LIMITS.itemQty) fail("Quantidade demais: o limite é {n}.", { n: LIMITS.itemQty });
      same.qty += qty;
      return [same.id];
    }
    if (inventory.length >= LIMITS.items) fail("Limite de {n} itens.", { n: LIMITS.items });
    const item: InventoryItem = { id: randomUUID(), qty, ...fields };
    combatant.inventory = [...inventory, item];
    return [item.id];
  },

  "item:wield": (store, player, payload) => {
    const item = findIn(editable(store, player, payload?.id).inventory, payload.itemId, "Item");
    if (item.bonus === undefined && !item.damage) fail("Esse item não é uma arma: dê bônus ou dano a ele.");
    if (item.bonus === undefined && isHealingItem(item)) fail("Item de cura não se empunha: use o botão Usar.");
    if (payload.wielded === true) item.wielded = true;
    else delete item.wielded;
  },

  // B-67: usar item de cura (poção, bálsamo): rola a cura nos alvos (sem alvo, no próprio dono) e tira 1, na mesma
  // ação. Rola como qualquer rolagem (vez, pedido, antispam): se a rolagem for recusada, nada é gasto.
  // A vida só sobe quando alguém aplica pelo log (`roll:apply`).
  "item:use": (store, player, payload) => {
    const c = editable(store, player, payload?.id);
    const item = findIn(c.inventory, payload.itemId, "Item");
    if (!isHealingItem(item) || !item.damage) fail("Esse item não cura: dê a ele um dado de cura e o efeito Cura.");
    if (item.qty <= 0) fail("Acabou: {name} está com 0.", { name: item.name });
    const rawTargets = payload.targetIds;
    const targetIds = rawTargets === undefined || rawTargets === null || (Array.isArray(rawTargets) && rawTargets.length === 0) ? [c.id] : rawTargets;
    const fx = payload.fx ?? { element: "cura", form: "feixe" };
    const ids = rollDice(store, player, { expr: item.damage, kind: "heal", name: item.name, targetIds, fx }, c);
    item.qty -= 1;
    return ids;
  },

  "item:remove": (store, player, payload) => {
    removeFrom(editable(store, player, payload?.id), "inventory", payload.itemId, "Item");
  },

  "item:identify": (store, player, payload) => {
    requireGm(player);
    const combatant = editable(store, player, payload?.id);
    const item = findIn(combatant.inventory, payload.itemId, "Item");
    const { secret } = item;
    if (!secret) fail("Esse item já está identificado.");
    combatant.inventory = combatant.inventory?.map((other) => (other === item ? identified(item, secret) : other));
    // A ficha é particular: só o mestre e o dono leem o que o item é.
    const owner = combatant.ownerId ? store.players.get(combatant.ownerId) : undefined;
    const template = "Identificado na ficha de {name}: {seen} é {real}.";
    const params = { name: combatant.name, seen: item.name, real: secret.name };
    if (owner && owner.role !== "gm") logOnlyFor(store, [owner], template, "Identificado: {seen} é {real}.", params);
    else logSystem(store, template, params, true);
    return [item.id];
  },

  "coins:set": (store, player, payload) => {
    const c = editable(store, player, payload?.id);
    const raw = payload?.coins;
    if (typeof raw !== "object" || raw === null || Array.isArray(raw)) fail("Moedas inválidas.");
    const coins: Coins = {};
    for (const [key, value] of Object.entries(raw)) {
      if (!(COINS as readonly string[]).includes(key)) fail("Moeda desconhecida.");
      const n = value === null || value === undefined ? 0 : requireInt(value, "Moedas", 0, LIMITS.coins);
      if (n > 0) coins[key as keyof Coins] = n;
    }
    if (Object.keys(coins).length > 0) c.coins = coins;
    else delete c.coins;
  },
};
