import { mkdir, writeFile } from "node:fs/promises";

const workerUrl = new URL("../dist/server/index.js", import.meta.url);
workerUrl.searchParams.set("build", String(Date.now()));
const { default: worker } = await import(workerUrl.href);
const response = await worker.fetch(
  new Request(process.env.NEXT_PUBLIC_SITE_URL || "https://festilande.com.br/", {
    headers: { accept: "text/html" },
  }),
  {
    ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) },
  },
  { waitUntil() {}, passThroughOnException() {} },
);

if (!response.ok) {
  throw new Error("Could not prerender the Fest Island homepage: " + response.status);
}

const clientDirectory = new URL("../dist/client/", import.meta.url);
await mkdir(clientDirectory, { recursive: true });
await writeFile(new URL("index.html", clientDirectory), await response.text(), "utf8");
console.log("Vercel static homepage generated.");
