# ICoMa browser tests

End-to-end checks of the interface with Playwright (Python). Run them against a
development server (`npx vite --port 3000 --host 127.0.0.1`) or the live site.

```bash
pip install playwright        # once; `python -m playwright install chromium` if no Chrome is installed
npm i --no-save axe-core      # accessibility checks (WCAG 2.1 A/AA)
python3 e2e/ui_r9_presets_palette.py  /tmp/e2e-r9  http://127.0.0.1:3000/
python3 e2e/ui_r10_readability.py     /tmp/e2e-r10 http://127.0.0.1:3000/
python3 e2e/ui_r11_review_refs.py     /tmp/e2e-r11 http://127.0.0.1:3000/
python3 e2e/ui_r12_menus_in_window.py  /tmp/e2e-r12 http://127.0.0.1:3000/
```

Each script prints a JSON object; `FAILS` lists the checks that did not pass (empty when
everything passed) and `errors` the page errors seen. Screenshots go to the folder given as
the first argument. `CHROME_PATH` and `AXE_JS` override the browser and axe-core paths.

| Script | Covers |
|---|---|
| `ui_r9_presets_palette.py` | task presets, Advanced settings, Examples menu, command palette, keyboard shortcuts, straight-to-results, drafts, AI dock, mobile |
| `ui_r10_readability.py` | browser-language detection and persistence, interface size, keyboard focus, tab switching, back-to-top, axe-core scan, dialog semantics, mobile layout |
| `ui_r11_review_refs.py` | review workflow (verdicts, notes, filter, keys, persistence, exports, package round-trip), line/verse references, undo for Clear, network label collisions |
| `ui_r12_menus_in_window.py` | menus and panels (Display, Examples, palette, History, Export, inspector, selection bar) stay inside the window at laptop, tablet and phone sizes and at 125 % interface size; result views visible on phones; axe-core on the phone layout |
