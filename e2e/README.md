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
python3 e2e/ui_r13_find_index_share.py /tmp/e2e-r13 http://127.0.0.1:3000/
python3 e2e/ui_r14_aligned_path.py     /tmp/e2e-r14 http://127.0.0.1:3000/
python3 e2e/ui_r15_findings_phone.py   /tmp/e2e-r15 http://127.0.0.1:3000/
python3 e2e/ui_r16_long_examples.py    /tmp/e2e-r16 http://127.0.0.1:3000/
python3 e2e/ui_r17_parallel_sia.py     /tmp/e2e-r17 http://127.0.0.1:3000/
python3 e2e/ui_r18_history.py          /tmp/e2e-r18 http://127.0.0.1:3000/
python3 e2e/ui_r19_failures.py         /tmp/e2e-r19 http://127.0.0.1:3000/
python3 e2e/ui_r20_help.py             /tmp/e2e-r20 http://127.0.0.1:3000/
python3 e2e/ui_r21_witnesses.py        /tmp/e2e-r21 http://127.0.0.1:3000/
python3 e2e/ui_r22_find_options.py     /tmp/e2e-r22 http://127.0.0.1:3000/
python3 e2e/ui_r23_names_collated.py   /tmp/e2e-r23 http://127.0.0.1:3000/
python3 e2e/ui_r24_history_names_ai_help.py /tmp/e2e-r24 http://127.0.0.1:3000/
python3 e2e/ui_r25_more_examples.py    /tmp/e2e-r25 http://127.0.0.1:3000/
python3 e2e/ui_r26_ai_autorun_tour_captions.py /tmp/e2e-r26 http://127.0.0.1:3000/
python3 e2e/ui_r27_match_filter.py     /tmp/e2e-r27 http://127.0.0.1:3000/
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
| `ui_r13_find_index_share.py` | find in the texts (words, phrases, wildcards, marks, keys, blocks not yet drawn), concordance (rows, references, jump, CSV), index locorum (view, by α / by β, copy, CSV, reports, workbook, package), link to a comparison (copy, open on a first visit, settings and review, way back to one's own texts, damaged, too long, pasted into the open app), notice after an update, axe-core, phone layout; reference labels as citations (verse numbers in the reader, the option and the switch, search by reference, report, TEI milestones, verdicts carried over, package and link); index verse by verse; right-to-left witnesses |
| `ui_r15_findings_phone.py` | the lists of transpositions and recurring formulae (Findings) on a phone (cards inside the window, cells that name their values, the drift and similarity visible) and on a wide screen (the table's columns on one line, column names for screen readers only), the selected row announced (`aria-pressed`), rows chosen with Enter and Space, summary tiles whose labels are not cut off, the six other interface languages (German and Italian at 112 %), axe-core on both layouts |
| `ui_r16_long_examples.py` | the complete texts: the Example menu (complete texts first, two columns, sizes and licences, axe-core), fetching each (texts, names, references, sources and licence above the text boxes), collating the Coptic Psalter (alignments, learned dialect pairs, references, index locorum) and the Bohairic Gospels (second pass), a short link that names the example and opens elsewhere, editing (the note goes), a failed fetch and trying again, the command palette, the six other interface languages, the phone layout |
| `ui_r17_parallel_sia.py` | SIA shared among helper workers: one worker with two cores, three helpers with four cores and six with sixteen (workers started, progress bar, summary); the same summary and the same exported passages in all three; a short example in one worker; cancelling while helpers work, then a complete run; the same result in one worker as with helpers; no errors |
| `ui_r18_history.py` | the History that stays light: a history written by 3.13.0 (results of complete texts) given up beyond the budget when the page is idle, newest first, texts, settings and a summary kept; sessions kept with Save and reviewed sessions untouched; the list (entries, marks, counts, note), the dialog (role, name, Esc, focus), axe-core, the memory given back after closing; rename and delete kept; a session without its result collated again when loaded, a stored one shown without collating; Save; the six other interface languages; the phone; storage that cannot be used (the list and Save say so); a full storage (the session saved, other results given up) |
| `ui_r19_failures.py` | failures the reader is told about: a collation that runs out of memory (notice above the texts in the interface language, advice, details, Try again), a worker whose script does not load (Reload, the texts back from the draft), closing the notice, the notice in view above the folded input, the six other interface languages, the phone, axe-core; verdicts that cannot be stored (said once, with the way to the export); a quick export that fails; no alert box |
| `ui_r20_help.py` | help in place: the topics on SIA's significance level (from the figure and from Advanced settings) and learned correspondences (complete Coptic Psalter), and on the parallel reader; the help dialog (role, name, focus moved in and back, Esc, Tab kept inside, close button, click outside, page keys inert, a selected parallel kept); the “?” buttons named by their topics; earlier topics unchanged; axe-core with the dialog open; the six other interface languages; the phone |
| `ui_r21_witnesses.py` | the witnesses called α and β everywhere: the marks, names and placeholders of the text boxes, the tour, the token count under the figures, the match cards and the reader's bar (counted from 1); the help on the witnesses (entering texts), the counts, the heatmap and its axes and the dispersion plot, rewritten for SIA (no S/T, no n-gram-only or scatter-plot wording); the dispersion's shares of α and β against Reuse Coverage (β drawn with β's lengths); the six other interface languages (the heatmap's topics in Italian); axe-core; the phone |
| `ui_r22_find_options.py` | the two options of the reader's search: Exact form (case and diacritics count: Latin capitals, Greek accents, a query typed with combining marks; remembered in the browser and kept after another collation; the hint when nothing is found; the concordance's summary) and Search in α + β / α / β (counts, marks per column, Enter staying in one witness, the concordance and its summary, kept for the next query, “none in β” with the count of α and a button that searches both, a reference in one witness); keyboard use; the place of a match on the cards and in the reader's bar when only α has references (“1:3 ↔ β 12”); the reader's help; the six other interface languages; axe-core; the phone |
| `ui_r23_names_collated.py` | witnesses without a name of their own: empty name fields with “Witness α / β” as placeholder, the default names in the token count, the figures, the History, the notice of a link and the reports (in the report's language), following the interface language; a name typed and cleared; drafts and links of 3.13.5 with “Source Text” / “Target Text” (read as no names) or names of their own (kept); a package that records an unnamed witness and reopens it without a name; the search normalised as collated (Coptic spellings: ϯ / ⲧⲓ, ⲉⲓ / ⲓ; the stroke counted without the diacritics profile; tooltip, hint, concordance; exclusive with Exact form; the profiles of the result shown, not of settings changed since; remembered; the choice of 3.13.5 read); the reader's help; the six other interface languages; axe-core; the phone (keys of the figures keep α and β) |
| `ui_r24_history_names_ai_help.py` | the English defaults of earlier versions in the History and in packages: sessions saved by 3.13.5 listed and loaded without those names (“Witness α ↔ Witness β” in the interface language, names of the reader's own kept, labels of the reader's own shown as written), renaming (unchanged writes nothing), nothing stored rewritten, packages of 3.13.5; the help on the AI analysis in the seven languages (what is sent, when it runs, where the key is kept, the relay, the labels it quotes equal to the interface's, no wording of the old topic), the eight categories (Italian “Altro”, Chinese 典故), the “?” named by their topics and their contrast, axe-core with the help open at 1440 px and 390 px, the phone |
| `ui_r25_more_examples.py` | the six complete texts of 3.14.0 (Hebrew, Syriac, Latin, French, Chinese, Japanese): the menu (ten complete texts, sizes in words or characters, licences), each loaded (first lines, names, references, sources), the Chinese pair collated (曰 ~ 說 learned, no punctuation tokens), the Hebrew pair right to left, the Japanese pair counted in characters, the Latin pair with Latin u/v · i/j, the notes in Japanese; the video tour (page, video, captions, chapters, transcript, files, links from the footer, the guide and the palette); axe-core; the phone |
| `ui_r26_ai_autorun_tour_captions.py` | the AI analysis sent only by the reader's action: requests to the provider counted (intercepted, answered with a made-up analysis) — none after a collation with *Run again after each collation* off, one by the button, the notice that the collation has been run again (status, *Run again*), one per collation with the switch on, none while the panel is collapsed, the switch remembered and turned off; its label, note and help in the seven languages; axe-core with the notice at 1440 px and 390 px. The video tour in seven languages: the six translated caption files (61 cues, the same times), the page in the interface language, from `?lang=` and from the browser's language, the selector, back to the original English, the player's captions menu followed, chapters, no horizontal scrolling, axe-core at 1440 px and 390 px; the footer link in seven languages |
| `ui_r27_match_filter.py` | the filter of the matches: words with case and diacritics ignored (VERBUM, θεου for Θεοῦ in the complete Greek Gospels, white space, Chinese without spaces); places as the cards cite them — verse, span, chapter, one witness (α 1:3, β 3:16), the words of a witness without lines (β 12, β 12–14) — checked row by row against the unfiltered match table; a number without a siglum; a place neither witness has; the note under the toolbar (status), the field's name, description and placeholder, the count for screen readers, the clear button, Esc, the similarity chips (group, `aria-pressed`); the empty gallery in the interface language and Clear all filters (search, similarity, review); the Export dialog's current filter; the six other interface languages; axe-core at 1440 px and 390 px; no horizontal scrolling on the phone |
| `ui_r14_aligned_path.py` | SIA's aligned path word by word in the match inspector (kinds of step, ends, legend, words alone), the word-alignment table (CSV, agreement with the match table, references, package, JSON path), no path for the other methods, the second pass (summary, `pass` column, mark on the match, option, reports, remembered setting), matches that do not overlap, right-to-left witnesses, the six other interface languages, axe-core on the inspector, phone layout |

## Unit checks (no browser)

`e2e/unit_services.ts` checks the services behind the search, the references and their labels
(left out of the collation by every engine), the index locorum (also verse by verse), the review
(positions with and without labels), the link to a comparison, and the aligned path of SIA's
matches: reading the path, what every SIA result must satisfy (a path that fits the match, ends
that correspond, no overlap, no long stretch without a correspondence), the cut between two
parallels, the second pass, and index places taken from the path; and the order in which SIA
chains its ungapped pieces (the typed-array sort against the comparator it replaced); and SIA shared
among simulated helper workers (the same result as in one worker, also when the helpers refuse
every job), the context sent to a helper as data, and the lookup of similar words; and the kind of a
failed collation read from the browser's message (memory, a part not loaded, a download); and the exact search (case and diacritics counted, NFC) and the place of a match when only one witness has references; and the search normalised as collated (the collation's profiles applied to text and query, the forms equal to the collation's own keys), the default names of the witnesses, the names read from drafts and links of earlier versions, the labels of the History as shown, and a name clipped with its siglum; and the tokens of texts in Chinese characters and kana (by character, no punctuation); and the places of the filter of the matches (labels, chapters, verse parts, spans, lines) and the filter itself (folded words, sigla, word numbers, Chinese spaces). It is bundled with esbuild
(installed with Vite) and run with Node:

```bash
npx esbuild e2e/unit_services.ts --bundle --format=esm --platform=node --outfile=/tmp/icoma-unit.mjs && node /tmp/icoma-unit.mjs
```

It prints `{"checks": …, "FAILS": []}` and exits with 1 when a check fails.
