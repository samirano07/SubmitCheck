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

Open the local URL shown by Vite. Local checks need no API key, account or database. The public folder includes the tokenizer, model and browser runtime. Keep the lockfile and binary files when sharing the project.

```sh
npm test
npm run build
npm run preview
```

## Deploy

Static dist hosting supports local checks only. For the complete app deploy the repository on Vercel with build command `npm run build` and output directory `dist`. Do not open index.html as a file. Serve .mjs as JavaScript, .wasm as application/wasm and .onnx as binary. Confirm the report says **MiniLM semantic matching**. The model and WASM runtime together transfer roughly 45 MB before compression on first use. The initial form loads separately.

## How it works

- React and Vite power the UI. PDF.js and Mammoth extract text. TXT and pasted text work too. Input files are limited to 10 MB each.
- Each nonempty instruction line or sentence becomes a check. For best results, use a short English rubric with one instruction per line. Edit extracted text to resolve wrapped lines, tables or headers before running. The limits are 80 criteria, 16,000 rubric characters and 400 assignment passages.
- Transformers.js runs the quantized [Xenova/all-MiniLM-L6-v2](https://huggingface.co/Xenova/all-MiniLM-L6-v2) sentence encoder in-browser using ONNX Runtime Web. Mean pooling and normalization produce vectors for requirements and extracted passages. A weighted score uses 80% cosine similarity and 20% term overlap. The heuristic 0.31 threshold identifies possible evidence, not entailment. The report points directly to a source passage by index. No generated quotes.
- If the model cannot load, the app explicitly labels a keyword-only fallback. The rule checks still run. If this happens, check the host root and runtime assets and refresh.
- Rules handle common word and PDF page bounds, simple headings with following text and PDF file requirements. Word count includes headings and references. Reference candidates are counted using dates, links and numbered entries. Human review is necessary for source quality, layout, complex criteria and semantic coverage. This is not an APA validator, fact checker or plagiarism detector. Scans need external OCR. A missing match is a prompt to investigate.
- Readiness uses completed points divided by total points, including manual confirmations. Incomplete checklists are capped at 99%. Criteria default to one point. Confirmation is reversible. A revision uses the same rubric and evaluates the new text from scratch. Export PDF uses the browser print dialog, where you can select Save as PDF.
- Local checks process documents on-device. History is opt-in for the session and stores up to eight reports including full text in the browser's local storage. Entries persist across visits until deleted, replaced or browser data is cleared. Do not save sensitive work on a shared computer.

## Credits

Created with assistance from OpenAI Codex. Existing components include MiniLM (Apache 2.0, license in public/model), Transformers.js, ONNX Runtime Web, React, Vite, PDF.js, Mammoth, Lucide, Inter and Manrope. See package-lock.json and third-party notices. No custom model training or formal accuracy study is claimed.

## Deep checks and cloud history

The default is local. In Privacy settings, enable offline checks to cache app assets and the model over HTTPS. The service worker excludes API responses and documents. Device history stays opt-in. The demonstration uses 100 total points, with 10 completed initially and 50 after revision. Edit a weight in the first report to override it. Revisions preserve the weights.

Deploy the source root as a Vite project on Vercel. Set these Production variables and redeploy. For local development pass them as shell environment variables before starting Vite. Never commit keys.

- SUPABASE_URL — the HTTPS project URL from the Supabase Connect panel
- SUPABASE_PUBLISHABLE_KEY — the public sb_publishable_ key, never a service role or secret key
- GEMINI_API_KEY — server-only Google AI Studio key, mark sensitive on Vercel
- GEMINI_MODEL — optional override, default gemini-3.1-flash-lite

Run [the migration](supabase/migrations/001_submitcheck.sql) in a dedicated Supabase project's SQL editor. Enable email/password sign-in with email confirmation and set the Supabase Auth site URL to the production origin. Never send account passwords to the developer. Sign in from the account button. Save to account stores a full snapshot including the rubric and draft. The latest 50 snapshots are listed, and individual snapshots can be deleted. This is independent of device history. Signing out does not erase reports already open or saved on the device.

GET /api/check returns readiness flags based on environment configuration and, when available, only the public Supabase connection information. POST with {"example":true} returns the fictional weighted example. Gemini requests require a verified Supabase bearer session. The server calls a quota function before sending the rubric and extracted text to Google. Up to 10 attempts per user per database day, including provider errors. Set provider-side billing and usage limits separately. Avoid sensitive content. Review provider data terms before use in class.

A first deep check extracts structured requirements, validates source excerpts and then evaluates them against numbered passages. Revisions reuse the same criteria. Limits are 30 criteria, 12,000 rubric characters, 60,000 assignment characters and 300 passages. Unsupported quotes and uncertain assessments go to review. Matching a literal quote does not verify the reasoning behind it. Manual review is still needed for omitted criteria, grouping, weights, formatting and citation quality. Confidence labels are qualitative, not calibrated. Local measurable rules run alongside cloud evaluation.

## Verification

Run npm test. The provider tests use simulated responses. To reproduce a small semantic retrieval diagnostic, start npm run preview -- --port 4192 after building, then run node benchmark.mjs with Chrome installed. Eight synthetic requirements share eight shuffled candidate passages. In the development run, six top matches were correct and two were below threshold. This is a smoke test, not a measure of grading accuracy. No real student data was used.
