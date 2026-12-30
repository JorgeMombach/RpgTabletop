import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { get, type IncomingHttpHeaders } from "node:http";
import { tmpdir } from "node:os";
import { join as joinPath } from "node:path";
import { after, describe, it } from "node:test";
import { gunzipSync, gzipSync } from "node:zlib";
import { useServer } from "./helpers";

const HTML = "<!doctype html><title>Mesa</title>";
const JS = `console.log("ação");\n`.repeat(200);
const CSS = "body { color: red }\n".repeat(200);
const SVG = `<svg xmlns="http://www.w3.org/2000/svg"></svg>`;
const WEBP = Buffer.from([0x52, 0x49, 0x46, 0x46, 0, 1, 2, 3]);

// Um front como o do build: o `.gz` ao lado de cada texto (scripts/build.mjs).
const dist = mkdtempSync(joinPath(tmpdir(), "rpg-gzip-"));
mkdirSync(joinPath(dist, "assets"));
for (const [name, text] of [
  ["index.html", HTML],
  ["assets/index-abc.js", JS],
  ["assets/index-abc.css", CSS],
  ["logo.svg", SVG],
] as const) {
  writeFileSync(joinPath(dist, name), text);
  writeFileSync(joinPath(dist, `${name}.gz`), gzipSync(text));
}
writeFileSync(joinPath(dist, "assets/sem-gz.js"), JS);
writeFileSync(joinPath(dist, "assets/mapa.webp"), WEBP);

const { url } = useServer({ clientDist: dist });
after(() => rmSync(dist, { recursive: true, force: true }));

/** `http.get` e não `fetch`: o `fetch` descomprime sozinho e esconde o que veio pela rede. */
function request(path: string, headers: Record<string, string> = {}) {
  return new Promise<{ status?: number; headers: IncomingHttpHeaders; body: Buffer }>((resolve, reject) => {
    get(url() + path, { headers }, (res) => {
      const chunks: Buffer[] = [];
      res.on("data", (chunk: Buffer) => chunks.push(chunk));
      res.on("end", () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks) }));
      res.on("error", reject);
    }).on("error", reject);
  });
}

const GZIP = { "accept-encoding": "gzip, deflate" };

describe("front comprimido", () => {
  for (const [path, text, type, cache] of [
    ["/", HTML, "text/html", "no-cache"],
    ["/mesa/qualquer?gm=x", HTML, "text/html", "public, max-age=0"],
    ["/assets/index-abc.js?v=1", JS, "text/javascript", "public, max-age=31536000, immutable"],
    ["/assets/index-abc.css", CSS, "text/css", "public, max-age=31536000, immutable"],
    ["/logo.svg", SVG, "image/svg+xml", "no-cache"],
  ] as const) {
    it(`${path}: gzip para quem aceita, original para quem não aceita`, async () => {
      const zipped = await request(path, GZIP);
      assert.equal(zipped.status, 200);
      assert.equal(zipped.headers["content-encoding"], "gzip");
      assert.equal(gunzipSync(zipped.body).toString(), text);

      for (const accept of [undefined, "gzip;q=0, identity"]) {
        const plain = await request(path, accept ? { "accept-encoding": accept } : {});
        assert.equal(plain.status, 200);
        assert.equal(plain.headers["content-encoding"], undefined);
        assert.equal(plain.body.toString(), text);
        assert.notEqual(plain.headers.etag, zipped.headers.etag);
        for (const res of [plain, zipped]) {
          assert.ok(res.headers["content-type"]?.startsWith(type), res.headers["content-type"]);
          assert.equal(res.headers["cache-control"], cache);
          assert.equal(res.headers.vary, "Accept-Encoding");
        }
      }
    });
  }

  it("quem já tem o arquivo recebe 304", async () => {
    const { headers } = await request("/", GZIP);
    const again = await request("/", { ...GZIP, "if-none-match": headers.etag ?? "" });
    assert.equal(again.status, 304);
    assert.equal(again.body.length, 0);
  });

  it("texto sem o .gz ao lado vai como está", async () => {
    const res = await request("/assets/sem-gz.js", GZIP);
    assert.equal(res.headers["content-encoding"], undefined);
    assert.equal(res.headers["cache-control"], "public, max-age=31536000, immutable");
    assert.equal(res.body.toString(), JS);
  });

  it("imagem não é comprimida", async () => {
    const res = await request("/assets/mapa.webp", GZIP);
    assert.equal(res.headers["content-encoding"], undefined);
    assert.equal(res.headers["content-type"], "image/webp");
    assert.deepEqual(res.body, WEBP);
  });
});
