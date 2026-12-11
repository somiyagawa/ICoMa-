"""Build ICoMa's long examples (complete texts) from openly licensed sources.

Usage:  python3 scripts/examples/build_long_examples.py SRC public/examples

SRC holds the source files, fetched as described in docs/examples.md:
  sahidic.ot_TT.zip, bohairic.ot_TT.zip, bohairic.nt_TT.zip   Coptic SCRIPTORIUM corpora (TreeTagger SGML)
  Nestle1904.csv                                              biblicalhumanities.org Nestle 1904 morphology (CC0)
  Tyndale.json, KJVPCE.json                                   scrollmapper/bible_databases (CrossWire modules)

Each example is one JSON file: both witnesses as text, one verse a line, every line opening with
its reference ("1:1 …"), which ICoMa reads as a citation and leaves out of the collation. The
text of the sources is taken as it is (in Unicode NFC): no spelling is changed, nothing is added.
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
]

manifest = []
for ex in EXAMPLES:
    a, b = ex['alpha'](), ex['beta']()
    doc = {
        'v': 1,
        'id': ex['id'],
        'alphaName': ex['alphaName'],
        'betaName': ex['betaName'],
        'words': [words_of(a), words_of(b)],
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
    manifest.append({k: doc[k] for k in ('id', 'alphaName', 'betaName', 'words', 'verses', 'license')})
    print(f"{path}: {doc['verses'][0]} + {doc['verses'][1]} verses, {doc['words'][0]} + {doc['words'][1]} words, "
          f"{path.stat().st_size // 1024} KB")
print(json.dumps(manifest, ensure_ascii=False, indent=1))
