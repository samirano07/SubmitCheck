# SubmitCheck

A private, browser-based assignment checklist for ForgeHacks · AI + Education.

Students can compare a rubric with a draft, inspect supporting text, confirm subjective requirements and see what changed after a revision. The app does not generate coursework or predict grades.

## Try it

Use a current desktop Chrome or Edge with WebAssembly enabled. Use **Try a sample assignment** then **Check assignment**. Select the food access requirement to see an exact excerpt. Use **Check revision**, **Load sample revision**, then **Compare revision**. The six fictional criteria move from one automatic pass to four. Verify the two remaining checks yourself. The sample bibliography is fictional and is only for testing.

## Run from source

Use Node 22.12+ or a newer LTS version. In the directory containing package.json run

```sh
npm ci --ignore-scripts
npm run dev
```

Open the local URL shown by Vite. No API key, login, database or model download script is required. The public folder includes the tokenizer, model and browser runtime. Keep the lockfile and binary files when sharing the project.

```sh
npm test
npm run build
npm run preview
```

## Deploy

Host the contents of dist at the root of a static site. Use the included deployment ZIP or connect the source repository with build command `npm run build` and output directory `dist`. Do not open index.html as a file. Serve .mjs as JavaScript, .wasm as application/wasm and .onnx as binary. Confirm the report says **MiniLM semantic matching**. The model and WASM runtime together transfer roughly 45 MB before compression on first use. The initial form loads separately.

## How it works

- React and Vite power the UI. PDF.js and Mammoth extract text. TXT and pasted text work too. Input files are limited to 10 MB each.
- Each nonempty instruction line or sentence becomes a check. For best results, use a short English rubric with one instruction per line. Edit extracted text to resolve wrapped lines, tables or headers before running. The limits are 80 criteria, 16,000 rubric characters and 400 assignment passages.
- Transformers.js runs the quantized [Xenova/all-MiniLM-L6-v2](https://huggingface.co/Xenova/all-MiniLM-L6-v2) sentence encoder in-browser using ONNX Runtime Web. Mean pooling and normalization produce vectors for requirements and extracted passages. A weighted score uses 80% cosine similarity and 20% term overlap. The heuristic 0.31 threshold identifies possible evidence, not entailment. The report points directly to a source passage by index. No generated quotes.
- If the model cannot load, the app explicitly labels a keyword-only fallback. The rule checks still run. If this happens, check the host root and runtime assets and refresh.
- Rules handle common word and PDF page bounds, simple headings with following text and PDF file requirements. Word count includes headings and references. Reference candidates are counted using dates, links and numbered entries. Human review is necessary for source quality, layout, complex criteria and semantic coverage. This is not an APA validator, fact checker or plagiarism detector. Scans need external OCR. A missing match is a prompt to investigate.
- Readiness is the rounded proportion of passed requirements, including user confirmations. Each has equal weight. Confirmation is reversible. A revision uses the same rubric and evaluates the new text from scratch. Export PDF uses the browser print dialog, where you can select Save as PDF.
- Documents are processed locally. History is opt-in for the session and stores up to eight reports including full text in the browser's local storage. Entries persist across visits until deleted, replaced or browser data is cleared. Do not save sensitive work on a shared computer.

## Credits

Created with assistance from OpenAI Codex. Existing components include MiniLM (Apache 2.0, license in public/model), Transformers.js, ONNX Runtime Web, React, Vite, PDF.js, Mammoth, Lucide, Inter and Manrope. See package-lock.json and third-party notices. No custom model training or formal accuracy study is claimed.
