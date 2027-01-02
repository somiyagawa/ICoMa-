# Examples

ICoMa offers two kinds of sample pairs under **Example** above the text boxes.

- **Complete texts (long examples).** Ten pairs of real texts in nine languages and seven scripts — Coptic, Greek, English, Hebrew, Syriac, Latin, French, Chinese and Japanese — of 9,000 to 32,000 words or characters a witness, in which one text reuses, revises or renders the other. They are not part of the page: each is fetched from `public/examples/<id>.json` when chosen (about 40 to 220 KB as transferred, compressed). They show what the methods do at the scale of real work: significance, the correspondences SIA learns, transpositions, the index locorum, the charts.
- **Short examples.** Ten pairs of a few lines each, in ten languages and scripts, part of the page. They load at once and are meant for a first look at the interface. They were written or excerpted for demonstration.

## The complete texts

Every line of both witnesses opens with its reference (`1:1 …`). ICoMa reads such references as citations: it shows them as verse numbers, cites matches by them in the tables and the index locorum, and leaves them out of the collation.

| Example | α | β | Words (α + β) | Lines (α + β) | Licence |
|---|---|---|---|---|---|
| Coptic Psalter | Psalms, Sahidic | Psalms, Bohairic | 22,101 + 25,553 | 2,531 + 2,314 | CC BY-SA 4.0 |
| Coptic Gospels | Mark, Bohairic | Matthew, Bohairic | 9,630 + 15,692 | 676 + 1,071 | CC BY-SA 4.0 |
| Greek Gospels | Mark (Nestle 1904) | Matthew (Nestle 1904) | 11,277 + 18,299 | 674 + 1,068 | CC0 1.0 / public domain |
| English Bibles | John, Tyndale | John, King James | 19,100 + 19,165 | 879 + 879 | Public domain |
| Hebrew Bible | 1 Kings (Leningrad Codex) | 2 Chronicles (Leningrad Codex) | 11,352 + 11,511 | 817 + 822 | Public domain |
| Syriac Gospels | Mark, Peshitta | Matthew, Peshitta | 9,490 + 15,071 | 677 + 1,071 | Public domain |
| Latin Vulgate | John, Sistine Vulgate (1590) | John, Clementine Vulgate (1592) | 14,119 + 14,092 | 880 + 879 | Public domain |
| French Bibles | John, Geneva (1669) | John, Martin (1744) | 18,632 + 19,111 | 879 + 879 | Public domain |
| Chinese Bibles | Mark, Wenli Union (文理和合) | Mark, Mandarin Union (官話和合) | 11,512 + 17,707 characters | 678 + 678 | Public domain |
| Japanese Bibles | Mark, Taishō (文語訳 1917) | Mark, Colloquial (口語訳 1954) | 24,191 + 31,800 characters | 678 + 678 | Public domain |

Words are counted as separated by spaces; the Chinese and Japanese texts in characters, without punctuation, as ICoMa tokenises them (every character a word; since 3.14.12 the paragraph marks ○ that close 85 verses of the Wenli text count as punctuation).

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

### Hebrew Bible (1 Kings and 2 Chronicles, Leningrad Codex)

The Chronicler retold the history of the kings of Judah from Samuel–Kings, often word for word, leaving out the northern kingdom and adding material of his own: 2 Chronicles 1–9 retells Solomon (1 Kings 3–11), chapters 10–20 Rehoboam to Jehoshaphat (1 Kings 12–22); the rest of 2 Chronicles parallels 2 Kings.

- α and β: Westminster Leningrad Codex (J. Alan Groves Center for Advanced Biblical Research), with vowel points and accents, CrossWire SWORD module "WLC" 2.0 (`DistributionLicense=Public Domain`), via scrollmapper/bible_databases.
- The reader runs from right to left. SIA compares words without their points and accents (its own folding); no normalisation needs to be chosen.

With SIA: 610 alignments covering 33 % of 1 Kings' words and 31 % of 2 Chronicles'; 10 learned correspondences, among them the Chronicler's יהוה ~ האלהים (the others are less telling).

### Syriac Gospels (Mark and Matthew, Peshitta)

Matthew's use of Mark, as in the Coptic and Greek pairs, in the Syriac Peshitta (unvocalised). The reader runs from right to left.

- α and β: Syriac Peshitta, CrossWire SWORD module "Peshitta" 2.0 (`DistributionLicense=Public Domain`), via scrollmapper/bible_databases.

With SIA: 490 alignments covering 61 % of Mark's words and 39 % of Matthew's; 5 from the second pass; 7 learned correspondences.

### Latin Vulgate (John: Sistine 1590 and Clementine 1592)

The Vulgate of Sixtus V (1590) was withdrawn after his death and replaced by the edition of Clement VIII (1592). The pair shows two editions of one text: every word corresponds, and the readings in which they differ — about a hundred verses of John, such as *peccata* / *peccatum mundi* (1:29), *Ioanna* / *Jona* (1:42), *haec* / *hoc* (2:12) — stand in the apparatus.

- α: Vulgata Sistina, CrossWire SWORD module "VulgSistine" 1.0.2 (`DistributionLicense=Public Domain`).
- β: Vulgata Clementina, The Clementine Vulgate Project, CrossWire SWORD module "VulgClementine" 2.0.1 (`DistributionLicense=Public Domain`).
- Both via scrollmapper/bible_databases. The two digital texts follow different spelling conventions (α: *Iesus*, *haec*; β: *Jesus*, *hæc*), which are not readings of the editions. With the normalisation **Latin u/v · i/j** (Advanced settings) they count as the same word.

With SIA: 1,116 alignments covering all words of both; 34 learned correspondences, all of them spellings of the digital texts (Haec ~ Hæc, Iudaei ~ Judæi). With Latin u/v · i/j: 1,043 alignments, nothing left to learn.

### French Bibles (John: Geneva 1669 and Martin 1744)

David Martin revised the Geneva Bible for the French Reformed churches. Like the English pair, it shows how much of the older wording a revision kept, and what changed besides the spelling.

- α: Le Nouveau Testament de la Bible de Genève (1669), CrossWire SWORD module "FreGeneve1669" 2.3 (`DistributionLicense=Public Domain`). The digital text writes the long s (ſ) as f (*Jefus*, *eft*).
- β: Bible David Martin (1744), CrossWire SWORD module "FreBDM1744" 2.0 (`DistributionLicense=Public Domain`).
- Both via scrollmapper/bible_databases.

With SIA: 2,798 alignments covering 99 % of α's words and 98 % of β's; 60 learned correspondences, mostly of spelling (Jefus ~ JESUS, eft ~ est, eftoit ~ était, avoit ~ avait).

### Chinese Bibles (Mark: Wenli and Mandarin Union Version)

The Union Version was made by one committee in two registers: literary Chinese (文理和合, 1919) and Mandarin (官話和合, 1919). Compared character by character, the pair shows how far the two follow each other and lets SIA learn the correspondences of the registers from the texts themselves.

- α: 聖經 (文理和合), CrossWire SWORD module "ChiUnL" 1.0 (from Wikisource; `DistributionLicense=Public Domain`).
- β: 和合本 (traditional characters), CrossWire SWORD module "ChiUn" 3.1 (from bible.fhl.net; `Copyright=Public Domain`). The source separates words with spaces (its editors' segmentation); they are removed, as the Wenli text and the printed editions have none.
- Both via scrollmapper/bible_databases.

With SIA: 830 alignments covering 78 % of α's characters and 65 % of β's; 11 from the second pass; 60 learned correspondences, led by 曰 ~ 說, 之 ~ 的, 於 ~ 在, 爾 ~ 你, 自 ~ 從, 至 ~ 到 and 帝 ~ 神 (上帝 ~ 神).

### Japanese Bibles (Mark: 文語訳 1917 and 口語訳 1954)

The Gospel of Mark in literary Japanese (the Taishō revision, 大正改訳, 1917) and in the colloquial translation of 1954 (口語訳). Japanese is compared character by character, kana included.

- α: 大正改訳「新約聖書」(1950 printing), CrossWire SWORD module "JapBungo" 2.0 (`DistributionLicense=Public Domain`).
- β: 口語訳「聖書」(1954/1955), CrossWire SWORD module "JapKougo" 1.1 (`DistributionLicense=Public Domain`).
- Both via scrollmapper/bible_databases.

With SIA: 3,449 alignments covering 75 % of α's characters and 65 % of β's; 34 from the second pass; 60 learned correspondences. Since every character is a word, these mix the old and new forms of characters (學 ~ 学, 會 ~ 会, 國 ~ 国) and the old kana spelling (へ ~ え) with grammatical endings (ふ ~ た, り ~ っ) that correspond only as parts of words.

### Time

On one core, SIA takes 3 s for each pair of Gospels, 5 s for the English pair and 7 s for the Psalter (Node, the machine of `bench/sia`); on the machine of the scheduled runs (3.14.0) 2.6 s for the Chinese pair, 2.9 s for the Syriac, 3.5 s for the Hebrew, 3.8 s for the Latin, 4.7 s for the Japanese and 6.5 s for the French. In a browser on a desktop computer the whole collation, with the charts, takes 4 to 8 s; on phones and slower computers it takes longer. The other methods remain available.

## Licences

The files in `public/examples/` carry the licences of their sources, given above and in each file (`license`, `licenseUrl`, `source`). They are not covered by ICoMa's own licence (CC BY 4.0). The Coptic texts may be shared and adapted under CC BY-SA 4.0 with attribution to the sources named above; the Greek, English, Hebrew, Syriac, Latin, French, Chinese and Japanese texts are in the public domain (for the CrossWire modules, as their `DistributionLicense` states).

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
for t in Tyndale KJVPCE WLC Peshitta VulgSistine VulgClementine FreGeneve1669 FreBDM1744 ChiUnL ChiUn JapBungo JapKougo; do
  git -C bd show HEAD:formats/json/$t.json > $t.json; done
cd .. && python3 scripts/examples/build_long_examples.py src public/examples
# or only some: python3 scripts/examples/build_long_examples.py src public/examples hebrew_kings,chinese_union
```

The licences of the CrossWire modules were read from their configuration files (`https://crosswire.org/ftpmirror/pub/sword/raw/mods.d/<module>.conf`, `DistributionLicense`) on 2026-12-20.

The script takes the verses as they are, writes one verse a line with its reference, and prints the counts that `services/longExamples.ts` lists for the menu; `e2e/unit_services.ts` checks that the two agree.

## Not used

The Sahidic New Testament of Coptic SCRIPTORIUM (J. Warren Wells' Sahidica) is licensed for academic use only and is not offered here. The Sahidic–Bohairic benchmark of `bench/sia` uses it and publishes scores only.
