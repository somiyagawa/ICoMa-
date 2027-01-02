# Daily improvement backlog

Working list for the daily improvement runs. Each run takes one or two items, verifies them
(type check, build, the browser tests in `e2e/`, the unit checks), bumps the patch version and
records what it did at the bottom. Items are ordered by expected benefit to a philologist at
work, not by ease.

**The in-app changelog** (the author's answer of 2026-12-25): the newest version is written in the seven languages in
`services/changelogLatest.ts`; when the version is raised, move that entry's English items into the list of earlier
versions in `App.tsx` (the children of `ChangelogDialog`) and write the new entry there. The type check fails until
the entry's `version` equals `ICOMA_VERSION`.

## Open

### The author's answers of 2027-01-01, still to be applied (decision form, status “answered”)
Apply one or two a run, then mark the item “applied” in the form with what was done.
- **Palette, the β parallel of a place** (`icoma-20261229-01`): add a third command “Go to α 1:4 and its β parallel in
  the reader” (only where a match overlaps α's place; β's column to the β side of the strongest such match), keeping
  the two commands of 3.14.8 as they are; the help on the reader in seven languages. (A Tuesday item.)
- **The apparatus as printed editions set it** (`icoma-20261230-02`): a switch in the synopsis panel between “one entry
  a line” (default, as now) and the layout of an edition (the verse once, entries separated by “|”, verses by “‖”) for
  *Copy apparatus*, *Download .txt* and the package's `data/apparatus.txt`. (A Wednesday item.)
- **The three remaining figures in places** (`icoma-20261231-01`): the witness dispersion with a row of chapter marks per
  track (above α, below β), the circos ring marked by chapters, the density landscape's α and β axes by chapters (verses,
  lines; shares only without line breaks), with `placeTicks`; the coverage stays in the dispersion's figures. (A
  Thursday item.)
- The raised numeral of a lemma repeated in its verse (`et²`) stays as it is (`icoma-20261230-01`, applied 2027-01-02).

### Reading and finding
- **Places in the reader** (going to a place from the palette: 3.14.8): a small table of contents of the labels of
  each witness beside the reader. The reader's own search box still goes to verse labels only (not to lines, word
  numbers or one witness by siglum) and leaves the place as a query: read places there as the palette does.
- **Long jumps elsewhere**: 3.14.8 found that a smooth scroll over a long way in the reader draws every block passed
  and the place drifts from where it was aimed (Mark 16:8 ended above the column); going to a place now jumps and
  settles. Selecting a match far away (gallery, table, figures) and the search's Enter still scroll smoothly: check
  them on the complete Gospels and use the same jump-and-settle if they drift.
- **Command palette, after 3.14.11** (a combobox with named groups and a spoken count): opened from the keyboard, the
  field draws the heavy blue focus outline (the global `:focus-visible`), like the dialogs below; the footer names ↑↓ and
  ↵ but not Page Up / Page Down.
- **Search**: prepare the folded word forms of long texts in idle time, so the first query on
  a 100,000-word witness does not wait. (Exact form and one witness only: 3.13.5; normalised as
  collated, which without profiles is also the middle way: 3.13.6.) Still open: the options in the
  link to a comparison.
- **Help and tour**: the reader has a help topic since 3.13.3, the synopsis, the Findings and the match table
  since 3.14.6. Still to do: the circos diagram has no “?”; the link to a comparison; one step of the tour after
  the first collation. The topic *Match gallery* still says the gallery is “sorted by similarity” and names a
  “Parallel Viewer” (it follows the sort menu; the reader): rewrite it with the other help written before SIA.
- **Right-to-left**: the reader runs right to left since 3.10.0; check the match cards, the
  diff view, the synopsis and the printed reports with Hebrew, Arabic and Syriac witnesses
  (base direction of each quotation, alignment of the columns).

- **Filter of the matches** (3.14.2): the filter is not kept in the link to a comparison. (The palette goes to a
  place or filters by it since 3.14.8.) A place without a siglum is looked for in both witnesses: kept so (the
  author's answer of 2026-12-22).
- **Concordance of β without lines** cites β's occurrences by word number (“#7”): write “β 7” or the
  word number with its context, consistent with the cards (3.13.5).
- **Concordance CSV**: record the query's options (exact form or normalised as collated with its
  profiles, witness) in the file name or a header line, so that a saved concordance says how it was made.

### References and labels
- **Labels on lines of their own** ("12" alone on a line, the verse below it): such a witness is
  cited by labels only when 60 % of its non-empty lines carry one, which this layout does not
  reach. Recognise it (a label line followed by text lines) and treat the labels as citations.
- **Sparse line numbers** (a number on every fifth line of verse, at the start or the end of
  the line): these are still collated as words. Recognise the pattern and treat them as labels
  of the lines in between as well.
- **Index locorum by plain lines**: witnesses without labels keep one entry per passage. Offer
  "line by line" as an option of the index (useful for verse, one line per verse).
- **The apparatus, after 3.14.9** (entries by α's place, `et²` for a lemma repeated in its place): the copied text
  repeats the verse before every entry; offer the layout of a printed edition as an option (the verse once, entries
  separated by “|”, passages by “‖”). β's place of each reading is only in `variants.csv`; give it in the tooltip of
  the reading. The AI's evidence and the passage commentary still cite α word numbers (“α words 121–134”, its prompt):
  pass the places, so that the model's answer can cite verses.
- **TEI**: write the label system into `<refsDecl>`; read `<milestone n>`, `<lb n>` and
  `<l n>` back in as labels when a TEI file is imported.

### Review
- **Reports (3.14.3)**: the section *Reviewed matches* stays one table in the order of α (the author's answer of
  2026-12-23; accepted matches alone are had with the review filter before exporting). The Word
  report does not keep a section heading with the table under it (“10 Reviewed matches” can end a page); set
  keep-with-next on headings. In the PDF's statistics, long values wrap onto three lines (the review row).
- **Kinds of reuse**: a tag beside the verdict (quotation, allusion, paraphrase, formula,
  shared source), in filters, statistics and exports.
- **Parallels added by hand**: mark a stretch in α and one in β that the engine did not find;
  kept with the review, shown in the index and the exports as added by the reader.
- **Review store**: one entry per way of counting tokens since 3.10.0. The History shows since 3.13.1 how
  many matches a saved session has reviewed; still to do: export or import all reviews of the browser.

### Examples
- **The video tour** (`public/tour.html`, 3.14.0) has captions, chapters and transcript in the seven languages since
  3.14.1 (`public/video/icoma-tour.i18n.json`, `scripts/video/build_tour_captions.py`); it shows 3.14.0, so
  re-record it when the interface changes visibly. The capture and assembly scripts are not in the repository yet
  (Playwright screenshots + ffmpeg; narration by ElevenLabs per chapter). The translated captions have not been
  read by a native speaker of each language.
- **Paragraph marks, after 3.14.12** (○ at line edges is punctuation): the reader shows words only, so it shows
  neither 、。 nor these marks nor the paragraphs they mark; a light rendering of the punctuation between the words
  (greyed, not selectable as a word) would let a reader see the text as written. Other marks used so — ◯ (U+25EF),
  〇 used as a mark at the end of a verse — are still characters; look for them in new Chinese and Japanese examples.
- **Japanese pair**: every character is a token, so learned pairs mix spelling (學 ~ 学) with endings (ふ ~ た);
  a morphological segmentation would be closer to words, at the cost of a dependency.
- **Examples with a recommended setting**: the Latin Vulgate pair is best read with Latin u/v · i/j; a button
  “apply the suggested normalisation” beside the note would save a step.
The complete texts are built by `scripts/examples/build_long_examples.py` from openly licensed
sources only (`docs/examples.md`); a new one needs its licence checked first, and `services/longExamples.ts`
and `e2e/unit_services.ts` keep the menu's figures and the files in step.
- **More complete texts**: a Latin pair (a commentary that quotes its text: e.g. Bede on Mark
  against the Vulgate, if an open digital text exists); a Sahidic text that quotes scripture
  (Shenoute, Coptic SCRIPTORIUM, CC BY 4.0) against an open Sahidic scripture (the Psalter
  above); Egyptian (manuscripts of one text in transliteration, if an openly licensed edition
  exists). Not Wells' Sahidica (academic use only).
- **Show each example's point once collated**: a short guided note on the results of a complete
  text ("Matthew's additions are β only; the Sermon on the Mount is among them"), pointing at the
  views that show it.
- **Learned pairs display**: in the English pair the list shows "sayde ~ sayd", although the King
  James text writes "said" (a class's first spelling may come from the other witness). Show the
  spelling each witness actually uses.

### Robustness
- **Before a collation runs out of memory**: estimate the memory a comparison will need from the sizes of
  the texts and the method, and say so before running (with the same advice as the failure notice).
- **History, a lighter list**: since 3.13.1 the list reads every session's texts (not results beyond the
  budget). Entries in a store of their own would spare even that, but need a new database version; a tab
  still open with an older version would block the upgrade (handle `blocked`/`blocking` first).

### Help texts written before SIA
- Still n-gram-centred: *Similarity threshold*, *N-size*, *Unique N-grams* (shown for the window methods
  only, so less urgent), *Mean similarity*, *Reuse coverage* (say that it is computed over both witnesses),
  *Match gallery*, *Similarity distribution*. (*Cluster view*: 3.14.4; *Macro-level alignment flow*: 3.14.10.)
- Dialogs opened from the keyboard (help, changelog) draw the blue focus outline round the whole panel, since the
  panel itself takes the focus; consider moving the focus to the title or the close button instead (the outline is a
  correct indicator, only heavy).
- The AI panel's notice for texts that need entering (`ai.needTexts`) still says “source and target texts”
  (ja 底本・対校本): use α and β as elsewhere. The AI analysis is marked as older only after a new collation
  (3.14.1), not when the texts are edited without collating.
- AI panel: the tab “Comparative View” is English in every language; the result cards show the categories'
  English labels (`INTERTEXTUALITY_CATEGORIES`) beside localised help; the per-passage AI commentary
  (`AICommentary`) has no help topic of its own.
- Latin labels: “Reuse Coverage” reads “Usus Reiterat Copertio”, “Total Token Count” “Numerus Totalis
  Symbolorum”, “Alignments” “Congruentia” (the help quotes them as shown; better: *Operimentum*, *Numerus
  vocabulorum*, *Alignationes*). `services/i18n.ts` keeps unused strings with “Source Text / Target Text”.

### Witness names (3.13.6, 3.13.7)
- Labels of the History written by 3.13.6–3.13.7 for unnamed witnesses are fixed strings in the interface
  language of the moment (“証拠文本 α ↔ 証拠文本 β — date”); only the English defaults of ≤ 3.13.5 follow the
  language (`shownLabel`). Store the label without names, or recognise the seven languages' defaults too.
- Figures captured for a report keep the interface language's default name (“Witness α”) when the
  report is in another language; capture them after the report language is chosen, or redraw the keys.
- `components/*` still default their `witnessAlphaName` props to “Source Text” (never used: the app
  passes the names); `services/i18n.ts` keeps unused strings with “Source Text / Target Text”.
- The English prompt of the AI analysis (`services/aiAnalysisService.ts`) still speaks of “Source Text
  and Target Text”; the witnesses' names are not passed to it.

### Layout
- **Cluster view, after 3.14.4**: in a dense graph (the Greek Gospels, 120 matches) the overview names phrases
  at the edge of the cloud and five steps of zoom name its middle, but between 1× and 1.7× hardly any label finds
  room (labels of about 100 px between nodes 50–80 px apart). Shorter labels at those zooms, or a label placed a
  step further with a short leader line, would fill that gap. Links may still cross a label (they are avoided
  where possible, not always). The overview's labels stay as they are (the author's answer of 2026-12-24: as many as fit).
- **Cluster view by keyboard, after 3.14.5**: the nodes are reached by Tab and the arrow keys, but the links are not; a
  match whose two wordings both have a stronger match elsewhere can be selected only by a pointer (or from the gallery).
  Enter on a wording reached from a neighbour could select the match between the two; or `[` / `]` could cycle a
  wording's matches. The other figures (heatmap, dispersion strips, circos, alignment flow) are still pointer-only.
- **Axes in places, after 3.14.10** (the heatmap and the alignment flow): the witness dispersion still marks one
  shared axis in shares (0 % … 100 %), and the circos diagram and the density landscape likewise; give the dispersion
  a row of chapter marks per track (above α, below β) with `placeTicks`, and the circos ring its chapters. The heatmap
  thins chapters by a round step, so a short chapter 1 can be left out (“2, 4, 6 …” on a phone); a mark could be
  added at the start of the axis in a lighter weight. The flow is not zoomable: at 390 px Matthew is marked every
  fifth chapter, which is enough for orientation, but a strip of the flow cannot be enlarged.
- **Floating buttons, after 3.14.11** (aside on phones while scrolling down): when the reader stops after scrolling up
  they are back over the bottom left (the cluster view's key, the last card in view). On wide screens they stand at
  16–56 px and cover the left border and padding of the synopsis cards and the views (about 10 px at 1440 px): give the
  main column a left margin of 64 px from `lg`, or move them into the margin where there is one.
- **Summary tiles on phones**: at 390 px the tiles (Mean similarity, Reuse coverage …) stack in one column but keep the
  vertical rule at the right of each tile, which now stands beside nothing (screenshot of 3.14.11); drop the rule when
  the tiles stack.
- Tooltips of the figures that are not drawn per match (density landscape, dispersion strips at many matches,
  histogram bars) give no places; where a tooltip names one match, cite it as the cards do (3.14.4 did so for
  every figure whose elements carry a match).
- Other lists with fixed columns on phones: check the unique-material view and the History panel with the r15 scan
  (`e2e/ui_r15_findings_phone.py`, `INSIDE`). (The match table is cards on phones since 3.14.7.)
- **Match cards (3.14.7)**: the order chosen with *Sort by* is not remembered between
  collations (nor is the table's); the cards' order and the gallery's sort menu (which sets #) are two settings, which
  the help explains but the screen does not.
- Run the overflow scan (every view × seven languages × five sizes) as an `e2e/` test instead of
  a scratch script.

### Engine
Every change to `services/sia.ts` is measured with `bench/sia` before and after (the nine test
sets and the commentary set; `docs/SIA.md`, section 7) and passes the engine checks in
`e2e/unit_services.ts`. A change meant to leave the results as they are (speed) is checked with
`bench/sia/compare.cjs` on the examples and the pairs of `gen_local.py`.
- **Corpora for the scheduled runs**: on 2026-12-11 the corpora of Coptic SCRIPTORIUM were not
  available (the run's GitHub access is limited to this repository), so a change that alters SIA's
  results cannot be measured there. Until that is solved, take speed and other result-preserving
  changes, or measure on the local pairs and say so.
- **SIA, further exact speed-ups** (profile of 3.13.0, Coptic Psalter on one core, 5.1 s): the
  gapped alignment ~40 % (per cell: the recurrence and the stores of H, E, F and their origins),
  seeding and chaining ~17 %, the edit distance of merge moves and of the neighbour table ~12 %,
  garbage collection ~5 %, `makeSide` ~4 % (it joins and interns two- and three-word strings; the
  chance draws of the second pass make 8–40 sides). Candidates: intern joined words by the pair of
  ids they join (no string unless new); a counting sort of the seeds by α position instead of a
  float sort; keep the alignment buffers between searches. A cache of merge-move similarities did
  not pay (3.13.0).
- **SIA on several cores: measure it.** 3.13.0 shares long comparisons among helper workers; the
  gain was estimated from the time of each job (four helpers: Psalter 4.8 → 1.7 s), not measured,
  since the test machine has two cores. Measure on a machine with four to ten cores (P and E cores);
  if a null replicate (an indivisible job of ~0.4 s for the Psalter) lands on a slow core and
  holds the pass up, split replicates like the search of α against β (plan, then parts).
- **SIA: short stretches that do not correspond inside a match.** Cuts need ten steps in a row
  without a correspondence. A shorter stretch stays: "quod factum est" against "De vita" between
  two quotations, or a phrase of one verse set against a similar phrase of the next. Mark such
  steps in the aligned view (they are `x`, `a`, `b` in the path) and consider cutting at α's
  verse ends when the steps on both sides of the boundary are of this kind.
- **SIA: second pass at its own level.** At E ≤ 0.01 it adds three matches in the two real pairs,
  at E ≤ 1 nineteen in Mark, all correct. A looser level for this pass alone, or a false
  discovery rate over its candidates, would use what it finds; it needs a gold with more than
  verse numbers to be judged.
- **SIA: weak pairs.** The planted pairs still missed are missed for want of significance (found
  at E ≤ 1). Try evidence beyond the single alignment: a second weak alignment nearby in both
  witnesses, or the order of the parallels.
- **Aligned path, further uses**: an Excel sheet with the word alignment (now CSV and JSON
  only); the kinds of step as colours in the parallel reader; the apparatus built from the
  path instead of a second alignment of the passage; TEI `<link>`s for the pairs of the path.
- **Small witnesses**: for a few hundred words the fitted decay of the chance scores is steep
  (λ above 1 per bit) and the level is reached at about 16 bits. Check the calibration of the
  null for short texts against planted pairs of that size.
- `buildAlignments` for small inputs links every equal word pair of the two witnesses; restrict
  the hover cross-links to the words inside matched passages (less noise in long texts).

## Done
- 3.14.12 (2027-01-02): the author's answer of 2027-01-01 — the paragraph mark ○ at the start or end of a line is
  punctuation in Chinese and Japanese texts (a ○ inside a line or beside a numeral stays a character); the Chinese
  example's α 11,597 → 11,512; a note above the results and a row in the reports; reviews of the earlier count carried
  over (key `~O`, `carryReviews`), History, package and link flagged; the `.pyc` of the tests untracked
  (`e2e/ui_r37_paragraph_marks.py`, 24 checks; unit 179).
- 3.14.11 (2027-01-01): the command palette a combobox for screen readers (the highlighted command its active descendant,
  read out by ↑ ↓ and Page Up / Page Down; named groups; the number found said in seven languages); its 44 options no
  longer tab stops, Tab kept in the field (it left for the options, after which the arrows did nothing); on phones the
  floating ☰ and ↑ step aside while scrolling down and come back when scrolling up or at the end
  (`e2e/ui_r36_palette_combobox_float_nav.py`, 42 checks); r31 reads the newest entry's month.
- 3.14.10 (2026-12-31): the figures' position axes in the witnesses' places — the heatmap's axes and the alignment flow's
  tracks marked by chapters (Mark 1–16, Matthew 1–28), by verses or sections when zoomed in, by lines, and by word
  positions or shares only without line breaks (`services/placeTicks.ts`); β's title reads downwards clear of the
  marks, the key on its own line on phones; the help on both axes and the flow rewritten in seven languages
  (`e2e/ui_r35_axes_places.py`, 27 checks; unit 170).
- 3.14.9 (2026-12-30): the critical apparatus cites α's places — each entry under α's verse, section or line (1:3,
  l. 12; a span for a lemma that runs on) with a raised numeral for a lemma repeated in its place (verbum²), passages
  headed by their places, word numbers in the tooltip and kept where α has no line breaks; on screen, in the copied and
  downloaded text and in the package; `variants.csv` and the Excel sheet *Variants* with `alpha_ref` / `beta_ref`, the
  JSON's passages with `refs`; key, subtitle and help in seven languages (`e2e/ui_r34_apparatus_places.py`, 60 checks;
  unit 160).
- 3.14.8 (2026-12-29): going to a place from the command palette (1:3, a chapter, α 1:3 / β 3:16, l. 12, β 31):
  “Go to … in the reader” (each column to the place, its words marked for three seconds, a long way jumped and settled)
  and “Show only the matches at …”, with where it goes and how many matches on the right; the gallery's header wraps
  on phones (German “Vollbild” was cut off); the palette's file commands with α and β in seven languages; the help on
  the reader (`e2e/ui_r33_goto_place.py`, 55 checks).
- 3.14.7 (2026-12-28): the author's answer of 2026-12-27 — the match table is a list of cards below 640 px (the
  verdict and #, Sim., E under SIA, Len., α pos., β pos., both wordings; *Sort by* with the table's seven orders and a
  button that reverses them; fifty at a time; tap and ↓ / ↑ select, one tab stop); wide screens keep the table; the
  help item *On a phone* in seven languages (`e2e/ui_r32_match_cards_phone.py`, 25 checks). The Monday round (input
  and loading) gave way to the answer.
- 3.14.6 (2026-12-27): help on the synopsis and critical apparatus, the Findings and the match table (three topics in
  seven languages quoting the interface's labels); the changelog's newest entry in the interface language (the author's
  answer of 2026-12-25; earlier entries English, `lang="en"`), its title and close button named alike; the sort menu
  says α and β (`e2e/ui_r31_panel_help_changelog.py`, 36 checks).
- 3.14.5 (2026-12-25): the cluster view from the keyboard (one tab stop, arrow keys to the nearest wording in their
  direction, Home, Enter/Space select, Esc clears; ring, label and tooltip of the wording reached; nodes named for screen
  readers; help in seven languages); the changelog an accessible dialog (role, name, Esc, focus in and back, named close
  button) (`e2e/ui_r30_network_keyboard_changelog.py`, 50 checks). The author's answer of 2026-12-24 (the overview's
  labels: as many as fit) recorded; nothing to change.
- 3.14.4 (2026-12-24): the cluster view's labels keep their size at every zoom and stand beside their own node clear
  of other nodes, labels and keys (as many as fit); its layout keeps the places of the nodes that remain when the
  filters, the number shown, the size or the language change (0 px moved; ▶ rearranges); the tooltips of the figures
  cite places as the cards do (no “pos”, counted from 1) under titles in the interface language; the help on the
  cluster view rewritten in seven languages (`e2e/ui_r29_network_labels_tooltips.py`, 37 checks). The author's answer
  of 2026-12-23 (the section *Reviewed matches* stays one table in the order of α) recorded; nothing to change.
- 3.14.3 (2026-12-23): the reports cite places as their index locorum does (synopsis, transpositions, unique material,
  formulae, strongest matches, longest passage, summary; a settings row says how each witness is cited; token numbers
  only without line breaks), and so do the Findings' unique material, formulae and longest tile; a section *Reviewed
  matches*, a Review column and a statistics row in all five report formats; the scope of a report in its own
  language (`e2e/ui_r28_report_citations_reviews.py`, 59 checks; unit 152).
- 3.14.2 (2026-12-22): the filter of the matches finds words as the reader's search does (case and diacritics
  ignored, CJK spaces) and places as the cards cite them (1:3, a chapter, 1:3–5, l. 12, α/β before a place,
  β 31 for word numbers); a note under the toolbar; the empty gallery in seven languages with Clear all filters;
  a11y of the field, chips and count (`e2e/ui_r27_match_filter.py`, 50 checks; unit 150).
- 3.14.1 (2026-12-21): the author's answers of 2026-12-21 — the AI analysis sent only by the button unless
  “Run again after each collation” is ticked (off, remembered; a notice with Run again when the collation is newer;
  help in seven languages); the video tour's captions, chapters and transcript in the seven interface languages
  (six translated WebVTT tracks; the page follows the interface language, `?lang=`, a selector); the confidence
  figures of AI results in solid ink (axe) (`e2e/ui_r26_ai_autorun_tour_captions.py`, 71 checks).
- 3.14.0 (2026-12-20, the author's requests of that day): six more complete texts (Hebrew 1 Kings / 2 Chronicles,
  Syriac Mark / Matthew, Latin Sistine / Clementine John, French Geneva / Martin John, Chinese Wenli / Mandarin
  Mark, Japanese 文語訳 / 口語訳 Mark; public domain); Japanese tokenised by character, CJK punctuation no token;
  a narrated video tour with captions and chapters (`public/tour.html`) (`e2e/ui_r25_more_examples.py`, 41 checks;
  unit 135).
- 3.13.7 (2026-12-20): the author's answer of 2026-12-19 — “Source Text” / “Target Text” in History sessions
  and packages of ≤ 3.13.5 count as no name (list, labels, loading; nothing stored rewritten); the AI help
  rewritten from the code in seven languages (what is sent, when, the key's storage, the relay; Italian
  added; Italian and Chinese categories corrected); the AI panel's “?” named and visible, its model menus
  named (`e2e/ui_r24_history_names_ai_help.py`, 100 checks; unit 132).
- 3.13.6 (2026-12-19): the author's answers of 2026-12-15 — unnamed witnesses are “Witness α / β” in
  the interface language (empty fields with placeholders; figures, reader, History, links, reports in
  their own language; the English defaults of earlier drafts and links read as no name; packages
  record `unnamed`; a clipped name keeps its siglum); the reader's search **Normalised as collated**
  (the result's profiles applied to text and query; exclusive with Exact form; remembered)
  (`e2e/ui_r23_names_collated.py`, 47 checks; unit 131).
- 3.13.5 (2026-12-15): the reader's search has two options — Exact form (case and diacritics count,
  NFC; remembered) and Search in α + β / α / β (counts, marks, Enter, strip and concordance of one
  witness; “none in β, 1 in α — search both”); a card read “1:3 ↔ 31” where β has no references,
  now “1:3 ↔ β 31” (`e2e/ui_r22_find_options.py`, 65 checks; unit 114).
- 3.13.4 (2026-12-14): the witnesses are α and β everywhere (the author's answer of 2026-12-13): marks,
  placeholders, tour, token count, cards and the reader's bar (counted from 1); eight help topics written
  before SIA rewritten in seven languages (the witnesses and entering texts, alignments, tokens, heatmap
  and axes, dispersion), the heatmap's help present in Italian, English as the fallback; the dispersion
  plot drew β with α's lengths (β's share wrong; now it agrees with Reuse Coverage)
  (`e2e/ui_r21_witnesses.py`, 65 checks).
- 3.13.3 (2026-12-13): help for SIA's figures (the “?” of Significance level and Learned correspondences
  opened the topic on alignments) and for the parallel reader, in seven languages; the help is an
  accessible dialog (name, Esc, focus in and back, Tab kept inside), every “?” named by its topic
  (`e2e/ui_r20_help.py`, 29 checks).
- 3.13.2 (2026-12-12): a failed collation is a notice above the texts in the interface language, with
  advice by kind (memory, a part not loaded → reload, a download), Try again and Details, instead of the
  alert box; a failed quick export likewise; verdicts that cannot be stored are said once
  (`e2e/ui_r19_failures.py`, 25 checks; unit 105).
- 3.13.1 (2026-12-12): the History stays light — results kept for the newest sessions only (200,000
  tokens; Save and reviewed sessions keep theirs), older ones collated again when loaded; the list reads
  what it shows (30 Psalter-size results: 2.3 s / 249 MB held → 0.7 s / 11 MB after closing); storage
  that cannot be used or is full is handled and reported; the panel in seven languages and a dialog
  (`e2e/ui_r18_history.py`, 39 checks).
- 3.13.0 (2026-12-12): SIA faster on one core with identical results (origins as one key per
  cell, no traceback in null searches, a letter mask before merge moves, a hash table for
  neighbours, typed arrays for the ungapped pieces, chaining by diagonal, the neighbour table from
  numbered trigrams; 21–40 % less time); long comparisons shared among helper workers on four or
  more cores (null replicates beside the search, the search planned once and aligned in parts,
  the context sent once; the same results, `bench/sia/parallel.cjs`). The benchmark gives the
  figures of 3.11.1 (`bench/sia/results/sia_3.13.0.jsonl`).
- 3.12.0 (2026-12-12): complete texts as examples (Coptic Psalter Sahidic/Bohairic, Mark and
  Matthew in Bohairic and in Greek, John in Tyndale and the King James Version), fetched when
  chosen, with sources and licences; links name the example; the Example menu in two columns.
  The benchmark of `docs/SIA.md` was run with the engine of 3.11.1: identical results on all ten
  sets (`bench/sia/results/sia_3.11.1.jsonl`).
- 3.11.1 (2026-12-11): SIA about a third faster with identical results (bookkeeping of the search
  only; `compare.cjs`, `gen_local.py`); transpositions and recurring formulae as cards on phones,
  column names for screen readers, `aria-pressed`; summary tiles wrap; contrast of the selected row
  in the match table.
- 3.11.0 (2026-12-11): SIA — cuts where ten steps match nothing, edges trimmed at cuts, no
  overlapping matches (nothing lost where regions meet), second pass between neighbouring
  parallels; the aligned path of every match (word by word in the match details, CSV, JSON;
  index and word links read from it); commentary test set and ablations. This settles the
  earlier item "alignment ends that hang on one frequent word": the quotation of John 1:3 in
  the Latin example no longer begins a verse early.
- 3.10.0 (2026-12-11): find in the texts and concordance; index locorum (verse by verse);
  link to a comparison; reference labels as citations, not text; right-to-left reader; notice
  after an update; overflow fixes found by the scan.
