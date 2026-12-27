export const maxBytes = 50 * 1024 * 1024;
const photoType = /\.(jpe?g|png|webp|heic|heif|bmp|avif)$/i;
export const accept =
  ".pdf,.docx,.txt,.jpg,.jpeg,.png,.webp,.heic,.heif,.bmp,.avif,image/jpeg,image/png,image/webp,image/heic,image/heif";
export function validate(files) {
  if (files.some((f) => f.size > maxBytes))
    throw Error("Each file must be 50 MB or smaller.");
  if (files.length > 1 && !files.every((f) => photoType.test(f.name)))
    throw Error("Choose one document or select several photos together.");
}
export async function read(files, progress, signal) {
  validate(files);
  const name = files.length === 1 ? files[0].name : files.length + " photos";
  const scanned = [],
    uncertain = [];
  let scanner,
    doc,
    formulas = 0;
  async function ocr(canvas, i, count) {
    const mod = await import("./scan.js");
    scanner ??= mod.scanner(progress, signal);
    const result = await scanner.recognize(
      canvas,
      "Scanning " + i + " of " + count,
    );
    formulas += result.formulas;
    scanned.push(i);
    if (!result.text || result.confidence < 65) uncertain.push(i);
    return result.text;
  }
  try {
    let text;
    if (photoType.test(files[0].name)) {
      const { photo } = await import("./scan.js");
      const pages = [];
      for (const f of files) {
        signal.throwIfAborted();
        pages.push(await ocr(await photo(f), pages.length + 1, files.length));
      }
      text = pages.join("\f");
    } else if (/\.pdf$/i.test(name)) {
      const pdf = await import("pdfjs-dist");
      pdf.GlobalWorkerOptions.workerSrc = (
        await import("pdfjs-dist/build/pdf.worker.min.mjs?url")
      ).default;
      doc = await pdf.getDocument({
        data: await files[0].arrayBuffer(),
        isEvalSupported: false,
      }).promise;
      const pages = [];
      for (let i = 1; i <= doc.numPages; i++) {
        signal.throwIfAborted();
        progress("Reading page " + i + " of " + doc.numPages);
        const page = await doc.getPage(i);
        try {
          const native = (await page.getTextContent()).items
            .map((x) => (x.str || "") + (x.hasEOL ? "\n" : " "))
            .join("");
          let body = native;
          const letters = native.match(/[\p{L}\p{N}]/gu)?.length || 0;
          // A scanner watermark or page number can be the only embedded text.
          if (
            !letters ||
            (letters < 160 &&
              (await page.getOperatorList()).fnArray.some((op) =>
                [
                  pdf.OPS.paintImageXObject,
                  pdf.OPS.paintInlineImageXObject,
                  pdf.OPS.paintImageMaskXObject,
                ].includes(op),
              ))
          ) {
            const { render } = await import("./scan.js");
            const detected = await ocr(await render(page), i, doc.numPages);
            if (!letters || detected.length > native.trim().length)
              body = detected;
          }
          pages.push(body);
        } finally {
          page.cleanup();
        }
      }
      text = pages.join("\f");
    } else if (/\.docx$/i.test(name)) {
      const mammoth = (await import("mammoth/mammoth.browser.js")).default;
      text = (
        await mammoth.extractRawText({
          arrayBuffer: await files[0].arrayBuffer(),
        })
      ).value;
    } else if (/\.txt$/i.test(name)) text = await files[0].text();
    else
      throw Error(
        "Choose a PDF, DOCX, TXT, or photo (JPG, PNG, HEIC or WebP).",
      );
    if (!text.trim() && !scanned.length)
      throw Error(
        "No readable text found. Try a well-lit, upright photo with clear printed text.",
      );
    return { name, text, scanned: scanned.length, uncertain, formulas };
  } finally {
    scanner?.close();
    await doc?.destroy();
  }
}

export async function previewPage(files, index) {
  const { photo, render } = await import("./scan.js");
  if (photoType.test(files[0].name)) return photo(files[index]);
  const pdf = await import("pdfjs-dist");
  const doc = await pdf.getDocument({
    data: await files[0].arrayBuffer(),
    isEvalSupported: false,
  }).promise;
  try {
    return await render(await doc.getPage(index + 1));
  } finally {
    await doc.destroy();
  }
}
