# Daily improvement backlog

Working list for the daily improvement runs. Each run takes one or two items, verifies them
(type check, build, the browser tests in `e2e/`, the unit checks), bumps the patch version and
records what it did at the bottom. Items are ordered by expected benefit to a philologist at
work, not by ease.

## Open

### Reading and finding
- **Jump to a reference** from the command palette ("Go to 1:6"), and a small table of contents
  of the labels of each witness beside the reader. (The search box already goes to a label.)
- **Search**: prepare the folded word forms of long texts in idle time, so the first query on
  a 100,000-word witness does not wait; an option for exact case and diacritics; search limited
  to one witness.
- **Help and tour**: the find box, the concordance, the index locorum, the link and the
  treatment of reference labels are described in the changelog only. Add help topics, one
  step of the tour, and a line in the empty state of the reader.
- **Right-to-left**: the reader runs right to left since 3.10.0; check the match cards, the
  diff view, the synopsis and the printed reports with Hebrew, Arabic and Syriac witnesses
  (base direction of each quotation, alignment of the columns).

### References and labels
- **Labels on lines of their own** ("12" alone on a line, the verse below it): such a witness is
  cited by labels only when 60 % of its non-empty lines carry one, which this layout does not
  reach. Recognise it (a label line followed by text lines) and treat the labels as citations.
- **Sparse line numbers** (a number on every fifth line of verse, at the start or the end of
  the line): these are still collated as words. Recognise the pattern and treat them as labels
  of the lines in between as well.
- **Index locorum by plain lines**: witnesses without labels keep one entry per passage. Offer
  "line by line" as an option of the index (useful for verse, one line per verse).
- **References and verdicts in the printed synopsis** and in the tables of the reports
  (strongest matches, transpositions): the reports still cite these by token numbers.
- **TEI**: write the label system into `<refsDecl>`; read `<milestone n>`, `<lb n>` and
  `<l n>` back in as labels when a TEI file is imported.

### Review
- **Kinds of reuse**: a tag beside the verdict (quotation, allusion, paraphrase, formula,
  shared source), in filters, statistics and exports.
- **Parallels added by hand**: mark a stretch in α and one in β that the engine did not find;
  kept with the review, shown in the index and the exports as added by the reader.
- **Review store**: one entry per way of counting tokens since 3.10.0. The History shows since 3.13.1 how
  many matches a saved session has reviewed; still to do: export or import all reviews of the browser.
- **Reviews that cannot be stored** (`services/review.ts`, `saveReviews`): when localStorage is full or
  blocked, verdicts stay in memory for the visit without a word. Say so once (as the History does since
  3.13.1) and point to a package export.

### Examples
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
- **Collation failures** are shown with the browser's `alert()` (`App.tsx`, `performAnalysis`): an English
  message from the worker in a blocking box. Show an in-app notice (`role="alert"`) in the interface
  language, with "Try again" and, for very long texts, what to try (a smaller window, another method).
- **History, a lighter list**: since 3.13.1 the list reads every session's texts (not results beyond the
  budget). Entries in a store of their own would spare even that, but need a new database version; a tab
  still open with an older version would block the upgrade (handle `blocked`/`blocking` first).
- `e2e/__pycache__/icoma_helpers.cpython-313.pyc` is tracked by git and changes whenever the tests run;
  run the tests with `PYTHONDONTWRITEBYTECODE=1`, or remove it from the repository and ignore `__pycache__/`.

### Layout
- Other lists with fixed columns on phones: check the match table (a virtualised grid), the unique-material
  view and the History panel with the r15 scan (`e2e/ui_r15_findings_phone.py`, `INSIDE`).
- The in-app changelog is in English only; at least its headings and the newest entry should
  follow the interface language.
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
- The network graph lays out afresh for every filter change; keep positions of nodes that stay.
- `buildAlignments` for small inputs links every equal word pair of the two witnesses; restrict
  the hover cross-links to the words inside matched passages (less noise in long texts).

## Done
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
