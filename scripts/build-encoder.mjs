import { copyFile, cp, mkdir } from "node:fs/promises";
import { build } from "esbuild";

await build({
  entryPoints: ["src/transcode.ts"],
  bundle: true,
  platform: "browser",
  format: "esm",
  outfile: "dist/transcode.js",
  legalComments: "external",
});

const encoder = "node_modules/@mediabunny/mp3-encoder";
await mkdir("dist/licenses", { recursive: true });
await Promise.all([
  copyFile("LICENSE", "dist/LICENSE"),
  copyFile("THIRD_PARTY_NOTICES.md", "dist/THIRD_PARTY_NOTICES.md"),
  copyFile("licenses/emscripten.txt", "dist/licenses/emscripten.txt"),
  copyFile(`${encoder}/dist/bundles/mediabunny-mp3-encoder.worker.js`, "dist/mediabunny-mp3-encoder.worker.js"),
  copyFile(`${encoder}/LICENSE`, "dist/licenses/mediabunny-mp3-encoder.txt"),
  copyFile("node_modules/mediabunny/LICENSE", "dist/licenses/mediabunny.txt"),
  copyFile("node_modules/@noble/hashes/LICENSE", "dist/licenses/noble-hashes.txt"),
  cp(`${encoder}/licenses/lame`, "dist/licenses/lame", { recursive: true }),
]);
