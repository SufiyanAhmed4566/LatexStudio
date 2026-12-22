# TeX Resume Studio v2.1 · validation

Date: 21 December 2026.

## Automated checks

Eight automated checks cover independent named resumes, persistence after database reopen, uploaded binary assets, queued saves, safe readable download filenames, automatic compiler selection, DOCX XML and ZIP packaging, native Office Math equations, basic Word tables, text escaping and comment removal.

The actual bundled WebAssembly engines were also exercised through the production compiler orchestration in Node, without a remote compilation service. The four supplied resume fixtures cover:

- Classic Times: mathptmx, Times outlines, symbol/RSFS dependencies, fontenc, enumitem, titlesec and tabularx.
- Modern Icons: Helvetica, Font Awesome 5 and common layout packages.
- ModernCV Banking: moderncv class, its style and icon/font dependencies.
- OpenType: automatic XeLaTeX selection, fontspec, named TeX Gyre fonts and XDV-to-PDF conversion.

The supplied package stress test was compiled unchanged in its commands and content (only comments were shortened). It returned status 0 and produced a two-page PDF. Both pages were rendered and inspected: the theorem, matrix, SI units, coloured table, TikZ diagram, PGFPlots graph, syntax-highlighted listing, pseudocode, Font Awesome icons, contents and references were present. Contents page numbers were checked against the section positions. Documents with contents/figure/table lists now receive at least three passes automatically to settle pagination. The final log has no missing files or unresolved references; it contains the supplied document's non-fatal Fancyhdr head-height warning. PGFPlots identifies itself as 1.18.1 and accepts `compat=1.18`. See `tests/fixtures/package-stress.tex` and the ready website's `examples/` folder.

Generated files are checked for a real PDF header. Final PDF page counts and text extraction are verified during packaging. The source includes `npm run check:engines` to rerun these checks locally.

## Browser observations

The updated desktop app loaded, preserved the old browser draft, created a separately named `Sufiyan Java Resume`, saved it in Chrome and displayed it alongside earlier drafts in Saved resumes. The engine preview compiled a standard document in the browser.

Browser automation repeatedly timed out during the final font and mobile layout checks. A physical phone was not available. The mobile interface has been implemented and its production CSS/build checked, but a completed mobile browser screenshot or physical-device interaction test is not claimed. The archive includes this limit explicitly.

## Prior export verification retained

The original PDF and both Word exports were downloaded through the browser. DOCX XML parsed, editable math and table elements were verified, and both Word formats opened in LibreOffice. A six-page PDF-layout DOCX converted back to six PDF pages.

## Practical limits

This is broad support for compatible pdfLaTeX and XeLaTeX resume templates, not a guarantee for every possible LaTeX class or package. The bundled kernel is LaTeX 2020 with compatible TeX Live 2019 files and PGFPlots 1.18.1 from TeX Live 2022 final. Newer-kernel, LuaLaTeX-only, Biber and shell-escape workflows remain outside this browser compiler. Custom template files and non-bundled fonts must be uploaded.

No public GitHub deployment was performed. This deliverable contains a ready-to-upload static website and editable source.

## Final engine outputs

- resume_times: pdflatex, 1 page(s), 824 extracted text characters.
- resume_icons: pdflatex, 1 page(s), 637 extracted text characters.
- resume_moderncv: pdflatex, 1 page(s), 697 extracted text characters.
- resume_xe: xelatex, 1 page(s), 576 extracted text characters.

All four final engine fixtures returned status 0 with valid PDFs. The production build completed without CSS syntax errors.

## Version 2.1 regression checks

All eight application checks passed again, and all four resume fixtures returned status 0 after adding the new packages. The complete package feature test also returned status 0. Saved-resume database names and website-path scoping are unchanged, preserving existing browser data when upgrading at the same address.

## Version 2.1 output files

- resume_times: pdflatex, 1 page(s), 824 extracted text characters.
- resume_icons: pdflatex, 1 page(s), 637 extracted text characters.
- resume_moderncv: pdflatex, 1 page(s), 697 extracted text characters.
- resume_xe: xelatex, 1 page(s), 576 extracted text characters.
- package_stress: pdflatex, 2 page(s), 1985 extracted text characters.

All five final fixtures returned status 0 with valid PDFs.

## Plain HTML/CSS/JavaScript delivery

The delivered site uses index.html, style.css, app.js and browser ES modules in js/ and vendor/. No package.json, npm install, build step or Node server is required. All ten application/dependency modules resolved successfully as a static browser module graph. The actual static compiler module and its local ZIP library were used for five additional real WASM checks: Times resume, icons resume, ModernCV, XeLaTeX/OpenType and the complete package stress test. All returned status 0 with valid PDFs.

Browser preview access was blocked by the browser tool's URL policy. A fresh browser interaction check of the no-build entry point is therefore not claimed. The existing mobile CSS is retained; physical-phone testing remains unverified.

The eight application checks were also repeated against the delivered static modules and local vendor libraries; all passed, including Word table/equation exports, browser persistence and safe download filenames.
