import type { Combatant } from "./types";

/**
 * Momentos da sessão (B-95, docs/design/resumo-da-sessao.md): o que o servidor anota durante o jogo para o rascunho do
 * diário. `secret` = os jogadores não viam na hora: só entra na nota do mestre. Só o mestre os recebe, quando pede.
 */
export interface FightPerson {
  id: string;
  /** O nome como os jogadores o viam (o verdadeiro, enquanto `secret`). */
  name: string;
  type: Combatant["type"];
  secret?: true;
}

export interface FightMoment {
  kind: "fight";
  id: string;
  /** Nome da cena: os jogadores não o recebem, então só vai na nota. */
  scene: string;
  /** Primeira e última rodada. */
  from: number;
  to: number;
  people: FightPerson[];
  /** Ainda em andamento. */
  open?: true;
  /** O começo já entrou num resumo anterior. */
  continued?: true;
}

/** Em que combate e rodada aconteceu; ausentes = fora de combate. */
interface DuringFight {
  fight?: string;
  round?: number;
}

export interface FallMoment extends DuringFight {
  kind: "fall";
  id: string;
  who: string;
  name: string;
  type: Combatant["type"];
  secret?: true;
  /** Voltou a ter vida (`upRound`: em que rodada, se foi em combate). */
  up?: true;
  upRound?: number;
  /** Três falhas contra a morte. */
  dead?: true;
}

export const NATURAL_ROLLS = ["attack", "check", "death"] as const;
export type NaturalRoll = (typeof NATURAL_ROLLS)[number];

export interface NaturalMoment extends DuringFight {
  kind: "natural";
  id: string;
  name: string;
  value: 20 | 1;
  roll: NaturalRoll;
  /** Arma, magia ou habilidade, como quem rolou escreveu. */
  what?: string;
  secret?: true;
}

export interface LootMoment {
  kind: "loot";
  id: string;
  name: string;
  what: string;
  chest: string;
}

export interface RestMoment {
  kind: "rest";
  id: string;
  rest: "short" | "long";
  names: string[];
}

export type SessionMoment = FightMoment | FallMoment | NaturalMoment | LootMoment | RestMoment;
