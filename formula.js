let worker,
  queue = Promise.resolve(),
  timer;
function release() {
  worker?.terminate();
  worker = null;
}
function infer(pixels, signal) {
  return new Promise((resolve, reject) => {
    signal.throwIfAborted();
    clearTimeout(timer);
    worker ??= new Worker(new URL("./formula.worker.js", import.meta.url), {
      type: "module",
    });
    const abort = () =>
      finish(signal.reason || Error("Equation recognition timed out."));
    const timeout = setTimeout(abort, 60000);
    function finish(error, result) {
      clearTimeout(timeout);
      signal.removeEventListener("abort", abort);
      if (error) {
        release();
        reject(error);
      } else {
        timer = setTimeout(release, 45000);
        resolve(result);
      }
    }
    signal.addEventListener("abort", abort, { once: true });
    worker.onerror = (e) => finish(Error(e.message));
    worker.onmessage = ({ data }) =>
      finish(data.error ? Error(data.error) : null, data.text);
    worker.postMessage(pixels, [pixels.buffer]);
  });
}
export function recognizeMath(canvas, area, signal) {
  const ctx = canvas.getContext("2d");
  const { x, y, w, h } = area;
  const rgba = ctx.getImageData(x, y, w, h).data;
  let l = w,
    t = h,
    r = -1,
    b = -1;
  const rows = new Uint32Array(h),
    cols = new Uint32Array(w);
  for (let i = 0; i < w * h; i++)
    if (rgba[i * 4] < 182) {
      rows[Math.floor(i / w)]++;
      cols[i % w]++;
    }
  for (let i = 0; i < w; i++)
    if (cols[i] >= Math.max(1, h * 0.004)) {
      l = Math.min(l, i);
      r = i;
    }
  for (let i = 0; i < h; i++)
    if (rows[i] >= Math.max(1, w * 0.002)) {
      t = Math.min(t, i);
      b = i;
    }
  if (r - l < 3 || b - t < 3) return Promise.resolve("");
  const sample = document.createElement("canvas");
  sample.width = sample.height = 384;
  const out = sample.getContext("2d", { alpha: false });
  const scale = 384 / Math.max(r - l + 1, b - t + 1);
  const width = Math.round((r - l + 1) * scale),
    height = Math.round((b - t + 1) * scale);
  out.imageSmoothingQuality = "high";
  out.drawImage(
    canvas,
    x + l,
    y + t,
    r - l + 1,
    b - t + 1,
    Math.floor((384 - width) / 2),
    Math.floor((384 - height) / 2),
    width,
    height,
  );
  const input = out.getImageData(0, 0, 384, 384).data;
  const pixels = new Float32Array(384 * 384);
  for (let i = 0; i < pixels.length; i++)
    pixels[i] = ((input[4 * i] / 255) ** 1.5 - 0.7931) / 0.1738;
  const pending = queue.then(() => infer(pixels, signal));
  queue = pending.catch(() => {});
  return pending;
}

// Remove uneven illumination using a local mean, retaining antialiased strokes.
export function enhance(canvas) {
  const { width: w, height: h } = canvas;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const frame = ctx.getImageData(0, 0, w, h);
  const d = frame.data;
  const sum = new Uint32Array((w + 1) * (h + 1)),
    stride = w + 1;
  const rad = Math.max(14, Math.floor(Math.min(w, h) / 35));
  for (let y = 0; y < h; y++) {
    let row = 0;
    for (let x = 0; x < w; x++) {
      const i = (w * y + x) * 4;
      const gray = (77 * d[i] + 150 * d[i + 1] + 29 * d[i + 2]) >> 8;
      d[i] = gray;
      row += gray;
      sum[(y + 1) * stride + x + 1] = sum[y * stride + x + 1] + row;
    }
  }
  const bands = [];
  for (let y = 0; y < h; y++) {
    const y1 = Math.max(0, y - rad),
      y2 = Math.min(h, y + rad + 1);
    let count = 0,
      l = w,
      r = 0;
    for (let x = 0; x < w; x++) {
      const x1 = Math.max(0, x - rad),
        x2 = Math.min(w, x + rad + 1);
      const avg =
        (sum[y2 * stride + x2] -
          sum[y1 * stride + x2] -
          sum[y2 * stride + x1] +
          sum[y1 * stride + x1]) /
        ((x2 - x1) * (y2 - y1));
      const i = (y * w + x) * 4;
      d[i] =
        d[i + 1] =
        d[i + 2] =
          255 -
          Math.max(0, avg - d[i] - 5) * Math.max(1.65, 440 / Math.max(60, avg));
      if (d[i] < 155) {
        count++;
        l = Math.min(l, x);
        r = x;
      }
    }
    if (count >= Math.max(2, w * 0.002) && count < w * 0.92) {
      const prev = bands.at(-1);
      const lineWidth = r - l + 1;
      if (!prev || y - prev.bottom > Math.max(3, Math.min(16, w * 0.008)))
        bands.push({
          top: y,
          bottom: y,
          left: l,
          right: r,
          solid: count / lineWidth,
        });
      else {
        prev.bottom = y;
        prev.left = Math.min(prev.left, l);
        prev.right = Math.max(prev.right, r);
        prev.solid = Math.max(prev.solid, count / lineWidth);
      }
    }
  }
  ctx.putImageData(frame, 0, 0);
  return bands.filter(
    (v) => v.bottom - v.top > 2 || (v.solid > 0.65 && v.right - v.left > 15),
  );
}
export async function mathLines(canvas, bands, data, signal, progress) {
  const lines = (data.blocks || [])
    .flatMap((b) => b.paragraphs.flatMap((p) => p.lines))
    .sort((a, b) => a.bbox.y0 - b.bbox.y0);
  const groups = bands.map((b) => ({ ...b, lines: [] }));
  if (!groups.length || groups.length > 160) return null;
  for (const line of lines) {
    const mid = (line.bbox.y0 + line.bbox.y1) / 2;
    const closest = groups.reduce((a, b) =>
      Math.abs((a.top + a.bottom) / 2 - mid) <
      Math.abs((b.top + b.bottom) / 2 - mid)
        ? a
        : b,
    );
    closest.lines.push(line);
  }
  const candidates = groups.filter((g) => {
    const text = g.lines
      .map((l) => l.text)
      .join(" ")
      .trim();
    const words = text.match(/[a-zA-Z]{3,}/g) || [];
    if (words.length >= 3 || g.right - g.left < 12) return false;
    return (
      /[=+÷×±∫√^<>∑∞≈≤≥]/.test(text) ||
      (words.length < 2 &&
        /[—−\\\/]/.test(text) &&
        g.lines.some((l) => l.confidence < 80)) ||
      (groups.length === 1 && words.length === 0) ||
      (!words.length &&
        g.lines.some((l) => l.confidence < 70) &&
        /[0-9a-z]/i.test(text)) ||
      (!text && g.bottom - g.top > 12 && g.right - g.left > 35)
    );
  });
  if (!candidates.length || candidates.length > 18) return null;
  let found = 0;
  const result = [];
  for (const g of groups) {
    let text = g.lines.map((l) => l.text.trim()).join(" ");
    if (candidates.includes(g)) {
      progress(
        "Reading equation " +
          (candidates.indexOf(g) + 1) +
          " of " +
          candidates.length,
      );
      const tex = await recognizeMath(
        canvas,
        {
          x: g.left,
          y: g.top,
          w: g.right - g.left + 1,
          h: g.bottom - g.top + 1,
        },
        signal,
      );
      if (
        tex &&
        tex.length < 500 &&
        /[=+÷×±^<>_]|\\[a-z]+/.test(tex) &&
        !tex.includes("\\text {")
      ) {
        text = "$$" + tex + "$$";
        found++;
      }
    }
    if (text) result.push(text);
  }
  return found ? { text: result.join("\n"), found } : null;
}
