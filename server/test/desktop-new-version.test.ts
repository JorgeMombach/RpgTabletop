// Aviso de versão nova do app do mestre (B-03, fase 4): o que fazer com a resposta do GitHub.
import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { findNewVersion, newVersionIn } from "../../desktop/src/newVersion";

const PAGES = "https://github.com/JorgeMombach/jamals-tabletop/releases";

function release(version: string) {
  const asset = (name: string) => ({ name, browser_download_url: `${PAGES}/download/v${version}/${name}` });
  return {
    tag_name: `v${version}`,
    html_url: `${PAGES}/tag/v${version}`,
    // O instalador vem primeiro de propósito: não pode ser confundido com o portátil.
    assets: ["jamals-tabletop.exe", ...["exe", "dmg", "AppImage"].map((ending) => `jamals-tabletop-${version}.${ending}`), "SHA256SUMS.txt"].map(asset),
  };
}

describe("aviso de versão nova", () => {
  it("avisa da versão maior, com o arquivo do sistema", () => {
    assert.deepEqual(newVersionIn(release("0.30.0"), "0.29.0", "win32"), {
      version: "0.30.0",
      notesUrl: `${PAGES}/tag/v0.30.0`,
      downloadUrl: `${PAGES}/download/v0.30.0/jamals-tabletop-0.30.0.exe`,
    });
    assert.match(newVersionIn(release("0.30.0"), "0.29.0", "darwin")?.downloadUrl ?? "", /\.dmg$/);
    assert.match(newVersionIn(release("0.30.0"), "0.29.0", "linux")?.downloadUrl ?? "", /\.AppImage$/);
  });

  it("compara como número e cala na mesma versão ou numa mais velha", () => {
    assert.equal(newVersionIn(release("0.29.10"), "0.29.9", "win32")?.version, "0.29.10");
    assert.equal(newVersionIn(release("1.0.0"), "0.99.9", "win32")?.version, "1.0.0");
    for (const version of ["0.29.0", "0.28.9", "0.9.0"]) assert.equal(newVersionIn(release(version), "0.29.0", "win32"), null, version);
  });

  it("o app de teste não avisa das versões de produção", () => {
    assert.equal(newVersionIn(release("0.30.0"), "0.29.0-dev.57.g0123456", "win32"), null);
  });

  it("sem o arquivo do sistema, baixar abre a página da versão", () => {
    assert.equal(newVersionIn({ ...release("0.30.0"), assets: [] }, "0.29.0", "win32")?.downloadUrl, `${PAGES}/tag/v0.30.0`);
    assert.equal(newVersionIn(release("0.30.0"), "0.29.0", "freebsd")?.downloadUrl, `${PAGES}/tag/v0.30.0`);
  });

  it("nunca manda abrir endereço de outro lugar", () => {
    assert.equal(newVersionIn({ ...release("0.30.0"), html_url: "https://exemplo.com/" }, "0.29.0", "win32"), null);
    const assets = [{ name: "jamals-tabletop-0.30.0.exe", browser_download_url: "https://exemplo.com/virus.exe" }];
    assert.equal(newVersionIn({ ...release("0.30.0"), assets }, "0.29.0", "win32")?.downloadUrl, `${PAGES}/tag/v0.30.0`);
  });

  it("resposta estranha não avisa nem quebra", () => {
    for (const strange of [null, "texto", [], {}, { tag_name: 3, html_url: 4 }, { ...release("0.30.0"), tag_name: "novidade" }]) {
      assert.equal(newVersionIn(strange, "0.29.0", "win32"), null);
    }
    assert.equal(newVersionIn({ ...release("0.30.0"), assets: [null, 3, {}] }, "0.29.0", "win32")?.version, "0.30.0");
  });
});

describe("pergunta ao GitHub", () => {
  const realFetch = globalThis.fetch;
  afterEach(() => {
    globalThis.fetch = realFetch;
  });

  it("sem internet, ou com o GitHub recusando, segue calado", async () => {
    globalThis.fetch = () => Promise.reject(new TypeError("fetch failed"));
    assert.equal(await findNewVersion("0.29.0", "win32"), null);
    globalThis.fetch = () => Promise.resolve(new Response("{}", { status: 404 }));
    assert.equal(await findNewVersion("0.29.0", "win32"), null);
    globalThis.fetch = () => Promise.resolve(new Response("<html>"));
    assert.equal(await findNewVersion("0.29.0", "win32"), null);
  });

  it("com resposta boa, avisa", async () => {
    globalThis.fetch = () => Promise.resolve(Response.json(release("0.30.0")));
    assert.equal((await findNewVersion("0.29.0", "win32"))?.version, "0.30.0");
  });
});
