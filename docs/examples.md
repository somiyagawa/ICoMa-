# Examples

ICoMa offers two kinds of sample pairs under **Example** above the text boxes.

- **Complete texts (long examples).** Four pairs of real texts of 9,600 to 25,600 words a witness, in which one text reuses or renders the other. They are not part of the page: each is fetched from `public/examples/<id>.json` when chosen (about 70 to 220 KB as transferred, compressed). They show what the methods do at the scale of real work: significance, the correspondences SIA learns, transpositions, the index locorum, the charts.
- **Short examples.** Ten pairs of a few lines each, in ten languages and scripts, part of the page. They load at once and are meant for a first look at the interface. They were written or excerpted for demonstration.

## The complete texts

Every line of both witnesses opens with its reference (`1:1 …`). ICoMa reads such references as citations: it shows them as verse numbers, cites matches by them in the tables and the index locorum, and leaves them out of the collation.

| Example | α | β | Words (α + β) | Lines (α + β) | Licence |
|---|---|---|---|---|---|
| Coptic Psalter | Psalms, Sahidic | Psalms, Bohairic | 22,101 + 25,553 | 2,531 + 2,314 | CC BY-SA 4.0 |
| Coptic Gospels | Mark, Bohairic | Matthew, Bohairic | 9,630 + 15,692 | 676 + 1,071 | CC BY-SA 4.0 |
| Greek Gospels | Mark (Nestle 1904) | Matthew (Nestle 1904) | 11,277 + 18,299 | 674 + 1,068 | CC0 1.0 / public domain |
| English Bibles | John, Tyndale | John, King James | 19,100 + 19,165 | 879 + 879 | Public domain |

### Coptic Psalter (Sahidic and Bohairic)

All 151 psalms in two dialects: the same text, translated and transmitted separately.

- α: the Sahidic Psalter of the Göttingen Coptic Old Testament project (CoptOT), corpus `sahidic.ot` of Coptic SCRIPTORIUM, corpora release 6.2; annotation by Frank Feder, So Miyagawa, Elizabeth Platte, Caroline T. Schroeder and Amir Zeldes. The text is given in the edition's own spelling (layer `orig_group`), with the nomina sacra abbreviated (ⲭ︤ⲣ︦ⲥ︥).
- β: the Bohairic Psalter from the Marcion project (Hany Takla), corpus `bohairic.ot` of Coptic SCRIPTORIUM; annotation by Nina Speranskaja, Nicholas Wagner and Amir Zeldes. Normalised spelling (layer `norm_group`; the corpus has no other).
- Licence: CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/).

The two editions number verses differently. The Sahidic counts a psalm's heading as verse 1 (and 2), as in Rahlfs' Septuagint; the Bohairic counts it as verse 0. Bohairic 50:1 is therefore Sahidic 50:3. The index locorum shows where the two numberings meet.

With SIA (defaults: E ≤ 0.01): 1,301 alignments, covering 93 % of α's words and 91 % of β's. SIA learns 60 correspondences of the two dialects, among them ⲡϫⲟⲉⲓⲥ ~ ⲡϭⲟⲓⲥ, ⲛⲑⲉ ~ ⲙⲫⲣⲏϯ, ⲉϩⲣⲁⲓ ~ ⲉϩⲣⲏⲓ and ⲥⲱⲧⲙ ~ ⲥⲱⲧⲉⲙ.

### Coptic Gospels (Mark and Matthew, Bohairic)

Matthew took over most of Mark, often word for word, in another order and with his own additions. Both witnesses come from the same translation, so what is shown is Matthew's use of Mark as the Bohairic translators rendered it.

- α and β: the Bohairic New Testament from the Marcion project (Hany Takla), corpus `bohairic.nt` of Coptic SCRIPTORIUM; annotation by Nina Speranskaja, Nicholas Wagner and Amir Zeldes. Normalised spelling.
- Licence: CC BY-SA 4.0.

With SIA: 464 alignments covering 56 % of Mark's words and 36 % of Matthew's; 6 of them from the second pass between neighbouring parallels; 10 learned correspondences (ⲁϥⲓ ~ ⲉⲧⲁϥⲓ, ⲛⲁⲩϫⲱ ~ ⲉⲩϫⲱ and others).

### Greek Gospels (Mark and Matthew, Nestle 1904)

The same relation in the Greek original.

- α and β: Eberhard Nestle, Η ΚΑΙΝΗ ΔΙΑΘΗΚΗ (1904), public domain. Digital text with morphology by Ulrik Sandborg-Petersen, biblicalhumanities.org (https://github.com/biblicalhumanities/Nestle1904, `morph/Nestle1904.csv`), CC0 1.0.
- The source writes acute accents with the oxia code points (U+1F71 …); the example gives the text in Unicode NFC, in which they are the tonos forms. Nothing else is changed.

With SIA: 582 alignments covering 57 % of Mark's words and 36 % of Matthew's; 6 from the second pass; 4 learned correspondences (εὐθὺς ~ εὐθέως and others).

### English Bibles (John: Tyndale and King James)

The translators of 1611 kept much of William Tyndale's wording. The pair shows how much, and what changed besides the spelling.

- α: Tyndale's New Testament in its original spelling, CrossWire SWORD module "Tyndale" (William Tyndale Bible, 1525/1530), public domain.
- β: King James Version (1611), Pure Cambridge Edition, CrossWire SWORD module "KJVPCE", public domain. (In the United Kingdom the printing of the King James Version is governed by the Crown's letters patent.) The paragraph signs (¶) of the edition are kept.
- Both via scrollmapper/bible_databases (https://github.com/scrollmapper/bible_databases).

With SIA: 1,504 alignments covering 99 % of both witnesses; 60 learned correspondences, mostly of spelling (worlde ~ world, Iewes ~ Jews, thinges ~ things, Verely ~ Verily).

### Time

On one core, SIA takes 3 s for each pair of Gospels, 5 s for the English pair and 7 s for the Psalter (Node, the machine of `bench/sia`). In a browser on a desktop computer the whole collation, with the charts, takes 4 to 8 s; on phones and slower computers it takes longer. The other methods remain available.

## Licences

The files in `public/examples/` carry the licences of their sources, given above and in each file (`license`, `licenseUrl`, `source`). They are not covered by ICoMa's own licence (CC BY 4.0). The Coptic texts may be shared and adapted under CC BY-SA 4.0 with attribution to the sources named above; the Greek and English texts are in the public domain.

When a long example is in the text boxes, ICoMa shows its sources and licence above them.

## Links

A link to a comparison of a long example names the example instead of carrying its text (`e` in the link). It stays short, and the example is fetched when the link is opened. Once the text in a box is changed it is no longer the example, and a link carries the text again (up to the usual limit).

## Rebuilding the files

The files are made by `scripts/examples/build_long_examples.py` from these sources (revisions used: Coptic SCRIPTORIUM corpora `6fb5145`, Nestle1904 `713f28a`, bible_databases `59b18c5`):

```bash
mkdir -p src && cd src
git clone -q --filter=blob:none --no-checkout --depth 1 https://github.com/CopticScriptorium/corpora cs
for f in sahidic.ot/sahidic.ot_TT.zip bohairic.ot/bohairic.ot_TT.zip bohairic.nt/bohairic.nt_TT.zip; do
  git -C cs show HEAD:$f > $(basename $f); done
git clone -q --filter=blob:none --no-checkout --depth 1 https://github.com/biblicalhumanities/Nestle1904 n1904
git -C n1904 show HEAD:morph/Nestle1904.csv > Nestle1904.csv
git clone -q --filter=blob:none --no-checkout --depth 1 https://github.com/scrollmapper/bible_databases bd
for t in Tyndale KJVPCE; do git -C bd show HEAD:formats/json/$t.json > $t.json; done
cd .. && python3 scripts/examples/build_long_examples.py src public/examples
```

The script takes the verses as they are, writes one verse a line with its reference, and prints the counts that `services/longExamples.ts` lists for the menu; `e2e/unit_services.ts` checks that the two agree.

## Not used

The Sahidic New Testament of Coptic SCRIPTORIUM (J. Warren Wells' Sahidica) is licensed for academic use only and is not offered here. The Sahidic–Bohairic benchmark of `bench/sia` uses it and publishes scores only.
