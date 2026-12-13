import { readFileSync } from "node:fs";
import { unzipSync, zipSync } from "../public/vendor/fflate.js";

const target = new Uint8Array(readFileSync(process.argv[2]));
const src = unzipSync(new Uint8Array(readFileSync(new URL("../public/source/arb-source.zip", import.meta.url))));
const srcNames = Object.keys(src);

let t = Date.now();
const targetFiles = unzipSync(target);
console.log(`unzip target: ${Date.now() - t} ms (${Object.keys(targetFiles).length} entry)`);

const out = {};
for (const n of Object.keys(targetFiles)) if (!srcNames.includes(n)) out[n] = targetFiles[n];
for (const n of srcNames) out[n] = src[n];

const raw = Object.values(out).reduce((a, b) => a + b.length, 0);
console.log(`raw total: ${(raw / 1048576).toFixed(1)} MB`);

for (const level of [0, 1, 3, 6]) {
  t = Date.now();
  const bytes = zipSync(out, { level });
  console.log(
    `level ${level}: ${Date.now() - t} ms -> ${(bytes.length / 1048576).toFixed(2)} MB`
  );
}
