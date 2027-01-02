"""Build ICoMa's long examples (complete texts) from openly licensed sources.

Usage:  python3 scripts/examples/build_long_examples.py SRC public/examples [id,id,...]

With a list of ids, only those examples are built (and only their sources are needed).

SRC holds the source files, fetched as described in docs/examples.md:
  sahidic.ot_TT.zip, bohairic.ot_TT.zip, bohairic.nt_TT.zip   Coptic SCRIPTORIUM corpora (TreeTagger SGML)
  Nestle1904.csv                                              biblicalhumanities.org Nestle 1904 morphology (CC0)
  Tyndale.json, KJVPCE.json                                   scrollmapper/bible_databases (CrossWire modules)
  WLC.json, VulgSistine.json, VulgClementine.json, ChiUnL.json, ChiUn.json, JapBungo.json, JapKougo.json,
  Peshitta.json, FreGeneve1669.json, FreBDM1744.json          the same (3.14.0)

Each example is one JSON file: both witnesses as text, one verse a line, every line opening with
its reference ("1:1 …"), which ICoMa reads as a citation and leaves out of the collation. The
text of the sources is taken as it is (in Unicode NFC): no spelling is changed, nothing is added. The one
exception: the Mandarin Union Version's source separates words with spaces (its editors' segmentation),
which are removed, as the Wenli text and the printed editions have none.

Texts in Chinese characters and Japanese kana are counted in characters (punctuation left out), as ICoMa
tokenises them; the others in words separated by spaces.
"""
import csv
import io
import json
import re
import sys
import unicodedata
import zipfile
from pathlib import Path

SRC = Path(sys.argv[1])
OUT = Path(sys.argv[2])
OUT.mkdir(parents=True, exist_ok=True)
ONLY = set(sys.argv[3].split(',')) if len(sys.argv) > 3 else None

COPTIC = re.compile(r'[Ⲁ-⳿Ϣ-ϯ]')
ATTR = re.compile(r'(\w+)="([^"]*)"')


def tt_book(zip_name, prefix, layer):
    """Verses of one book from a Coptic SCRIPTORIUM TT archive: [(chapter, verse, [words])].
    `layer` is 'orig_group' (the edition's own spelling) or 'norm_group' (normalised)."""
    verses = []
    with zipfile.ZipFile(SRC / zip_name) as z:
        names = [n for n in z.namelist() if re.search(rf'(^|/){re.escape(prefix)}_\d+\.tt$', n)]
        names.sort(key=lambda n: int(re.search(r'_(\d+)\.tt$', n).group(1)))
        for name in names:
            chapter = int(re.search(r'_(\d+)\.tt$', name).group(1))
            cur = None
            for line in io.TextIOWrapper(z.open(name), encoding='utf-8'):
                if line.startswith('<verse_n '):
                    a = dict(ATTR.findall(line))
                    m = re.search(r'(\d+):(\d+)\s*$', a.get('vname', ''))
                    ch, vn = (int(m.group(1)), int(m.group(2))) if m else (chapter, int(a['verse_n']))
                    cur = (ch, vn, [])
                    verses.append(cur)
                elif line.startswith('<norm_group ') and cur is not None:
                    a = dict(ATTR.findall(line))
                    w = a.get(layer) or a.get('norm_group', '')
                    if w:
                        cur[2].append(w)
    # a verse needs at least one Coptic letter ("…" marks a lost verse in some files)
    return [(c, v, ws) for c, v, ws in verses if any(COPTIC.search(w) for w in ws)]


def nestle(book):
    verses, cur, key = [], None, None
    with open(SRC / 'Nestle1904.csv', encoding='utf-8-sig', newline='') as f:
        for row in csv.DictReader(f, delimiter='\t'):
            b, cv = row['BCV'].split(' ')
            if b != book:
                continue
            if cv != key:
                c, v = cv.split(':')
                key, cur = cv, (int(c), int(v), [])
                verses.append(cur)
            cur[2].append(row['text'])
    return verses


def bible_json(name, book):
    d = json.load(open(SRC / name, encoding='utf-8'))
    return [(c['chapter'], v['verse'], v['text'].split())
            for b in d['books'] if b['name'] == book for c in b['chapters'] for v in c['verses'] if v['text'].strip()]


CJK_SPACE = re.compile(r'(?<=[\u3000-\u30ff\u4e00-\u9fff\uff00-\uffef])\s+(?=[\u3000-\u30ff\u4e00-\u9fff\uff00-\uffef])')


def unspaced(verses):
    """The verses without the spaces a source puts between Chinese characters (one word a verse, then)."""
    return [(c, v, [CJK_SPACE.sub('', ' '.join(ws))]) for c, v, ws in verses]


PARAGRAPH_MARK = '\u25cb'  # ○
NUMERALS = set('0123456789\uff10\uff11\uff12\uff13\uff14\uff15\uff16\uff17\uff18\uff19\u3007零一二三四五六七八九十百千萬万億亿兩两')


def _quiet(ch):
    return ch == PARAGRAPH_MARK or ch.isspace() or unicodedata.category(ch).startswith('P')


def edge_marks(line):
    """Paragraph marks ○ at the start or end of a verse, which ICoMa (3.14.12) counts as punctuation; a ○
    inside the verse, or right beside a numeral at its edge (the zero of 一九○○), is a character
    (services/collationEngine.ts, edgeParagraphMarks)."""
    n = len(line)
    i = 0
    while i < n and _quiet(line[i]):
        i += 1
    if i == n:
        return line.count(PARAGRAPH_MARK)
    s = i
    if line[i] in NUMERALS:
        while s > 0 and line[s - 1] == PARAGRAPH_MARK:
            s -= 1
    j = n - 1
    while j > i and _quiet(line[j]):
        j -= 1
    e = j + 1
    if line[j] in NUMERALS:
        while e < n and line[e] == PARAGRAPH_MARK:
            e += 1
    return line[:s].count(PARAGRAPH_MARK) + line[e:].count(PARAGRAPH_MARK)


def chars_of(verses):
    """Characters of a text in Chinese characters or kana, without spaces, punctuation and the paragraph
    marks ○ at the edges of verses (ICoMa's tokens)."""
    total = 0
    for _, _, ws in verses:
        line = ' '.join(ws)
        total += sum(1 for ch in line if not ch.isspace() and not unicodedata.category(ch).startswith('P')) - edge_marks(line)
    return total


def text_of(verses):
    # Unicode NFC, the form ICoMa works in (the Greek source writes accents with the oxia code points)
    return unicodedata.normalize('NFC', '\n'.join(f'{c}:{v} ' + ' '.join(ws) for c, v, ws in verses))


def words_of(verses):
    return sum(len(ws) for _, _, ws in verses)


CS = 'Coptic SCRIPTORIUM (https://copticscriptorium.org), corpora release 6.2'
EXAMPLES = [
    {
        'id': 'coptic_psalter',
        'alpha': lambda: tt_book('sahidic.ot_TT.zip', '19_Psalms', 'orig_group'),
        'beta': lambda: tt_book('bohairic.ot_TT.zip', '19_Psalmi', 'norm_group'),
        'alphaName': 'Psalms, Sahidic',
        'betaName': 'Psalms, Bohairic',
        'source': {
            'alpha': f'Sahidic Psalter of the Göttingen Coptic Old Testament project (CoptOT), corpus sahidic.ot of {CS}; '
                     'annotation by Frank Feder, So Miyagawa, Elizabeth Platte, Caroline T. Schroeder, Amir Zeldes. '
                     'The edition\'s own spelling (nomina sacra abbreviated).',
            'beta': f'Bohairic Psalter from the Marcion project (Hany Takla), corpus bohairic.ot of {CS}; '
                    'annotation by Nina Speranskaja, Nicholas Wagner, Amir Zeldes. Normalised spelling.',
        },
        'license': 'CC BY-SA 4.0',
        'licenseUrl': 'https://creativecommons.org/licenses/by-sa/4.0/',
        'note': 'The two editions number verses differently: the Sahidic counts a psalm\'s heading as verse 1, '
                'the Bohairic as verse 0.',
    },
    {
        'id': 'coptic_gospels',
        'alpha': lambda: tt_book('bohairic.nt_TT.zip', '02_Mark', 'norm_group'),
        'beta': lambda: tt_book('bohairic.nt_TT.zip', '01_Matthew', 'norm_group'),
        'alphaName': 'Mark, Bohairic',
        'betaName': 'Matthew, Bohairic',
        'source': {
            'alpha': f'Bohairic New Testament from the Marcion project (Hany Takla), corpus bohairic.nt of {CS}; '
                     'annotation by Nina Speranskaja, Nicholas Wagner, Amir Zeldes. Normalised spelling.',
            'beta': 'As α.',
        },
        'license': 'CC BY-SA 4.0',
        'licenseUrl': 'https://creativecommons.org/licenses/by-sa/4.0/',
        'note': 'Matthew took over most of Mark, often word for word, in another order and with his own additions.',
    },
    {
        'id': 'greek_gospels',
        'alpha': lambda: nestle('Mark'),
        'beta': lambda: nestle('Matt'),
        'alphaName': 'Mark (Nestle 1904)',
        'betaName': 'Matthew (Nestle 1904)',
        'source': {
            'alpha': 'Eberhard Nestle, Η ΚΑΙΝΗ ΔΙΑΘΗΚΗ (1904), public domain; digital text with morphology by '
                     'Ulrik Sandborg-Petersen, biblicalhumanities.org (https://github.com/biblicalhumanities/Nestle1904), CC0 1.0.',
            'beta': 'As α.',
        },
        'license': 'CC0 1.0 / public domain',
        'licenseUrl': 'https://creativecommons.org/publicdomain/zero/1.0/',
        'note': 'Matthew took over most of Mark, often word for word, in another order and with his own additions.',
    },
    {
        'id': 'english_bibles',
        'alpha': lambda: bible_json('Tyndale.json', 'John'),
        'beta': lambda: bible_json('KJVPCE.json', 'John'),
        'alphaName': 'John, Tyndale',
        'betaName': 'John, King James',
        'source': {
            'alpha': 'William Tyndale\'s New Testament in its original spelling, CrossWire SWORD module "Tyndale" '
                     '(William Tyndale Bible, 1525/1530), public domain; via scrollmapper/bible_databases.',
            'beta': 'King James Version (1611), Pure Cambridge Edition, CrossWire SWORD module "KJVPCE", public domain; '
                    'via scrollmapper/bible_databases.',
        },
        'license': 'Public domain',
        'licenseUrl': '',
        'note': 'The translators of 1611 kept much of Tyndale\'s wording.',
    },
    # ── 3.14.0: more languages and scripts (CrossWire SWORD modules via scrollmapper/bible_databases) ──
    {
        'id': 'hebrew_kings',
        'alpha': lambda: bible_json('WLC.json', 'I Kings'),
        'beta': lambda: bible_json('WLC.json', 'II Chronicles'),
        'alphaName': '1 Kings (Leningrad Codex)',
        'betaName': '2 Chronicles (Leningrad Codex)',
        'source': {
            'alpha': 'Westminster Leningrad Codex (J. Alan Groves Center), with vowel points and accents, CrossWire SWORD module '
                     '"WLC" 2.0, public domain; via scrollmapper/bible_databases.',
            'beta': 'As α.',
        },
        'license': 'Public domain',
        'licenseUrl': '',
        'note': 'The Chronicler rewrote the history of the kings of Judah: 2 Chronicles 1–9 retells Solomon (1 Kings 3–11), '
                '2 Chronicles 10–20 Rehoboam to Jehoshaphat (1 Kings 12–22), often word for word, with omissions, additions '
                'and changes such as יהוה → האלהים.',
    },
    {
        'id': 'latin_vulgates',
        'alpha': lambda: bible_json('VulgSistine.json', 'John'),
        'beta': lambda: bible_json('VulgClementine.json', 'John'),
        'alphaName': 'John, Sistine Vulgate (1590)',
        'betaName': 'John, Clementine Vulgate (1592)',
        'source': {
            'alpha': 'Vulgata Sistina (1590), CrossWire SWORD module "VulgSistine" 1.0.2, public domain; via scrollmapper/bible_databases.',
            'beta': 'Vulgata Clementina (1592), The Clementine Vulgate Project, CrossWire SWORD module "VulgClementine" 2.0.1, '
                    'public domain; via scrollmapper/bible_databases.',
        },
        'license': 'Public domain',
        'licenseUrl': '',
        'note': 'Sixtus V\'s edition was withdrawn after his death and replaced by the Clementine. The digital texts also differ in '
                'spelling (Iesus / Jesus, haec / hæc): with the normalisation Latin u/v · i/j (Advanced settings) only the '
                'readings remain, such as peccata / peccatum mundi (1:29).',
    },
    {
        'id': 'chinese_union',
        'alpha': lambda: bible_json('ChiUnL.json', 'Mark'),
        'beta': lambda: unspaced(bible_json('ChiUn.json', 'Mark')),
        'alphaName': 'Mark, Wenli Union (文理和合)',
        'betaName': 'Mark, Mandarin Union (官話和合)',
        'chars': True,
        'source': {
            'alpha': 'Union Version in Classical Chinese, 聖經 (文理和合, 1919), CrossWire SWORD module "ChiUnL" 1.0 (from Wikisource), '
                     'public domain; via scrollmapper/bible_databases.',
            'beta': 'Chinese Union Version in Mandarin, 和合本 (1919, traditional characters), CrossWire SWORD module "ChiUn" 3.1 '
                    '(from bible.fhl.net), public domain; via scrollmapper/bible_databases. The source\'s spaces between words '
                    'are removed.',
        },
        'license': 'Public domain',
        'licenseUrl': '',
        'note': 'One committee\'s text in two registers. SIA learns the correspondences of literary and vernacular Chinese '
                'from the texts themselves: 曰 ~ 說, 之 ~ 的, 於 ~ 在, 爾 ~ 你, 至 ~ 到.',
    },
    {
        'id': 'japanese_bibles',
        'alpha': lambda: bible_json('JapBungo.json', 'Mark'),
        'beta': lambda: bible_json('JapKougo.json', 'Mark'),
        'alphaName': 'Mark, Taishō (文語訳 1917)',
        'betaName': 'Mark, Colloquial (口語訳 1954)',
        'chars': True,
        'source': {
            'alpha': 'Taishō revision of the New Testament in literary Japanese, 大正改訳 (1917; 1950 printing), CrossWire SWORD '
                     'module "JapBungo" 2.0, public domain; via scrollmapper/bible_databases.',
            'beta': 'Colloquial Japanese Bible, 口語訳 (1954), CrossWire SWORD module "JapKougo" 1.1, public domain; via '
                    'scrollmapper/bible_databases.',
        },
        'license': 'Public domain',
        'licenseUrl': '',
        'note': 'The literary and the colloquial Japanese Bible. Japanese is compared character by character; the old and the '
                'new forms of characters (學 ~ 学, 會 ~ 会) and the old kana spelling (へ ~ え) are learned as correspondences.',
    },
    {
        'id': 'syriac_gospels',
        'alpha': lambda: bible_json('Peshitta.json', 'Mark'),
        'beta': lambda: bible_json('Peshitta.json', 'Matthew'),
        'alphaName': 'Mark, Peshitta',
        'betaName': 'Matthew, Peshitta',
        'source': {
            'alpha': 'Syriac Peshitta, CrossWire SWORD module "Peshitta" 2.0, public domain; via scrollmapper/bible_databases.',
            'beta': 'As α.',
        },
        'license': 'Public domain',
        'licenseUrl': '',
        'note': 'Matthew took over most of Mark, often word for word, in another order and with his own additions; here as '
                'the Syriac translators rendered both.',
    },
    {
        'id': 'french_bibles',
        'alpha': lambda: bible_json('FreGeneve1669.json', 'John'),
        'beta': lambda: bible_json('FreBDM1744.json', 'John'),
        'alphaName': 'John, Geneva (1669)',
        'betaName': 'John, Martin (1744)',
        'source': {
            'alpha': 'Le Nouveau Testament de la Bible de Genève (1669), CrossWire SWORD module "FreGeneve1669" 2.3, public domain; '
                     'via scrollmapper/bible_databases. The digital text gives the long s (ſ) as f (Jefus, eft).',
            'beta': 'Bible David Martin (1744), CrossWire SWORD module "FreBDM1744" 2.0, public domain; via scrollmapper/bible_databases.',
        },
        'license': 'Public domain',
        'licenseUrl': '',
        'note': 'David Martin revised the Geneva Bible. Beside his changes of wording, SIA learns the spelling of the two prints '
                '(eftoit ~ était, avoit ~ avait; the digital text of 1669 writes the long s as f).',
    },
]

manifest = []
for ex in EXAMPLES:
    if ONLY and ex['id'] not in ONLY:
        continue
    a, b = ex['alpha'](), ex['beta']()
    doc = {
        'v': 1,
        'id': ex['id'],
        'alphaName': ex['alphaName'],
        'betaName': ex['betaName'],
        'words': [chars_of(a), chars_of(b)] if ex.get('chars') else [words_of(a), words_of(b)],
        **({'unit': 'chars'} if ex.get('chars') else {}),
        'verses': [len(a), len(b)],
        'license': ex['license'],
        'licenseUrl': ex['licenseUrl'],
        'source': ex['source'],
        'note': ex['note'],
        'a': text_of(a),
        'b': text_of(b),
    }
    path = OUT / f"{ex['id']}.json"
    path.write_text(json.dumps(doc, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    manifest.append({k: doc[k] for k in ('id', 'alphaName', 'betaName', 'words', 'verses', 'license', 'unit') if k in doc})
    print(f"{path}: {doc['verses'][0]} + {doc['verses'][1]} verses, {doc['words'][0]} + {doc['words'][1]} words, "
          f"{path.stat().st_size // 1024} KB")
print(json.dumps(manifest, ensure_ascii=False, indent=1))
