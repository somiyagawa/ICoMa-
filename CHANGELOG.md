# Changelog

All notable changes to this project will be documented in this file.

## [3.14.12] - 2027-01-02
Speed and robustness (the daily round on Saturdays): the paragraph mark ○ at the edges of lines is punctuation in Chinese and Japanese texts (the author's answer of 2027-01-01).
### Fixed
- **The paragraph mark ○ at the start or end of a line is no word** (`services/collationEngine.ts`). In a text written mostly in Chinese characters or kana every character that is neither a space nor punctuation is a word; ○ (U+25CB) is a symbol in Unicode, not punctuation, so the 85 marks with which the Wenli Union text of the Chinese example (from Wikisource) closes its verses were collated as 85 words of α without counterpart in β (the Mandarin text has none) — wedged between a verse and its parallel, counted among α's characters, and set out in the apparatus of the synopsis. A ○ with only spaces, punctuation or other marks between it and the end of its line, or between it and the line's start or the reference label that opens it (“1:3 ○ …”), is now left out like punctuation (`edgeParagraphMarks`). A ○ inside a line stays a character, since modern Chinese also writes ○ for the zero of numerals (二○○八), and so does a ○ right beside a numeral at the edge of a line (“一九○○”, 〇 一 … 十 百 千 萬, 0–9). Texts of letters are unchanged (○ was never part of a word there). The texts themselves are not changed: the box, the exported and saved texts keep their marks; the reader, which shows the words and not the punctuation, shows these marks no more than 、.
- **The Chinese example counts 11,512 characters in α** instead of 11,597 (β 17,707 as before): the Example menu, `services/longExamples.ts`, the file's `words`, `docs/examples.md`, and `scripts/examples/build_long_examples.py` (which counts as ICoMa does). The unit check of the examples now counts with ICoMa's own tokeniser, so that the menu's figures are what a collation counts.
### Added
- **A note above the results** says how many marks were left out (“Paragraph marks ○ at the start or end of lines (85 in α, 0 in β) are treated as punctuation …”, `role="note"`, seven languages), beside the note on the reference labels; the reports list them with the settings (*Paragraph marks ○ at line start or end*, seven languages), and `settings.json` of the package records them in `engine.marks`.
- The help on *Total token count* says how ○ is counted, in the seven languages.
### Kept compatible
- **Reviews made while the marks were words are carried over.** Verdicts and notes are keyed by token positions, which the marks shift. A result without marks keeps its reviews under the key of the pair as before; a result that left marks out stores them under a key of its own (`…~O`), and when nothing has been reviewed there yet, the reviews of ICoMa ≤ 3.14.11 — in the same way of counting the reference labels or the other — are carried over (positions restored to the full count and the marks and labels of the present count dropped; `carryReviews`, `unionMask` in `services/review.ts`), only where the tokens are found exactly as the engine made them. A review of a mark alone is left behind. Results saved in the History by earlier versions keep their own count and their reviews.
- The History (`reviewsMarkFree`), the research package (`review.json`: `marks: "excluded"`, and the key's description) and the link to a comparison (`o: 1`) record that their review counts without the marks, so that opening them stores it under the right key; older ones, without the flag, are read as counting the marks and carried over.
### Changed
- `e2e/__pycache__/icoma_helpers.cpython-313.pyc` is no longer tracked (it changed whenever the tests ran); `__pycache__/` and `*.pyc` are ignored.
### Added (tests)
- `e2e/ui_r37_paragraph_marks.py` (24 checks): the Chinese example's counts (menu, pills), the note (role, counts, seven languages; none for the Latin example), the text keeping its marks and the reader not showing them, no ○ in the apparatus; a review given now under the new key, and reviews stored as 3.14.11 counted (the same verdicts at the old α positions, computed from the example's text) carried over to the same matches after a reload, the old entry kept; axe-core at 1440 px and 390 px; the note inside the window on a phone.
- `e2e/unit_services.ts` (179 checks): the marks at the edges of lines (verse ends, line starts after a label, a line of marks alone, CR LF), the ○ inside a line and beside a numeral kept, the count and the mask of marks, texts of letters unchanged; the review key, carrying reviews over from both ways of counting, the union of masks; the flag in a link and a History session; the examples' figures counted by the tokeniser.
- `e2e/ui_r25_more_examples.py` expects α 11,512 for the Chinese pair.

## [3.14.11] - 2027-01-01
Accessibility, the keyboard and phones (the daily round on Fridays): the command palette for screen readers and the keyboard, and the floating buttons on phones.
### Fixed
- **The command palette is a combobox for screen readers** (`components/CommandPalette.tsx`). The search field controlled the list but said nothing of it: it had no role, and the highlighted command was only a colour, so ↑ and ↓ were silent to a screen reader. The field is now a combobox whose list is always open (WAI-ARIA 1.2: `role="combobox"`, `aria-expanded`, `aria-haspopup="listbox"`, `aria-autocomplete="list"`, `aria-controls`, a name), and the highlighted command is its `aria-activedescendant` (each option has an id; exactly one is `aria-selected`, and it is that one), so each step of ↑ ↓ is read out while the focus stays in the field. Without a query the commands stand in named groups (`role="group"`, labelled by the visible heading: *Collation*, *Task presets*, *Examples* …); with a query the list is flat and each option names its group, as before (“Examples › …”). The number of commands found is said once typing pauses (`role="status"`, “12 commands”, “No matching command”, in the seven languages); the message that nothing matches stands outside the listbox.
- **Tab stayed out of the list, and now stays in the field.** All 44 options were buttons in the tab order: Tab left the field for the first command, after which ↑ ↓ did nothing (they were handled by the field) and the highlight and the focus were on two different commands. The options are no longer tab stops (`tabindex="-1"`); Tab and Shift+Tab keep the focus in the field, the palette's only control; pressing on a command does not take the focus from the field, and the click runs it as before.
- **Page Up / Page Down** move the highlight by eight commands; the highlight stays in view inside the list.
### Changed
- **The floating buttons step aside on phones** (`App.tsx`). Below 640 px the two round buttons at the bottom left (☰ back to the result toolbar, ↑ back to the top) covered what was being read — the view tabs, the similarity key of the cluster view, the α place of the match cards, the start of the AI panel's option labels (noted in three places of the backlog). They now step aside (transparent, not hit by a tap) while the page is scrolled down by more than 24 px, and come back when it is scrolled up by more than 24 px or reaches its end (where the page keeps room for them). They stay in the tab order: reached by the keyboard, they show themselves (`:focus-visible`), but not after a tap. With reduced motion they do not slide. Wide screens keep them as they were.
### Added (tests)
- `e2e/ui_r36_palette_combobox_float_nav.py` (42 checks): the combobox's attributes and name; the active descendant against the one selected option, following ↓ ↑, Page Down / Page Up, the pointer and a place typed with a result (the place commands first), in view inside the list; no option a tab stop, unique ids; Tab and Shift+Tab kept in the field and the arrows working after them; pressing on an option keeps the focus, the click runs it; Enter runs the highlighted command; named groups equal to their headings, every option in one, a flat list with group prefixes for a query; the count said for a query and “No matching command” outside the listbox with no active descendant; the seven languages (name, groups, count, none); axe-core with the palette open (grouped, filtered, empty, a place) at 1440 px and 390 px. On a phone: the buttons aside while scrolling down (transparent, not hit), back when scrolling up and at the end, a small movement ignored, ↑ still going to the top, shown when reached by Shift+Tab, the match cards clear, no slide with reduced motion, no horizontal scrolling, axe-core; unchanged on a wide screen.
- `e2e/ui_r31_panel_help_changelog.py` reads the month of the newest changelog entry from `services/changelogLatest.ts`, as it reads its leads (it expected “December 2026”).

## [3.14.10] - 2026-12-31
Visualisation (the daily round on Thursdays): the position axes of the figures cite the witnesses' places.
### Changed
- **The heatmap's axes are marked by each witness's places** (`services/placeTicks.ts`, `components/Heatmap.tsx`). Both axes counted word positions from 0 (0, 2,000, 4,000 … 18,000 for Matthew), so that a reader had to translate “6,000” into a chapter, while every card, tooltip, index and report already cites verses or lines. Where a witness's references have chapters (1:1, 1:2 … 2:1; also *Ps 26.4* → *Ps 26*), its axis is now marked by its chapters (Mark 1–16 across, Matthew 1–28 down), thinned by a round step (every second, fifth, tenth … chapter, with chapter 1 where it fits) until no two marks collide; zoomed in until fewer than three chapters are in view, by its verses or sections (8:25, 8:30 … 9:1); a witness cited by lines by the numbers of its lines; only a witness without line breaks keeps word positions. Each mark stands at the first word of its place, and the grid follows the marks. The titles say what the marks count (“chapters →”, “places →”, “lines →”, “token position →”) and follow the zoom; the SVG export keeps the marks (the PNG is drawn from the same SVG).
- **β's name beside the heatmap reads downwards and stands clear of the marks.** It was written 34 px out of the plot, bottom to top with an arrow pointing up although β runs down, and ran over marks such as “10,000”; the room left of the plot is now that of the widest mark β's axis can write, and the name reads top to bottom with its arrow pointing down. Both names are clipped so that the name and the longest title its axis can take stay clear of the similarity key; on a phone, where α's name would have shrunk to “Mark (…” and still ran into the key, the key takes a line of its own below the name.
- **The alignment flow's tracks are marked by each witness's places** (`components/AlignmentFlow.tsx`): chapters above α's track and below β's (all sixteen of Mark and twenty-eight of Matthew at 1440 px), else verses, sections or lines, with small ticks at the tracks; shares (0 % … 100 %) only for a witness without line breaks. Each key names what the marks count (“11277 tokens · ticks: chapters”) where it fits beside the legend.
- **Help**: the topics on the heatmap's two axes describe the marks, and the topic on the alignment flow — written before SIA, vague, and in Italian naming “Testimone S (sinistra)” and “T (destra)” — is rewritten in the seven languages (the tracks and their marks, reading the ribbons, the Similarity and Transposition colourings with their three classes, the 350 strongest ribbons, selecting); its title is the panel's title in each language.
- `clipText` and `clipWitness` take any font size.
### Added (tests)
- `e2e/ui_r35_axes_places.py` (27 checks): the marks of both heatmap axes and both flow tracks checked against the texts of the complete Greek Gospels (each chapter's first word, counted as the collation counts words: the totals 11,277 and 18,299 first), zoomed into Mark's verses and back, the titles and the downward β title clear of the marks, the α title clear of the similarity key, no overlapping marks, the SVG export; a short pair by verse and by line; β without line breaks (word positions and shares as before); the seven languages (titles, keys, help); a phone (marks, titles, key, no horizontal scrolling); axe-core at 1440 px and 390 px.
- `e2e/unit_services.ts`: ten checks of `placeScale`, `placeTicks` and `widestPlace` (chapters, verses when zoomed, round steps, chapter 1 left out where it collides, lines, labels without chapters, books, no places).
- `data-testid="heatmap-axis-alpha"`, `heatmap-axis-beta` (with `data-level`), `heatmap-title-alpha`, `heatmap-title-beta`, `flow-ticks-alpha`, `flow-ticks-beta` (with `data-level`; marks with `data-pos`), `flow-key-alpha`, `flow-key-beta`.

## [3.14.9] - 2026-12-30
References, judgements and exports (the daily round on Wednesdays): the critical apparatus cited by α's places, and the variant list with the references of both witnesses.
### Changed
- **The apparatus cites α's places** (`services/export/apparatus.ts`, `components/SynopsisPanel.tsx`, `services/export/exportService.ts`). The negative apparatus — the Apparatus view of the synopsis, *Copy apparatus*, *Download .txt* and `data/apparatus.txt` of the research package — keyed every entry to the number of α's word (“12 erat ] fuit β”), while the passages' headers on screen, the cards, the index locorum and the reports already cited verses and lines. Where α has references (the labels that open its lines, or its line numbers), each entry now stands under the place of its lemma: “1:3 erat ] fuit β”, “l. 12 …”, “1:3–4 …” for a lemma that runs on into the next verse. A lemma that occurs more than once in its place carries the number of its occurrence raised, as critical editions write it (“verbum²”, the second *verbum* of the verse; “post verbum³ add. dei β”); words are compared as the collation compares them, so *Et* and *et* are the same word. A lemma that occurs only once, or runs on into the next place, has no numeral. The passages of the copied and downloaded text are headed by their places (“§1  α 1:1–4 | β ll. 2–5”), as on screen. The tooltip of each place gives α's word number. A witness α without line breaks keeps the word numbers, and the key says which way the apparatus is cited (the new key *Places are α's references …* in the seven languages, the old one otherwise). The AI's evidence keeps word numbers, as its prompt cites the passages by them.
- **The variant list carries the references** (`services/export/dataExports.ts`). `variants.csv` and the Excel sheet *Variants* gained `alpha_ref` and `beta_ref` (*α ref.*, *β ref.*) after their earlier columns, where either witness has references: the verse, section or line of each reading, and for a reading that one witness lacks, the place of the word before the gap. The passages of the JSON file carry `refs` (as its matches did).
- The subtitle of the synopsis panel and its help topic say how the apparatus is cited, in the seven languages; the package's README describes `apparatus.txt` and `variants.csv` accordingly.
### Added (tests)
- `e2e/ui_r34_apparatus_places.py` (60 checks): every entry of the apparatus checked against α's own text (the lemma in the verse cited, the word number of the tooltip pointing at it, a raised numeral naming the right occurrence and none where the lemma occurs once, a lemma that runs on cited by its span); the key; *Download .txt* (key, headings by place, the same entries as on screen); `variants.csv` (columns, places of each reading against α), the Excel sheet *Variants*, the JSON's passages, the package's `apparatus.txt` and README; α cited by lines (l. 1 verbum²); α without line breaks (word numbers, the old key, β's references only in the CSV); the key, the subtitle, the downloaded apparatus and the help in the seven languages; axe-core at 1440 px and 390 px; the places inside the window on a phone.
- `e2e/unit_services.ts`: eight checks of `entryCiter`, `formatEntry`, `passageHeading` and `apparatusText` (places, occurrences, case, a lemma that runs on, lines, word numbers, superscripts).
- `data-testid="app-ref"`, `app-entry`, `app-key`.

## [3.14.8] - 2026-12-29
Reading the results (the daily round on Tuesdays): going to a place, and the gallery's header on phones.
### Added
- **Go to a place from the command palette** (`components/CommandPalette.tsx`, `App.tsx`, `components/ParallelViewer.tsx`). The reader could reach a place only by its search box, which goes to verse labels only (not to lines, nor to the words of a witness without lines, nor to one witness), leaves the place in the box as a query, and needs the reader to be shown. A place typed in the palette — written as the cards cite it: 1:3, a chapter (3), a span (1:3–5), a line (l. 12), α or β before it for one witness (β 3:16), β 31 for the 31st word of a witness without lines; “go to” before it is allowed — now offers two commands before the others, in a group *Place*: **Go to … in the reader** and **Show only the matches at …**. They read the place as the filter of the matches reads it (`buildMatchFilter`), so the two agree on what a place covers. On the right, the first says where each column will go (“α 16:8 · β 16:8”), the second how many matches stand there (the number the filter's note then gives). A place that neither witness has is said in a note under the box (`role="status"`, describing the input), and no command is offered. Without a result the palette offers neither and its placeholder does not mention places; with one, the placeholder and the hint under the list do (“1:3 · β 3:16 go to a place”).
- *Go to …* opens the Reader view when Visual analytics or Findings is shown, brings the reader into view and scrolls each column to the start of the place in its witness, a little below its top; the verse label and the words of the place (at most 600, for a chapter) are marked in blue for three seconds. A column whose witness lacks the place stays where it is, and a screen reader hears where the reader went and, for a place asked of both witnesses, which one lacks it. A long way is jumped rather than scrolled smoothly (smooth scrolling past the blocks between drew each of them, and the heights they took on moved the place away from where the scroll was aimed — in the complete Gospels Mark 16:8 ended above the column): the blocks of the place and one on either side are drawn first, and the place is kept where it was aimed while the column settles (half a second to two seconds), unless the reader scrolls first.
- *Show only the matches at …* puts the place in the filter of the matches and moves the focus there, so that Esc clears it.
- The help on the parallel reader has an item *Going to a place* in the seven languages, quoting the two commands.
### Fixed
- On phones the header of the match gallery (title, count, help, zoom, full screen on one line) cut off the button *Vollbild* in German at 390 px; it now wraps, the controls on a line of their own at the right.
- The palette's “Load a file as Witness A / B” said A and B in the seven languages (証本 A, 见证本 A, 증본 A, testem A …) and Latin used the Italian *carica*; it now says α and β with each language's name for a witness (証拠文本 α, 证据文本 α, 증거 텍스트 α, Textzeuge α, testem α … onera, testimone α).
### Added (tests)
- `e2e/ui_r33_goto_place.py` (55 checks): no place commands without a result; the two commands first, their group, labels and details; going to α 1:4 (the label and the nine words marked, in view; β unmoved; the live text; the reader in view; marks cleared); β 20 by word number (α not said to lack it); “go to 1:2–3”; the same place again; a place neither witness has (note, role, description, no commands); words give no place commands; *Show only the matches at α 1:3* (the filter, its note and the toolbar's count equal to the command's, the focus); the Reader view opened from Visual analytics; in the complete Greek Gospels β 5:3 (the Beatitudes, far down β), 16:8 in both and the chapter 3 (marks capped), and the count against the filter's note; in the seven languages the placeholder, the hint, both labels, the file commands with α and β, the help quoting both labels, the Japanese live text, and the gallery's header inside the window at 390 px; axe-core with the palette open at 1440 px and 390 px and with the marks; the phone (palette inside the window, going to a place, no horizontal scrolling).
- `data-testid="command-note"`, `command-detail`, `command-place-hint`, `reader-goto-live`, `gallery-header`; `data-cmd="place-goto"`, `place-filter`.

## [3.14.7] - 2026-12-28
The author's answer of 2026-12-27 on the match table on phones (the daily round on Mondays, input and loading, gave way to it).
### Changed
- **The match table is a list of cards on phones** (`components/MatchTable.tsx`). The table has seven columns of fixed and flexible widths in a virtualised grid; at 390 px only #, the similarity and α's place could be read, the other four columns being cut off inside the panel. Below Tailwind's `sm` breakpoint (640 px; a media query followed as the window is resized) each match is now a card that gives the same items — the verdict and #, *Sim.* with its colour, *Len.*, *α pos.* and *β pos.* cited as the cards of the gallery cite them, and both wordings marked α and β (two lines each, then an ellipsis) — and, under SIA, the E-value, which wide screens give only in the tooltip of the similarity. Fifty cards are drawn at a time; “Show 50 more” adds the next, and a line says how many of how many are shown. *Sort by* above the cards offers the seven orders of the table's headings (# in the order of the gallery, similarity, place in α, place in β, length, wording of α, wording of β), beginning in the same direction as a heading (similarity and length with the largest), and the button beside it (*Ascending* / *Descending*) reverses the order; the cards come in exactly the order of the table for each sort and direction. Wide screens keep the table unchanged.
- A tap on a card selects its match in every view, as a click on a row does; the selected card is red with the same bar, announced as pressed. The list is a single tab stop (the selected card, else the first); ↓ and ↑ select the next and the previous card and move the focus with them, past the fiftieth card as well; a match selected elsewhere while it lies beyond the cards shown makes the list reach it and is scrolled into view inside the list, not the page. The focus ring is drawn inside the card, since the list scrolls.
- The panel's subtitle says “one card each” on phones; the help on the match table has an item *On a phone* in the seven languages, quoting the menu, its seven orders, the button's two states, the cards' labels and the button that shows more.
### Added (tests)
- `e2e/ui_r32_match_cards_phone.py` (25 checks): every card against the row of the wide table for the same match (65 matches; similarity, places, length, wordings), the order of the cards against the table's for the seven sorts in both directions, the first direction of each sort, fifty at a time and the rest, the order resetting to fifty, the cards inside the window with every value visible, tap, ↓ / ↑ with the focus, one tab stop, ↓ past the fiftieth card, a match selected beyond the cards shown, the selection bar, resizing between table and cards, the E-value under SIA against the table's tooltip, the subtitle, the help quoting every label of the card view in the seven languages, axe-core at 390 px and 1440 px, no horizontal scrolling on the phone.
- `e2e/ui_r31_panel_help_changelog.py` reads the newest changelog entry from `services/changelogLatest.ts` and the previous version from CHANGELOG.md, instead of expecting the entry of 3.14.6.
- `data-testid="match-cards"`, `match-card`, `match-cards-sort`, `match-cards-dir`, `match-cards-more`, `match-cards-count` and the cards' fields (`card-rank`, `card-sim`, `card-e`, `card-len`, `card-alpha`, `card-beta`, `card-alpha-text`, `card-beta-text`).

## [3.14.6] - 2026-12-27
Explanation and help (the daily round on Sundays), and the author's answer of 2026-12-25 on the changelog.
### Added
- **Help on the synopsis, the Findings and the match table** (`services/helpContent.ts`, `panelTopics`; `App.tsx`). `SynopsisPanel`, `FindingsPanel` and `MatchTable` took a `help` prop that `App.tsx` never filled, so these three panels — the ones a philologist reads most closely — had no “?”. Each title now has one, named by its topic (“Help: Synopsis and critical apparatus”), opening the help dialog in the seven languages. *Synopsis and critical apparatus*: how words are compared (case, accents and supralinear strokes shown as orthographic variants, not as differences), the two views (synopsis side by side; negative apparatus with α as base text keyed to α's word numbers), the header of a passage (§ in the order of α, places, agreement, bits, E-value, *formulaic?*, *Show in reader*, *AI commentary*), the kinds of difference and the three kinds of substitution (spelling after phonetic folding, word form, lexical), the possible mechanical causes (homoeot., homoeoarct., haplogr., dittogr.) as possibilities, the three orders, copying and downloading the apparatus, and the key. *Findings*: the merging of matches into passages and the dependence on the filter; the tiles (order preserved as the share of α's parallel text on the longest order-preserving chain, Kendall's τ over the starts of the passages, transposed passages, the shares unique to α and β, the longest parallel); the index locorum (by α or β, places by the witness's own references, a passage under each verse it spans, copy and CSV); transpositions and drift; unique material (three words or more); recurring formulae. *Match table*: the order of the gallery and #, sorting by a heading (collation that ignores case and accents; the gallery's order unchanged), selecting by click and by ↓ ↑, the places and their tooltips, Len., the E-value in the tooltip, the export buttons. The labels each topic quotes are those of the interface in its language.
### Changed
- **The newest version of the in-app changelog is written in the interface language** (the author's answer of 2026-12-25; `services/changelogLatest.ts`). The update notice opens the changelog at this entry, which was English in every language. The newest entry now has its month and its items in the seven languages; a line under it says that the earlier versions are described in English, and these are marked `lang="en"` for screen readers. Its `version` has the type of `ICOMA_VERSION`, so the type check fails when the version is raised without a new entry. CHANGELOG.md stays English.
- The changelog's title and its close button use the same name in Japanese (更新履歴; the title read 変更ログ), Korean (변경 내역; 변경 기록) and Latin (*Commentarium Mutationum*; *Catalogus Mutationum*).
### Fixed
- The sort menu of the gallery said “order in A / B” (A の順, A 中顺序, A의 순서, Reihenfolge in A, series in A, sequenza in A), the last place where the witnesses were not α and β (the author's answer of 2026-12-13); it now says α and β in the seven languages.
### Added (tests)
- `e2e/ui_r31_panel_help_changelog.py` (36 checks): the three “?” (names, `aria-haspopup`), the help dialogs (role, name, focus in and back, Esc), the content of each topic, every label read from the panels quoted in its topic in the seven languages (15 in the synopsis, 14 in the Findings, 7 in the table, in English), the sort menu with α and β, the changelog's newest entry in seven languages (version equal to `ICOMA_VERSION`, month, items, the note, `lang="en"` on the earlier versions, title = close button = footer link), the update notice opening it in Japanese, axe-core with the dialogs open at 1440 px and 390 px, no horizontal scrolling on the phone. `e2e/ui_r30_network_keyboard_changelog.py` now reads the current version instead of expecting 3.14.5 at the top of the changelog.
- `data-testid="changelog-latest"`, `changelog-earlier`, `changelog-earlier-note`; `help-synopsis`, `help-findings`, `help-matchTable`.

## [3.14.5] - 2026-12-25
Accessibility and the keyboard (the daily round on Fridays): the cluster view and the changelog.
### Added
- **The cluster view can be used from the keyboard** (`components/NetworkGraph.tsx`). Its nodes could be reached only with a pointer. The graph is now a single tab stop (a roving `tabindex`): Tab enters at the wording last visited, else at the α wording of the match selected elsewhere, else at the strongest wording, and the next Tab goes on to the next control. The arrow keys move to the nearest wording in their direction (ahead of the current one; cost = distance ahead + 2.5 × distance aside), Home to the strongest; in the short Latin pair of the tests every one of the 79 wordings can be reached from every other. A wording that lies outside the frame or under the keys is brought into view at the same zoom. Enter or Space selects the wording's strongest match, as a click does (the camera moves to it as before); Esc clears the selection; the focus stays on the wording. While a wording has the focus, the arrow keys move in the graph instead of stepping through the matches (the page's ← →), and the other keys of the page (1–4, Y/U/N, `/`, E, F) work as before.
- The wording reached by the keyboard is ringed in blue (a ring drawn in screen pixels, 4 px outside the node at every zoom, following the node while the physics runs and the camera moves), named with its neighbours as under the pointer (the rest fade), and described in the tooltip of the node, which names the Enter key instead of the click. A click on a node shows no ring (the ring follows `:focus-visible`). After a new layout (a resize) the wording that had the focus has it again.
- **Screen readers**: the figure is a group named “Cluster view: 79 wordings joined by 60 matches” and described by the keyboard line under it; each node is a button named by its witness, its wording, the number of its connections and its strongest similarity (“Witness α: “In principio erat verbum” — connections: 2; strongest similarity 100.0 %”), `aria-pressed` when it belongs to the selected match.
- A line under the graph gives the keys (hidden on phones, where it remains the figure's description), and the help on the cluster view has a section *Keyboard*, in the seven languages.
### Fixed
- **The changelog is a dialog** (`App.tsx`, `ChangelogDialog`): it had no role, no name and no Esc, its close button had no accessible name, and the focus stayed on the page behind it. It is now `role="dialog"` with `aria-modal`, named by its title; the focus moves into it and back to what opened it (the link at the foot of the page, the notice after an update, the command palette); Esc, the close button (named “Close the changelog” in the seven languages) and a click outside close it; Tab and Shift+Tab stay inside; the list is focusable, so that it scrolls with the keyboard. The help dialog's keyboard handling is now shared with it (`useDialogKeys`).
### Added (tests)
- `e2e/ui_r30_network_keyboard_changelog.py` (50 checks): the figure's name and description, the nodes' names and roles, one tab stop; Tab in and out, Shift+Tab back to the wording last visited; the four arrow keys moving in their direction and not stepping through the matches; Home; every wording reachable from every other (79 nodes); the ring centred on the focused node and scaled with the zoom, the label and the tooltip; Enter, Space and Esc (selection, focus kept, ring after the camera move); wordings kept in view while zoomed in (the view pans); no ring after a click; the tab stop following a match selected elsewhere; the focus kept after a resize; the help; the changelog dialog (role, name, focus in and back, Tab kept inside, the body scrolled by the keyboard, the page's keys inert, Esc, click outside, close button, the command palette); the seven interface languages; axe-core at 1440 px (a wording focused, the dialog open) and 390 px; no horizontal scrolling on the phone.
- `data-node-id` on the nodes of the cluster view; `data-testid="network-kbd-hint"`, `changelog-open`, `changelog-dialog`, `changelog-close`, `changelog-body`.

## [3.14.4] - 2026-12-24
The visualisations (the daily round on Thursdays): the cluster view and the tooltips of the figures.
### Changed
- **The labels of the cluster view keep their size and stand beside their own node** (`components/NetworkGraph.tsx`). Until now the labels were drawn inside the zoomed graph, so that they grew and shrank with it: a small graph framed at 2× had labels of about 21 px that ran over nodes and links (“In principio era…” over one node, “Omnia per ipsum…” over another, the case noted in the backlog), and the complete Greek Gospels with 120 matches, framed at about 0.6×, had labels of 5 px. The labels are now drawn on a layer of their own in screen pixels (10.5 px at every zoom; their widths measured once). Each tries eight places around its own node — below, above, right, left, then the four corners — and takes the first that covers no other node, no other label (with a little air between labels) and neither the witness keys nor the similarity legend, preferring one that no link crosses; a label to the left of its node ends at the node, one to the right begins there, one above or below is centred on it. As many labels are shown as find room: the selected match and the hovered neighbourhood first (always shown, in the least crowded place if need be), then phrases shared by several matches, then the most similar. The former rule (only phrases shared by several matches below 1.3×) is gone: in the Greek Gospels the overview names about twenty phrases at the edge of the cloud, five steps of zoom about thirty in its middle; the short Latin pair of the test (79 nodes) names 25 at 1440 px. *Fit* leaves room for labels at the sides (at most a tenth of the width) and above and below.
- **The cluster view keeps its layout when the filters change.** Every change of the matches shown — the number (30, 60, 120), the filter of the matches, the similarity band, the review filter, the order of the gallery — and every change of size or language laid the graph out afresh, so that nodes that stayed moved by a median of 103 px (60 → 30) and 177 px (60 → 120) in the Greek Gospels. The places of the nodes are now remembered (as offsets from the centre, per wording); nodes that remain are held at their places while new ones, put beside a partner that has a place or on a ring just outside the cloud, find room among them, so that the nodes that remain do not move at all (measured: 0 px for 60 → 30, 30 → 60, 60 → 120 and a filter and its clearing). A new layout is made when less than 30 % of the nodes have a place (another comparison). ▶ still lets the physics rearrange the whole graph, and the places it leaves are kept in turn; a node dragged keeps its new place too.
- On a canvas taller than wide (a phone), the cloud is drawn to that shape instead of round in the middle.
- **The tooltips of the figures cite the places of a match as the cards do** (`components/ChartTooltip.tsx`, `matchRefs` in `services/refs.ts`): each witness by its references (*1:3*, *1:4–5*, *l. 12*, *ll. 5–6*, *§ 1*), else by its siglum and the number of the match's first word counted from 1 (*β 31*). They showed “pos” and the token index counted from 0 (“pos 30” for the 31st word), in every figure whose elements carry a match (alignment flow, circos, heatmap, explorer, cluster view, and the others that use the common tooltip).
- **The help on the cluster view is rewritten in the seven languages** (`services/helpContent.ts`, `clusterView`): what a node is (one wording, α blue, β orange; a wording used in several matches is one node, so that formulae and repeated passages form clusters; pairs alone are passages that correspond once), how to read it (hover, click on a node or a line, the places in the tooltip), the labels, the layout and what it does not mean (distance and direction say nothing about the texts). It described the graph in general terms written for n-grams (“Nodes represent text segments, and edges represent similarity links”). The hint under the graph and the description of *Labels* say how labels and places now behave, in the seven languages (`viz.net.hint`, `viz.net.labelsHint`; no “labels appear from 1.3×”).
### Fixed
- The titles of three tooltips were English in every language: “Cluster Link” (a link of the cluster view), “Chord” (the circos diagram) and “Parallel Match” (the default); they are now “Match” in the interface language (`viz.tip.match`: 一致, 匹配, 일치, Treffer, Congruentia, Corrispondenza). The circos diagram's “Positional shift 12%” (English, and without direction) is worded as in the alignment flow: “Linear correspondence”, “Appears 12% later in β”, “… earlier …”, in the interface language.
- The *Fit* button of the cluster view read whether labels were shown as they were when the graph was built, not as they are.
### Added (tests)
- `e2e/ui_r29_network_labels_tooltips.py` (37 checks): the labels of a short pair and of the complete Greek Gospels (60, 30, 120 matches; zoomed in and out by the buttons and the wheel; *Fit*; the phone) clear of other nodes, of each other and of the edge of the figure and beside their own node; their size unchanged by zooming; more labels when zoomed in; *Labels* hides and shows them; no long tasks while zooming; the places of the nodes kept from 60 to 30 and to 120, under a filter and after clearing it, after ▶ (which moves them); the tooltips of a link, of a circos chord and of every figure whose elements carry a match (places by verse, line or section, by word number counted from 1 where β has no line breaks; no “pos”; titles); the help rewritten; the hint and the chip's description; the seven interface languages; axe-core on the charts at 1440 px and 390 px and on the help; no horizontal scrolling on the phone.
- `data-testid="network-graph"`, `data-testid="circos"`, `data-testid="chart-tooltip"`, `tip-place-a`, `tip-place-b`; the network's `svg` carries `data-kept-positions` (the number of nodes that kept their places).

## [3.14.3] - 2026-12-23
Verdicts, references and exports (the daily round on Wednesdays): the printed reports.
### Changed
- **The reports cite places as their own index locorum does** (`services/export/report{Html,Pdf,Docx,Latex,Markdown}.ts`, `services/export/reportModel.ts`, `citeSpan` and `citeSites` in `services/locorum.ts`). Until now the index locorum of a report gave each place by the witness's references (*1:3*, *l. 12*), while the rest of the same report gave token numbers (“α 12–20”): the headers of the synopsis, the transposed passages, the unique material, the places of the recurring formulae, the strongest matches, the longest passage (statistics) and the summary. They now give the reference span where the witness has lines (*1:1–3*, *ll. 2–4*, *Ps 26.1*), and token numbers counted from 1 only for a witness without line breaks; the places of a formula name each place once (two occurrences in one verse), and the same label at two places (verse numbers that restart in each chapter) stays two places. A row of the settings, **Places cited by**, says how each witness is cited (“α: the labels that open its lines (1:1 …); β: line numbers (l. 1 …)”; or “token numbers, counted from 1 (no line breaks)”). The apparatus keeps its α word numbers, and the data files their token columns beside the reference columns, as before.
- In **Findings**, the unique material, the places of the recurring formulae and the tile *Longest parallel* cite references the same way (the transposed passages already did); the token numbers are in the title of each place.
- **What a report covers is said in the report's language.** The scope note of the settings (“filtered: search "1:3"”, “review: 3 of 79 matches reviewed …; 1 rejected left out”) was built in English and printed so in reports of every language; ICoMa now passes the filter (similarity band, search, review filter) and the review counts as data (`ExportScope`), and each report writes them in its language (“絞り込み：検索「verbum」; 79 件中 3 件を判定済み（採用 1、保留 1、却下 1）; 却下した 1 件を除外”). The JSON (`scope`) and TEI keep the English note.
### Added
- **The review in the printed reports.** With verdicts or notes, every report (PDF, Word, HTML, LaTeX, Markdown) has a section **Reviewed matches**: every match given a verdict or a note, in the order of α, with the verdict in the report's language (in HTML coloured as in ICoMa: ✓ accepted, ? uncertain, ✕ rejected), the places in α and β as cited above, the similarity, both wordings and the note (at most 300; the data files have all). Rejected matches are listed when the export keeps them. The strongest matches have a **Review** column, and the statistics a row **Reviewed matches** (“2 of 78 matches reviewed (1 accepted, 1 uncertain, 0 rejected)”). Without a review the reports are unchanged. Seven languages (`sec.reviewed`, `note.reviewed`, `lbl.cites`, `cites.*`, `scope.*`, `rev.counts`, `lbl.reviewedRow`).
### Fixed
- The notes of the HTML report (under the section titles) were grey on paper below the contrast of WCAG AA (axe-core `color-contrast`); they are now in the darker ink of the text.
- The column *Similarity* of the strongest matches in the Word report broke inside the word (“Similari / ty”) as LibreOffice lays the table out; it is wider (also in the new section).
### Added (tests)
- `e2e/ui_r28_report_citations_reviews.py` (59 checks): the Findings (unique material, formulae, longest passage) by references; the Markdown report without a review (the settings row, the synopsis headers, the strongest matches, the transposed passages, the unique material, the formulae, the summary and the statistics by verse and line; no review section or column); a review (accepted, uncertain with a note, rejected): the section, its verdicts, places and order, the Review column, the statistics row, the scope row with rejected matches left out and kept; HTML, Word, LaTeX and PDF (text read back), the JSON's English scope; axe-core on the new parts of the HTML report; the filter and the review in the seven report languages (no English left), Japanese and German PDFs; a witness without line breaks cited by token numbers (reports and Findings); the phone (no horizontal scrolling, axe-core).
- `e2e/unit_services.ts`: 150 → 152 checks (`citeSpan`, `citeSites`).

## [3.14.2] - 2026-12-22
The browsing of the results (the daily round on Tuesdays): the filter of the matches.
### Changed
- **The filter of the matches finds words as the reader's search does** (`services/matchFilter.ts`, `foldText` in `services/concordance.ts`, `App.tsx`). Until now the box above the results compared the lower-cased letters as written, so that a word typed without its accents, breathings or supralinear strokes found nothing (in the complete Greek Gospels, *θεου* found none of the matches with *Θεοῦ*; now it finds the 24 that contain it, and *ΘΕΟΥ* the same). The wording of α and β is now compared with case and diacritics ignored, in NFC, with white space made single; in Chinese and Japanese the spaces between characters do not count (engines join them with or without spaces: *福音* finds “基 督 福 音”). The filter still looks for the query inside the words (a stem finds its forms).
- **It also finds places**, written as the cards cite them (`ranges` of `RefIndex`, `services/refs.ts`): a label (*1:3*), a chapter (*3* takes 3:1, 3:2 …; *12* also takes 12a, 12b), a span (*1:3–5*, *3–4*, *1:3–2:4*), and in a witness cited by lines a line (*l. 12*, *12*) or lines (*ll. 3–5*). A match passes when its place in α or β overlaps the place. *α* or *β* before a place looks in that witness only (*β 3:16*), and there a witness without lines is cited by its words, counted from 1 (*β 31*, as the cards write β's place; *β 12–14*); a siglum and a place look for the place only. A query without a siglum is looked for both in the wording and as a place. Since the filter decides the list of matches, the gallery, the match table, the stepper, the Findings, the synopsis and the exports of the current filter follow it.
- A line under the toolbar (`data-testid="match-filter-note"`, a status for screen readers) says what the filter looked for and how many matches pass it (“Matches whose wording contains “3” (case and diacritics ignored) or that lie at α 3:1–35 · β 3:1–17: 38 of 582”; “Matches at β 3:16: 2 of 582”), and when a query written as a place exists in neither witness, that it does not (“neither α nor β has this place”). Seven languages (`flt.*`).
- The field's placeholder names places (“Filter: words or 1:3…”), its name and description say what it finds (`flt.label`, `flt.hint`, also as its title); the clear button is named and gives the focus back to the field; the similarity chips are a group (“Similarity”) whose chips say which one is on (`aria-pressed`); the count beside them is read as “20 of 52 matches shown”.
### Fixed
- When no match passed the filters, the gallery said “Try clearing your active search or similarity filter.” in English in every language and did not mention the review filter; it now says “No match passes the current filters.” in the interface language with a button **Clear all filters** (the search, the similarity band and the review filter).
### Added (tests)
- `e2e/ui_r27_match_filter.py` (50 checks): words with case and diacritics ignored, white space, the rows shown against the unfiltered match table (verse, span, chapter, β's words, one witness), a number without a siglum, the Export dialog's “Current filter (n)”, the field's name, description and placeholder, the note as a status, the count for screen readers, the clear button, Esc, the similarity chips, the empty gallery and Clear all filters, Chinese without spaces, the complete Greek Gospels (accents and capitals, chapters of both witnesses, *β 3:16* against the table), the six other interface languages, axe-core at 1440 px and 390 px (note and empty gallery), no horizontal scrolling on the phone.
- `e2e/unit_services.ts`: places to token ranges (label, chapter, verse parts, spans, lines, none) and the filter (folded words, places, sigla, word numbers, a Greek word beginning with α, Chinese spaces, what reads as a place) — 150 checks.

## [3.14.1] - 2026-12-21
Two answers of the author of 2026-12-21 to questions left by 3.13.7 and 3.14.0.
### Changed
- **The AI analysis is sent only by the reader's own action, unless the reader asks otherwise** (`components/AIAnalysisPanel.tsx`, `App.tsx`; the author's answer to the question of 2026-12-20). Until now, while the AI panel was open and a key was set, every collation run or loaded from the History sent the two texts (and ICoMa's evidence) to each provider with a key, and was billed, without a further action of the reader.
  - The panel has a switch **Run again after each collation** (`aip.autorun`), **off** unless ticked, with a note under it in the interface language (“Off: nothing is sent to a provider until you press the button.” / “On: each collation sends the texts again, and the provider bills each request.”, `aip.autorun.off`, `aip.autorun.on`; the checkbox is described by it for screen readers). The choice is remembered in the browser (`icoma-ai-autorun`; a browser that has none behaves as off). With it on, the panel behaves as before (not while it is collapsed, nor for a comparison opened from a link until the reader collates).
  - When a collation has been run again since the analysis shown and the analysis was not run with it (switch off, or panel collapsed), the panel says so above the results, as a status, with **Run again** (`aip.stale`, `aip.stale.run`); the analysis shown stays until then.
  - The help on the AI analysis (“When it runs”) is rewritten in the seven languages: nothing is sent but by the button, unless the switch is ticked; then each collation is billed again; the notice.
- **The video tour has captions, chapters and a transcript in the seven interface languages** (`public/tour.html`, `public/video/icoma-tour.{ja,zh,ko,de,la,it}.vtt`, `public/video/icoma-tour.i18n.json`, `scripts/video/build_tour_captions.py`; the author's answer to the question of 2026-12-20). The six new caption tracks are translations of the English transcript (61 cues, timed with the narration; the Chinese words quoted are kept); the English captions are unchanged. The page shows the captions, the chapter titles, the transcript and its own strings in the language given by `?lang=`, else the interface language chosen in ICoMa (`icoma-lang`), else the browser's; a selector under the video changes them (and the address keeps `?lang=`), and a language chosen in the player's own captions menu is followed. The narration and the picture stay English. The links to the tour (footer, command palette, the guide's welcome screen) say in each language that the captions are in it (“動画ツアー（5 分・英語音声・日本語字幕）”).
### Fixed
- The confidence figure of each AI result (“95%”) was written in the category's translucent colour, below the contrast of WCAG AA (axe-core `color-contrast`); it is now written in solid ink, the bar keeps the colour.
### Added (tests)
- `e2e/ui_r26_ai_autorun_tour_captions.py` (71 checks): requests to the provider counted (intercepted and answered with a made-up analysis) — none after a collation with the switch off, one by the button, none after collating again and the notice with Run again (one request, the notice gone), one per collation with the switch on, none while the panel is collapsed and the notice when it is opened, the switch remembered after a reload and turned off; the switch, its note and the help in the seven languages; axe-core with the notice at 1440 px and 390 px; the six caption files (61 cues with the same times); the tour page in each language from the interface language, from `?lang=` and from a Korean browser, the selector, back to the original English, following the player's captions menu, the cues loaded, the chapters seeking, no horizontal scrolling and axe-core at 1440 px and 390 px; the footer link in seven languages.
- `data-testid="aip-toggle-config"` (with `aria-expanded`) on the AI panel's Show / Hide settings button.

## [3.14.0] - 2026-12-20
Two requests of the author made on 2026-12-20: more and better long examples in various languages, and a video on how to use ICoMa (English, about five minutes, narrated, on the site).
### Added
- **Six more complete texts, in six more languages and scripts** (`public/examples/*.json`, `services/longExamples.ts`, `scripts/examples/build_long_examples.py`, `docs/examples.md`). The Example menu now offers ten complete texts in nine languages:
  - **Hebrew Bible: 1 Kings and 2 Chronicles** (Westminster Leningrad Codex, pointed and accented): the Chronicler's rewriting of the history of the kings; read right to left. SIA: 610 alignments, 33 % / 31 % of the words; among the learned correspondences יהוה ~ האלהים.
  - **Syriac Gospels: Mark and Matthew** (Peshitta): Matthew's use of Mark in Syriac, right to left. 490 alignments, 61 % / 39 %.
  - **Latin Vulgate: John, Sistine (1590) and Clementine (1592)**: two editions of one text; every word corresponds, and the readings in which they differ (*peccata* / *peccatum mundi*, 1:29) stand in the apparatus. The digital texts follow different spellings (*Iesus* / *Jesus*, *haec* / *hæc*), which the normalisation Latin u/v · i/j folds; the note says so.
  - **French Bibles: John, Geneva (1669) and David Martin (1744)**: a revision and what it kept; SIA learns the spellings (*eftoit* ~ *était*; the digital text of 1669 writes the long s as f, as said in the sources).
  - **Chinese Bibles: Mark, Wenli and Mandarin Union Version (1919)**: one committee's text in literary and in vernacular Chinese, compared character by character. SIA learns the correspondences of the registers from the texts alone: 曰 ~ 說, 之 ~ 的, 於 ~ 在, 爾 ~ 你, 至 ~ 到, 上帝 ~ 神.
  - **Japanese Bibles: Mark, Taishō revision (文語訳 1917) and Colloquial (口語訳 1954)**, character by character: the old and new forms of characters (學 ~ 学, 會 ~ 会) and the old kana spelling (へ ~ え) are learned, together with endings.
  - All six are public domain (the `DistributionLicense` of their CrossWire SWORD modules, read on 2026-12-20; via scrollmapper/bible_databases at the revision used for the English pair). Each names its sources and licence above the text boxes and has a note in the seven interface languages (`exl.*`). The Chinese and Japanese pairs are counted in characters in the menu (“11,597 + 17,707 characters”, `ex.chars`, `unit: 'chars'`). The build script can build some examples only (`… public/examples hebrew_kings,chinese_union`) and rebuilds the English pair of 3.12.0 byte for byte (checked; the other earlier files were not rebuilt).
- **A video tour** (`public/tour.html`, `public/video/`): 4 min 51 s in English, narrated (synthetic voice, ElevenLabs), with English captions (WebVTT on the page, a subtitle track in the MP4), 18 chapters that seek the video, and a transcript. It walks through entering texts, the examples, the presets and SIA, the results and learned correspondences, the alignment flow, the reader, inspecting a parallel, verdicts, search and concordance, a right-to-left pair, the visual analytics, the findings, export, help, languages and the History, using the examples above. Linked from the footer (“Video tour (5 min, English)”, in the interface language), the welcome screen of the guide and the command palette; README.
### Changed
- **Japanese written mostly in kana is tokenised by character** (`tokenize` in `services/collationEngine.ts`): a text counts as written in Chinese characters when more than 30 % of its characters are Chinese characters or kana. Before, modern Japanese fell below the threshold, and every run of kana and kanji between two punctuation marks became one “word”, so that two Japanese texts could hardly be compared (Mark in the two Japanese versions: 15 alignments, 2 % covered; now 3,449, 75 % / 65 %).
- **No punctuation mark of a text in Chinese characters or kana is a token** (every Unicode punctuation mark, not only 、。，：；「」): ？ ！ 《》 『』 （） ・ were words before, and SIA learned pairs such as 乎 ~ ？. The help on the token count says so, in seven languages. The ten short examples give the same results as before, except the Chinese and the Old Japanese pairs, whose punctuation is no longer counted (`bench/sia/compare.cjs`: 24 of 30 runs identical, the 6 others those two examples).
### Added (tests)
- `e2e/ui_r25_more_examples.py` (41 checks): the menu (ten complete texts, sizes in words or characters, licences; axe-core), each new example loaded (first lines, names, references, sources and licence), the Chinese pair collated (counts, 曰 ~ 說 and 之 ~ 的 learned, no ？), the Hebrew pair right to left (610 alignments, axe-core on the results), the Japanese pair counted in characters, the Latin pair with Latin u/v · i/j (1,043 alignments, nothing learned), the notes in Japanese, the video tour (the page, the video, captions, chapters that seek, transcript, the files, the links from the footer, the guide and the palette, axe-core at 1440 px and 390 px), the menu on a phone.
- `e2e/unit_services.ts`: 132 → 135 checks (kana by character, no punctuation tokens, Latin with a Chinese word); the files of the complete texts checked in characters for Chinese and Japanese. `e2e/ui_r16_long_examples.py` expects ten complete texts.

## [3.13.7] - 2026-12-20
The first change applies the author's answer of 2026-12-19 to the question left by 3.13.6.
### Changed
- **The English default names of earlier versions count as no name in the History and in packages too** (`services/witnessName.ts`, `components/HistoryPanel.tsx`, `App.tsx`, `services/import/importText.ts`). ICoMa ≤ 3.13.5 named an unnamed witness “Source Text” / “Target Text”; 3.13.6 read these as no name in drafts and links but kept them in saved sessions and packages, so that an old comparison brought the English, direction-implying names back into the figures and the reports.
  - The History shows a session whose α is “Source Text” or whose β is “Target Text” with the default name of the interface language (“Witness α”, 証拠文本 β …), in its metadata and in a label written by those versions (“Source Text ↔ Target Text — date” → “Witness α ↔ Witness β — date”, `shownLabel`); the names follow the language. A label of the reader's own is shown as written, and a name of the reader's own on either side is kept (“Psalms ↔ Witness β”).
  - Loading such a session leaves the name fields empty (`ownName`, as for drafts and links). A package without `unnamed` whose names are these defaults opens likewise; a name of its own is kept.
  - Nothing stored is rewritten: the database keeps the names and the label as saved. Renaming starts from the label as shown, and confirming it unchanged writes nothing. As the author accepted, a witness the reader had named “Source Text” (α) or “Target Text” (β) is now shown without that name.
### Fixed
- **The help on the AI analysis made claims the program does not bear out** (`services/helpContent.ts`, `aiTopics`). It said that API keys are “stored only in browser memory (never persisted) and sent only to the respective API provider”: with “Remember keys in this browser tab” they are also kept in the tab's sessionStorage (`services/apiKeyStore.ts`), and on the published site the requests pass through the site's relay (`api/ai.ts`, or the rewrites of `vercel.json`) to the provider. It named three providers (not OpenRouter), and said nothing of what is sent or when; Italian had no topic (English was shown); the Japanese title read “AI中間性分析”. The topic is rewritten in the seven interface languages from the code (`services/aiAnalysisService.ts`, `services/ai/evidence.ts`, `components/AIAnalysisPanel.tsx`):
  - **what is sent**: grounded in ICoMa's passages (the option, available after a collation), the two texts up to 12,000 characters each and the evidence — a summary of the collation and at most the 25 most significant parallels (by the information their shared words carry) with both passages and their apparatus, up to 14,000 characters; otherwise up to 30,000 characters of each text; longer texts are cut and the model is told so; the witnesses' names are not sent;
  - **when it runs**: on “Run AI intertextuality analysis”, one request per provider with a key; again after each collation run or loaded from the History while the panel is open and a key is set; not for a comparison opened from a link until the reader collates or starts it; Cancel;
  - **the key and the requests**: the tab's memory, the tab's sessionStorage only if chosen, never lasting storage; the site's relay, which stores neither the key nor the texts; billing by the provider;
  - **reading the result**: an interpretation to be checked against the texts and ICoMa's parallels, the confidence being the model's own estimate; the last analysis goes into the reports, the Excel workbook and the JSON of Export;
  - the tip names Test API, ↻ Fetch list and Output language. Every label quoted is the interface's own in each language.
- **The categories of the AI analysis**: the topic says that the category, like the confidence, is the model's judgement (the eight categories are given to the model with short definitions). The Italian list named a field of the answer, “Possibile Fonte Esterna”, as its eighth category instead of “Altro”; the Chinese list called allusion 讽喻 (allegory, satire) instead of 典故, the word of the panel's subtitle.
- **The AI panel's “?” buttons** were named “Help” only, and grey on the dark header (contrast 1.9–2.3 : 1). They are named by their topics (“Help: AI intertextuality analysis”), announce a dialog, and are drawn in a light grey (contrast 7.5–8.9 : 1). The panel's key fields and model menus are named by their provider for screen readers (the four model menus had no name: an axe-core violation whenever the panel was open).
### Added (tests)
- `e2e/ui_r24_history_names_ai_help.py` (100 checks): History sessions as 3.13.5 saved them (old defaults on both sides, on β only, names and a label of the reader's own): the list, its titles, the six other languages (Japanese), renaming unchanged and changed (the database read back), loading each (name fields, placeholders, the token count, nothing showing “Source Text” / “Target Text”, the stored names untouched); packages of 3.13.5 (both defaults, β named, the defaults on the wrong sides kept); the AI help in the seven languages (title, the button's name, the panel's labels equal to the interface strings and quoted in the help, the figures, OpenRouter, sessionStorage, no wording of the old topic, Esc and the focus back), the categories (eight, Italian “Altro”, Chinese 典故), the “?” contrast, axe-core with the help open at 1440 px and 390 px, the dialog and the History inside the window on the phone.
- `e2e/unit_services.ts`: 131 → 132 checks (labels of the History as shown).

## [3.13.6] - 2026-12-19
Both changes apply the author's answers of 2026-12-15 to two questions left by 3.13.4 and 3.13.5.
### Changed
- **Witnesses without a name of their own are called “Witness α” / “Witness β” in the interface language** (`services/witnessName.ts`, `App.tsx`, `components/ExportCenter.tsx`, `components/HistoryPanel.tsx`). Until now an unnamed witness was named “Source Text” / “Target Text” in English whatever the interface language, and these names, which imply a direction (source and receiver) that does not fit versions or manuscripts, went into the figures, the reports, Excel, TEI and the History.
  - The name fields start empty, with “Witness α” / “Witness β” (`wit.a` / `wit.b`: 証拠文本 α, 证据文本 α, 증거 텍스트 α, Textzeuge α, Testis α, Testimone α) as their placeholder. Wherever a name is shown — the figures, the reader, the token count, the History, the notice of a link, the quick exports — an empty name is shown so, in the interface language, and follows the language when it changes. The reports of the export centre use the report's language (an English interface with a German report: “Textzeuge α”), and so do their file names.
  - A name typed is used as before; cleared, the default comes back. The state, the draft, the History, the link and the package keep an empty name for a witness the reader did not name.
  - **Earlier data**: in a draft or a link, “Source Text” for α and “Target Text” for β are the defaults of ICoMa ≤ 3.13.5, never chosen by the reader, and are read as no name (`ownName`); a name of the reader's own in a draft or a link is kept. Saved sessions and packages keep the names they were saved with. A package records a witness without a name (`settings.json`: `"unnamed": true`, with the default name in the report's language as `name`, so that earlier versions still read a name) and reopens it without one.
  - The witnesses' help topics say how an unnamed witness is called, in the seven languages.
  - **A name clipped in a figure keeps its siglum**: “Witnes… α” instead of “Witnes…” where the key has little room (alignment flow on a phone; `clipWitness` in `components/chartTheme.ts`, used by six figures).
### Added
- **Search normalised as collated** (`services/concordance.ts`, `components/ReaderFind.tsx`): a third way of comparing words in the reader's search, beside the default (case and diacritics ignored) and Exact form. With **≈ Normalised as collated** (`data-testid="find-collated"`, `aria-pressed`; exclusive with Exact form) words are compared as the collation compared them: in NFC, case ignored, and the normalisation profiles of the collation applied to the text and to the query (`findOccurrences(tokens, query, cap, 'collated', norm)`, `collatedForms`). So the forms the collation counted as one word are found together: with Coptic spellings ϯⲛⲟⲩ finds ⲧⲓⲛⲟⲩ, ⲡⲉⲓⲣⲱⲙⲉ finds ⲡⲓⲣⲱⲙⲉ, ⲑ finds ⲧϩ; with Latin u/v · i/j, Iesus finds Jesus and vivit uiuit; with Hebrew/Arabic forms, final and medial letters agree. Without any profile it is the middle way: case ignored, diacritics and strokes counted (ϩⲛ̄ is not ϩⲛ).
  - The profiles are those of the collation shown (recorded with each result, and with each session loaded from the History), not settings changed since; collating again takes the new ones. The semantic method compares no word forms, so for it only case is ignored.
  - The button's tooltip names the profiles (“This collation: Coptic spellings”, or “no normalisation (diacritics and strokes count)”); the hint when nothing is found and the concordance's summary say that the option is on. The choice is remembered in the browser (`icoma-find-form`: `folded` / `collated` / `exact`); `icoma-find-exact` is still written and is read when the new key is absent.
  - The search box's tooltip and the help on the reader describe the option, in the seven interface languages.
- The scope buttons' tooltips no longer name an unnamed witness twice (“Witness α only”, not “Witness α only (Witness α)”).
### Added (tests)
- `e2e/ui_r23_names_collated.py` (47 checks): the empty name fields and their placeholders; the default names in the token count, the figures and the History, none of “Source Text” / “Target Text” shown; the names following the interface language; a name typed and cleared; the draft keeping no name; the export centre (a German report from an English interface: “Textzeuge α”, the file name), the package (`unnamed`, reopened in Japanese without a name, a named β kept); a draft and a link of 3.13.5 with the English defaults (read as no names) and with a name of their own (kept); the search normalised as collated with Coptic spellings (ϯⲛⲟⲩ / ⲧⲓⲛⲟⲩ, ⲉⲓ / ⲓ, the stroke still counted), the tooltip, the hint, the concordance's summary, exclusive with Exact form, the keyboard, the profiles of the result kept when the settings change and replaced by collating again, remembered after a reload, the choice of 3.13.5 read; the help on the reader; the six other interface languages (placeholders, the button, the profile named in its tooltip, the token count); axe-core at 1440 px and 390 px; the phone (nothing outside the window, the keys of the figures keeping α and β).
- `e2e/unit_services.ts`: 114 → 131 checks (the search normalised as collated: Greek with and without the diacritics profile, case, Coptic, Latin, Hebrew, wildcards, the forms equal to the collation's own keys, profiles cached apart; the default names in four languages; names of earlier drafts and links; a name clipped with its siglum; names carried by a link).
- `e2e/ui_r21_witnesses.py`, `e2e/ui_r22_find_options.py` and `e2e/ui_r13_find_index_share.py` expect the new defaults (empty fields, “Witness α”) and the new button in the order of Tab.

## [3.13.5] - 2026-12-15
### Added
- **Exact form in the reader's search** (`services/concordance.ts`, `components/ReaderFind.tsx`). The search compares words without regard to case and diacritics, which is right for most look-ups but hides the very distinctions a philologist may be after: an accentuation (θεός / θεὸς), a breathing, a supralinear stroke (ϩⲛ̄ / ϩⲛ), a capital (Deus / deus), Hebrew or Arabic vowel points.
  - A switch **Exact form** in the bar under the search box (`data-testid="find-exact"`, `aria-pressed`) makes case and diacritics count. Forms are compared in Unicode NFC, so a query typed with a combining accent finds the precomposed letter of the text; `*`, phrases and texts tokenised by character work as before (`findOccurrences(tokens, query, cap, exact)`, `exactForms`).
  - The choice is remembered in the browser (`icoma-find-exact`, a new key); the concordance's summary says “· Exact form” when it was used; when nothing is found with the switch on, the hint says so (“Exact form is on: case and diacritics must agree”).
- **Search one witness**: **Search in α + β / α / β** (`data-testid="find-scope"`, a named group of three pressed buttons; each one's tooltip names the witness). With α or β alone, the counts, the marks in the text and on the strip, Enter and Shift+Enter, and the concordance (and its CSV) cover that witness only, and the summary says “· α only”; a reference such as 1:3 is looked for in that witness too. When the witness searched has no occurrence, the bar says how many the other has (“None in β” and a button “1 in α — search both”, `find-in-other`). The scope lasts for the visit and is kept from one query to the next.
- The help on the parallel reader and the search box's tooltip describe both options, in the seven interface languages; all new labels are in the seven languages.
### Fixed
- **The place of a match where only one witness has references** (`placeOfMatch` in `services/refs.ts`, used by the match cards and the reader's bar): with α cited by verse labels and β without lines, a card read “1:3 ↔ 31”, the bare number being β's word number, which looked like a reference. It reads “1:3 ↔ β 31” (and “l. 3 ↔ β 31”, “α 13 ↔ 2:4” the other way round).
### Changed
- The key reminder of the search bar (“Enter: next · Shift+Enter: previous …”) stands after the options and only on very wide screens; it remains in the search box's tooltip and in the help.
### Added (tests)
- `e2e/ui_r22_find_options.py` (65 checks): the options shown with the first query, folded and exact counts (Latin case, Greek accents, a decomposed query, Coptic in the unit checks), the choice remembered and kept after another collation, the hint with the switch on, the concordance's summary; α only (counts, marks per column, Enter staying in α, rows and summary of the concordance, kept for the next query), β only with no occurrence (the count of α and the button that searches both), a reference in one witness, the keyboard (Space and Enter on the options); the cards and the reader's bar with β cited by word numbers; the reader's help; the six other interface languages (labels, the group's name, “none in β”, the other witness's count, the summary); axe-core (1440 px and 390 px), nothing outside the window on the phone.
- `e2e/unit_services.ts`: 105 → 114 checks (the exact search: case, phrases, wildcards, Greek accents, a decomposed query, Coptic strokes, Chinese; the folded search unchanged; the place of a match with labels, lines or nothing on either side).

## [3.13.4] - 2026-12-14
### Changed
- **The witnesses are called α and β everywhere** (decided by the author on 2026-12-13: one pair of sigla for the screen and the help, since S and T imply a direction that does not fit the comparison of versions or manuscripts). Until now S and T, or Source and Target, stood beside α and β:
  - the marks of the two text boxes and of the tour's first two steps (“Enter witness α / β” instead of “Enter the Source / Target Text”; `App.tsx`, `components/OnboardingGuide.tsx`);
  - the placeholders of the boxes (“Type or paste the text of witness α…”, `in.ph.a` / `in.ph.b`, replacing “Insert primary text (Source)…”), and the boxes and the name fields are named for screen readers (“Witness α”, “Name of witness α”; `wit.*`, `in.name.*`);
  - the token count under the figures: “α 1,204” and “β 987”, with thousands separators of the interface language and the witness's name on pointing (`tok.title`), instead of “S: 1204” and “T: 987” (`data-testid` `tokens-a` / `tokens-b`);
  - the match cards and the reader's bar, for witnesses without verse labels: “α 13 ↔ β 31”, counted from 1 like every other place in the interface and like the card's own tooltip, instead of “S:12 ↔ T:30” counted from 0 (`components/MatchGalleryList.tsx`, `components/ParallelViewer.tsx`, `data-testid="reader-place"`);
  - the progress of the semantic method (“Embedding α: 40 %”) and the two columns of a match in the AI analysis (“Witness α / β” in the interface language instead of “Source Text / Target Text” in English; `components/AIAnalysisPanel.tsx`).
  - The names of the witnesses (“Source Text” and “Target Text” until changed), stored data, packages, links and the exports (columns `alpha` / `beta`) are unchanged.
- **The help topics written before SIA, rewritten** in the seven interface languages (`services/helpContent.ts`), each statement checked against the code:
  - *Witness α* and *Witness β* (were “Source Text (Primary)” / “Target Text (Comparandum)”, and in Japanese, Chinese, Korean, German, Latin and Italian “证人Source Text”, “Zeuge S” and the like): where each witness appears (the reader, the heatmap, the synopsis and its apparatus, keyed to α), that α and β say nothing about dependence; how a text is entered: the formats read, the encodings recognised (UTF-8, UTF-16, Shift_JIS, Windows-1252), that PDF is not read, two files dropped together, the package; TEI's normalised and diplomatic readings; verse labels (60 % of the non-empty lines; cited, not collated); the draft (up to two million characters); the examples; Swap.
  - *Alignments*: counted once per collation, not changed by the filter; for SIA, pieces of a parallel (cut at four or more words one witness lacks, or ten steps without correspondence), no two sharing words in both witnesses, a passage of α recurring at two places of β counted twice; for the window methods, overlapping windows (a quotation of 20 words up to 17 times with N = 4). The old text spoke of n-gram windows only.
  - *Total token count*: what a word is (letters, combining marks, digits; one character per word in texts mostly in Chinese characters), labels not counted, normalisation not changing the count; Reuse Coverage computed over both witnesses (the semantic method: α only). The old text said “words or characters, depending on the algorithm”: every method counts words.
  - *Position correspondence (heatmap)* and its two axes: cells at their places in α (across) and β (down, from the top), sized by their extent, coloured teal by similarity (the old text: “warmer tones”), the 1:1 diagonal, the margins, zoom; both axes stretched to the plot (the old text claimed that the aspect ratio reflects the lengths); what a cell below or above the diagonal means.
  - *Witness dispersion*: two bars with strips and the share each witness has covered. The old text described a scatter plot with α and β as axes.
### Fixed
- **Witness dispersion drew β with α's lengths** (`components/DispersionPlot.tsx`): the strips of β, the selected strip and β's “% covered” took each parallel's length in α (`length`) instead of its length in β (`targetLength`). For SIA, whose parallels may be longer or shorter in β, β's share was wrong — 64.3 % instead of 78.6 % in the test pair of `e2e/ui_r21_witnesses.py` — and did not agree with Reuse Coverage. Both witnesses now use their own lengths, and the two shares add up to Reuse Coverage.
- **The heatmap's help in Italian**: the topics of the heatmap and its two axes were missing in Italian, so their three “?” opened nothing. They are written now, and `getHelpContent` falls back to English for any topic missing in a language (the AI analysis topic in Italian is still the English one).
- **The two “?” of the heatmap's axes** were both named “Help”; they are named by their topics (“Help: Horizontal axis: position in α”), with `aria-haspopup` and `data-testid` like the other “?” buttons (`components/Heatmap.tsx`).
- Latin: the figure *Learned correspondences* read “Correspondentiae didicitae”; it reads “Correspondentiae ex textibus cognitae”, as the title of its help.
### Added
- **Tests.** `e2e/ui_r21_witnesses.py` (65 checks): the input panel (marks, names of the fields, placeholders, the boxes named), the topics of α and β (titles, the formats and the labels quoted as the interface shows them, no old wording), the tour; after a collation, the token count (“α 61”, “β 56”, with the names on pointing), no “S:” or “T:” left, the cards and the reader's bar (α and β, counted from 1, the same places), the six rewritten topics of the results and the figures; the dispersion's two shares against Reuse Coverage (β covering more words than α where β adds words inside the parallels; this check fails with the dispersion plot of 3.13.3); the six other interface languages (fields, placeholders, topics of α and β, the token count, the four topics of the figures — in Italian these opened nothing before —, the label of the coverage); axe-core with the help open; the phone (390 px: the dialog inside the window, no horizontal scroll, axe-core on the help and on the results). `e2e/ui_r13_find_index_share.py` reads the token count from the new pills.

## [3.13.3] - 2026-12-13
### Fixed
- **The “?” beside SIA's figures opened the wrong topic** (`App.tsx`, `StatItem`): the tiles **Significance level** and **Learned correspondences** both opened the topic on *Alignments*, which counts n-gram windows (“if a specific phrase is reused 10 times … it counts as 10 alignments”) and says nothing of E-values or learned pairs. SIA is the default method, so a first-time user who asked what “E ≤ 0.01” means was given the wrong explanation.
- **The help dialog was not a dialog for assistive technology** (`HelpDialog` in `App.tsx`, replacing the inline modal): no role, no name, a close button without a name, focus left on the page behind, and Esc did nothing (the global key handler returns early while help is open). It is now `role="dialog"`, `aria-modal`, named by its heading; the focus moves into it and returns to the “?” that opened it; Esc closes it (in the capture phase, so a selected parallel stays selected); Tab and Shift+Tab stay inside it; the scrolling body takes the focus, so a long topic can be read with the keyboard; the close button is named (“Close the help”, `help.close`).
### Added
- **Three help topics in the seven interface languages** (`services/helpContent.ts`, `guideTopics`, merged into `getHelpContent`):
  - **Significance level (E-value)** (`significance`): the score in bits (rarity of shared words, similarity of spellings, differences and gaps against), the three searches against β shuffled, the definition of E (alignments at least as strong expected by chance in a comparison of this size), the default E ≤ 0.01, what 10⁻³ / 10⁻⁶ and 0.1 / 1 change, why short phrases of common words are rarely significant, the second pass and its mark, similarity against significance. Opened from the tile and from a new “?” beside the level under Advanced settings.
  - **Learned correspondences** (`learned`): how pairs are learned (word pairs in alignments with E ≤ 10⁻³, set opposite each other at least three times and in at least a quarter of either word's aligned occurrences; search and calibration repeated), where the list is (the SIA note, at most 60 pairs; the Excel workbook; the JSON), the example of Sahidic and Bohairic Mark, how to collate without learning, and that the pairs are evidence for this comparison, not a lexicon. Opened from the tile.
  - **Parallel text reader** (`reader`): the shades (95 % and above, 80–94 %, below 80 %) and the filter, selecting a parallel (Copy, Inspect diff, ← →, Esc, Y / U / N), the cross-links and the strip beside each column (bands, selection, ticks of a search), the search (whole words, case and diacritics ignored, phrases, `*`, a reference such as 1:3; Enter, Shift+Enter, Esc) and the concordance (context, places, CSV), Sync scroll, Focus matches, verse numbers, and the keys. Opened from a new “?” beside the reader's title (`ParallelViewer`, prop `help`).
  - All statements were checked against the code (`services/sia.ts`, `learnCorrespondences`, `SIA_LEVELS`; `components/ParallelViewer.tsx`; `components/ReaderFind.tsx`; `services/concordance.ts`; the key handler in `App.tsx`) and `docs/SIA.md`; the labels quoted are those of the interface in each language.
- **Every “?” is named by its topic** (“Help: Parallel text reader”, `help.of`) instead of “Help”, has `aria-haspopup="dialog"` and a `data-testid` (`help-<topic>`).
- **Tests.** `e2e/ui_r20_help.py` (29 checks): the significance topic from the tile (not the one on alignments) and from the level under Advanced settings, the learned topic after collating the complete Coptic Psalter, the reader topic; the dialog's role, name and focus, Tab kept inside, Esc closing it and giving the focus back, a selected parallel kept, the close button, a click outside, page keys inert while it is open; the buttons named by their topics; the earlier topics (mean similarity, algorithms) unchanged; axe-core with the dialog open; the six other interface languages (titles, close button, button names, the concordance named as in the interface); the phone (390 px: the dialog inside the window, no horizontal scroll, axe-core).

## [3.13.2] - 2026-12-12
### Fixed
- **A failed collation was reported with the browser's alert box** (`App.tsx`, `performAnalysis`): a blocking dialog with the engine's message in English (“Collation failed: Array buffer allocation failed”), with nothing on what to do.
  - Now a notice above the texts (`role="alert"`, `data-testid="run-error"`), in the interface language, says what happened and what helps, by the kind of failure (`classifyRunError` in `services/collationClient.ts`):
    - **memory** (“Array buffer allocation failed”, “Invalid array length”, “out of memory”, a stack overflow): collate a smaller part at a time, close other tabs, or choose the preset “Very long texts, quick look”;
    - **load** (the worker's script did not load: “Collation worker failed”, a dynamically imported module): reload the page — a button does it, and the texts come back from the draft;
    - **network** (a download, e.g. the model of the semantic method): check the connection;
    - anything else: try again, and report it with the details.
  - **Try again** runs the collation once more; the engine's message is under **Details**; the notice closes with × and is cleared when a run starts. It stands at the top of the page, above the folded input when results are shown, and is scrolled into view; the results of the last successful run stay.
- **A quick export that failed** (CSV, Excel, TEI under the match table) was reported with an alert box; it is a notice now (`xc.failed`).
- No `alert()`, `confirm()` or `prompt()` is left in the interface.
### Added
- **Verdicts that cannot be stored are said once.** `saveReviews` (`services/review.ts`) returns whether the browser kept the review; when it did not (storage full or blocked) and there are verdicts or notes, a notice says that they last only until the page is closed, with a button to the export centre (a package keeps the review). Once a visit.
- **Tests.** `e2e/ui_r19_failures.py` (25 checks): a collation that runs out of memory (the notice, its advice and details, no reload button, the texts kept, axe-core, Try again collates and clears it), a worker whose script does not load (the notice, the earlier results kept, Reload brings the texts back), closing the notice, the notice in view above the folded input, the six other interface languages, the phone (390 px, axe-core), verdicts that cannot be stored (said once, with the way to the export), a quick export that fails, no alert box anywhere. `e2e/unit_services.ts`: 104 → 105 checks (the kinds of failure from the messages of Chrome, Firefox and Safari).

## [3.13.1] - 2026-12-12
### Fixed
- **The History grew without bound and read everything it held whenever it was opened** (`services/historyDB.ts`, `components/HistoryPanel.tsx`).
  - Every collation is saved to the History (IndexedDB) with its texts and its result, and every result was kept for good: with the engine's own output, one comparison of two complete texts takes 3.5 to 5.5 MB (Greek Gospels, John, Coptic Psalter; structured-clone size), so a few weeks of work with long texts reach hundreds of megabytes.
  - Opening the History read every session, texts and results, into the page at once, and the panel kept them in memory for the rest of the visit, also when closed.
  - Measured with thirty stored sessions whose results have the size of the Coptic Psalter's (46,500 tokens each), Chromium on the test machine, one run each: 3.13.0 took 2.3 s to open the list, and the page held 249 MB while it was open and 246 MB after it was closed; 3.13.1 takes 0.7 s, holds 61 MB while reading and 11 MB after closing.
### Changed
- **The newest results are kept, older sessions are collated again when loaded.**
  - Walking from the newest session to the oldest, results are kept up to 200,000 tokens of both witnesses together (`RESULT_BUDGET`: four to six comparisons of the complete examples, or hundreds of short ones); older sessions give up their results and keep their texts, names, settings, AI analysis, review and a summary (matches, mean similarity, tokens).
  - Loading such a session collates its texts again, as very long witnesses (more than 120,000 tokens) already were.
  - Sessions kept with **Save** (marked `kept` from now on) and sessions that carry a review keep their results and are not counted.
  - The walk runs once the page is idle after it opens and after every save; it stops where an earlier walk left off.
- **The list reads what it shows.** Sessions are read sixteen at a time and reduced to their entries at once (`listSessions`); a session is read whole only when it is loaded (`getSession`), and renaming changes the record in the database without reading it into the page (`renameSession`). The list is emptied when the panel closes.
- Each entry marks sessions kept with Save (“saved”), sessions with a review (“2 reviewed”) and sessions that will be collated again; a note under the list says how results are kept.
- **The History in the seven interface languages**, with α and β for the witnesses (before: English only, S and T), dates in the interface language, and as a dialog (`role="dialog"`, `aria-modal`, named by its heading; Esc closes it and the focus returns to where it was; the buttons that show icons only are named).
### Added
- **When the browser cannot store data** (a private window, storage blocked for the site), the History says so (`role="alert"`) instead of “No sessions yet”, and **Save** says that the session could not be kept and how to keep it (Export → Everything in one file). A failed rename, deletion or clearing is reported in the panel.
- **When the storage is full**, saving gives up the results of the other sessions (but those kept with Save or reviewed) and tries again, and if need be saves the session without its own result (`saveSessionBounded`).
- **Tests.** `e2e/ui_r18_history.py` (39 checks): a history written by 3.13.0 (twelve sessions, results of 46,500 tokens) given up beyond the budget when the page is idle, newest first, with texts, settings and a summary kept; sessions kept with Save and reviewed sessions untouched; the list (entries, marks, counts from the summary, note), the dialog, axe-core, Esc and the focus, the memory given back after closing; rename and delete kept; a session without its result collated again when loaded, a stored one shown without collating; Save on top and marked; the six other interface languages; the phone (390 px); storage that cannot be used (the list and Save say so, the collation works); a full storage (the session saved, the other results given up).
### Notes
- Records written by earlier versions are read as they are; nothing is added to the database's structure (`icoma-history`, version 1), so a tab still open with an earlier version keeps working with it.

## [3.13.0] - 2026-12-12
### Changed
- **SIA is faster on one core, with identical results** (`services/sia.ts`). What is aligned, scored and reported is unchanged; the work behind it is less.
  - The alignment keeps, for every cell, one number for the place where the best alignment into it began instead of two (a key within the aligned block), keeps no traceback where none is read (the shuffled comparisons), and tries merge moves (words divided differently) only where a 16-bit letter mask says that the first letters can agree. The best alignment per beginning is kept in typed arrays, not in a `Map` of objects.
  - Neighbours (similar words) are looked up in an open-addressing table behind a 128-bit filter per class, instead of reading the class's list.
  - The ungapped pieces are kept in growing typed arrays; the chaining looks back only at the pieces on nearby diagonals, found by bisection within each group of pieces that begin at the same word.
  - The table of similar words is built from letter trigrams as numbers, with a typed counter, instead of strings, sets and maps; it takes half the time (0.48 → 0.24 s for the Psalter).
  - The shuffled texts of the null model are prepared once for both passes (before, again in the second).
  - Median of three runs on one core (Node 22, this release's test machine), 3.12.0 → 3.13.0: Bohairic Gospels 3.7 → 2.9 s, Greek Gospels 3.3 → 2.4 s, John (Tyndale and King James) 5.5 → 3.8 s, Coptic Psalter 6.7 → 5.1 s; made-up pairs of 23,500 and 111,000 words a witness 2.2 → 1.5 s and 11.2 → 6.7 s (`bench/sia/results/speed_3.13.0.jsonl`).
### Added
- **SIA on several cores.** From about 30,000 characters (both texts) and with four or more processor cores, a comparison is shared among helper workers — up to six, one fewer than the cores. The worker that runs the comparison prepares the texts once and sends each helper the result (the words as classes, their similar words, the joined words), then hands out searches as helpers become free: the null replicates that calibrate the E-values run beside the search itself, and the search of α against β is planned once (seeds, clusters) and aligned in parts, three per helper. The parts are put back together in the order of the search, up to where the search would have stopped; each null replicate draws the same shuffle as in one worker (the random streams are replayed). A job that a helper cannot do is done by the coordinating worker. Matches, scores, E-values, paths, word alignments and the engine statistics are the same as in one worker.
  - The progress bar shows the number of helpers while they work ("Aligning and calibrating", in seven languages), and the SIA summary says that the comparison was shared and that the result is the same.
  - How much this saves depends on the computer. From the time every job takes on its own, shared out among helpers each on a core of its own, the estimate for four helpers is: Bohairic Gospels 0.8 s, Greek Gospels 0.8 s, John 1.3 s, Coptic Psalter 1.7 s (one worker in the same run: 2.0, 2.2, 3.9, 4.8 s); for six helpers 0.7, 0.7, 1.1 and 1.4 s. The estimate leaves out what cores share (memory bandwidth); the test machine of this release has two cores, too few to measure it (`bench/sia/results/parallel_3.13.0.jsonl`).
- **`bench/sia/parallel.cjs`** checks the shared comparison against one worker (simulated helpers: context and jobs cloned as a message would carry them, replies in a random order, helpers that refuse jobs) on the examples, the complete texts and the local pairs, with SIA's defaults and four variants — 70 of 70 identical — and with `--estimate` gives the estimate above.
- **Tests.** `e2e/ui_r17_parallel_sia.py` (11 checks): with two cores one worker, with four cores three helpers and with sixteen six (workers started, progress bar, summary); the same summary and the same exported passages (CSV) in all three; a short example in one worker; cancelling while helpers work, then a complete run; the Greek Gospels the same in one worker as with helpers; no errors. `e2e/unit_services.ts`: 100 → 104 checks (the shared comparison against one worker, helpers that refuse every job, the context sent as data, the neighbour lookup).
### Changed (interface)
- The button that stops a collation is set in dark ink instead of grey, and the count of parallel workers in the progress bar is no longer faded.
### Notes
- The benchmark of `docs/SIA.md` gives the same results with 3.13.0 as with 3.11.1 on all ten sets, in every figure but the time (`bench/sia/results/sia_3.13.0.jsonl`).
- A cache of merge-move similarities was tried and left out: seven to nine in ten of them repeat one computed before, but looking them up was not faster than computing them.

## [3.12.0] - 2026-12-12
### Added
- **Complete texts as examples** (`public/examples/*.json`, `services/longExamples.ts`). Four pairs of real texts, in which one reuses or renders the other:
  - **Coptic Psalter**, Sahidic (CoptOT, Coptic SCRIPTORIUM `sahidic.ot`, the edition's own spelling) and Bohairic (Marcion, `bohairic.ot`): all 151 psalms, 22,101 + 25,553 words, CC BY-SA 4.0. The editions number verses differently (heading = verse 1 or 0), which the index locorum shows.
  - **Coptic Gospels**, Mark and Matthew in Bohairic (Marcion, `bohairic.nt`): 9,630 + 15,692 words, CC BY-SA 4.0.
  - **Greek Gospels**, Mark and Matthew in Nestle 1904 (biblicalhumanities.org): 11,277 + 18,299 words, CC0 / public domain.
  - **English Bibles**, John in Tyndale's spelling and in the King James Version (Pure Cambridge Edition), both CrossWire modules via scrollmapper/bible_databases: 19,100 + 19,165 words, public domain.
  - Every line opens with its verse reference, so matches are cited by verse and the index locorum lists them verse by verse.
  - With SIA they show significance at scale: for example 1,301 alignments and 60 learned dialect correspondences in the Psalter (ⲡϫⲟⲉⲓⲥ ~ ⲡϭⲟⲓⲥ, ⲛⲑⲉ ~ ⲙⲫⲣⲏϯ), 60 learned spellings in the English pair (worlde ~ world). Figures and sources in `docs/examples.md`.
- **The Example menu** shows the complete texts first, beside the short examples (in two columns on wide screens, one above the other on phones), each with its size, licence and a line on what it shows. A complete text is fetched only when chosen (about 70 to 220 KB as transferred, compressed); the menu shows that it is loading, and a failed fetch can be tried again from the notice. The command palette lists the complete texts too.
- **Sources and licence above the text boxes** while a complete text is in them (in either order), with a link to `docs/examples.md`. Editing the text removes the note.
- **Links to a comparison of a complete text name the example** (`e` in the link) instead of carrying the text: the link stays short (under 2,000 characters with a review), and the example is fetched when the link is opened.
- `scripts/examples/build_long_examples.py` rebuilds the files from the sources (commands in `docs/examples.md`); the texts are taken as they are, in Unicode NFC.
- **Tests.** `e2e/ui_r16_long_examples.py` (31 checks): the menu (two columns, sizes, licences, axe-core), fetching each example (texts, names, references, sources, licence link), collating the Psalter (alignments, learned dialect pairs, references, index locorum) and the Bohairic Gospels (second pass), the short link and opening it elsewhere, editing, a failed fetch and trying again, the command palette, the six other interface languages, the phone layout. `e2e/unit_services.ts`: 95 → 100 checks (each file against the menu's figures: names, words, lines, references, licence; links that name an example).
### Changed
- The short examples stay as they were, below the complete texts. The test helper `pick_example` looks for a label among the short examples first, then among the complete texts.
- Text in the Example menu is set in dark ink instead of grey.
### Notes
- The benchmark of `docs/SIA.md`, which the run of 3.11.1 could not reach, gives the same results with 3.11.1's engine as with 3.11.0's on all ten sets (`bench/sia/results/sia_3.11.1.jsonl`).
- The Sahidic New Testament of Coptic SCRIPTORIUM (Wells' Sahidica) is licensed for academic use only and is not used for the examples.
- The example files keep the licences of their sources; they are not covered by ICoMa's CC BY 4.0 (README, `docs/examples.md`).

## [3.11.1] - 2026-12-11
### Changed
- **SIA is about a third faster, with identical results** (`services/sia.ts`). Only the bookkeeping of the search changed; what is aligned, scored and reported is not.
  - The diagonals already covered by an ungapped extension are kept in an array instead of a `Map`.
  - Pieces are ordered for chaining by one typed-array sort of packed keys (start, diagonal, index; `orderByStartDiagonal`), with the comparator kept for keys beyond 2⁵³; the look-back of the chaining reads the pieces in that order from contiguous arrays.
  - Only chain ends that reach the trigger (18 bits) are sorted; the others never start a chain.
  - The orthographic kernel no longer keeps a memo of word pairs: its keys lay beyond the small-integer range, and the lookup cost more than the bit-parallel edit distance it saved.
  - Each class has a 32-bit filter of its neighbours, so that most word pairs met while extending a seed are known to be unrelated without reading the list.
  - Merge moves read the lengths and first letters of joined words from arrays.
  - Median of three runs on one core (Node 22), before → after: made-up test pairs of about 3,600 words a witness 0.72 → 0.55 s, 23,500 words 3.75 → 2.43 s, 111,000 words 16.9 → 11.3 s; an English pair of 29,000 × 27,000 words (Python docstrings, with quotations) 14.2 → 9.8 s.
  - Identical output — matches, scores, E-values, paths, second-pass marks and the engine statistics — on the ten examples of the app (default, without the second pass, without learning), the four local pairs and the English pair: 43 of 43 runs.
  - The benchmark of `docs/SIA.md` (Coptic SCRIPTORIUM) was not run again: the corpora were not available in this run (its GitHub access is limited to this repository). The change is meant to leave every result as it was, and did so on every pair compared.
### Added
- **`bench/sia/gen_local.py`**: four pairs in a made-up language (about 1,000 to 111,000 words a witness, quotations planted and changed) that need no corpus, and **`bench/sia/compare.cjs`**, which runs two builds of the engine on the examples and these pairs and reports whether their results are identical and how long each took. `results/speed_3.11.1.jsonl` holds the times above.
- **Tests.** `e2e/ui_r15_findings_phone.py` (20 checks): the transpositions and recurring phrases on a phone and on a wide screen, the labels of the cells, the selected row, the keyboard, the summary tiles, the seven interface languages (German and Italian at 112 %), axe-core. `e2e/unit_services.ts`: 93 → 95 checks (the order of pieces for chaining against the comparator sort, packed and unpacked).
### Fixed
- **Findings on phones.**
  - The lists of transpositions and of recurring formulae had fixed columns for a laptop screen (about 440 px); on a phone the drift and the similarity lay outside the window, cut off by the list's frame.
  - Below 640 px each row is now a card: the places in α and β and the similarity on one line, the drift and the wording beneath (recurring formulae: the phrase, then its length, occurrences and places). The cells name their values there, since the header row is hidden.
  - The summary tiles wrapped nothing and cut their labels off ("TRANSPOSED PAS…", Latin "LOCUS PARALLELUS LONG…"); labels and notes now wrap.
- **Screen readers.** In these two lists every value is read with the name of its column, and the selected row is announced as pressed (`aria-pressed`), as the parallels of the index locorum already were.
- **Contrast.** In the match table the number of the selected row was slate-500 on the red of the selection, 4.4 : 1; it is slate-600 now (7.0 : 1; WCAG AA asks for 4.5). The same applies to the places of a selected recurring formula.

## [3.11.0] - 2026-12-11
### Changed
- **SIA: a match ends where the parallel ends** (`services/sia.ts`: `pieces`; parameters `bridge`, `trim`, `trimLen`).
  - An alignment is now also cut where ten or more steps in a row match nothing. Until now only a stretch that one witness has alone (four words or more) cut it, so two parallels with unrelated text of similar length between them in both witnesses were reported as one match that included that text.
  - At a cut, the edge of a piece is taken back over the words that match nothing, to the lowest point its running score reaches before 6 bits have been matched. This applies to an edge of four steps or more, or where α begins a new sentence or verse; a word or two beside a gap stay, because in a version or a dialect copy they usually belong to the parallel.
  - Measured on a new test set, a commentary that quotes every third verse of Sahidic Mark between sentences of Shenoute and Besa (217 quotations): 93.1 % of the reported words belong to a quotation (3.10: 73.9 %), and 99.8 % of the quoted words are found (3.10: 99.2 %).
  - In the example "Latin (Gospel & Commentary, cited by verse)" the quotation of John 1:3 is now the match "Omnia per ipsum facta sunt et sine ipso factum est nihil" on both sides (similarity 100 %). Before, the match began a verse earlier: "Hoc erat in principio apud Deum" was set against the commentator's "sed erat. Deinde de creatione subiungit" (similarity 68 %).
- **SIA: no two matches overlap, and nothing is lost where search regions meet** (`Tidy`).
  - Candidate regions overlap and long chains are aligned in chunks, so the same words could be reached twice with different limits. A piece was dropped whole when half of it was covered and kept whole otherwise.
  - Now the pieces are taken in the order of their alignments' scores, and a piece that shares words on both sides with one already kept gives up the shared steps and keeps the rest.
  - Sahidic against Bohairic Mark: 30 pairs of matches overlapped on both sides, now none; Mark 1:1, which fell at the border of two regions, is found.
  - Verse correspondences found (recall / precision / F1): 1 Corinthians 0.918 / 0.984 / 0.950 → 0.937 / 0.985 / 0.960; Mark 0.841 / 0.970 / 0.901 → 0.845 / 0.971 / 0.903. The seven synthetic test sets are unchanged (mean of the nine sets 0.975 → 0.977).
  - The cleaner limits cost something on Mark under the verse gold: without trimming and the bridge cut its F1 would be 0.911. That gold counts every word of a match that reaches the right verse, including the words it merely carries along (`docs/SIA.md`, section 7).
- **Index locorum and word links follow the alignment.** For SIA matches the place of a verse in the other witness, and the words joined in the reader, are read from the aligned path. They were estimated along the diagonal of the match, which is off wherever one witness has words the other lacks.
- **Reports**: the method section describes how alignments are cut and, when it ran, the second pass; the settings table says whether the second pass was on. TEI: `second-pass=` in the description of the collation.
### Added
- **The aligned path of every SIA match** (`Match.ops`, `services/alignPath.ts`). One character per step: the same word, a similar word (spelling, or a learned correspondence), different words set opposite each other, a word that one witness has alone, two or three words of one witness against one of the other.
  - **Word by word in the match details** (`components/AlignedPath.tsx`): the words of α above those of β with the sign of their relation, counts of each kind, a legend; right-to-left witnesses run from the right. The other algorithms record no path, and the view is then absent.
  - **Export → CSV · word alignment** (`…-word-alignment.csv`; `data/word-alignment.csv` in the research package): match, step, relation, token numbers and words of α and β, and the references when the witnesses carry them.
  - JSON: `matches[].path`, with the meaning of the characters under `path`.
- **Second pass between neighbouring parallels** (`runSia`: `gapRegions`, `fitAnchoredNull`; parameters `anchored`, `anchoredSide`).
  - The gaps between matches that follow each other in both witnesses (2 to 120 words on both sides) are aligned in full, without seeds.
  - The significance is that of this search: the same stretches of α are aligned with words drawn at random from β, and the E-value counts chance alignments in these gaps only.
  - Such matches are marked "second pass" in the match details, `pass` = 2 in the CSV and Excel match tables (the column appears when there is such a match) and in the JSON. The summary under the statistics and the summary of the reports count the two passes apart and say how many the second added, in how many gaps and above which score (`stats.engine.sia.anchored`).
  - On by default; "Search between neighbouring parallels" in Advanced settings turns it off (`anchored` in the settings, kept in the browser, in packages and in links).
  - Its effect at the default level is small: three more matches in the two real pairs of the benchmark (two in Mark, one in 1 Corinthians), all in the right verse. At E ≤ 1 it adds 19 in Mark, all in the right verse, and 3 in 1 Corinthians, of which one lies in the next verse.
- **Benchmark** (`bench/sia/`): the commentary set (`gen_commentary.py`), token-level measures, results and ablations of 3.11 (`results/sia_3.11.jsonl`) with 3.10 for reference; `docs/SIA.md` has a new section 5 on pieces, the aligned path and the second pass, an updated table and the ablations.
- **Tests.**
  - `e2e/ui_r14_aligned_path.py` (41 checks): the aligned view, the word-alignment table and its agreement with the match table, the package and the JSON, the second pass and its option, no overlap, right-to-left witnesses, the seven interface languages, accessibility and the phone layout.
  - `e2e/unit_services.ts`: 75 → 93 checks. New: reading the path; what every SIA result must satisfy (a path that fits the match, ends that correspond, no overlap, no stretch of ten steps without a correspondence); the cut between parallels; the second pass on and off; index places from the path.
### Fixed
- **Match details**: the score beside the E-value was printed at 80 % opacity on the blue chip, a contrast of 4.4 : 1; it is 5.1 : 1 now (WCAG AA asks for 4.5).
- **Match details on phones** (found with a scan of the dialog in the seven interface languages at four sizes).
  - German, interface size 112 %: the three review buttons were wider than the dialog, and "Verworfen" was cut off at its edge.
  - Italian, interface size 112 %: "Precedente" and "Successivo" pushed the close button out of the dialog.
  - On narrow screens the step buttons now show their arrows only (the labels remain as tooltips and accessible names), the dialog and the review buttons have smaller side paddings, and the footer wraps.
- **Advanced settings**: the selector of the significance level was squeezed to a few characters beside the options when the card was narrow; the options now move below it.
### Notes
- Run time is unchanged within the variation between runs: about 3 s for the benchmark pairs and 12 s for two witnesses of 100,000 words.
- The numbers of matches of a pair collated with 3.10 change slightly with 3.11 (limits move, overlapping matches are merged, a few are added). Reviews are keyed by token positions; a verdict stays with a match that is found again with the same limits.

## [3.10.0] - 2026-12-11
### Added
- **Find in the texts** (`services/concordance.ts`, `components/ReaderFind.tsx`). A search box above the parallel reader looks for a word or a phrase in both witnesses.
  - Whole words are matched, without regard to case and diacritics (accents, breathings, supralinear strokes, vowel points).
  - Several words are looked for as a phrase. `*` stands for any letters (`princip*`, `*ϣⲁϫⲉ`) and, alone, for any one word (`in * erat`).
  - Texts written without spaces (Chinese, Japanese) are searched character by character, as they are tokenised.
  - The occurrences are marked in the text and ticked on the minimap. Enter and Shift+Enter (or the buttons) move through them; `F` puts the cursor in the box; Esc clears it.
  - The reader draws a long text block by block, so the browser's own search misses words that have not been scrolled to. This search works on the tokens and brings the block into view.
  - The marks are classes set on the word elements, as the hover cross-links are, so typing a query does not re-render the text.
- **Concordance.** The occurrences as a keyword-in-context list, with the witness and the reference of each.
  - A row jumps to its place in the reader.
  - A dot marks the occurrences that lie inside a parallel passage, with its similarity; clicking it selects that passage.
  - The list can be saved as CSV (witness, name, reference, token, left context, keyword, right context, similarity of the parallel).
  - For right-to-left scripts the context before the keyword stands to its right.
- **Index locorum** (`services/locorum.ts`; Findings, now the first view there). Every parallel passage by its place in one witness, with the corresponding places in the other and their similarity.
  - Places are the witness's own references: the line, or the label that opens it ("1:3", "§ 5"). Witnesses without line breaks fall back to token numbers, and a note says how to get references.
  - The index can be arranged by α or by β. Passages at one reference are gathered into one entry; the same label on another line (verse numbers that restart) is kept apart (`RefIndex.anchor`).
  - **Verse by verse.** Where the key witness cites by labels, a passage that runs through several verses is entered under each of them, with the place in the other witness that corresponds to that verse — an index locorum goes place by place, and window algorithms chain a whole chapter into one passage.
    - Every match of the passage proposes a place for each of its words; within a verse each word takes the proposal closest to the offset most proposals agree on, so a phrase that recurs in the next verse ("in principio") does not pull the parallel over there.
    - A verse is entered when a match lies mostly within it or covers at least half of it; the last words of a window that reaches into the next verse make no entry.
    - Witnesses cited by plain lines keep one entry per passage.
  - A click selects the parallel; verdicts are shown beside it. The table can be copied (tab-separated: it pastes into Word or a spreadsheet as a table) or saved as CSV.
  - Exports: a section "Index locorum" in every report (PDF, Word, HTML, LaTeX, Markdown; the first 150 places), two sheets in the Excel workbook (by α and by β), `data/index-locorum.csv` and `data/index-locorum-by-beta.csv` in the research package, and "CSV · index locorum" in the export centre.
- **A link to a comparison** (`services/shareLink.ts`; Export → Link, or the command palette).
  - The link carries both witnesses, their names, the settings and the review, deflated into the fragment of the address (`#c=…`). Browsers do not send the fragment to a server, so nothing is uploaded.
  - Opening it restores everything and repeats the collation; the fragment is then removed from the address, and the texts are kept as the draft.
  - A first-time visitor who opens a link sees the comparison at once: the tour and the AI set-up screen wait for the next visit.
  - What the link replaces (the texts in the editor, or the draft kept in the browser) can be brought back from the notice ("Back to my texts").
  - The AI analysis does not start by itself for a comparison opened from a link; the next collation the reader runs lifts this.
  - Limits: the notice gives the length of the link and warns from 8,000 characters that mail and chat programs may cut it; beyond 100,000 characters no link is made and the research package is suggested. Damaged links load nothing and say so. Inflation stops at 8 MB.
- **Notice after an update**: once per version, with a button that opens the changelog (`icoma-seen-version`).
- **References** in the synopsis headers and in the list of transpositions; `alpha_ref` and `beta_ref` in the passages CSV and sheet.
- **A reference in the search box** ("1:6", "§ 3") goes to the verse that bears it, when no word of the texts matches.
- **Example** "Latin (Gospel & Commentary, cited by verse)": John 1:1–14 against a commentary in numbered sections.
- **Right-to-left witnesses** (Hebrew, Arabic, Syriac) run from right to left in the parallel reader. Their words were laid out left to right before, because every word is a box of its own.
- **Tests.**
  - `e2e/ui_r13_find_index_share.py` (97 checks) covers the features above, the exports, accessibility (axe-core) and the phone layout.
  - `e2e/unit_services.ts` (75 checks, no browser) covers the search, references, labels, index, review and link services.
  - `@types/react` and `@types/react-dom` are now development dependencies, so `tsc` checks component props as well.
### Changed
- **Reference labels are citations, not text** (`services/refs.ts`: `scanLines`, `labelTokenMask`, `dropLabelTokens`).
  - Where at least two lines of a witness, and at least 60 % of its non-empty lines, open with a reference ("1:3", "§ 5", "[12]", "Ps 26.4"), the tokens of these references are left out of the collation. Until now they were ordinary words: verse numbers aligned with verse numbers, and labels turned up inside the wording of parallels ("apud Deum 1 3 Omnia").
  - This holds for every algorithm, the ONNX one included. A witness that consists of labels only keeps them. Token counts no longer include the labels.
  - The reader shows the labels as small verse numbers before the word that follows them. They are not selectable as matches and are skipped when text is copied.
  - `stats.engine.labels` gives the number of tokens left out in α and β. A note under the statistics says how the labels were treated and switches to the other way with one click; the option is also in Advanced settings ("References at the start of lines … are citations, not text", `labelsAsText` in the settings). The reports give it among the settings.
  - TEI: the labels are written as `<milestone unit="section" n="…"/>` before the word that follows them.
  - Results of earlier versions (History, packages that are opened without a new collation) are shown as they were computed; the note offers to collate again.
- **Reviews** are keyed by token positions, so they belong to one way of counting.
  - Verdicts on results without the labels are stored apart from those that count them (`reviewStoreKey`), so a verdict cannot land on another stretch of text.
  - When a pair is collated the other way for the first time, the verdicts are carried over to the new positions (`remapReviews`); spans that consist of labels only are left behind.
  - `review.json` in the research package says `"labels": "excluded"`, a link carries `x: 1`, and a session in the History `reviewsLabelFree`. Packages and sessions of 3.9 open as before, and their verdicts are carried over when the pair is collated again.
### Fixed
- **Parts of the page outside the window** (found with a scan of every view in the seven interface languages at five sizes).
  - Phones: the export buttons of the match table widened the page by 4–19 px in the Findings view; they wrap now.
  - Phones, German and Latin: the footer links were wider than the screen; they wrap now.
  - Interface size 125 %, German: the window-size field and its help button left the settings card; the field moves to a line of its own when the card is narrow.
  - The four tabs of the Findings panel wrap onto two lines on narrow screens instead of breaking each label into three.
- **PDF report**: the "Similarity" column was too narrow for its heading, which broke in the middle of the word.
- **Network graph**
  - The labels of the two phrases of the selected match could be printed over each other; the second one now goes above its node when it would cover the first.
  - Nodes and labels that are moved beneath the legend or the witness keys no longer run into their text (both stand on a plate).
- **References**: line references were computed from the text as typed, while token positions refer to its NFC form; for decomposed input (letter + combining mark) the two could drift apart. Both use the NFC form now.

## [3.9.1] - 2026-12-11
### Fixed
- **Menus stay inside the window** (reported by the author).
  - The Display panel was anchored to the right edge of its button and so opened about 9 px past the left edge of the window on laptops; on tablets it was 52 px out and on phones 144 px.
  - It now opens beside its button.
  - A new hook, `components/useKeepInViewport.ts`, keeps it inside the window: when the panel would cross an edge it is shifted sideways, and when the window is too short its height is capped and it scrolls.
  - The Examples menu uses the same hook.
- **Phones**
  - The bar for the selected match pushed the page about 20–35 px sideways. Its buttons now wrap onto a row of their own, and Previous and Next show only their arrows; their names stay in the accessible labels.
  - The four result views are shown as a 2 × 2 grid, instead of a strip that had to be scrolled sideways to reach “Findings & Export”.
  - The History panel is never wider than the screen.
### Tests
- New: `e2e/ui_r12_menus_in_window.py`.
  - It opens every menu and panel at five window sizes: 1280 × 720, the same at 125 % interface size, 768 × 1024, 390 × 844 and 375 × 667.
  - It checks that no positioned element crosses the window edge and that the page never scrolls sideways.
  - It also checks that the four result views are visible on phones, and runs axe-core on the phone layout.

## [3.9.0] - 2026-12-11
### Added
- **Review of matches** (`services/review.ts`, `components/Review.tsx`).
  - Each candidate can be marked accepted, uncertain or rejected, with a free-text note.
  - Where to review:
    - the match inspector (buttons and a note field);
    - the stepper bar;
    - the keyboard: `Y`, `U` and `N`, each of which moves on to the next match;
    - the command palette, which can start at the first unreviewed match.
  - Where verdicts show:
    - the gallery and the match table show them; rejected cards are dashed;
    - a filter selects unreviewed, accepted, uncertain or rejected matches;
    - a progress bar shows how much has been reviewed.
  - Storage:
    - reviews are kept per pair of witnesses (`icoma-reviews`, the last 30 pairs), keyed by the spans of each alignment, so they return after a reload or a re-run wherever the same alignment is found;
    - saved sessions keep them;
    - research packages carry them as `review.json` and restore them when re-opened.
  - Exports:
    - CSV, Excel and JSON add the verdict and the note;
    - rejected matches are left out by default (Export → "Leave out rejected matches"; quick exports likewise);
    - the scope line states how many matches were reviewed and left out.
- **Citable references** (`services/refs.ts`).
  - Matches are located by line ("l. 12", "ll. 3–5") when a witness has line breaks.
  - When at least 60 % of its lines open with a reference label ("1:3", "12", "[4]", "§ 5", "Ps 26.4"), the label is used instead, carried forward to continuation lines and shortened in ranges ("1:3–5").
  - References appear in:
    - the gallery;
    - the match table;
    - the inspector;
    - copied citations, which now also give token spans;
    - the CSV, Excel and JSON exports.
- **Undo** for clearing both texts (from the notice).
- **Browser tests** in `e2e/` (Playwright; see `e2e/README.md`) for the interface work of v3.7–v3.9.
### Changed
- **Cluster view.** Labels no longer overlap. They are placed greedily: the selection and the hovered neighbourhood first, then the most connected and most similar phrases.
- **Match gallery.** Cards can be focused and opened from the keyboard (Enter selects, Enter again inspects).
- **Accessibility.** The threshold, window and algorithm controls have accessible names, and the selected word in the reader has a darker red (6.5:1 contrast).

## [3.8.0] - 2026-12-09
### Changed — readability
- **Type sizes.** The interface had text as small as 7–10 px; on the main result view 236 of 498 text runs were below 11 px. Now none is.
  - Every arbitrary pixel size was converted to rem with a floor of 11 px (9–10 px → 11–11.5 px, 11 px → 12 px, and so on).
  - Chart labels are at least 10 px: ticks 11 px, labels 11.5 px, annotations 10.5 px.
- **Contrast** (WCAG 2.1 AA). An axe-core scan found 13–94 violations per view (86 on the result overview); there are now none in any of the 14 states tested (English, Japanese and mobile).
  - Grey 400 text is now grey 500, and slate 400 is now slate 500.
  - The muted chart ink is darker (#6b7686), and so is the brand gold (#7d6549), so that white text on it passes.
  - Witness β text and badges use amber 700.
- **Keyboard focus** is always visible on buttons, links, tabs and options, even where a utility class removed the outline.
- **Reduced motion.** The system's reduced-motion setting is respected.
- **CJK letter spacing.** Japanese, Chinese and Korean headings are no longer letter-spaced.
### Added
- **Interface size** (Display menu: 90 / 100 / 112 / 125 %). One CSS variable scales the whole rem-based interface, labels, buttons and charts alike, and keeps the browser's own default font size as 100 %. It is set separately from the text size of the witnesses.
- **Display settings** (typeface, text size, interface size) are remembered (`icoma-display`) and can be restored to the defaults.
- **Interface language.**
  - On a first visit it follows the browser (ja-JP → Japanese and so on).
  - The choice is remembered (`icoma-lang`).
  - `<html lang>` is set, for screen readers and CJK glyph forms.
- **Translations** (`services/uiLang.tsx`: `LangContext`, `useTx`; `chartTheme.setChartLang`/`ct` for text inside the SVGs). About 150 new strings in seven languages cover:
  - the charts (alignment flow, circos, heatmap, density landscape, explorer, network, histogram, dispersion; legends, axis titles, tooltips, controls);
  - the parallel reader;
  - the match gallery and diff;
  - the match inspector;
  - the chart toolbars;
  - the AI panel's settings and actions.
- **Navigation.**
  - Switching result views while scrolled past the toolbar starts the new view at its top.
  - Floating buttons return to the result toolbar and to the top of the page.
  - The workspace tabs are proper ARIA tabs.
  - A polite live region announces the number of matches when a collation finishes.
### Fixed
- **Phones and narrow windows.**
  - The view tabs stay on one scrollable line.
  - Chart titles wrap instead of truncating; the toolbar wraps beneath.
  - The parallel reader and the match gallery each get their own height (the gallery was squeezed to a sliver).
  - The result toolbar is sticky only from tablet width up.
  - "Inspect" in the gallery is visible without hovering (touch, keyboard).
- **Accessibility.**
  - The match inspector is a modal dialog with focus inside it.
  - The match table follows the ARIA grid pattern.
  - The reader panes are focusable regions.
  - The language select and the command list have labels; help buttons have accessible names.
- **Display.**
  - Witness names in the gallery were cut at 12 characters (now 22).
  - Chart labels in CJK are measured as wide glyphs, so they are clipped correctly.

## [3.7.0] - 2026-12-09
### Added
- **Task presets** (`components/TaskPresets.tsx`). The parameters card opens with "What are you comparing?":
  - quotations and allusions: SIA, E ≤ 0.01, learning on;
  - versions of one text: SIA, E ≤ 10⁻³;
  - near-identical copies: Levenshtein, window 6, 80 %;
  - very long texts, quick look: Levenshtein, window 6, 60 %.

  The algorithm, threshold, window and SIA controls move into an *Advanced settings* disclosure, which opens by itself when the current settings match no preset.
- **Command palette** (`components/CommandPalette.tsx`; ⌘K / Ctrl+K, or `?`). It offers fuzzy search over:
  - collation actions;
  - file loading;
  - presets and examples;
  - views;
  - export;
  - history;
  - the AI panel;
  - text size;
  - interface language.

  Each entry shows its keyboard shortcut.
- **Keyboard shortcuts.** ⌘/Ctrl+Enter runs the collation. With a result:
  - `1`–`4` switch views;
  - `/` focuses the match filter (Esc clears it);
  - `E` opens the export;
  - ← → step through the matches.

  Shortcuts are ignored while typing or while a dialog is open.
- **Straight to the results.** After a run the input folds into one line (witnesses, method, preset, token counts, Re-run, Edit) and the page scrolls to the results.
  - Setting: *Display* → "Go straight to the results" (`icoma-auto-collapse`).
- **Display menu** (`components/DisplayMenu.tsx`) replaces the header's font controls (typeface, text size, the setting above).
- **Drafts.** Texts and witness names are saved in the browser as you type (debounced, up to 2 M characters; `icoma-draft`). They are restored after a reload, with a notice and "Start afresh".
- **Examples menu** (`components/ExamplesMenu.tsx`) instead of nine chips, with the witnesses of each pair.
- **Toasts** (`components/Toasts.tsx`) for saved sessions and applied presets, replacing a blocking alert.
- **SIA results:**
  - sort by E-value;
  - the statistics show the number of learned correspondences (or the significance level) instead of unique n-grams.
### Changed
- **AI panel.** It folds into one line until an AI provider is connected; the choice is remembered (`icoma-ai-open`). While folded it does not re-run on its own after a collation.
- **Editor.** The text areas fill the input panel on wide screens.
- **Onboarding.** The guide describes presets, the Examples menu and ⌘K.
- **Translation into all seven interface languages:**
  - workspace tabs;
  - match filter, similarity tiers and sort options;
  - match stepper;
  - compact bar;
  - Swap / Clear / Collapse / Guide / Issues;
  - the AI panel's notices, which were previously shown in Japanese in every language.

## [3.6.0] - 2026-12-08
### Added
- **SIA — Significance-tested, Information-weighted Alignment** (`services/sia.ts`; description and evaluation in `docs/SIA.md`), a new collation algorithm and the new default.
  - **Scoring.** Words are compared as phonetic-folding classes (nomina sacra expanded) weighted by −log₂ p bits. Aligning two words scores s·(Ī − 1) − (1 − s)·2 bits, where s is an orthographic kernel graded by bit-parallel edit distance. Gaps are affine (open 5, extend 1).
  - **Different word division.** The programme also aligns two or three words with one (concatenation, +1 bit), so differently divided bound groups still align.
  - **Search.** Rarest-first seeds, plus orthographic and segmentation seeds, are extended without gaps (X-drop), chained co-linearly and aligned in a band (Smith–Waterman–Gotoh, chunked).
  - **Pieces.** Alignments are reported as pieces, cut at gaps of four or more words and, for long alignments, at sentence or verse ends.
  - **Significance.** The same search is run three times against β with its words shuffled. The longest witnesses are subsampled and the counts scaled by the size of the search space. An exponential tail is fitted to the top 200 chance scores, giving every alignment an E-value. Only alignments with E ≤ the chosen level are reported: 1, 0.1, 0.01 (default), 10⁻³ or 10⁻⁶. A bigram-preserving null (Altschul–Erickson shuffle via Wilson's algorithm) is implemented but not the default.
  - **Learned correspondences.** Word pairs that significant alignments (E ≤ 10⁻³) set opposite each other at least three times, and in at least a quarter of either word's aligned occurrences, are added to the kernel, and the search and calibration are repeated. Examples are dialect pairs such as Sahidic ⲁⲩⲱ ~ Bohairic ⲟⲩⲟϩ and ⲛⲧⲉⲩⲛⲟⲩ ~ ⲥⲁⲧⲟⲧϥ.
- **Evaluation** (`bench/sia/`: scripts and scores; corpus texts not included). The data are Sahidic and Bohairic Mark and 1 Corinthians, planted biblical quotations in Shenoute and Besa versus the Apophthegmata Patrum and saints' lives (four levels of scribal, lexical and word-division changes), and Greek. Mean F1 with default settings:
  - SIA 0.975;
  - previous default 0.606;
  - best single setting of the existing measures 0.855;
  - per-set oracle 0.914;
  - Sahidic–Bohairic Mark: SIA 0.901 against an oracle of 0.609.
- Interface:
  - SIA controls: E-value level and learning toggle;
  - an SIA summary with the learned correspondences;
  - E-values and scores in the match table, the match details and the synopsis;
  - the last settings are remembered (`icoma-config` in localStorage).
- Exports:
  - `e_value` and `score_bits` columns in the match and passage CSV and Excel files;
  - an Excel sheet "Correspondences";
  - JSON `engine.sia`;
  - method, summary and settings for SIA in all reports, in 7 languages;
  - the TEI header records the significance level.

### Changed
- `Match.targetLength`: matches may have different lengths in α and β. Passages, coverage, unique material, word alignments, the parallel viewer, charts and exports use it.

## [3.5.0] - 2026-12-08
### Changed — speed for long texts
- **Bit-parallel edit distance** (`services/bitEdit.ts`): Myers' (1999) bit-vector algorithm in Hyyrö's (2003) formulation, single-block for patterns up to 32 code units and multi-block up to 256 (longer ones fall back to the dynamic-programming routine). The pattern table is cached per α window and cleared entry by entry. Levenshtein, Coptic-aware and character-n-gram scoring, `copticSimilarity`, similar-type lookup and the alignment step all use it; distances are identical to the DP (60,000 randomised checks). Engine time for two 30,000-word witnesses: ≈ 6 s → ≈ 1 s; 100,000 words: ≈ 24 s → ≈ 5 s; 300,000 words: ≈ 150 s (est.) → ≈ 16 s. Matches identical to v3.4.0 for every algorithm (Jaccard: one tie at the cut-off).
- **Candidate search** (`services/collationEngine.ts`): stable top-K selection with a binary heap instead of sorting every touched window; α windows (normalised text, phrase, fold keys) built lazily; for witnesses with more than 60,000 windows, spelling-variant bumps skip variants occurring more than 64 times (`variantCap`, configurable).
- **Parallel collation** (`services/collationClient.ts`, `services/collation.worker.ts`): from 150,000 characters in total, the α windows are partitioned among min(cores − 1, 8, ⌊|α| / 50,000⌋) workers; each prepares the index and finds matches for its range, the partial results are merged under the same budget (stable order by similarity, then length), and one worker builds the alignments and statistics. Partitioned and sequential runs give the same matches. New engine API: `prepareCollation`, `findMatches`, `mergeMatches`, `finishCollation`; `EngineOptions.range`; `EngineInfo.workers`.
- **Long texts in the editor** (`App.tsx`): witnesses over 120,000 characters are shown as a preview (first 2,400 characters, size in characters and words) with an *Edit full text* button, which removed multi-second layout passes on import, on arrival of the result and on opening the Reader tab.
- **History**: written when the browser is idle after the result is shown; sessions over 120,000 characters are stored with a summary instead of the full result and collated again when opened.
- **Exports**: `joinWords` compares with the previous word instead of indexing the growing string (V8 cons-string flattening made long joins quadratic) — the research package for two 300,000-word witnesses takes ≈ 6 s instead of ≈ 31 s; ZIP archives are built with fflate's asynchronous `zip` (falling back to `zipSync`), and PDF, Word, Excel and PNG entries are stored without recompression.
- The notice for results beyond the match budget reports the number found as a lower bound ("at least …"), since collectors discard weak matches early.

## [3.4.0] - 2026-12-08
### Added
- **Variant typology** (`services/export/textDiff.ts`): each difference inside a passage is classified as orthographic (equal after normalisation), spelling (equal after phonetic folding — Coptic ⲉ/ⲏ/ⲓ/ⲉⲓ, ⲟ/ⲱ, consonantal ⲩ, ⲅ/ⲕ, ⲇ/ⲧ, aspirates, ϯ = ⲧⲓ, ϧ/ϩ, ϭ/ϫ, ⲣ/ⲗ, initial ϩ; Greek iotacism, ω/ο, αι/ε; Latin ae/e, y/i, ph/f, th/t, ti/ci, h, v/u, j/i; Hebrew/Syriac matres lectionis; Arabic letter forms; doubled letters), word form (shared stem, ≥ 50 % similar), lexical, or transposition.
- **Mechanical causes**: omissions explained by an eye-skip between identical or similar words are marked homoeoteleuton or homoeoarcton, repeated words written once haplography, written twice dittography. Shown in the apparatus (`homoeot.`, `homoeoarct.`, `haplogr.`, `dittogr.`), and exported in the variant list (CSV/Excel columns *variant type* and *possible cause*), JSON, and TEI (`app/@subtype`, `rdg/@cause` with TEI's suggested values; valid against tei_all).
- **Refined word alignment**: inside multi-word substitutions similar words are paired by an order-preserving maximum-similarity alignment, the rest becoming omissions or additions; a word reported as omitted and re-added within a few words is recognised as a transposition (`tr.`).
- **Passage significance** (`services/insights.ts`): self-information of the words two spans share, Σ −log₂ p(w) with add-½ smoothing over both texts; passages with fewer than eight shared words whose mean information is below 0.8 × the texts' entropy are flagged *possibly formulaic*. Synopsis ordering by significance; reports select their synopsis by significance; CSV/Excel columns *shared words*, *information (bits)*, *bits per word*, *possibly formulaic*; a paragraph on both methods in every report.
- **Streaming AI client** (`services/ai/aiClient.ts`): Claude, Gemini, ChatGPT and OpenRouter over server-sent events; direct browser calls first (the key does not pass through ICoMa's server), same-origin proxy as fallback; retry with exponential back-off and `Retry-After` on 408/409/425/429/5xx/529; model fallback on 404; cancellation; token usage and stop reason.
- **AI commentary per passage** (`components/AICommentary.tsx`, ✦ in synopsis and apparatus): literal translations, the nature of the parallel and an assessment of every apparatus entry (the program's labels are given to the model to confirm or correct), streamed, stoppable, cached for the session, copyable; provider switch when several keys are set.
- **Grounded AI analysis** (`services/ai/evidence.ts`): the intertextuality analysis can send ICoMa's most significant passages with their apparatus and labels alongside the texts (on by default after a collation).
- Claude Fable 5.2 in the model list; Coptic glyphs in serif prose from a range-restricted Noto Sans Coptic face.

## [3.3.0] - 2026-12-07
### Added
- **Synopsis & critical apparatus** (`components/SynopsisPanel.tsx`, Reader tab and Overview): every parallel passage word by word, with orthographic variants, substitutions and text found in only one witness marked; and a **negative apparatus with α as base text** (`services/export/apparatus.ts`) — `lemma ] reading β`, `om. β`, `post|ante … add. … β`, `(orth.)` — keyed to α word numbers. Filter by kind of difference (with counts), order by α or by extent, copy or download as plain text, jump to the passage in the parallel reader. Passages are compared in ~10 ms slices in the background, visible ones first; only the passages on screen are rendered, very long passages are cut until expanded, and off-screen cards skip layout (`content-visibility`).
- **Import** (`services/import/importText.ts`): TEI/XML with a normalised (`expan`/`corr`/`reg`, `lem` of `app`) or diplomatic (`abbr`/`sic`/`orig`) reading, `<lb break="no"/>` joined, notes, `fw`, deletions and the header left out, title taken from `titleStmt`; Word `.docx` (tracked deletions and `mc:Fallback` duplicates dropped, footnotes left out); OpenDocument `.odt`; HTML (visible text); Markdown (markup stripped, lone `*` and `_` kept). Encodings detected: BOM, UTF-16 without BOM, UTF-8, Shift_JIS, Windows-1252. Each import reports what was done, and a TEI file can be re-read with the other reading.
- **Drag and drop** onto either witness; two files at once go to α and β.
- **Open package**: the research package ZIP from the export centre restores both witnesses, their names and the settings (validated), and repeats the collation.
- **Normalisation profiles for matching** (`services/normalize.ts`): diacritics, supralinear strokes and vowel points (Indic vowel signs kept); Coptic spellings (ϯ = ⲧⲓ, ⲑ = ⲧϩ, ⲫ = ⲡϩ, ⲭ = ⲕϩ, ⲯ = ⲡⲥ, ⲝ = ⲕⲥ, ⲉⲓ = ⲓ); Latin u/v, i/j, æ, œ, ſ; Hebrew final letters and Arabic letter variants. They change only `Token.normalized`, so texts are shown and exported as transcribed; the character-based measures, Smith–Waterman scoring and the synopsis use the same keys. Off by default; recorded in `settings.json` and in every report.
- `data/apparatus.txt` in the research package; favicon.

### Changed
- Word counts under the text fields are computed without splitting the whole text on every render.
- Synopsis and apparatus panels are memoised, so collation progress updates do not re-render them.

## [3.2.0] - 2026-12-07
### Added
- **Export centre** (header button “Export”): every output of a collation in one place, in any of the seven UI languages, for the current filter or for all matches.
- **Reports** in PDF, Word, HTML, LaTeX and Markdown, built from one shared model (`services/export/reportModel.ts`): summary in prose, witnesses and settings, statistics, a synopsis of parallel passages with variant readings marked (word-level alignment, `services/export/textDiff.ts`), transposed and repeated passages, material unique to each witness, recurring formulae, the strongest matches, figures, AI analysis, method and how to cite.
- **Excel workbook** written natively (`services/export/xlsx.ts`): summary, matches, passages, variant list, transpositions, unique material and formulae, each with a frozen header and filter.
- **CSV** of matches, passages and variants; **JSON** with the complete result including word alignments.
- **TEI P5** export (`services/export/tei.ts`): both witnesses as `<w xml:id>`, a critical apparatus in parallel segmentation (`<app>/<rdg wit>`), stand-off `<linkGrp>` with `range()` pointers. Validated against tei_all.
- **Figures** as SVG (canvas layers embedded) and PNG with LaTeX figure code; **research package** (ZIP) with reports, data, TEI, figures, witness texts, settings, README and CITATION.cff.

### Fixed
- PDF reports printed every non-ASCII character as “?”. They now embed ICoMa Sans (Noto Sans + Noto Sans Coptic, `public/fonts/`) for Latin, Greek, Coptic and Cyrillic, and load Noto fonts for CJK, Hebrew, Arabic, Syriac, Devanagari, Ethiopic, Armenian and Georgian on demand; only the glyphs used are embedded.
- Word reports embed Noto Sans Coptic.
- AI analysis in reports showed “[object Object]” and missing passages; it is now rendered from the structured result.
- The previous TEI report used `<entry>` inside `<listBibl>` and was not valid TEI; it is replaced by the new export.
- Large heatmaps drawn on canvas were missing from captured figures.

### Changed
- `services/reportGenerator.ts` and `services/exporters.ts` are replaced by `services/export/`. PDF and Word generators load on demand, so the main bundle no longer carries jsPDF and docx.

## [3.1.0] - 2026-12-06
### Added
- **AI setup screen** on first visit: paste one key from Claude (Anthropic), Gemini (Google), ChatGPT (OpenAI) or OpenRouter; the provider is recognised from the key prefix, the connection can be tested, and the screen can be reopened from the header's AI button. Keys are held in memory for the tab, optionally in `sessionStorage`; a shared key store (`services/apiKeyStore.ts`) keeps the setup screen and the AI Intertextuality panel in sync.
- **Findings panel** (`services/insights.ts`): window matches merged into parallel passages; order preserved (length-weighted longest increasing subsequence, Kendall τ); transposed passages with drift; material unique to each witness (longest unmatched spans); recurring formulae.
- **Match Table & Export**: virtualised, sortable table with keyboard navigation; exports as CSV (matches or passages, UTF-8 BOM), JSON, and TEI P5 alignment (`<w xml:id>` for both witnesses, one `<link>` per passage with `range()` pointers).
- **Similarity Distribution**: lower strip showing the share of matches that survive each threshold.
- **Large-input notice** when the indexed engine was used or the match budget was reached.

### Changed
- **Scale-safe collation engine** (`services/collationEngine.ts`): runs in a Web Worker (`collation.worker.ts`, `collationClient.ts`) with progress, cancel and main-thread fallback; interned typed-array tokens; exhaustive comparison below 250k window pairs, otherwise an inverted index (rare-word anchors, idf weighting, similar-type trigram index, exact-window hashing); budget of the strongest 30,000 matches; seeded, cell-budgeted Smith–Waterman. Results on the bundled examples are identical to v3.0.0 except where a floating-point boundary previously excluded matches exactly at the threshold.
- **Rendering at scale**: lazily mounted, event-delegated Parallel Text Reader with a canvas minimap; progressively rendered Match Gallery; canvas heatmap with quadtree hit-testing above 1,500 matches; per-pixel aggregation in the Witness Dispersion plot; point cap in the Quadrant explorer; linear-time binning in the density landscape; ONNX semantic mode with adaptive stride, cancellation and the same match budget.
- **Tailwind CSS** moved from the CDN runtime to a build-time setup (`tailwind.config.js`, `postcss.config.js`).
- Unified visual system for all charts (`components/chartTheme.ts`, `VizUI.tsx`): teal similarity ramp, violet transposition ramp, α blue / β amber identity, in-figure legends carried into SVG/PNG exports, localised subtitles.
- New UI strings in all seven languages (`services/i18nExtra.ts`).

## [2.9.0] - 2026-03-30
### Added
- **Inline Diff View** in Match Gallery: for matches below 100%, word-level LCS diff shows common text, deletions (red strikethrough, Witness α only), and insertions (green, Witness β only). Supports all Unicode scripts.
- **Match Gallery fullscreen mode** with ranking view: medal badges (gold/silver/bronze) for top 3, large similarity bars, detailed position info, and DiffView at full size.
- **Custom Witness names**: editable input fields for Witness α and Witness β labels (click to rename).
- **SimilarityHistogram synchronization**: now receives `selectedMatch`/`onSelectMatch` — clicking a histogram bar selects the best match in that bin; selected match shown with red indicator line.
- **NetworkGraph auto zoom-in**: selecting a match in any panel zooms and pans the network graph to the relevant cluster with smooth animation.
- **AlignmentFlow labels**: clear "Witness α" / "Witness β" labels with "← Beginning ... End →" directional indicators.
- **Fullscreen exit button** redesigned: large red button fixed at bottom of screen with gradient overlay and Esc key support.

### Fixed
- **Heatmap layout**: reorganised header into 3 rows (title / axis legends with colour icons / toolbar) to prevent cramming.
- **Forced uppercase on Greek letters**: removed CSS `uppercase` from all Witness α/β labels so ギリシア文字小文字 are preserved correctly.
- **NetworkGraph circle/label overlap**: labels now positioned below circles with white background rects for readability.
- **NetworkGraph zoom-in sync**: simulation stopped before zoom, small delay for position stability, phrase-based matching instead of reference equality.
- **Zoom overflow**: ChartToolbar zoom now constrains parent container with `maxHeight` + `overflow: auto` so zoomed content doesn't cover sibling panels below.
- Version number in footer updated from v2.8.0 to v2.9.0.

### Changed
- Japanese translation: テキスト間性 → 間テクスト性 throughout i18n.ts.
- Consistent "Witness α" / "Witness β" naming across all components (ParallelViewer, MatchDetailModal, DispersionPlot, DiffView, AlignmentFlow, NetworkGraph).
- NetworkGraph link highlighting uses phrase comparison instead of reference equality for cross-panel compatibility.

## [2.8.1] - 2026-03-30
### Added
- Bug Report / Feature Request button in header menu (links to GitHub Issues), localized in all 6 languages.
- i18n keys for AIAnalysisPanel: Confidence, ext. source, Possible External Source, No matches in this category, All Categories, Show/Hide Key, Select Model.

### Fixed
- **CRITICAL**: Tailwind dynamic class bug — `border-${colorClass}-100` etc. in help modals were purged at build time and rendered unstyled. Replaced with inline styles via `COLOR_STYLES` mapping for all 10 colour variants.
- Heatmap title ("Position Correspondence") and axis labels ("X-Axis: Witness α Position", "Y-Axis: Witness β Position") now use `t(lang, ...)` instead of hardcoded English.
- AIAnalysisPanel sub-components (MatchCard, ResultView) now receive `lang` prop and render localized strings.
- "Pro Tip" label in help modals now localized (ヒント / 提示 / 팁 / Tipp / Consilium).

### Changed
- `Heatmap.tsx` accepts optional `lang?: Language` prop.
- `AIAnalysisPanel.tsx` accepts optional `lang?: Language` prop, forwarded to MatchCard and ResultView.
- Help modal colour rendering uses `COLOR_STYLES` constant with hex values instead of dynamic Tailwind class names.

## [2.8.0] - 2026-03-30
### Added
- Per-panel zoom controls (50%–200%) for all visualization panels (Match Gallery, Heatmap, Alignment Flow, Similarity Histogram, Network Graph, Dispersion Plot).
- Cross-panel synchronized scroll: clicking a match in any panel scrolls and highlights the corresponding item in Match Gallery, Parallel Viewer, Heatmap, and all D3 chart containers.
- Fully localized help modals (?) in 6 languages (EN, JA, ZH, KO, DE, LA): all 20 help topics, 8 algorithm descriptions, and 8 intertextuality categories now display in the selected UI language.
- New service: `helpContent.ts` (1087 lines) providing `getHelpContent`, `getAlgorithmHelp`, and `getIntertextualityCategoryHelp` with scholarly translations.

### Changed
- Match Gallery and Heatmap panels constrained to fixed height (420px) with internal scrolling, reducing vertical space consumption.
- `ChartControls.tsx` expanded with `ZoomControls` component (zoom in/out/reset with percentage display).
- Help modal rendering refactored from static `HELP_CONTENT` constant to dynamic `renderHelpContent(topic, lang)` function.

## [2.7.0] - 2026-03-29
### Added
- Internationalization (i18n) system supporting 6 languages: English, 日本語, 中文, 한국어, Deutsch, Latina.
- New service: `i18n.ts` with full UI translation coverage.
- Old Japanese (万葉集 & 注釈) example added to Quick Load.
- SVG/PNG download (2× resolution) and fullscreen mode for all visualization panels: Alignment Flow, Similarity Histogram, Network Graph, Dispersion Plot, and Heatmap.
- New component: `ChartControls.tsx` (DownloadButtons, FullscreenButton, ChartToolbar) integrated into every chart header.
- Font size and font family controls in the menu bar.
- Interactive help modals (?) for Heatmap axis labels (Witness α/β Position).
- Interactive help modals for AI Intertextuality Analysis section and classification taxonomy.
- Confidence-based colour highlighting for AI analysis parallel passages with per-category coding.
- Confidence distribution mini-chart and category summary badges in AI results view.
- AI Analysis auto-re-runs when the Collation Engine is triggered.

### Fixed
- Claude API "Failed to fetch" CORS issue resolved via Vercel proxy rewrites.
- Gemini and OpenAI API calls also routed through Vercel proxy on deployed environments.

### Changed
- Heatmap component redesigned: titled header, HTML-based axis labels with help buttons (replacing SVG text).
- AI match cards now use dynamic border/background colours scaled by confidence level.
- `vercel.json` updated with API proxy rewrites for `/api/anthropic`, `/api/openai`, `/api/gemini`.

## [2.6.0] - 2026-03-29
### Added
- AI Intertextuality Analysis system with multi-model support (Claude, Gemini, ChatGPT).
- AI-powered detection of direct quotations, allusions, echoes, paraphrases, structural parallels, thematic reuse, and formulaic language.
- User-configurable API keys for each provider (stored in browser memory only).
- Comparative view for side-by-side analysis across multiple AI models.
- Category-based filtering and expandable match cards with scholarly explanations.
- New service: `aiAnalysisService.ts` for API integration.
- New component: `AIAnalysisPanel.tsx` for configuration and results display.

## [2.5.0] - 2026-03-29
### Added
- Arabic and Ancient Greek examples added to Quick Load.
- Added CC BY 4.0 License and README.md.
- Added footer with license information and changelog link.

### Changed
- Default algorithm changed to Jaccard (Set Similarity).
- Optimized Levenshtein distance calculation to prevent UI freezing on large texts.
- Improved memory usage for text comparison.

## [2.4.0] - 2026-02-14
### Added
- Vercel deployment configuration (`vercel.json`).
- Restored text reuse visualization features (Alignment Flow, Parallel Viewer, Network Graph, Dispersion Plot, Similarity Histogram).
- Expanded multilingual support with longer examples for English, Latin, Coptic, Sanskrit, Chinese, and Syriac.

### Changed
- UI layout restructured to accommodate new visualization components.
