import { mkdirSync, copyFileSync } from "node:fs";
mkdirSync("public/ocr", { recursive: true });
const src = {
  "worker.min.js": "tesseract.js/dist/worker.min.js",
  "eng.traineddata.gz":
    "@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz",
  "tesseract-core-lstm.wasm.js":
    "tesseract.js-core/tesseract-core-lstm.wasm.js",
  "tesseract-core-simd-lstm.wasm.js":
    "tesseract.js-core/tesseract-core-simd-lstm.wasm.js",
  "HEIC-LICENSE.txt": "heic-to/LICENSE",
  "LICENSE.txt": "tesseract.js/LICENSE.md",
};
for (const [name, path] of Object.entries(src))
  copyFileSync("node_modules/" + path, "public/ocr/" + name);
