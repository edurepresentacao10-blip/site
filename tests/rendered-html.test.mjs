import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const root = new URL("../", import.meta.url);

async function render() {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("test", String(Date.now()));
  const { default: worker } = await import(workerUrl.href);
  return worker.fetch(new Request("http://localhost/", { headers: { accept: "text/html" } }), {
    ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) },
  }, { waitUntil() {}, passThroughOnException() {} });
}

test("renders the public Fest Island catalog without prices", async () => {
  const response = await render();
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /Fest Island Fantasias/);
  assert.match(html, /Catálogo público sem preços/);
  assert.match(html, /Fantasias que fazem a festa acontecer/);
  assert.match(html, /Sou representante/);
  assert.match(html, /Sou lojista/);
  assert.match(html, /vendasfestisland@gmail\.com/);
  assert.match(html, /Rua José Félix Alves Pacheco, 323/);
  assert.match(html, /5511945156313/);
  assert.match(html, /Montar|Pedido/);
  assert.doesNotMatch(html, /R\$\s*\d/);
  assert.doesNotMatch(html, /codex-preview|SkeletonPreview|react-loading-skeleton/);
});

test("catalog data includes all four source collections and no prices", async () => {
  const products = JSON.parse(await readFile(new URL("../app/data/products.json", import.meta.url), "utf8"));
  assert.equal(products.length, 269);
  const counts = Object.groupBy(products, (product) => product.collection);
  assert.deepEqual(Object.keys(counts).sort(), ["dia-a-dia", "halloween", "junino", "natal"]);
  assert.equal(counts["dia-a-dia"].length, 155);
  assert.equal(counts.halloween.length, 57);
  assert.equal(counts.junino.length, 35);
  assert.equal(counts.natal.length, 22);
  assert.equal(products.find((product) => product.codes === "CÓD.: 8873")?.name, "Papai Noel Veludo Molhado com Polaina");
  assert.doesNotMatch(JSON.stringify(products), /R\$|VALOR|POR\s*:|DE\s*:/i);
  await readFile(new URL("../public/logo-festisland.png", import.meta.url));
  await readFile(new URL("../public/og-vibrante.webp", import.meta.url));
  assert.ok(root);
});

