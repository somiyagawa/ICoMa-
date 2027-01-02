# ICoMa (Intertextuality Collation Machine)

ICoMa is a web-based computational linguistics tool developed for analyzing text reuse, plagiarism, and intertextuality across multiple languages and scripts. It is designed to handle complex multilingual corpora, including English, Latin, Coptic, Sanskrit, Chinese, Syriac, Arabic, and Ancient Greek.

Developed by the **So Miyagawa Computational Linguistics Lab, University of Tsukuba**.

**Video tour (5 min, narrated in English, captions in the seven interface languages):** <https://i-co-ma.vercel.app/tour.html> — entering texts, the examples, SIA, the reader, verdicts, search, visual analytics, findings and export. The page shows the captions, chapters and transcript in your interface language (`?lang=ja` etc. to choose).

## Features

*   **Multilingual Support:** Built-in tokenization and normalization for various scripts (Latin, Greek, Coptic, CJK, Arabic, Hebrew, Syriac, Devanagari, etc.). Texts written mostly in Chinese characters or Japanese kana are compared character by character, punctuation left out — also the paragraph mark ○ at the start or end of a line (a ○ inside a line, as the zero of 二○○八, is a character).
*   **Examples:** ten complete texts in nine languages (9,000 to 32,000 words or characters a witness): the Coptic Psalter in Sahidic and Bohairic; Mark and Matthew in Bohairic, in Greek (Nestle 1904) and in Syriac (Peshitta); John in Tyndale's and the King James Version, in the Sistine (1590) and the Clementine Vulgate (1592), and in the Geneva Bible (1669) and David Martin's revision (1744); 1 Kings and 2 Chronicles in Hebrew (Leningrad Codex); Mark in literary and in Mandarin Chinese (Union Version) and in literary and colloquial Japanese (1917, 1954). Fetched when chosen, with their sources and licences ([docs/examples.md](docs/examples.md)). Ten short pairs in ten languages for a first look.
*   **Multiple Algorithms:**
    *   **SIA — Significance-tested, Information-weighted Alignment** - *Default* (see [docs/SIA.md](docs/SIA.md)): variable-length local alignment weighted by word information, tolerant of different word division, with E-values from a shuffled-text null model, word correspondences (e.g. dialect forms) learned from the texts themselves, matches that end where the parallel ends and never overlap, and a second pass that searches the gaps between neighbouring parallels
    *   Jaccard (Set Similarity)
    *   Smith-Waterman (Local Alignment)
    *   Levenshtein (Edit Distance)
    *   N-gram (Character & Word level)
*   **Philological Output:** synopsis of parallel passages and a negative critical apparatus (α as base text), its entries cited by α’s verse, section or line, with a raised numeral for a word repeated in its place (verbum²), or by word numbers where α has no line breaks; a variant list with the references of both witnesses; reports (PDF, Word, HTML, LaTeX, Markdown), Excel/CSV/JSON data, TEI P5 apparatus, figures and a citable research package that ICoMa can reopen.
*   **Import:** TXT/CSV (encoding detected), TEI/XML (normalised or diplomatic reading), Word, OpenDocument, HTML and Markdown; drag and drop.
*   **Variant Typology:** orthographic / spelling / word-form / lexical variants and transpositions, with possible mechanical causes (homoeoteleuton, homoeoarcton, haplography, dittography); passages ranked by the information their shared words carry.
*   **AI Integration:** streaming commentary on single passages and an intertextuality analysis grounded in ICoMa's own passages and apparatus (Claude, Gemini, ChatGPT, OpenRouter; your key stays in the browser tab and is sent only with your own requests, through the site's relay, to the provider you choose). The texts are sent only when you press *Run AI intertextuality analysis*, unless you tick *Run again after each collation* (off by default); after a new collation the panel says that the analysis shown is older. Its help says what is sent to the model, when the analysis runs and how far its reading can be trusted.
*   **Long Texts:** bit-parallel edit distance, an index of anchor words with heap-based candidate selection, and parallel background workers for long witnesses; texts of several hundred thousand words are collated in seconds while the page stays responsive. SIA compares two witnesses of 111,000 words in about 7 s on one core (3.13.0; 3.12.0 took 11 s, with the same results) and, with four or more processor cores, shares a long comparison among helper workers, with the same results as in one.
*   **Ease of Use:** task presets ("What are you comparing?": quotations and allusions, versions of one text, near-identical copies, very long texts) with the individual settings under *Advanced settings*; a command palette (⌘K / Ctrl+K or `?`) listing every action, where a place typed as the cards cite it (1:3, β 3:16, l. 12) goes there in the reader or filters the matches by it; keyboard shortcuts (⌘/Ctrl+Enter run, 1–4 views, `/` filter, `E` export, ← → step through matches); after a run the input folds and the page scrolls to the results; drafts are kept in the browser and restored after a reload; interface in English, Japanese, Chinese, Korean, German, Latin and Italian (chosen from the browser on first visit, charts included); witnesses you have not named are called “Witness α / β” in that language (証拠文本 α, Textzeuge α …), in the figures and the reports too — also in comparisons saved by earlier versions, whose English defaults “Source Text” / “Target Text” count as no name.
*   **Review & Citation:** mark each match accepted, uncertain or rejected with a note (keys Y / U / N), filter by verdict, keep reviews per pair of witnesses and in research packages, export them with the data (rejected matches left out by default) and in every report (a section *Reviewed matches* with verdicts, places, both wordings and notes; a Review column in the strongest matches); matches are cited by line or by verse/section label when the witnesses carry them — in the cards, the Findings and every report alike (token numbers only for a witness without line breaks), and what a report covers is said in the report's language. The filter above the results (`/`) finds words in the matches with case and diacritics ignored, as the reader’s search does, and places as the cards cite them: a verse (`1:3`), a chapter (`3`), a span (`1:3–5`), a line (`l. 12`), or a place in one witness (`β 3:16`; `β 31`, the 31st word, where β has no lines).
*   **Find & Concordance:** a search box in the parallel reader finds a word or a phrase in both witnesses — whole words, case and diacritics ignored, `*` as a wildcard — marks the occurrences, and lists them as a keyword-in-context concordance with references (CSV); it also reaches the parts of a long text the reader has not drawn yet. How words are compared: case and diacritics ignored (the default), **Exact form** (case and diacritics count: θεός ≠ θεὸς, ϩⲛ̄ ≠ ϩⲛ) or **Normalised as collated** (the collation's own normalisation: with Coptic spellings ϯⲛⲟⲩ finds ⲧⲓⲛⲟⲩ, with Latin u/v · i/j Iesus finds Jesus; with none, case ignored and diacritics counted); and **Search in α + β / α / β** (one witness only; when it has nothing, the bar says how many the other has).
*   **Word-by-word alignment:** for every SIA match the match details show how the words stand against each other — the same word, a similar one (spelling or a learned correspondence), different words, a word only one witness has, words divided differently; the table is exported as CSV (also in the research package) and the path is in the JSON; the index locorum and the word links of the reader follow it.
*   **Index locorum:** every parallel passage by its place in one witness (line or verse/section label), with the corresponding places in the other; verse by verse where the witness is cited by labels; arranged by α or by β, copied as a table, and included in every report, the Excel workbook and the research package.
*   **References are citations, not text:** verse and section labels at the start of lines ("1:3", "§ 5", "[12]") are shown as verse numbers, cite the matches and can be searched for, but are not collated and not counted as tokens (one click, or an option, collates them as words); TEI gives them as `<milestone/>`. Right-to-left witnesses run from right to left in the reader.
*   **Session History:** every collation is kept in this browser (IndexedDB) with its texts, names and settings; the newest results are stored with it (up to 200,000 tokens, four to six comparisons of complete texts), older sessions are collated again when loaded, and sessions kept with *Save* or carrying a review keep their results. The list reads only what it shows, so it opens quickly however much has been collated; it says so when the browser does not let the page store data.
*   **Help in place:** a "?" beside each control, figure and view opens a topic in the interface language — among them the two witnesses (where α and β appear, how a text is entered: formats, encodings, TEI readings, verse labels, the draft), SIA's significance level (what an E-value is, how it is calibrated, what a stricter or looser level changes), the correspondences SIA learns from the texts, what the counts under the figures count, how to read the heatmap, its axes, the alignment flow and the dispersion plot, the parallel reader (shades, selecting and citing, the strip, search syntax, concordance, keys), the synopsis and critical apparatus (the kinds of difference, possible mechanical causes, the orders, copying the apparatus), the Findings (order preserved and Kendall’s τ, transpositions and drift, unique material, recurring formulae, the index locorum), the match table (sorting, selecting, places, export, the cards on phones), and the AI analysis (what is sent, when it runs, where the key is kept, the categories). The help is an accessible dialog (named by its topic; Esc closes it and the focus returns to the "?"). The two witnesses are called α and β throughout the interface; their names are yours to set.
*   **Failures explained:** a collation that fails is reported above the texts in the interface language with what to do (memory: smaller parts or the preset for very long texts; a part of the program not loaded: reload, the texts come back; a download: the connection), *Try again* and the engine's message under *Details*; verdicts that the browser cannot store are said once, with the way to a package export.
*   **Share by Link:** a link that carries both texts, the settings and the review in the fragment of the address (nothing is uploaded); opening it restores the comparison and repeats the collation.
*   **Readability & Accessibility:** no interface text below 11 px, WCAG 2.1 AA contrast (no axe-core violations in the main views), visible keyboard focus, dialogs (help, changelog, History) that take the focus, give it back and close with Esc, a changelog whose newest entry is written in the interface language (earlier entries in English), reduced-motion support, and an adjustable interface size (90–125 %) alongside the text size; display settings are remembered. On phones the lists of the Findings view (index locorum, transpositions, recurring phrases) and the match table are laid out as cards that fit the screen, with each value named (the match table's cards are sorted by a menu, fifty at a time); screen readers hear the column of every value and which row is selected. The command palette is a combobox for screen readers: ↑ ↓ read out the highlighted command and its group, the number of commands found is said, and Tab stays in its field. On phones the floating ☰ and ↑ buttons step aside while the page is scrolled down, so they do not cover what is being read.
*   **Normalisation Profiles:** optional equivalences for matching (diacritics and strokes, Coptic spellings, Latin u/v and i/j, Hebrew/Arabic letter forms).
*   **Advanced Visualizations:**
    *   **Alignment Flow:** Visualizes connections between the two witnesses (α and β) as ribbons; each track is marked by its witness's chapters (else its verses, sections or lines; shares only for a witness without line breaks).
    *   **Parallel Viewer:** Side-by-side text comparison with highlighted matches.
    *   **Network Graph (cluster view):** the strongest matches as a network of wordings (α blue, β orange); a wording used in several matches is one node, so formulae and repeated passages form clusters. Labels keep their size at every zoom and stand beside their own node without covering another; the layout keeps the places of the nodes that remain when the filters or the number shown change. It can be used from the keyboard: Tab enters the graph (one stop), the arrow keys move to the nearest wording in that direction, Enter or Space selects its strongest match, Esc clears the selection; screen readers hear each wording as a button named by its witness, wording, connections and strongest similarity.
    *   **Dispersion Plot:** Shows where the matches lie in each witness, with the share of each that they cover.
    *   **Similarity Histogram:** Displays the distribution of similarity scores.
    *   **Heatmap:** each match placed by its position in α (across) and β (down); both axes are marked by the witnesses' own places — chapters (Mark 1–16 against Matthew 1–28), their verses or sections when zoomed in, or their lines — and by word positions only for a witness without line breaks.
    *   The tooltip of a match in every figure cites both places as the cards do (verse, line or section, else the siglum and the word number).

## Tech Stack

*   React 19
*   Vite
*   Tailwind CSS
*   D3.js (for data visualization)
*   TypeScript

## Getting Started

### Prerequisites

*   Node.js (v18 or higher recommended)
*   npm

### Installation

1. Clone the repository
2. Install dependencies:
   ```bash
   npm install
   ```
3. Start the development server:
   ```bash
   npm run dev
   ```

## Deployment

This project is configured for easy deployment on Vercel. A `vercel.json` file is included to handle client-side routing.

## License

This project is licensed under the Creative Commons Attribution 4.0 International (CC BY 4.0) - see the [LICENSE](LICENSE) file for details.

The example texts in `public/examples/` keep the licences of their sources (CC BY-SA 4.0 for the Coptic texts; public domain for the Greek and English texts); see [docs/examples.md](docs/examples.md).
