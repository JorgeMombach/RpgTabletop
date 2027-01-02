// Cópias automáticas da mesa (B-73, ADR-37): o app do mestre grava sozinho, para uma queda não levar a sessão. Não é o
// "Salvar" do mestre: fica na pasta do app, não toca nos arquivos dele e não conta como salvo.
import { mkdir, readdir, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import type { RunningTable } from "../../server/src/app";

export const COPY_EVERY_MS = 5 * 60_000;
export const COPIES_KEPT = 3;

/** A data no nome vem em UTC e na ordem do alfabeto: a última é a mais nova. */
const COPY_NAME = /^copia-[\dT-]+Z\.json$/;
const HALF_WRITTEN = /^copia-[\dT-]+Z\.json\.novo$/;

export class TableCopies {
  /** A alteração que está na última cópia: sem nada novo depois dela, não grava de novo. */
  private copiedRevision: number | null = null;
  private saving = false;

  constructor(
    private readonly folder: string,
    private readonly table: RunningTable,
    private readonly now: () => Date = () => new Date(),
  ) {}

  /** Grava se há alteração que não está em arquivo nenhum; `false` = não precisava. Sem disco, rejeita. */
  async save(): Promise<boolean> {
    const revision = this.table.unsavedRevision();
    if (this.saving || revision === null || revision === this.copiedRevision) return false;
    this.saving = true;
    try {
      const name = `copia-${this.now().toISOString().replace(/[:.]/g, "-")}.json`;
      // O texto é montado de uma vez (a mesa não muda no meio); só o disco fica em segundo plano.
      const content = JSON.stringify(this.table.exportSession());
      await mkdir(this.folder, { recursive: true });
      // Grava ao lado e troca: se o computador desligar no meio, não sobra cópia pela metade com nome de inteira.
      const file = path.join(this.folder, name);
      await writeFile(`${file}.novo`, content, "utf8");
      await rename(`${file}.novo`, file);
      this.copiedRevision = revision;
      await this.discardOld(name);
      return true;
    } finally {
      this.saving = false;
    }
  }

  /** A recém-gravada fica sempre, mesmo que o relógio do computador tenha voltado no tempo. */
  private async discardOld(latest: string) {
    const names = await readdir(this.folder);
    const older = names.filter((name) => COPY_NAME.test(name) && name !== latest).sort();
    const surplus = older.slice(0, Math.max(0, older.length - (COPIES_KEPT - 1)));
    const halfWritten = names.filter((name) => HALF_WRITTEN.test(name));
    await Promise.all([...surplus, ...halfWritten].map((name) => rm(path.join(this.folder, name), { force: true })));
  }
}

/** Copia de tempos em tempos até o `stop`. Uma falha que se repete (disco cheio) é contada uma vez só. */
export function copyRegularly(copies: TableCopies, onFailure: (error: Error) => void): { stop: () => void } {
  let failing = false;
  const timer = setInterval(() => {
    copies.save().then(
      () => (failing = false),
      (error: Error) => {
        if (!failing) onFailure(error);
        failing = true;
      },
    );
  }, COPY_EVERY_MS);
  return { stop: () => clearInterval(timer) };
}
