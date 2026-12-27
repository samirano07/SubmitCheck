import { enhance, mathLines } from "./formula.js";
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
          langPath: "/english",
          cachePath: "submitcheck-best",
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
      const bands = enhance(canvas);
      let { data } = await Promise.race([
        worker.recognize(
          canvas,
          { rotateAuto: true },
          { text: true, blocks: true },
        ),
        cancelled,
      ]);
      if ((!data.text.trim() || data.confidence < 77) && bands.length) {
        progress("Checking unclear text…");
        const fallback = await Promise.race([
          worker.recognize(
            canvas,
            { tessedit_pageseg_mode: "6" },
            { text: true, blocks: true },
          ),
          cancelled,
        ]);
        if (
          !data.text.trim() ||
          (fallback.data.confidence > data.confidence &&
            fallback.data.text.length >= data.text.length * 0.65)
        )
          data = fallback.data;
      }
      signal.removeEventListener("abort", abort);
      let result;
      try {
        result = await mathLines(canvas, bands, data, signal, progress);
      } catch (err) {
        signal.throwIfAborted();
        console.warn("Equation recognition unavailable", err.message);
      }
      return {
        text: result?.text || data.text.trim(),
        confidence: data.confidence,
        formulas: result?.found || 0,
      };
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
