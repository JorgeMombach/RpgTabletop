// Versão do lançamento. Dois usos:
//   npm run versao                  → sobe a versão: package.json, package-lock.json e CHANGELOG.md
//     hotfix/*       correção (2.27.0 → 2.27.1)
//     release/X.Y.Z  o número do nome da branch
//     outras         novidade se o CHANGELOG tem Adicionado, Alterado ou Removido; senão, correção
//     Para escolher à mão: npm run versao correcao | novidade | X.Y.Z
//     A numeração voltou para 0.x depois da 2.28.0 (ADR-34): a partir dela, a próxima é sempre a 0.29.0
//   node scripts/versao.ts dev <branch> <execução> <commit>
//                                   → só no CD de dev: grava a versão de teste (2.28.0-dev.57.g1a2b3c4), sem mexer no CHANGELOG
//   node scripts/versao.ts pr <branch> <fork: true|false>
//                                   → só no check do PR para a master: confere a origem e a versão (no commit de merge do PR)
//   node scripts/versao.ts plano    → só no CD de prod: lê as tags já publicadas (uma por linha) e diz o que publicar
// O CD roda este arquivo direto no Node, sem `npm ci`: só módulos do próprio Node e tipos que dá para apagar.
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

type VersionParts = [major: number, minor: number, patch: number];

const UNRELEASED_SECTION = /^## \[Não lançado\][^\n]*\n([\s\S]*?)(?=^## \[)/m;
const UNRELEASED_LINK = /^\[Não lançado\]: (\S+)\/compare\/\S+\.\.\.HEAD$/m;

function parseVersion(version: string): VersionParts | null {
  const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(version);
  return match ? [Number(match[1]), Number(match[2]), Number(match[3])] : null;
}

function requireVersion(version: string): VersionParts {
  const parts = parseVersion(version);
  if (!parts) throw new Error(`Versão inválida: "${version}" (use X.Y.Z).`);
  return parts;
}

/** 1.x e 2.x saíram antes de a numeração voltar para 0.x (ADR-34): contam como mais velhas que qualquer 0.x. */
function isOldNumbering([major]: VersionParts): boolean {
  return major === 1 || major === 2;
}

function compareVersions(left: VersionParts, right: VersionParts): number {
  if (isOldNumbering(left) !== isOldNumbering(right)) return isOldNumbering(left) ? -1 : 1;
  return left[0] - right[0] || left[1] - right[1] || left[2] - right[2];
}

function unreleasedNotes(changelog: string): string {
  const section = UNRELEASED_SECTION.exec(changelog);
  if (!section) throw new Error('CHANGELOG.md não tem a seção "## [Não lançado]" antes das versões.');
  return (section[1] ?? "").trim();
}

function requestFromBranch(branch: string, changelog: string): string {
  if (branch.startsWith("hotfix/")) return "correcao";
  if (branch.startsWith("release/")) {
    const version = branch.slice("release/".length);
    if (!parseVersion(version)) throw new Error(`A branch "${branch}" não segue o padrão release/X.Y.Z.`);
    return version;
  }
  return /^### (Adicionado|Alterado|Removido)/m.test(unreleasedNotes(changelog)) ? "novidade" : "correcao";
}

export function resolveNextVersion(input: { currentVersion: string; branch: string; changelog: string; requested?: string }): string {
  const current = requireVersion(input.currentVersion);
  const [major, minor, patch] = current;
  const request = input.requested ?? requestFromBranch(input.branch, input.changelog);
  if (request === "quebra") {
    throw new Error("Antes da 1.0.0, mudança que quebra algo sai como novidade. A 1.0.0 é decisão do dono e pede renomear as tags antigas (ADR-34).");
  }
  if (isOldNumbering(current) && (request === "correcao" || request === "novidade")) return `0.${minor + 1}.0`;
  if (request === "correcao") return `${major}.${minor}.${patch + 1}`;
  if (request === "novidade") return `${major}.${minor + 1}.0`;

  const chosen = parseVersion(request);
  if (!chosen) throw new Error(`Não entendi "${request}". Use correcao, novidade ou X.Y.Z.`);
  if (isOldNumbering(chosen)) throw new Error(`A versão ${request} é da numeração antiga: agora é 0.x (ADR-34).`);
  if (compareVersions(chosen, current) <= 0) throw new Error(`A versão ${request} precisa ser maior que a atual (${input.currentVersion}).`);
  return request;
}

/** Caminhos que entram no app ou na imagem Docker: mudou um deles, a master precisa de versão nova. */
const APP_PATHS = [/^(client|shared|desktop|assets)\//, /^server\/(?!test\/)/, /^(Dockerfile|package-lock\.json|scripts\/(build|compactar|package)\.mjs)$/];

/** O que impede um PR de entrar na master; lista vazia = pode. */
export function pullRequestProblems(input: {
  branch: string;
  fromFork: boolean;
  changedFiles: string[];
  baseVersion: string;
  version: string;
  changelog: string;
}): string[] {
  const { branch, fromFork, changedFiles, baseVersion, version, changelog } = input;
  const problems: string[] = [];
  const releaseName = branch.startsWith("release/") ? branch.slice("release/".length) : "";
  if (fromFork) problems.push("PR de um fork não entra na master: abra para a develop.");
  else if (branch !== "develop" && !parseVersion(releaseName) && !/^hotfix\/./.test(branch)) {
    problems.push(`A branch "${branch}" não entra na master: só develop, release/X.Y.Z e hotfix/*. Abra o PR para a develop.`);
  }

  const parts = parseVersion(version);
  if (!parts) return [...problems, `Versão inválida no package.json: "${version}" (use X.Y.Z).`];
  const difference = compareVersions(parts, requireVersion(baseVersion));
  if (difference < 0) problems.push(`A versão ${version} é menor que a da master (${baseVersion}).`);
  if (difference === 0 && changedFiles.some((file) => APP_PATHS.some((appPath) => appPath.test(file)))) {
    problems.push(`O PR muda o app, mas a versão continua ${version}. Na branch, rode: npm run versao`);
  }
  if (difference > 0) {
    if (!changelog.includes(`\n## [${version}]`)) problems.push(`O CHANGELOG.md não tem a seção da versão ${version}.`);
    if (parseVersion(releaseName) && releaseName !== version) problems.push(`A branch é release/${releaseName}, mas a versão é ${version}.`);
  }
  return problems;
}

/** Versão de teste: o número que a branch teria ao ser lançada, com a execução do CD e o commit. */
export function devVersion(input: { currentVersion: string; branch: string; changelog: string; run: string; commit: string }): string {
  const { currentVersion, branch, changelog, run, commit } = input;
  requireVersion(currentVersion);
  if (!/^\d+$/.test(run) || !/^[0-9a-f]{7,}$/.test(commit)) throw new Error(`Execução ou commit inválido: "${run}", "${commit}".`);

  const releaseName = branch.startsWith("release/") ? branch.slice("release/".length) : "";
  let baseVersion = currentVersion;
  if (parseVersion(releaseName)) baseVersion = releaseName;
  // Sem nada no Não lançado, a versão da branch já subiu (ou ninguém escreveu ainda): vale a que está no package.json.
  else if (unreleasedNotes(changelog)) {
    baseVersion = resolveNextVersion({ currentVersion, branch: branch.startsWith("hotfix/") ? branch : "", changelog });
  }
  // O "g" (de git) evita um commit só de números começando com zero, que o SemVer recusa.
  return `${baseVersion}-dev.${run}.g${commit.slice(0, 7)}`;
}

export function closeChangelog(input: { changelog: string; currentVersion: string; nextVersion: string; date: string }): string {
  const { changelog, currentVersion, nextVersion, date } = input;
  const notes = unreleasedNotes(changelog);
  if (!notes) throw new Error("O *Não lançado* do CHANGELOG.md está vazio: escreva o que mudou antes de subir a versão.");
  if (!UNRELEASED_LINK.test(changelog)) throw new Error('CHANGELOG.md não tem o link "[Não lançado]: …/compare/…...HEAD" no rodapé.');

  // Função no lugar de texto: as notas podem ter "$", que o replace trataria como código.
  return changelog
    .replace(UNRELEASED_SECTION, () => `## [Não lançado]\n\n## [${nextVersion}] - ${date}\n\n${notes}\n\n`)
    .replace(
      UNRELEASED_LINK,
      (_link, repository: string) =>
        `[Não lançado]: ${repository}/compare/v${nextVersion}...HEAD\n[${nextVersion}]: ${repository}/compare/v${currentVersion}...v${nextVersion}`,
    );
}

export function setPackageVersion(packageText: string, version: string): string {
  const packageJson = JSON.parse(packageText) as { version: string };
  packageJson.version = version;
  return `${JSON.stringify(packageJson, null, 2)}\n`;
}

export function setLockVersion(lockText: string, version: string): string {
  const lock = JSON.parse(lockText) as { version: string; packages: Record<string, { version?: string }> };
  const rootPackage = lock.packages[""];
  if (!rootPackage) throw new Error("package-lock.json não tem o pacote raiz.");
  lock.version = version;
  rootPackage.version = version;
  return `${JSON.stringify(lock, null, 2)}\n`;
}

/** O que o CD de prod faz com a versão da master: `latest` e `X.Y` só andam para a frente. */
export function productionPlan(version: string, publishedTags: string[]): { publish: boolean; latest: boolean; latestOfMinor: boolean } {
  const candidate = requireVersion(version);
  const published = publishedTags.map((tag) => parseVersion(tag.trim().replace(/^v/, ""))).filter((parts) => parts !== null);
  if (published.some((parts) => compareVersions(parts, candidate) === 0)) return { publish: false, latest: false, latestOfMinor: false };

  const isNewest = (versions: VersionParts[]) => versions.every((parts) => compareVersions(candidate, parts) > 0);
  return {
    publish: true,
    latest: isNewest(published),
    latestOfMinor: isNewest(published.filter((parts) => parts[0] === candidate[0] && parts[1] === candidate[1])),
  };
}

function main([argument, ...details]: string[]): void {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  const packagePath = path.join(root, "package.json");
  const packageText = readFileSync(packagePath, "utf8");
  const currentVersion = (JSON.parse(packageText) as { version: string }).version;

  if (argument === "plano") {
    const plan = productionPlan(currentVersion, readFileSync(0, "utf8").split("\n"));
    // Formato do $GITHUB_OUTPUT.
    console.log(`version=${currentVersion}\npublish=${plan.publish}\nlatest=${plan.latest}\nlatest_of_minor=${plan.latestOfMinor}`);
    return;
  }

  const changelogPath = path.join(root, "CHANGELOG.md");
  const lockPath = path.join(root, "package-lock.json");
  const changelog = readFileSync(changelogPath, "utf8");

  if (argument === "dev") {
    const [devBranch = "", run = "", commit = ""] = details;
    const testVersion = devVersion({ currentVersion, branch: devBranch, changelog, run, commit });
    writeFileSync(packagePath, setPackageVersion(packageText, testVersion));
    writeFileSync(lockPath, setLockVersion(readFileSync(lockPath, "utf8"), testVersion));
    console.log(`version=${testVersion}`);
    return;
  }

  const git = (...gitArguments: string[]) => execFileSync("git", gitArguments, { cwd: root, encoding: "utf8" }).trim();

  if (argument === "pr") {
    const [sourceBranch = "", fromFork = ""] = details;
    // O checkout do PR é o merge dele com a master: o primeiro pai é a master.
    const problems = pullRequestProblems({
      branch: sourceBranch,
      fromFork: fromFork === "true",
      // Sem renomeações: arquivo que saiu do app para outra pasta conta como mudança no app.
      changedFiles: git("diff", "--name-only", "--no-renames", "HEAD^1", "HEAD").split("\n"),
      baseVersion: (JSON.parse(git("show", "HEAD^1:package.json")) as { version: string }).version,
      version: currentVersion,
      changelog,
    });
    for (const problem of problems) console.log(`::error::${problem}`);
    if (problems.length > 0) process.exit(1);
    console.log(`PR de ${sourceBranch} ok (versão ${currentVersion}).`);
    return;
  }

  const branch = git("branch", "--show-current");
  const nextVersion = resolveNextVersion({ currentVersion, branch, changelog, requested: argument });
  // sv-SE escreve a data como AAAA-MM-DD, no fuso da máquina.
  const date = new Date().toLocaleDateString("sv-SE");

  // Tudo calculado antes de gravar: um erro não deixa a versão pela metade.
  const files: [string, string][] = [
    [changelogPath, closeChangelog({ changelog, currentVersion, nextVersion, date })],
    [packagePath, setPackageVersion(packageText, nextVersion)],
    [lockPath, setLockVersion(readFileSync(lockPath, "utf8"), nextVersion)],
  ];
  for (const [filePath, content] of files) writeFileSync(filePath, content);
  console.log(`Versão ${currentVersion} → ${nextVersion}: package.json, package-lock.json e CHANGELOG.md atualizados. Confira e faça o commit.`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    main(process.argv.slice(2));
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  }
}
