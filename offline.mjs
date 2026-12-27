import { readdirSync, writeFileSync } from "node:fs";
const files = [
  "/",
  "/index.html",
  ...readdirSync("dist/assets")
    .filter((n) => !n.endsWith(".wasm"))
    .map((n) => "/assets/" + n),
  "/logo.svg",
  "/english/eng.traineddata.gz",
  ...["encoder.onnx", "decoder.onnx", "tokenizer_meta.json"].map(
    (n) => "/texlet/" + n,
  ),
  ...readdirSync("dist/ocr").map((n) => "/ocr/" + n),
  "/model/config.json",
  "/model/tokenizer.json",
  "/model/tokenizer_config.json",
  "/model/onnx/model_quantized.onnx",
  "/ort-wasm-simd-threaded.jsep.mjs",
  "/ort-wasm-simd-threaded.jsep.wasm",
];
writeFileSync(
  "dist/sw.js",
  `
const CACHE='submitcheck-${Date.now()}'
const FILES=${JSON.stringify(files)}
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(FILES))))
self.addEventListener('activate',event=>event.waitUntil(Promise.all([self.clients.claim(),caches.keys().then(names=>Promise.all(names.filter(n=>n.startsWith('submitcheck-')&&n!==CACHE).map(n=>caches.delete(n))))])))
self.addEventListener('fetch',event=>{
const url=new URL(event.request.url)
if(event.request.method!=='GET'||url.origin!==location.origin||!FILES.includes(url.pathname)||url.search)return
event.respondWith(caches.open(CACHE).then(async cache=>(await cache.match(event.request,{ignoreVary:true}))||fetch(event.request)))
})`,
);
