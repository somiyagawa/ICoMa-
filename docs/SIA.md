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
5. **Pieces.** An alignment is cut wherever one witness has four or more words the other lacks, such as commentary between two quotations. Long alignments are also cut at sentence or verse ends. Pieces keep the E-value of the whole alignment.

## 3. Significance

The same search is run three times against β with its words in random order (a uniform permutation; for long witnesses, random stretches of at most 25,000 words, with the expected counts scaled by the size of the search space). The highest 200 chance scores are taken. Their exceedances over the 200th, *u*, are fitted with an exponential tail (maximum likelihood), so that

  E(S) = (K / R) · exp(−λ (S − u))   for S ≥ u,

and the empirical count is used below *u*. *E* is the number of alignments at least as strong expected by chance in a comparison of this size. SIA reports alignments with *E ≤ 0.01* by default, and the user can choose 1, 0.1, 0.01, 10⁻³ or 10⁻⁶.

A null that keeps β's word bigrams (Altschul & Erickson 1985, Euler path drawn with Wilson's algorithm) is also implemented (`nullModel: 'bigram'`). It is not the default. In text, most bigrams occur only once, so such a shuffle reproduces most rare-word sequences, including real borrowings, verbatim. That inflates every E-value (benchmark mean F1 0.849 against 0.975).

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

## 5. Similarity

For SIA, "similarity" is the share of the two spans' information carried by the words matched across them, each weighted by its kernel value. It describes closeness. Significance (the E-value) is what decides whether a passage is reported.

## 6. Evaluation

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

**Metrics.**

- Synthetic sets: a planted pair counts as found if a reported passage overlaps it on both sides. A passage counts as correct if it overlaps a planted pair on both sides. F1 is computed from pair recall and passage precision.
- Real sets: token-level recall and precision of verse correspondence.

Parameter values were chosen on development sets: synthetic sets drawn with other random seeds, and the 1 Corinthians pair. The Mark pair was also inspected during development (its missed verses motivated the learned correspondences), so the real pairs are not strictly held out; the synthetic test sets are.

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
| Sahidic–Bohairic Mark | 0.399 | 0.419 | 0.609 | **0.901** |
| Sahidic–Bohairic 1 Cor. | 0.548 | 0.584 | 0.779 | **0.950** |
| mean | 0.606 | 0.855 | 0.914 | **0.975** |

**Ablations (mean F1).**

| variant | mean F1 | notes |
|---|---|---|
| SIA | 0.975 | |
| without learned correspondences | 0.964 | Mark 0.824 |
| without merge moves | 0.940 | re-division 0.726 |
| without nomina sacra | 0.974 | |
| bigram-preserving null | 0.849 | |
| one null replicate | 0.970 | |
| E ≤ 0.1 | 0.964 | |
| E ≤ 10⁻³ | 0.972 | |

**Time.** On one core, SIA takes 1–4 s for the benchmark pairs (Levenshtein 0.1–0.9 s), 12 s for two witnesses of 100,000 words and 28 s for 300,000 words (Levenshtein 4 s and 14 s). The other measures remain available and are faster on very long texts.

**Limitations.**

- The synthetic changes are generated, not observed.
- The verse gold of the real sets rewards correspondences, not the exact extent of a parallel.
- Learned correspondences come from the same comparison that is then tested. The null is recalibrated with the learned kernel, but the selection is not part of the null.
- A very short shared phrase made of frequent words is rarely significant, by design.

## 7. Relation to earlier work

Local alignment with statistics borrowed from biology has been applied to text reuse before:

- BLAST on character-encoded text: Vesanto et al. 2017; Harris et al. 2020;
- passim's n-gram candidates and Smith–Waterman alignment: Smith et al. 2014;
- Smith–Waterman over embedding similarities with Gumbel p-values from unrelated books: Pial & Skiena 2023 (GNAT).

What SIA adds, as far as we know in this combination, is:

- word-level scores in bits from information weights and an orthographic kernel;
- alignment moves for different word division (bound groups);
- an E-value calibrated for each comparison against its own shuffled witness, computed in the browser;
- correspondences learned from the significant alignments of the two texts and fed back into the search.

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
