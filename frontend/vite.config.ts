import tailwind from "@tailwindcss/vite";
import { readFileSync } from "node:fs";
import type { Plugin } from "vite";

const offline: Plugin = {
  name: "studymind-offline",
  apply: "build",
  enforce: "post",
  generateBundle(_, bundle) {
    const files = new Set([
      "/index.html",
      "/studymind.svg",
      "/manifest.webmanifest",
    ]);
    function visit(key: string) {
      if (files.has("/" + key)) return;
      const file = bundle[key];
      if (!file) return;
      files.add("/" + key);
      if (file.type === "chunk") file.imports.forEach(visit);
    }
    const entry = Object.values(bundle).find(
      (x) => x.type === "chunk" && x.isEntry,
    );
    if (!entry) return;
    visit(entry.fileName);
    Object.keys(bundle)
      .filter((k) => /\.(css|woff2)$/.test(k))
      .forEach(visit);
    const source = readFileSync(
      new URL("./src/app/service-worker.js", import.meta.url),
      "utf8",
    );
    this.emitFile({
      type: "asset",
      fileName: "sw.js",
      source:
        "const CACHE=" +
        JSON.stringify("studymind-" + entry.fileName) +
        ",FILES=" +
        JSON.stringify([...files]) +
        ";\n" +
        source,
    });
  },
};
export default { plugins: [tailwind(), offline] };
