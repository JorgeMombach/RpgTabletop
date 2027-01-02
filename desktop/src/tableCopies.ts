// Salvamento automático da mesa (B-73, ADR-37): o app do mestre grava sozinho de tempos em tempos e ao fechar, e ao abrir
// oferece continuar. Fica na pasta do app e não toca nos arquivos que o mestre salva.
import { mkdir, readdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import type { ActionResult, SessionFile } from "@rpg/shared";
import type { RunningTable } from "../../server/src/app";

export const COPY_EVERY_MS = 5 * 60_000;
/** Da mesa aberta agora, as últimas; das mesas de antes, só como cada uma terminou. */
export const COPIES_KEPT = 3;
export const EARLIER_TABLES_KEPT = 4;

/** `copia-<data em UTC>_<mesa>.json`: em ordem alfabética, a última é a mais nova. */
const COPY_NAME = /^copia-[\dT-]+Z_([a-z0-9]+-\d+)\.json$/;
const HALF_WRITTEN = /^(copia-.+|resumos)\.json\.novo$/;
const SUMMARIES = "resumos.json";

/** O que a tela mostra de cada cópia, sem abrir o arquivo inteiro (pode ter dezenas de MB). */
export interface TableCopy {
  name: string;
  savedAt: string;
  scene: string;
  characters: string[];
}

type Summary = Omit<TableCopy, "name">;

function summarize(file: SessionFile): Summary {
  const { scenes, sceneId, allies } = file.game;
  return {
    savedAt: file.savedAt,
    scene: scenes.find((scene) => scene.id === sceneId)?.name ?? "",
    characters: allies.map((ally) => ally.name),
  };
}

function isSummary(raw: unknown): raw is Summary {
  if (typeof raw !== "object" || raw === null) return false;
  const { savedAt, scene, characters } = raw as Partial<Record<keyof Summary, unknown>>;
  return typeof savedAt === "string" && typeof scene === "string" && Array.isArray(characters) && characters.every((name) => typeof name === "string");
}

export class TableCopies {
  /** A alteração que está na última cópia: sem nada novo depois dela, não grava de novo. */
  private copiedRevision = 0;
  /** Uma gravação por vez, na ordem em que foram pedidas. */
  private queue: Promise<unknown> = Promise.resolve();
  private readonly opening: string;

  constructor(
    private readonly folder: string,
    private readonly table: RunningTable,
    private readonly now: () => Date = () => new Date(),
  ) {
    this.opening = now().getTime().toString(36);
  }

  /** Grava a mesa se ela mudou desde a última cópia, e conta como salva; `null` = não precisava. Sem disco, rejeita. */
  save(): Promise<Date | null> {
    const saving = this.queue.then(() => this.write());
    this.queue = saving.catch(() => null);
    return saving;
  }

  private async write(): Promise<Date | null> {
    const revision = this.table.revision();
    if (revision === this.copiedRevision) return null;
    const savedAt = this.now();
    const name = `copia-${savedAt.toISOString().replace(/[:.]/g, "-")}_${this.opening}-${this.table.loads()}.json`;
    // O texto é montado de uma vez (a mesa não muda no meio); só o disco fica em segundo plano.
    const session = this.table.exportSession();
    const summary = summarize(session);
    const content = JSON.stringify(session);
    await mkdir(this.folder, { recursive: true });
    await this.replaceFile(name, content);
    this.copiedRevision = revision;
    this.table.markSaved(revision);
    const kept = await this.discardOld(name);
    const summaries = { ...(await this.summaries()), [name]: summary };
    await this.replaceFile(SUMMARIES, JSON.stringify(Object.fromEntries(Object.entries(summaries).filter(([copy]) => kept.includes(copy)))));
    return savedAt;
  }

  /** Da mais nova para a mais velha. */
  async list(): Promise<TableCopy[]> {
    const names = (await this.fileNames()).filter((name) => COPY_NAME.test(name));
    const summaries = await this.summaries();
    return names
      .sort()
      .reverse()
      .map((name) => ({ name, ...(summaries[name] ?? { savedAt: dateInName(name), scene: "", characters: [] }) }));
  }

  /** Põe a cópia na mesa. O que estava nela é gravado antes, para dar para voltar. */
  async restore(name: string): Promise<ActionResult> {
    // O nome vem da página: só um arquivo desta pasta, feito por aqui.
    if (!COPY_NAME.test(name)) return { ok: false, error: "Arquivo inválido." };
    const file: unknown = JSON.parse(await readFile(path.join(this.folder, name), "utf8"));
    await this.save();
    const result = this.table.restore(file);
    if (result.ok) this.copiedRevision = this.table.revision();
    return result;
  }

  /** Grava ao lado e troca: se o computador desligar no meio, não sobra arquivo pela metade com nome de inteiro. */
  private async replaceFile(name: string, content: string) {
    const file = path.join(this.folder, name);
    await writeFile(`${file}.novo`, content, "utf8");
    await rename(`${file}.novo`, file);
  }

  private async fileNames(): Promise<string[]> {
    try {
      return await readdir(this.folder);
    } catch {
      return [];
    }
  }

  private async summaries(): Promise<Record<string, Summary>> {
    try {
      const raw: unknown = JSON.parse(await readFile(path.join(this.folder, SUMMARIES), "utf8"));
      return Object.fromEntries(Object.entries(raw ?? {}).filter((entry): entry is [string, Summary] => isSummary(entry[1])));
    } catch {
      // ausente ou estragado: as cópias continuam valendo, só com a data
      return {};
    }
  }

  /** A recém-gravada fica sempre, mesmo que o relógio do computador tenha voltado no tempo. Devolve as que ficaram. */
  private async discardOld(latest: string): Promise<string[]> {
    const names = await this.fileNames();
    const tableOf = (name: string) => COPY_NAME.exec(name)?.[1] ?? "";
    const older = names.filter((name) => COPY_NAME.test(name) && name !== latest);
    older.sort().reverse();
    const sameTable = older.filter((name) => tableOf(name) === tableOf(latest)).slice(0, COPIES_KEPT - 1);
    const earlier = older.filter((name) => tableOf(name) !== tableOf(latest));
    const lastOfEach = earlier.filter((name, index) => earlier.findIndex((other) => tableOf(other) === tableOf(name)) === index);
    const kept = [latest, ...sameTable, ...lastOfEach.slice(0, EARLIER_TABLES_KEPT)];
    const surplus = [...older.filter((name) => !kept.includes(name)), ...names.filter((name) => HALF_WRITTEN.test(name))];
    await Promise.all(surplus.map((name) => rm(path.join(this.folder, name), { force: true })));
    return kept;
  }
}

function dateInName(name: string): string {
  const [, day, hour, minute, second] = /^copia-(.{10})T(\d\d)-(\d\d)-(\d\d)/.exec(name) ?? [];
  return `${day}T${hour}:${minute}:${second}Z`;
}

/** Salva de tempos em tempos até o `stop`. Uma falha que se repete (disco cheio) é contada uma vez só. */
export function copyRegularly(copies: TableCopies, on: { saved: (at: Date) => void; failed: (error: Error) => void }): { stop: () => void } {
  let failing = false;
  const timer = setInterval(() => {
    copies.save().then(
      (savedAt) => {
        if (!savedAt) return;
        failing = false;
        on.saved(savedAt);
      },
      (error: Error) => {
        if (!failing) on.failed(error);
        failing = true;
      },
    );
  }, COPY_EVERY_MS);
  return { stop: () => clearInterval(timer) };
}
