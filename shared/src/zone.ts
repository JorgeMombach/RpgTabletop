import type { GridPos, SoundSource } from "./types";

// Zonas com gatilho (B-93, docs/design/zonas-com-gatilho.md): a área que só o mestre vê e que avisa quando um aliado entra.

/** O que o cartão mostra para a mesa; pelo menos um dos dois, texto ou imagem. */
export interface ZoneShow {
  title?: string;
  text?: string;
  image?: string;
}

export interface TriggerZone {
  id: string;
  /** Vazio = "Zona". */
  name: string;
  /** Casas cobertas, achatadas (col0, row0, col1, row1…), sem repetir. */
  cells: number[];
  /** O que o mestre precisa lembrar na hora. */
  note?: string;
  /** Avisa toda vez; ausente = uma vez, até armar de novo. */
  always?: true;
  /** Já avisou: não avisa mais até ser armada. Só na que não é `always`. */
  spent?: true;
  /** Criaturas a revelar. Uma que saiu da cena continua aqui (o Desfazer pode trazê-la de volta). */
  reveal?: string[];
  /** Efeito sonoro. */
  sound?: SoundSource;
  show?: ZoneShow;
  /** Casa da mesma cena para onde levar quem entrou. */
  sendTo?: GridPos;
}

/** A zona como o mestre a recebe: a imagem fica no servidor, porque o estado vai inteiro a cada ação (ADR-05). */
export interface TriggerZoneView extends Omit<TriggerZone, "show"> {
  show?: Omit<ZoneShow, "image"> & { hasImage?: true };
}

/** O que o mestre manda ao criar ou editar: imagem ausente = a que já estava; `null` = sem imagem. */
export interface TriggerZoneDraft extends Omit<TriggerZone, "id" | "spent" | "show"> {
  id?: string;
  show?: Omit<ZoneShow, "image"> & { image?: string | null };
}

/** Quem entrou, no cartão. */
export interface ZoneEntry {
  combatantId: string;
  /** Primeira casa em que tocou a zona (*Parar na entrada*). */
  entrance: GridPos;
  /** Onde o movimento terminou e quantos passos deu depois da entrada. */
  arrival: GridPos;
  stepsPast: number;
}

/** Cartão aberto para o mestre: um por zona. */
export interface ZoneAlert {
  id: string;
  zoneId: string;
  entries: ZoneEntry[];
}

/** O cartão como o mestre o recebe. */
export interface ZoneAlertView extends ZoneAlert {
  /** A zona é de outro andar, e por isso não veio na lista do mapa (B-88). */
  elsewhere?: { storeyId: string; storeyName: string; zone: TriggerZoneView };
}
