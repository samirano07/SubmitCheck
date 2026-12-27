import { env, InferenceSession, Tensor } from "onnxruntime-web";
env.wasm.numThreads = 1;
env.wasm.wasmPaths = self.location.origin + "/";
let models;
async function decode(pixels) {
  const [encoder, decoder, { vocab }] = await (models ??= Promise.all([
    InferenceSession.create("/texlet/encoder.onnx", {
      executionProviders: ["wasm"],
    }),
    InferenceSession.create("/texlet/decoder.onnx", {
      executionProviders: ["wasm"],
    }),
    fetch("/texlet/tokenizer_meta.json").then((r) => r.json()),
  ]));
  const feed = await encoder.run({
    pixel_values: new Tensor("float32", pixels, [1, 1, 384, 384]),
  });
  const keys = ["k_0", "v_0", "k_1", "v_1"];
  for (const k of keys)
    feed["past_" + k] = new Tensor(
      "float32",
      new Float32Array(0),
      [1, 16, 0, 24],
    );
  let id = 0;
  const result = [];
  for (let i = 0; i < 192; i++) {
    feed.input_ids = new Tensor("int64", BigInt64Array.of(BigInt(id)), [1, 1]);
    const next = await decoder.run(feed);
    const scores = next.logits.data;
    id = scores.indexOf(Math.max(...scores));
    if (id === 2) return result.join(" ").replace(/(?<=\d) (?=\d)/g, "");
    if (id < 4 || !vocab[id]) return "";
    result.push(vocab[id]);
    for (const k of keys) feed["past_" + k] = next["present_" + k];
  }
  return "";
}
self.onmessage = async ({ data }) => {
  try {
    self.postMessage({ text: await decode(data) });
  } catch (e) {
    self.postMessage({ error: e.message });
  }
};
