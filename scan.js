import { createWorker } from "tesseract.js";
function canvasFor(w, h) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(w);
  canvas.height = Math.ceil(h);
  return canvas;
}
const scaleFor = (w, h) =>
  Math.min(2.5, 2600 / Math.max(w, h), Math.sqrt(4600000 / (w * h)));
export async function photo(file) {
  let bitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    if (!/\.hei[cf]$/i.test(file.name))
      throw Error("This image could not be opened. Try a JPG or PNG.");
    const { heicTo } = await import("heic-to");
    bitmap = await heicTo({ blob: file, type: "bitmap" });
  }
  try {
    const scale = Math.min(
      scaleFor(bitmap.width, bitmap.height),
      Math.max(1, 1750 / Math.max(bitmap.width, bitmap.height)),
    );
    const canvas = canvasFor(bitmap.width * scale, bitmap.height * scale);
    const ctx = canvas.getContext("2d", { alpha: false });
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return canvas;
  } finally {
    bitmap.close();
  }
}
export async function render(page) {
  const { width, height } = page.getViewport({ scale: 1 });
  const viewport = page.getViewport({ scale: scaleFor(width, height) });
  const canvas = canvasFor(viewport.width, viewport.height);
  await page.render({
    canvasContext: canvas.getContext("2d"),
    viewport,
    background: "white",
  }).promise;
  return canvas;
}
export function scanner(progress, signal) {
  let worker, label;
  const stop = () => worker?.terminate();
  signal.addEventListener("abort", stop, { once: true });
  async function recognize(canvas, page) {
    label = page;
    try {
      signal.throwIfAborted();
      if (!worker) {
        progress("Starting text recognition…");
        worker = await createWorker("eng", 1, {
          workerPath: "/ocr/worker.min.js",
          corePath: "/ocr",
          langPath: "/ocr",
          workerBlobURL: false,
          errorHandler: () => {},
          logger: ({ status, progress: p }) => {
            if (!signal.aborted && status === "recognizing text")
              progress(label + " · " + Math.round(p * 100) + "%");
          },
        });
      }
      signal.throwIfAborted();
      progress(label);
      let abort;
      const cancelled = new Promise((_, reject) => {
        abort = () => reject(signal.reason);
        signal.addEventListener("abort", abort, { once: true });
      });
      const { data } = await Promise.race([
        worker.recognize(canvas, { rotateAuto: true }),
        cancelled,
      ]).finally(() => signal.removeEventListener("abort", abort));
      return { text: data.text.trim(), confidence: data.confidence };
    } catch (e) {
      signal.throwIfAborted();
      throw Error(
        "Text recognition failed. Check your connection or try a clearer image.",
      );
    } finally {
      canvas.width = canvas.height = 0;
    }
  }
  return {
    recognize,
    close() {
      signal.removeEventListener("abort", stop);
      stop();
    },
  };
}
