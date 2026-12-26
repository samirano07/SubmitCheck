export async function read(file) {
  if (file.size > 10 * 1024 * 1024)
    throw Error("Choose a file smaller than 10 MB.");
  const name = file.name;
  let text;
  if (/\.pdf$/i.test(name)) {
    const pdf = await import("pdfjs-dist");
    pdf.GlobalWorkerOptions.workerSrc = (
      await import("pdfjs-dist/build/pdf.worker.min.mjs?url")
    ).default;
    const doc = await pdf.getDocument({
      data: await file.arrayBuffer(),
      isEvalSupported: false,
    }).promise;
    const pages = [];
    for (let i = 1; i <= doc.numPages; i++) {
      const p = await doc.getPage(i);
      pages.push(
        (await p.getTextContent()).items
          .map((x) => (x.str || "") + (x.hasEOL ? "\n" : " "))
          .join(""),
      );
    }
    text = pages.join("\f");
    await doc.destroy();
  } else if (/\.docx$/i.test(name)) {
    const mammoth = (await import("mammoth/mammoth.browser.js")).default;
    text = (
      await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() })
    ).value;
  } else if (/\.txt$/i.test(name)) text = await file.text();
  else throw Error("Please choose a PDF, DOCX or TXT file.");
  if (!text.trim())
    throw Error(
      "No readable text. For scanned documents, paste the text instead.",
    );
  return { name, text };
}
