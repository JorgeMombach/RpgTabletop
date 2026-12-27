import { LIMITS, type FallMoment, type FightMoment, type FightPerson, type NaturalMoment, type SessionMoment } from "@rpg/shared";
import type { MessageKey } from "./i18n/pt-BR";

/** O número da próxima sessão: depois do maior nos títulos ("Sessão 4 — A queda"); sem número neles, conta as entradas. */
export function nextSessionNumber(titles: string[]): number {
  const numbers = titles.map((title) => Number(/^\p{L}+\s+(\d{1,4})\b/u.exec(title.trim())?.[1] ?? 0));
  return (Math.max(0, ...numbers) || titles.length) + 1;
}

/** Traduz uma chave com valores, como o `t`. */
type Say = (key: MessageKey, params?: Record<string, string | number>) => string;

export interface RecapDraft {
  /** O que os jogadores leem se a entrada for liberada: só o que eles viam na hora. */
  text: string;
  /** Só do mestre: o que os jogadores não viram e o nome das cenas. */
  note: string;
  /** Não coube tudo no limite do diário. */
  cut: boolean;
}

/** "Goblin 1, Goblin 3, Ogro" → "Goblin ×2, Ogro"; sozinho, fica com o número. */
export function gatherNames(names: string[]): string {
  const groups = new Map<string, string[]>();
  for (const name of names) {
    const base = /^(.*\S)\s+\d+$/.exec(name)?.[1] ?? name;
    groups.set(base, [...(groups.get(base) ?? []), name]);
  }
  return [...groups].map(([base, members]) => (members.length > 1 ? `${base} ×${members.length}` : members[0])).join(", ");
}

/** As linhas de quem caiu e dos 20 e 1 naturais: do que os jogadores viam ou só do que não viam. */
function eventLines(falls: FallMoment[], naturals: NaturalMoment[], secret: boolean, say: Say): string[] {
  const shown = falls.filter((fall) => (fall.secret === true) === secret);
  // Mob que voltou a ter vida não foi derrotado; o que caiu de novo tem outra queda.
  const defeated = shown.filter((fall) => fall.type === "mob" && !fall.up);
  const fallen = shown.filter((fall) => fall.type !== "mob");
  const fallText = (fall: FallMoment) => {
    const details = [
      ...(fall.round !== undefined ? [say("recap.inRound", { n: fall.round })] : []),
      ...(fall.up ? [fall.upRound !== undefined ? say("recap.upInRound", { n: fall.upRound }) : say("recap.up")] : []),
      ...(fall.dead ? [say("recap.dead")] : []),
    ];
    return details.length > 0 ? `${fall.name} (${details.join(", ")})` : fall.name;
  };
  const naturalLine = (value: 20 | 1) => {
    const times = new Map<string, number>();
    for (const natural of naturals) {
      if (natural.value !== value || (natural.secret === true) !== secret) continue;
      const label = `${natural.name} (${natural.what ?? say(`recap.${natural.roll}`)})`;
      times.set(label, (times.get(label) ?? 0) + 1);
    }
    const names = [...times].map(([label, count]) => (count > 1 ? `${label} ×${count}` : label)).join(", ");
    return names ? [say(value === 20 ? "recap.nat20" : "recap.nat1", { names })] : [];
  };
  return [
    ...(defeated.length > 0 ? [say("recap.defeated", { names: gatherNames(defeated.map(({ name }) => name)) })] : []),
    ...(fallen.length > 0 ? [say("recap.fell", { names: fallen.map(fallText).join(", ") })] : []),
    ...naturalLine(20),
    ...naturalLine(1),
  ];
}

/** Monta os blocos do texto e da nota. */
function write(moments: SessionMoment[], say: Say, withNaturals: boolean): { text: string; note: string } {
  const text: string[][] = [];
  const note: string[][] = [];
  const falls = moments.filter((moment) => moment.kind === "fall");
  const naturals = withNaturals ? moments.filter((moment) => moment.kind === "natural") : [];
  // O que já entrou no resumo anterior e não teve mais nada não vira um combate vazio.
  const fights = moments.filter(
    (moment): moment is FightMoment =>
      moment.kind === "fight" &&
      (!moment.continued ||
        moment.to > moment.from ||
        [...falls, ...moments.filter((other) => other.kind === "natural")].some(({ fight }) => fight === moment.id)),
  );
  let seenFights = 0;
  for (const fight of fights) {
    const during = <Moment extends FallMoment | NaturalMoment>(list: Moment[]) => list.filter((moment) => moment.fight === fight.id);
    const [fightFalls, fightNaturals] = [during(falls), during(naturals)];
    const count = fight.to - fight.from + 1;
    const rounds = count === 1 ? say("recap.round") : say("recap.rounds", { n: count });
    const people = (type: FightPerson["type"], secret: boolean) =>
      gatherNames(fight.people.filter((person) => person.type === type && (person.secret === true) === secret).map(({ name }) => name));
    const hidden = [people("mob", true), people("npc", true)].filter(Boolean).join(", ");
    const unseen = [
      ...(fight.scene ? [say("recap.scene", { name: fight.scene })] : []),
      ...(hidden ? [say("recap.hidden", { names: hidden })] : []),
      ...eventLines(fightFalls, fightNaturals, true, say),
    ];
    // Ninguém do grupo nem à vista: a existência do combate também é segredo (e não gasta número).
    if (fight.people.every((person) => person.secret)) {
      note.push([say("recap.fightUnseen", { rounds }), ...unseen]);
      continue;
    }
    const title = say(fight.continued ? "recap.fightGoesOn" : "recap.fight", { n: ++seenFights, rounds });
    const sides = [people("ally", false), people("mob", false)].filter(Boolean).join(" × ");
    const npcs = people("npc", false);
    text.push([title, ...(sides ? [sides] : []), ...(npcs ? [say("recap.npcs", { names: npcs })] : []), ...eventLines(fightFalls, fightNaturals, false, say)]);
    if (unseen.length > 0) note.push([title, ...unseen]);
  }

  const known = new Set(fights.map(({ id }) => id));
  const outside = <Moment extends FallMoment | NaturalMoment>(list: Moment[]) => list.filter(({ fight }) => fight === undefined || !known.has(fight));
  for (const [blocks, secret] of [
    [text, false],
    [note, true],
  ] as const) {
    const lines = eventLines(outside(falls), outside(naturals), secret, say);
    if (lines.length > 0) blocks.push([say("recap.outside"), ...lines]);
  }

  const loot = new Map<string, { name: string; chest: string; what: string[] }>();
  for (const moment of moments) {
    if (moment.kind !== "loot") continue;
    const key = JSON.stringify([moment.name, moment.chest]);
    const taken = loot.get(key) ?? { name: moment.name, chest: moment.chest, what: [] };
    taken.what.push(moment.what);
    loot.set(key, taken);
  }
  if (loot.size > 0)
    text.push([say("recap.loot"), ...[...loot.values()].map(({ name, chest, what }) => say("recap.lootLine", { name, chest, what: what.join(", ") }))]);

  const rests = moments.filter((moment) => moment.kind === "rest");
  if (rests.length > 0)
    text.push([say("recap.rest"), ...rests.map(({ rest, names }) => say(rest === "long" ? "recap.restLong" : "recap.restShort", { names: names.join(", ") }))]);

  const join = (blocks: string[][]) => blocks.map((lines) => lines.join("\n")).join("\n\n");
  return { text: join(text), note: join(note) };
}

/** Corta no fim de uma linha para caber no limite. */
function fit(text: string, max: number): string {
  if (text.length <= max) return text;
  const start = text.slice(0, max - 2);
  const end = start.lastIndexOf("\n");
  return `${end > 0 ? start.slice(0, end) : start}\n…`;
}

/**
 * Rascunho do resumo da sessão (B-95, docs/design/resumo-da-sessao.md), no idioma de quem pede. Não cabendo no diário,
 * saem primeiro os 20 e 1 naturais; depois, o fim.
 */
export function recapDraft(moments: SessionMoment[], say: Say): RecapDraft {
  const whole = write(moments, say, true);
  const fits = ({ text, note }: { text: string; note: string }) => text.length <= LIMITS.journalText && note.length <= LIMITS.journalNote;
  if (fits(whole)) return { ...whole, cut: false };
  const short = write(moments, say, false);
  return { text: fit(short.text, LIMITS.journalText), note: fit(short.note, LIMITS.journalNote), cut: true };
}
