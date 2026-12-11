# SIA: Significance-tested, Information-weighted Alignment

SIA is the collation algorithm introduced in ICoMa 3.6.0 and is now its default. It finds parallel passages between two witnesses without a fixed window or a similarity threshold. Instead it aligns stretches of any length and reports an alignment only if one this strong would rarely arise by chance. The name also recalls Sia, the Egyptian personification of perception.

Source: `services/sia.ts`. Benchmark: `bench/sia/`.

## 1. Model

**Comparison classes.** Each word is mapped to a class by ICoMa's phonetic folding (`phoneticFold`). The folding covers:

- Coptic vowel interchange, ϯ = ⲧⲓ, aspirates, ϧ/ϩ, ϭ/ϫ;
- Greek iotacism;
- Latin and Semitic orthographic variants.

Before folding, supralinear contractions of the nomina sacra are expanded (ⲓ̅ⲥ̅ → ⲓⲏⲥⲟⲩⲥ, ⲡⲛ̅ⲧ̅ⲉ̅ → ⲡⲛⲟⲩⲧⲉ, θ̅ς̅ → θεος). A contraction is expanded only when a stroked run of letters matches a known contraction, so a stroke over a syllabic ⲛ is left alone.

**Information.** A class *c* weighs *I(c) = −log₂ p(c)* bits, with *p* estimated from both witnesses (add-½ smoothing). Sharing a rare word is strong evidence of dependence; sharing ⲁⲩⲱ or καί is weak evidence.

**Kernel.** The orthographic similarity *s(a, b)* of two classes is defined as follows:

- *s = 1* if the classes are equal;
- *s = (e − 0.6)/0.4* if their normalised edit similarity *e* is at least 0.6, computed with the bit-parallel algorithm of Myers (1999) and Hyyrö (2003);
- *s = 0* otherwise.

Words shorter than three letters match only by identity. Similar classes are found through shared letter trigrams. Inside the dynamic programme the kernel is therefore an array lookup.

**Score.** Aligning words *a* and *b* scores

  σ(a, b) = s · (Ī − δ) − (1 − s) · μ  bits,  with Ī = (I(a) + I(b))/2, δ = 1, μ = 2.

Gaps cost 5 bits to open and 1 bit per further word (affine; Gotoh 1982). The score is approximately a log-likelihood ratio, in bits, of "copied" against "independent". Empirically the fitted decay of chance scores is close to ln 2 per bit (λ ≈ 0.45–0.7), which is what Karlin–Altschul theory predicts for proper log-odds scores.

**Segmentation tolerance.** The programme also allows moves that align two or three words of one witness with one word of the other. Their score is computed on the concatenated forms, with an extra cost of 1 bit. Editions that divide Coptic bound groups differently (ⲛⲛⲉ ϣ ⲡⲁⲓ ϣⲱⲡⲉ / ⲛⲛⲉϣⲡⲁⲓϣⲱⲡⲉ) therefore still align.

## 2. Search

1. **Seeds.** Seeds come from two sources:
   - class pairs shared by both witnesses, rarest first, within a budget of about six seeds per word;
   - orthographically similar rare classes, plus "segmentation seeds", where a rare word of one witness equals two or three consecutive words of the other.
2. **Ungapped X-drop extension** of every seed (X = 10 bits).
3. **Co-linear chaining** of the extended pieces along neighbouring diagonals (drift ≤ 24, gap ≤ 40 words). Chains scoring at least 18 bits trigger a gapped alignment.
4. **Banded local alignment** (Smith & Waterman 1981; Gotoh 1982) with the merge moves, in chunks of 320 rows for long chains. A traceback yields the aligned path.
5. **Pieces.** An alignment is reported in pieces: it is cut where one witness has four or more words the other lacks, such as commentary between two quotations, and where ten or more words in a row match nothing. Long alignments are also cut at sentence or verse ends. Pieces keep the E-value of the whole alignment. Section 5 describes the cuts in detail.

**Several cores (3.13).** The searches of one pass do not depend on each other: the search of α against β and its null replicates (section 3). With four or more processor cores and texts of about 30,000 characters or more, the worker that runs the comparison prepares the context once — the words as classes with their information, the similar words of each, the joined words — and sends it to helper workers as typed arrays. It then hands out jobs as helpers become free: every null replicate is one job; the search of α against β is planned once (steps 1–3, which give the clusters) and its clusters are aligned in parts, three per helper, dealt out in turn. The parts are put back together in the order of the clusters, up to the cell budget at which one search stops, and sorted and de-duplicated as one search is. A replicate draws its shuffle from the same random stream as in one worker (the stream of the pass is replayed up to it), and so do the chance draws of the second pass, which are shared out in the same way. What a search finds does not depend on the worker that runs it: the helpers number the joined words they meet in their own way, but only their spellings are compared. A job that a helper cannot do is done by the coordinating worker. The result — matches, scores, E-values, paths and statistics — is therefore that of one worker; `bench/sia/parallel.cjs` checks it.

## 3. Significance

The same search is run three times against β with its words in random order (a uniform permutation; for long witnesses, random stretches of at most 25,000 words, with the expected counts scaled by the size of the search space). The highest 200 chance scores are taken. Their exceedances over the 200th, *u*, are fitted with an exponential tail (maximum likelihood), so that

  E(S) = (K / R) · exp(−λ (S − u))   for S ≥ u,

and the empirical count is used below *u*. *E* is the number of alignments at least as strong expected by chance in a comparison of this size. SIA reports alignments with *E ≤ 0.01* by default, and the user can choose 1, 0.1, 0.01, 10⁻³ or 10⁻⁶.

A null that keeps β's word bigrams (Altschul & Erickson 1985, Euler path drawn with Wilson's algorithm) is also implemented (`nullModel: 'bigram'`). It is not the default. In text, most bigrams occur only once, so such a shuffle reproduces most rare-word sequences, including real borrowings, verbatim. That inflates every E-value (benchmark mean F1 0.850 against 0.977).

## 4. Learned correspondences

After a first pass, the word pairs in the significant alignments (E ≤ 10⁻³) are counted. A pair of different classes set opposite each other at least three times, and in at least a quarter of either word's aligned occurrences, becomes similar with *s = 0.4 + 0.5 · share* (at most 0.9). The search and the calibration are then repeated with the enlarged kernel. This mirrors how substitution matrices are estimated from aligned blocks (Henikoff & Henikoff 1992). The idea of learning substitutability from parallel passages was also used for Hebrew/Aramaic by Shmidman, Koppel & Porat (2016).

For Sahidic against Bohairic Mark the learned pairs include:

- ⲁⲩⲱ ~ ⲟⲩⲟϩ (aligned some 270 times);
- ⲛⲏⲧⲛ ~ ⲛⲱⲧⲉⲛ;
- ⲛⲧⲉⲩⲛⲟⲩ ~ ⲥⲁⲧⲟⲧϥ;
- ⲁϥⲃⲱⲕ ~ ⲁϥϣⲉ;
- ⲁϥⲁⲣⲭⲉⲓ ~ ⲁϥⲉⲣϩⲏⲧⲥ;
- ⲛⲧϩⲉ ~ ⲙⲫⲣⲏϯ;
- ⲛⲓⲙ ~ ⲛⲓⲃⲉⲛ;
- ⲉⲧⲙⲛⲧⲣⲣⲟ ~ ⲉϯⲙⲉⲧⲟⲩⲣⲟ.

The list is shown in the interface and exported (Excel sheet "Correspondences", JSON `engine.sia.learned`).

## 5. Pieces, the aligned path and the second pass

These steps were added in ICoMa 3.11.0. They decide where a reported match begins and ends, and they search once more between the matches.

**Cuts.** A significant alignment is walked along its path and cut in three kinds of places:

- where one witness has four or more words in a row that the other lacks (`gapSplit`);
- where ten or more steps in a row match nothing, whether the words stand opposite each other or on one side only (`bridge`). What lies between two parallels belongs to neither. An alignment can run through such a stretch because the parallels on both sides pay for it;
- at the end of a sentence or verse of α, when the alignment is long.

**Trimming.** At a cut of the first two kinds, the edge of a piece often consists of words that match nothing: the alignment had to pass them on its way to the next parallel. The edge is taken back to the lowest point that the running score reaches before 6 bits have been matched (`trim`). Two conditions limit this. The trimmed edge must be at least four steps long, or α must begin a new sentence or verse there (`trimLen`); a word or two beside a gap stay with the piece, because in a translation or a dialect version they usually belong to the parallel. A piece needs two aligned pairs and 4 bits to be reported (`pieceMin`).

**No overlap.** Candidate regions overlap, and long chains are aligned in chunks, so the same words can be reached by two alignments with different cut points. The pieces are therefore taken in the order of their alignments' scores. A piece that shares words on both sides with one already kept gives up the shared steps and keeps the rest, as pieces of its own if they still have two pairs and 4 bits. Until 3.10 a piece was dropped whole if half of it was covered and kept whole otherwise. Two consequences followed: the same words could be reported twice with different limits (30 pairs of matches in Sahidic against Bohairic Mark), and a short piece at the border of two regions could disappear (Mark 1:1 was one).

**Aligned path.** Each match carries its path as a string with one character per step (`Match.ops`):

| character | step |
|---|---|
| `=` | the same word (comparison class) |
| `~` | a similar word: spelling, or a learned correspondence |
| `x` | different words set opposite each other |
| `a`, `b` | a word that only α, or only β, has |
| `2`, `3` | two or three words of α against one of β |
| `B`, `C` | one word of α against two or three of β |

`services/alignPath.ts` reads the string. The interface shows it word by word in the match details. The exports give it as a table (`data/word-alignment.csv`: match, step, relation, token numbers and words of α and β, references) and in the JSON (`matches[].path`). The index locorum and the word links of the reader take their places from the path; before, they were estimated along the diagonal of the match.

**Second pass.** The first search needs seeds, and a region must reach 18 bits before it is aligned. A parallel between two reported matches can fail both conditions, for example a verse that the other version words quite differently. The second pass looks there:

1. The reported pieces are chained by increasing position in both witnesses (the heaviest chain by score). Every gap between two neighbours of the chain, and before the first and after the last, is a region if it has 2 to 120 words on both sides (`anchoredSide`).
2. The regions are aligned in full with the same dynamic programme, smallest first, up to 600,000 cells in all.
3. The null is made for this search alone. The same stretches of α are aligned with words drawn at random from β, 8 to 40 times according to the size of the regions. The tail is modelled as in the first pass, from the highest chance scores (at most 200). With at least 30 of them the decay λ is fitted by maximum likelihood and lowered to its one-sided 95 % bound; the value used is this bound, but at least the first pass's λ and at most 1.5 per bit. With fewer than 30 the first pass's λ is used.
4. An alignment is reported if its E-value, counted in these gaps only, is within the chosen level. Such matches are marked (`Match.anchored`; "second pass" in the interface, `pass` = 2 in the tables).

The E-values of the two passes answer different questions. The first counts chance alignments in the comparison of everything with everything. The second counts them in the gaps between neighbouring parallels, a far smaller space that the first pass has selected. A second-pass match is therefore to be read as "a parallel where one was to be expected", and the mark is there so that the reader can tell the two apart. The pass can be switched off (Advanced settings; `anchored: false`).

## 6. Similarity

For SIA, "similarity" is the share of the two spans' information carried by the words matched across them, each weighted by its kernel value. It describes closeness. Significance (the E-value) is what decides whether a passage is reported.

## 7. Evaluation

**Data.** All texts are from Coptic SCRIPTORIUM (Zeldes & Schroeder 2016).

- **Real (gold = verse numbers).**
  - Sahidic Mark (Sahidica, ed. Wells) against Bohairic Mark (Horner).
  - Sahidic against Bohairic 1 Corinthians.
- **Synthetic Coptic.** Eighty biblical quotations (Sahidic Mark and 1 Corinthians, 6–60 words) were planted:
  - verbatim in a carrier of Shenoute and Besa (α, about 15,000 words);
  - altered in a carrier of the Apophthegmata Patrum and saints' lives (β, about 26,000 words), in a different order;
  - with 20 one-sided decoys in each carrier.

  The changes to the β copies are Sahidic orthographic variants (vowel interchange, ϯ/ⲧⲓ, assimilation, aspirates, doubled vowels, supralinear strokes, nomina sacra), substitutions, omissions, additions, transpositions and re-division of bound groups. There are four levels: light, medium, heavy, and re-division ("reseg").

  Carrier sentences with natural parallels (to each other or to the sources, found by two detectors) were removed. Quotations share no word trigram with one another.
- **Synthetic Greek.** The same design with SBL Greek: carriers from 1 Corinthians, quotations from Mark, with iotacism, accent loss, movable ν and the same edit operations.
- **Commentary (added in 3.11).** A β that quotes α as a commentary does. α is Sahidic Mark, one verse a line (8,367 words). β takes every third verse of at least six words, in order (217 quotations; 4,953 words): one or two sentences of Shenoute or Besa, then the quotation, with one word in six changed in a vowel (ⲉ/ⲏ, ⲟ/ⲱ, ⲓ/ⲉⲓ). Of the verses of twelve words or more, two in five are quoted only in their first or second half. Gold is the quoted stretch of α against its quotation in β. The development set uses another random seed.

**Metrics.**

- Synthetic sets: a planted pair counts as found if a reported passage overlaps it on both sides. A passage counts as correct if it overlaps a planted pair on both sides. F1 is computed from pair recall and passage precision.
- Real sets: token-level recall and precision of verse correspondence.
- Commentary set: as for the synthetic sets, and in addition at the level of words. Token recall is the share of the quoted words that lie in a passage on a planted pair. Token precision is the share of the reported words that belong to a quotation. Recall is close to 1 on this set, so token precision is the figure of interest: it falls when a match carries the commentator's words or the neighbouring verse along.

Parameter values were chosen on development sets: synthetic sets drawn with other random seeds, and the 1 Corinthians pair. The Mark pair was also inspected during development (its missed verses motivated the learned correspondences, and its overlapping matches the rule against overlap), so the real pairs are not strictly held out; the synthetic test sets are. The cuts of 3.11 (`bridge`, `trim`, `trimLen`) were chosen on the development commentary set and on 1 Corinthians.

**Results (F1).**

- *previous default*: Levenshtein, window 4, threshold 60 %;
- *best single setting*: the best (measure, window, threshold) over all sets, which is Levenshtein, window 6, threshold 60 %;
- *oracle*: the best measure and setting chosen separately for each test set with hindsight. This is an upper bound that no user could reach.

| set | previous default | best single setting | oracle | **SIA** |
|---|---|---|---|---|
| Coptic, light | 0.392 | 0.933 | 1.000 | **0.994** |
| Coptic, medium | 0.527 | 0.955 | 0.981 | **0.994** |
| Coptic, heavy | 0.565 | 0.949 | 0.949 | **0.981** |
| Coptic, re-division | 0.533 | 0.945 | 0.960 | **0.974** |
| Greek, light | 0.743 | 0.977 | 1.000 | **1.000** |
| Greek, medium | 0.888 | 0.978 | 0.983 | **1.000** |
| Greek, heavy | 0.860 | 0.957 | 0.969 | **0.983** |
| Sahidic–Bohairic Mark | 0.399 | 0.419 | 0.609 | **0.903** |
| Sahidic–Bohairic 1 Cor. | 0.548 | 0.584 | 0.779 | **0.960** |
| mean | 0.606 | 0.855 | 0.914 | **0.977** |

The SIA column is version 3.11.0. Versions 3.6 to 3.10 had 0.901 for Mark, 0.950 for 1 Corinthians and a mean of 0.975; the seven synthetic sets are unchanged.

**What 3.11 changed.**

| | 3.10 | 3.11 |
|---|---|---|
| Mark: recall / precision / F1 | 0.841 / 0.970 / 0.901 | 0.845 / 0.971 / 0.903 |
| 1 Corinthians: recall / precision / F1 | 0.918 / 0.984 / 0.950 | 0.937 / 0.985 / 0.960 |
| Mark: pairs of matches that overlap on both sides | 30 | 0 |
| Commentary: token recall | 0.992 | 0.998 |
| Commentary: token precision | 0.739 | 0.931 |
| Commentary: passage precision | 0.824 | 0.818 |

Passage precision on the commentary set is bounded by Mark itself. Of the 49 passages of 3.11 that lie on no planted pair, 41 set a quotation against another verse of Mark that shares its wording (ⲓⲁⲕⲱⲃⲟⲥ ⲡϣⲏⲣⲉ ⲛⲍⲉⲃⲉⲇⲁⲓⲟⲥ, ⲉϥϫⲱ ⲙⲙⲟⲥ ϫⲉ …).

**Ablations (mean F1 of the nine sets; version 3.11.0).**

| variant | mean F1 | notes |
|---|---|---|
| SIA | 0.977 | commentary token precision 0.931 |
| without learned correspondences | 0.966 | Mark 0.838, 1 Cor. 0.929 |
| without merge moves | 0.941 | re-division 0.726, Coptic heavy 0.921 |
| without nomina sacra | 0.976 | |
| bigram-preserving null | 0.850 | |
| one null replicate | 0.973 | |
| E ≤ 0.1 | 0.966 | |
| E ≤ 10⁻³ | 0.974 | |
| without the second pass | 0.976 | 1 Cor. 0.959; two matches fewer in Mark, one in 1 Cor. |
| without trimming | 0.977 | Mark 0.908, 1 Cor. 0.962; commentary token precision 0.899 |
| without the bridge cut | 0.977 | Mark 0.905, 1 Cor. 0.959; commentary token precision 0.864 |
| without trimming and bridge cut | 0.977 | Mark 0.911, 1 Cor. 0.960; commentary token precision 0.741 |

Three things follow from the last four rows.

- The gain on the real pairs (Mark 0.901 → 0.911, 1 Corinthians 0.950 → 0.960 before the cuts) comes almost entirely from the rule against overlap, which no longer drops pieces where regions meet.
- Trimming and the bridge cut raise the token precision on the commentary set from 0.741 to 0.931. On Mark they cost 0.008 F1 (0.911 → 0.903). The verse gold counts a word as found when it lies in a match that reaches its verse in the other witness, so it rewards a match for every unmatched word it carries along inside the right verse; the commentary gold does not. We took the cleaner limits.
- The second pass adds little at the default level: three matches in the two real pairs, all in the right verse. At E ≤ 1 it adds 19 in Mark (all in the right verse) and 3 in 1 Corinthians (two in the right verse, one in the next).

**Time.** On one core, SIA takes 1–4 s for the benchmark pairs (Levenshtein 0.1–0.9 s) and 12 s for two witnesses of 100,000 words (Levenshtein 4 s); 3.11 is as fast as 3.10 within the variation between runs. Version 3.11.1 changes only the bookkeeping of the search (an array for the covered diagonals, a typed-array sort of the pieces before chaining, no memo of word pairs in the kernel, a bit filter for neighbours) and gives identical results on every pair compared (`bench/sia/compare.cjs`: the ten examples of the app and the local pairs of `gen_local.py`, 40 runs; and an English pair of 29,000 × 27,000 words, 3 runs). It is about a third faster: medians of three runs, made-up pairs of about 3,600, 23,500 and 111,000 words a witness 0.72 → 0.55 s, 3.75 → 2.43 s and 16.9 → 11.3 s (`results/speed_3.11.1.jsonl`). The benchmark above was not run again for 3.11.1. For 300,000 words 3.6 took 28 s (Levenshtein 14 s); this was not measured again. Version 3.13 is faster again on one core, with identical results (an origin key per cell of the alignment instead of two numbers, no traceback in the null searches, a letter mask before the merge moves, a hash table for similar words, the chaining searched by diagonal): medians of three runs, 3.12 → 3.13, the complete examples of the app 3.7 → 2.9 s (Bohairic Gospels), 3.3 → 2.4 s (Greek Gospels), 5.5 → 3.8 s (John) and 6.7 → 5.1 s (Coptic Psalter), the made-up pairs of 23,500 and 111,000 words 2.2 → 1.5 s and 11.2 → 6.7 s (`results/speed_3.13.0.jsonl`); the benchmark above gives the same figures as with 3.11.1 (`results/sia_3.13.0.jsonl`). On several cores it shares a comparison among helpers (above). From the time of each job on its own, four helpers would take the complete examples to 0.8, 0.8, 1.3 and 1.7 s and six helpers to 0.7, 0.7, 1.1 and 1.4 s (one worker in the same run: 2.0, 2.2, 3.9 and 4.8 s); this is an estimate, not a measurement on several cores (`results/parallel_3.13.0.jsonl`). The other measures remain available and are faster on very long texts.

**Limitations.**

- The synthetic changes are generated, not observed.
- The verse gold of the real sets rewards correspondences, not the exact extent of a parallel.
- Learned correspondences come from the same comparison that is then tested. The null is recalibrated with the learned kernel, but the selection is not part of the null.
- A very short shared phrase made of frequent words is rarely significant, by design.
- The planted pairs that SIA still misses (Coptic medium, heavy and re-division, Greek heavy) are missed for want of significance, not of search: at E ≤ 1 recall on these four sets is 0.99 to 1.00, while passage precision falls to 0.87–0.90 for Coptic (0.97 for Greek).
- Inside one alignment, words can be set opposite each other that do not correspond (a phrase of one verse against a similar phrase of the next). The cuts remove long stretches of this kind, not short ones.
- The significance of the second pass is conditional on the first: its regions are chosen by matches already found. It is reported apart for that reason.

## 8. Relation to earlier work

Local alignment with statistics borrowed from biology has been applied to text reuse before:

- BLAST on character-encoded text: Vesanto et al. 2017; Harris et al. 2020;
- passim's n-gram candidates and Smith–Waterman alignment: Smith et al. 2014;
- Smith–Waterman over embedding similarities with Gumbel p-values from unrelated books: Pial & Skiena 2023 (GNAT).

What SIA adds, as far as we know in this combination, is:

- word-level scores in bits from information weights and an orthographic kernel;
- alignment moves for different word division (bound groups);
- an E-value calibrated for each comparison against its own shuffled witness, computed in the browser;
- correspondences learned from the significant alignments of the two texts and fed back into the search;
- a second, exhaustive alignment of the gaps between neighbouring parallels, with a null and an E-value of its own.

## References

- Altschul, S. F. & Erickson, B. W. 1985. Significance of nucleotide sequence alignments: a method for random sequence permutation that preserves dinucleotide and codon usage. *Molecular Biology and Evolution* 2: 526–538.
- Gotoh, O. 1982. An improved algorithm for matching biological sequences. *Journal of Molecular Biology* 162: 705–708.
- Harris, M., Levene, M., Zhang, D. & Levene, D. 2020. Comparing "parallel passages" in digital archives. *Journal of Documentation* 76(1): 271–289.
- Henikoff, S. & Henikoff, J. G. 1992. Amino acid substitution matrices from protein blocks. *PNAS* 89: 10915–10919.
- Hyyrö, H. 2003. A bit-vector algorithm for computing Levenshtein and Damerau edit distances. *Nordic Journal of Computing* 10: 29–39.
- Karlin, S. & Altschul, S. F. 1990. Methods for assessing the statistical significance of molecular sequence features by using general scoring schemes. *PNAS* 87: 2264–2268.
- Myers, G. 1999. A fast bit-vector algorithm for approximate string matching based on dynamic programming. *Journal of the ACM* 46: 395–415.
- Pial, T. & Skiena, S. 2023. GNAT: A General Narrative Alignment Tool. arXiv:2311.03627.
- Shmidman, A., Koppel, M. & Porat, E. 2016. Identification of parallel passages across a large Hebrew/Aramaic corpus. arXiv:1602.08715.
- Smith, D. A., Cordell, R., Dillon, E. M., Stramp, N. & Wilkerson, J. 2014. Detecting and modeling local text reuse. *JCDL 2014*.
- Smith, T. F. & Waterman, M. S. 1981. Identification of common molecular subsequences. *Journal of Molecular Biology* 147: 195–197.
- Vesanto, A., Nivala, A., Rantala, H., Salakoski, T., Salmi, H. & Ginter, F. 2017. Applying BLAST to text reuse detection in Finnish newspapers and journals, 1771–1910. *NoDaLiDa 2017 Workshop on Processing Historical Language*.
- Wilson, D. B. 1996. Generating random spanning trees more quickly than the cover time. *STOC 1996*.
- Zeldes, A. & Schroeder, C. T. 2016. An NLP pipeline for Coptic. *LaTeCH 2016*.
