// Regras de versão do lançamento (scripts/versao.ts): número da próxima versão, fechamento do CHANGELOG e o que o CD de prod publica.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { identityOf } from "@rpg/shared";
import { closeChangelog, devVersion, productionPlan, pullRequestProblems, resolveNextVersion, setLockVersion, setPackageVersion } from "../../scripts/versao";

const REPOSITORY = "https://github.com/JorgeMombach/RpgTabletop";

function changelogWith(unreleased: string): string {
  return `# Changelog

## [Não lançado]
${unreleased}
## [2.27.0] - 2026-12-29

### Adicionado

- Andares.

[Não lançado]: ${REPOSITORY}/compare/v2.27.0...HEAD
[2.27.0]: ${REPOSITORY}/compare/v2.26.0...v2.27.0
`;
}

const FIXED = "\n### Corrigido\n\n- A névoa piscava.\n";
const ADDED = "\n### Adicionado\n\n- Barcos.\n\n### Corrigido\n\n- A névoa piscava.\n";

describe("número da próxima versão", () => {
  const next = (branch: string, unreleased: string, requested?: string) =>
    resolveNextVersion({ currentVersion: "2.27.0", branch, changelog: changelogWith(unreleased), requested });

  it("hotfix sobe só a correção, mesmo com novidade no CHANGELOG", () => {
    assert.equal(next("hotfix/nevoa", FIXED), "2.27.1");
    assert.equal(next("hotfix/nevoa", ADDED), "2.27.1");
  });

  it("branch de release usa o número do nome", () => {
    assert.equal(next("release/2.30.0", FIXED), "2.30.0");
  });

  it("nas outras branches, o CHANGELOG decide", () => {
    assert.equal(next("develop", FIXED), "2.27.1");
    assert.equal(next("develop", ADDED), "2.28.0");
  });

  it("o pedido explícito vence", () => {
    assert.equal(next("hotfix/nevoa", FIXED, "novidade"), "2.28.0");
    assert.equal(next("develop", FIXED, "quebra"), "3.0.0");
    assert.equal(next("develop", FIXED, "2.40.3"), "2.40.3");
  });

  it("recusa número que não sobe e pedido desconhecido", () => {
    assert.throws(() => next("develop", FIXED, "2.27.0"), /maior que a atual/);
    assert.throws(() => next("release/2.9.0", FIXED), /maior que a atual/);
    assert.throws(() => next("develop", FIXED, "grande"), /Não entendi/);
    assert.throws(() => next("release/proxima", FIXED), /release\/X\.Y\.Z/);
  });
});

describe("fechar o CHANGELOG", () => {
  const close = (changelog: string) => closeChangelog({ changelog, currentVersion: "2.27.0", nextVersion: "2.27.1", date: "2026-12-30" });

  it("move o Não lançado para a versão e atualiza os links", () => {
    const closed = close(changelogWith(FIXED));
    assert.ok(closed.includes("## [Não lançado]\n\n## [2.27.1] - 2026-12-30\n\n### Corrigido\n\n- A névoa piscava.\n\n## [2.27.0]"));
    assert.ok(closed.includes(`[Não lançado]: ${REPOSITORY}/compare/v2.27.1...HEAD\n[2.27.1]: ${REPOSITORY}/compare/v2.27.0...v2.27.1\n[2.27.0]:`));
  });

  it("recusa versão sem nada escrito", () => {
    assert.throws(() => close(changelogWith("")), /está vazio/);
  });

  it("recusa CHANGELOG sem o link do rodapé", () => {
    assert.throws(() => close(changelogWith(FIXED).replace("[Não lançado]: ", "[Outro]: ")), /rodapé/);
  });
});

describe("arquivos do npm", () => {
  it("troca só a versão do projeto, não a das dependências", () => {
    const packageText = '{\n  "name": "rpg-tabletop",\n  "version": "2.27.0"\n}\n';
    assert.equal(setPackageVersion(packageText, "2.27.1"), packageText.replace("2.27.0", "2.27.1"));

    const lockText = `${JSON.stringify({ version: "2.27.0", packages: { "": { version: "2.27.0" }, "node_modules/x": { version: "2.27.0" } } }, null, 2)}\n`;
    const lock = JSON.parse(setLockVersion(lockText, "2.27.1")) as { version: string; packages: Record<string, { version: string }> };
    assert.deepEqual([lock.version, lock.packages[""]?.version, lock.packages["node_modules/x"]?.version], ["2.27.1", "2.27.1", "2.27.0"]);
  });
});

describe("PR para a master", () => {
  const problems = (change: Partial<Parameters<typeof pullRequestProblems>[0]>) =>
    pullRequestProblems({
      branch: "develop",
      fromFork: false,
      changedFiles: ["client/src/App.tsx", "package.json", "CHANGELOG.md"],
      baseVersion: "2.27.0",
      version: "2.28.0",
      changelog: "## [Não lançado]\n\n## [2.28.0] - 2026-12-30\n",
      ...change,
    });
  const docsOnly = { changedFiles: ["README.md", ".github/workflows/ci.yml", "server/test/dice.test.ts"], version: "2.27.0" };

  it("aceita develop, release/X.Y.Z e hotfix/*, com a versão nova", () => {
    for (const branch of ["develop", "release/2.28.0", "hotfix/nevoa"]) assert.deepEqual(problems({ branch }), []);
  });

  it("recusa as outras branches e a de um fork, mesmo com nome certo", () => {
    for (const branch of ["feat/barcos", "fix/nevoa", "release/proxima", "hotfix/", "develop-2"])
      assert.match(problems({ branch }).join(), /não entra na master/);
    assert.match(problems({ fromFork: true }).join(), /fork/);
  });

  it("mexeu no app sem subir a versão: recusa", () => {
    assert.match(problems({ version: "2.27.0" }).join(), /npm run versao/);
    for (const file of [
      "server/src/app.ts",
      "shared/src/fog.ts",
      "desktop/src/main.ts",
      "assets/icon.png",
      "Dockerfile",
      "package-lock.json",
      "scripts/package.mjs",
    ]) {
      assert.equal(problems({ changedFiles: [file], version: "2.27.0" }).length, 1, file);
    }
  });

  it("documentação, CI e testes entram sem versão nova", () => {
    assert.deepEqual(problems(docsOnly), []);
  });

  it("a versão não volta, não é de teste e tem seção no CHANGELOG", () => {
    assert.match(problems({ ...docsOnly, version: "2.26.0" }).join(), /menor que a da master/);
    assert.match(problems({ version: "2.28.0-dev.57.g0123456" }).join(), /inválida/);
    assert.match(problems({ version: "2.29.0" }).join(), /CHANGELOG/);
  });

  it("branch de release leva a versão do nome", () => {
    assert.match(problems({ branch: "release/2.30.0" }).join(), /release\/2\.30\.0/);
  });
});

describe("versão de teste do CD de dev", () => {
  const dev = (branch: string, unreleased: string, currentVersion = "2.27.0") =>
    devVersion({ currentVersion, branch, changelog: changelogWith(unreleased), run: "57", commit: "0123456789abcdef" });

  it("usa o número que a branch teria ao ser lançada", () => {
    assert.equal(dev("feat/barcos", ADDED), "2.28.0-dev.57.g0123456");
    assert.equal(dev("hotfix/nevoa", ADDED), "2.27.1-dev.57.g0123456");
    assert.equal(dev("release/2.30.0", ADDED), "2.30.0-dev.57.g0123456");
  });

  it("com a versão já fechada na branch, não sobe de novo", () => {
    assert.equal(dev("release/2.28.0", "", "2.28.0"), "2.28.0-dev.57.g0123456");
    assert.equal(dev("hotfix/nevoa", "", "2.27.1"), "2.27.1-dev.57.g0123456");
  });

  it("branch com nome fora do padrão também gera versão de teste", () => {
    assert.equal(dev("release/proxima", FIXED), "2.27.1-dev.57.g0123456");
  });

  it("nunca vai para produção", () => {
    assert.throws(() => productionPlan(dev("develop", ADDED), []), /inválida/);
  });

  it("o app reconhece a versão de teste e se identifica como DEV", () => {
    assert.deepEqual(identityOf(dev("develop", ADDED)), { isDev: true, name: "Jamal's Tabletop DEV", versionLabel: "2.28.0-dev.57 (0123456)" });
    assert.deepEqual(identityOf("2.28.0"), { isDev: false, name: "Jamal's Tabletop", versionLabel: "2.28.0" });
  });
});

describe("o que o CD de prod publica", () => {
  const published = ["v2.27.0", "v2.26.1", "v2.26.0", "v2.9.0"];

  it("versão já publicada não sai de novo", () => {
    assert.equal(productionPlan("2.27.0", published).publish, false);
  });

  it("versão nova e maior que todas vira a latest", () => {
    assert.deepEqual(productionPlan("2.28.0", published), { publish: true, latest: true, latestOfMinor: true });
    assert.deepEqual(productionPlan("2.28.0", []), { publish: true, latest: true, latestOfMinor: true });
  });

  it("correção de versão antiga sai sem levar a latest para trás", () => {
    assert.deepEqual(productionPlan("2.26.2", published), { publish: true, latest: false, latestOfMinor: true });
  });

  it("compara como número, não como texto", () => {
    assert.equal(productionPlan("2.10.0", ["v2.9.0"]).latest, true);
  });

  it("ignora tag que não é versão e recusa versão inválida", () => {
    assert.equal(productionPlan("2.28.0", ["dev", "v3.0.0-dev.1"]).latest, true);
    assert.throws(() => productionPlan("2.28", published), /inválida/);
  });
});
