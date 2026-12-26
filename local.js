import { pipeline, env } from "@huggingface/transformers";
env.allowLocalModels = true;
env.allowRemoteModels = false;
env.localModelPath = "/";
env.backends.onnx.wasm.numThreads = 1;
env.backends.onnx.wasm.wasmPaths = location.origin + "/";
let model;
export async function embed(texts, progress) {
  const encode = await (model ??= pipeline("feature-extraction", "model", {
    device: "wasm",
    dtype: "q8",
  }));
  const out = [];
  for (let i = 0; i < texts.length; i += 10) {
    progress(
      "Matching evidence · " + Math.round((i * 100) / texts.length) + "%",
    );
    out.push(
      ...(
        await encode(texts.slice(i, i + 10), {
          pooling: "mean",
          normalize: true,
        })
      ).tolist(),
    );
  }
  return out;
}
