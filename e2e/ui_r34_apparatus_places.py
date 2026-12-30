"""Round 34 test: the critical apparatus cites α's places, and the variant list carries the references.

- In the synopsis panel's Apparatus view, each entry is cited by α's place where α has references —
  the label that opens its line (1:3) or its line number (l. 2) — with a raised numeral when the lemma
  occurs more than once in that place (verbum², the second verbum of 1:1), as editions write it; the
  tooltip of each place gives the α word number. Every entry is checked against α's own text: the
  lemma stands in the verse cited, a raised numeral names the right occurrence, and a lemma without
  one occurs there only once; the word number in the tooltip points at the lemma.
- A witness α without line breaks keeps the word numbers (and the key says so).
- Download .txt (and the package's data/apparatus.txt) gives the same entries, headed by the places of
  each passage, with the key that explains places and raised numerals.
- The variant list (CSV, the Excel sheet Variants) has alpha_ref and beta_ref after its earlier
  columns; the JSON's passages carry their references.
- Seven interface languages: the key under the apparatus, the panel's subtitle, the help topic and the
  downloaded apparatus; axe-core at 1440 px and 390 px; the places inside the window on a phone.
"""
import csv
import json
import os
import re
import sys
import zipfile

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from playwright.sync_api import sync_playwright  # noqa: E402

from icoma_helpers import axe_source, launch  # noqa: E402

OUT = sys.argv[1]
URL = sys.argv[2] if len(sys.argv) > 2 else 'http://127.0.0.1:3000/'
os.makedirs(OUT, exist_ok=True)
R = {}
AXE = axe_source()
ERRS = []
HERE = os.path.dirname(os.path.abspath(__file__))

VERSES = [
    ('1:1', 'In principio erat verbum et verbum erat apud deum et deus erat verbum'),
    ('1:2', 'hoc erat in principio apud deum'),
    ('1:3', 'omnia per ipsum facta sunt et sine ipso factum est nihil quod factum est'),
    ('1:4', 'in ipso vita erat et vita erat lux hominum'),
    ('1:5', 'et lux in tenebris lucet et tenebrae eam non conprehenderunt'),
    ('1:6', 'fuit homo missus a deo cui nomen erat iohannes'),
    ('1:7', 'hic venit in testimonium ut testimonium perhiberet de lumine ut omnes crederent per illum'),
]
ALPHA = '\n'.join(f'{r} {t}' for r, t in VERSES)
ALPHA_LINES = '\n'.join(t for _, t in VERSES)  # cited by lines
ALPHA_FLAT = ' '.join(t for _, t in VERSES)  # no line breaks: word numbers
BETA = '\n'.join([
    'Commentarius in evangelium.',
    'Evangelista dicit quod in principio erat verbum et sermo erat apud deum et deus erat verbum,',
    'hoc erat in principio apud deum.',
    'et addit: omnia per ipsum facta sunt et sine ipso factum est nihil quod factum fuit.',
    'Deinde de vita loquitur: in ipso vita erat et vita erat lux hominum.',
    'Postea narrat quod fuit homo missus a deo cui nomen erat iohannes.',
    'Et lux in tenebris lucet, ut scriptum est.',
])
WORDS = [w for _, t in VERSES for w in t.split()]  # α's words as collated (labels are not words)
VERSE_OF = [r for r, t in VERSES for _ in t.split()]
LINE_OF = [f'l. {i + 1}' for i, (_, t) in enumerate(VERSES) for _ in t.split()]
SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹'
SUP_RE = '[' + SUP + ']+'

# the key, the subtitle and the help, in each language (services/export/reportStrings.ts, i18nExtra.ts, helpContent.ts)
_RS = open(os.path.join(HERE, '..', 'services', 'export', 'reportStrings.ts'), encoding='utf-8').read()


def _rs(lang, key):
    block = _RS.split(f'const {lang}: Dict = {{', 1)[1]
    return json.loads('"' + re.search(r'\n  "%s": "((?:[^"\\]|\\.)*)",' % re.escape(key), block).group(1) + '"')


SUB = {'en': 'keyed to α’s places', 'ja': '章節・行の番号で', 'zh': '节、段或行编号标注', 'ko': '장절·행 번호로',
       'de': 'nach den Stellen von α', 'la': 'ad locos α', 'it': 'secondo i luoghi di α'}
HELP = {'en': 'the second et of the verse', 'ja': 'その節の 2 番目の et', 'zh': '该节的第二个 et', 'ko': '그 절의 두 번째 et',
        'de': 'das zweite et des Verses', 'la': 'alterum et versus', 'it': 'il secondo et del versetto'}


def check(name, cond, info=None):
    R[name] = bool(cond) if info is None else {'ok': bool(cond), 'info': info}


def init(lang='en'):
    return ("if(!sessionStorage.getItem('i')){sessionStorage.setItem('i','1');localStorage.clear();"
            "localStorage.setItem('icoma-onboarding-dismissed','true');localStorage.setItem('icoma-ai-setup-done','skip');"
            f"localStorage.setItem('icoma-auto-collapse','false');localStorage.setItem('icoma-lang','{lang}');"
            "localStorage.setItem('icoma-config', JSON.stringify({windowSize:4,threshold:60,algorithm:'levenshtein',scriptMode:'auto'}));}")


def page(b, lang='en', **kw):
    ctx = b.new_context(viewport=kw.pop('viewport', {'width': 1440, 'height': 900}), accept_downloads=True, **kw)
    ctx.add_init_script(init(lang))
    pg = ctx.new_page()
    pg.on('pageerror', lambda e: ERRS.append('pageerror: ' + str(e)[:300]))
    pg.on('console', lambda m: ERRS.append(m.text[:200]) if m.type == 'error' and 'favicon' not in m.text and '404' not in m.text else None)
    pg.goto(URL, wait_until='networkidle')
    return ctx, pg


def collate(pg, alpha, beta=BETA):
    if pg.locator('textarea').count() == 0:
        pg.locator('[data-testid=edit-texts]').click()
        pg.wait_for_timeout(300)
    tas = pg.locator('textarea')
    tas.nth(0).fill(alpha)
    tas.nth(1).fill(beta)
    pg.locator('body').click(position={'x': 5, 'y': 400})
    pg.keyboard.press('Control+Enter')
    pg.wait_for_selector('[data-testid=results]', timeout=240000)
    pg.wait_for_timeout(1200)


def apparatus(pg):
    """Switch the synopsis panel to Apparatus and read its entries: place, tooltip, text, kind."""
    radio = pg.locator('[data-testid=synopsis-panel] [role=radio]').nth(1)
    radio.scroll_into_view_if_needed()
    radio.click()
    pg.wait_for_selector('[data-testid=app-ref]', timeout=30000)
    pg.wait_for_function("() => !document.querySelector('[data-testid=syn-progress]')", timeout=60000)
    pg.wait_for_timeout(300)
    return pg.evaluate("""() => [...document.querySelectorAll('[data-testid=apparatus-list] li[data-kind]')].map(li => {
      const r = li.querySelector('[data-testid=app-ref]'), e = li.querySelector('[data-testid=app-entry]');
      const badge = e.querySelector('[data-type]');
      let text = e.textContent; if (badge) text = text.replace(badge.textContent, '');
      return {ref: r.textContent.trim(), title: r.getAttribute('title'), text: text.replace(/\\s+/g, ' ').trim(), kind: li.getAttribute('data-kind')}; })""")


def lemma_of(entry):
    """The lemma as written in an entry (with its raised numeral), and the numeral (0 without)."""
    t = entry['text']
    m = re.match(r'^(?:post|ante) (.+?) add\. ', t) if entry['kind'] == 'addition' else re.match(r'^(.+?) \] ', t)
    lem = m.group(1) if m else ''
    sup = re.search(SUP_RE + '$', lem)
    occ = int(''.join(str(SUP.index(c)) for c in sup.group(0))) if sup else 0
    return (lem[:sup.start()] if sup else lem), occ


def verify_against_alpha(entries, place_of):
    """Each entry: the word number of the tooltip points at the lemma, the place cited is the lemma's, and the
    raised numeral is the lemma's occurrence in that place (none where it occurs once)."""
    bad = []
    for en in entries:
        lem, occ = lemma_of(en)
        words = lem.split()
        m = re.match(r'^α (\d+)(?:–(\d+))?$', en['title'] or '')
        if not m or not words:
            bad.append(('title', en))
            continue
        i = int(m.group(1)) - 1
        if [w.lower() for w in WORDS[i:i + len(words)]] != [w.lower() for w in words]:
            bad.append(('word-number', en))
            continue
        last = i + len(words) - 1
        want = place_of[i] if place_of[i] == place_of[last] else None
        if want is None:
            continue  # a lemma that runs on into the next place: cited by the span, no numeral
        if en['ref'] != want:
            bad.append(('place', en, want))
            continue
        unit = [k for k in range(len(WORDS)) if place_of[k] == want]
        hits = [k for k in unit if [w.lower() for w in WORDS[k:k + len(words)]] == [w.lower() for w in words] and k + len(words) - 1 <= unit[-1]]
        want_occ = hits.index(i) + 1 if len(hits) > 1 else 0
        if occ != want_occ:
            bad.append(('occurrence', en, want_occ, len(hits)))
    return bad


def download(pg, click):
    with pg.expect_download(timeout=240000) as dl:
        click()
    path = os.path.join(OUT, dl.value.suggested_filename)
    dl.value.save_as(path)
    return path


def open_export(pg):
    pg.keyboard.press('Escape')
    pg.locator('[data-testid=export-button]').click()
    pg.wait_for_selector('[data-testid=export-center]')
    pg.wait_for_timeout(300)


def close_export(pg):
    pg.wait_for_timeout(500)
    pg.keyboard.press('Escape')
    pg.wait_for_selector('[data-testid=export-center]', state='detached', timeout=8000)


def rows_of(path):
    with open(path, encoding='utf-8-sig', newline='') as f:
        return list(csv.reader(f))


def axe(pg, sel=None):
    pg.add_script_tag(content=AXE)
    target = f"document.querySelector('{sel}')" if sel else 'document'
    return pg.evaluate(
        "async () => (await axe.run(" + target + ", {runOnly: {type: 'tag', values: ['wcag2a','wcag2aa','wcag21a','wcag21aa']}}))"
        ".violations.map(v => ({id: v.id, n: v.nodes.length, t: v.nodes.slice(0,3).map(x => x.target.join(' '))}))")


def txt_entries(txt):
    return [ln[2:] for ln in txt.split('\n') if ln.startswith('  ')]


def main():
    with sync_playwright() as p:
        b = launch(p)

        # ---- A. α with verse labels, β by lines (English, 1440 px) ------------------------------------
        ctx, pg = page(b, 'en')
        collate(pg, ALPHA)
        ents = apparatus(pg)
        refs = [e['ref'] for e in ents]
        check('entries_shown', len(ents) >= 2, len(ents))
        check('entries_by_verse', ents and all(re.fullmatch(r'1:\d+(–\d+(:\d+)?)?', r) for r in refs), refs)
        check('tooltips_word_numbers', ents and all(re.fullmatch(r'α \d+(–\d+)?', e['title'] or '') for e in ents), [e['title'] for e in ents][:6])
        bad = verify_against_alpha(ents, VERSE_OF)
        check('entries_match_alpha_text', ents and not bad, bad[:4])
        texts = [f"{e['ref']} {e['text']}" for e in ents]
        check('repeated_lemma_raised', '1:1 verbum² ] sermo β' in texts and any(re.search(SUP_RE, t) for t in texts if not t.startswith('1:1 ')), texts)
        # a lemma that runs on into the next verse is cited by the span, without a raised numeral
        runon = [e for e in ents if '–' in e['ref']]
        check('runon_lemma_span', runon and all(lemma_of(e)[1] == 0 for e in runon), [(e['ref'], e['text']) for e in runon])
        key = pg.locator('[data-testid=app-key]').inner_text()
        check('key_explains_places', _rs('en', 'app.places') in key and _rs('en', 'app.numbers') not in key, key[-260:])
        check('subtitle_places', SUB['en'] in pg.locator('[data-testid=results]').inner_text(), None)
        pg.screenshot(path=f'{OUT}/apparatus_places_1440.png', full_page=False)
        pg.locator('[data-testid=apparatus-list]').screenshot(path=f'{OUT}/apparatus_list_1440.png')
        v = axe(pg, '[data-testid=synopsis-panel]')
        check('axe_apparatus_1440', v == [], v)

        # the downloaded apparatus: the same entries, passages headed by their places, the key
        txt = open(download(pg, lambda: pg.locator('[data-testid=syn-download]').click()), encoding='utf-8-sig').read()
        te = txt_entries(txt)
        heads = [ln for ln in txt.split('\n') if ln.startswith('§')]
        check('txt_key_places', _rs('en', 'app.places') in txt and _rs('en', 'app.numbers') not in txt, txt[:600])
        check('txt_headings_by_place', heads and all(re.fullmatch(r'§\d+  α 1:\d+(–\d+(:\d+)?)? \| β ll?\. \d+(–\d+)?', h) for h in heads), heads)
        check('txt_entries_as_screen', [t.split(' ] ')[0].split(' add. ')[0] for t in te] == [t.split(' ] ')[0].split(' add. ')[0] for t in texts], {'txt': te[:6], 'screen': texts[:6]})
        check('txt_repeated_lemma', '1:1 verbum² ] sermo β' in te and sum(bool(re.search(SUP_RE, t)) for t in te) == sum(bool(re.search(SUP_RE, t)) for t in texts), te)

        # the variant list, the workbook and the JSON
        open_export(pg)
        vr = rows_of(download(pg, lambda: pg.locator('[data-export=csv-variants]').click()))
        head = vr[0]
        check('csv_variants_ref_columns', head[:8] == ['passage', 'type', 'variant_type', 'possible_cause', 'alpha_position', 'alpha_reading', 'beta_position', 'beta_reading'] and head[8:] == ['alpha_ref', 'beta_ref'], head)
        rows = [dict(zip(head, r)) for r in vr[1:]]
        sermo = [r for r in rows if r['alpha_reading'] == 'verbum' and r['beta_reading'] == 'sermo']
        fuit = [r for r in rows if r['beta_reading'].startswith('fuit')]
        check('csv_variant_places', sermo and sermo[0]['alpha_ref'] == '1:1' and sermo[0]['beta_ref'] == 'l. 2' and fuit and fuit[0]['alpha_ref'].startswith('1:3') and fuit[0]['beta_ref'].startswith('l'), [sermo, fuit])
        # each row's α place is the verse of its first word (or of the word before a gap)
        def alpha_place(r):
            pos = r['alpha_position']
            k = int(pos.lstrip('‸').split('–')[0]) - 1
            return VERSE_OF[max(0, k - 1)] if pos.startswith('‸') else (VERSE_OF[k] if VERSE_OF[k] == VERSE_OF[int(pos.split('–')[-1]) - 1] else None)
        wrong = [r for r in rows if alpha_place(r) is not None and r['alpha_ref'] != alpha_place(r) and not r['alpha_position'].startswith('‸')]
        check('csv_alpha_refs_agree', rows and not wrong and all(r['alpha_ref'] and r['beta_ref'] for r in rows), wrong[:3])
        xl = zipfile.ZipFile(download(pg, lambda: pg.locator('[data-export=xlsx]').click()))
        wb = xl.read('xl/workbook.xml').decode('utf-8')
        names = re.findall(r'<sheet [^>]*name="([^"]+)"', wb)
        vi = names.index('Variants') + 1 if 'Variants' in names else 0
        sheet = xl.read(f'xl/worksheets/sheet{vi}.xml').decode('utf-8') if vi else ''
        first_row = re.findall(r'<t xml:space="preserve">([^<]*)</t>', re.search(r'<row r="1">(.*?)</row>', sheet).group(1)) if sheet else []
        check('xlsx_variants_ref_columns', first_row[-2:] == ['α ref.', 'β ref.'] and 'l. 2' in sheet and '>1:1<' in sheet, first_row)
        js = json.loads(open(download(pg, lambda: pg.locator('[data-export=json]').click()), encoding='utf-8').read())
        pr = [x.get('refs') for x in js['passages']]
        check('json_passage_refs', pr and all(r and re.fullmatch(r'1:\d+(–\d+)?', r['alpha'] or '') and (r['beta'] or '').startswith('l') for r in pr), pr[:3])
        pk = zipfile.ZipFile(download(pg, lambda: pg.locator('[data-export=package]').click()))
        app_txt = pk.read([n for n in pk.namelist() if n.endswith('data/apparatus.txt')][0]).decode('utf-8-sig')
        readme = pk.read([n for n in pk.namelist() if n.endswith('/README.md')][0]).decode('utf-8')
        check('package_apparatus_places', '1:1 verbum² ] sermo β' in txt_entries(app_txt) and _rs('en', 'app.places') in app_txt, app_txt[:500])
        check('package_readme', 'keyed to α’s references' in readme and 'alpha_ref, beta_ref' in readme, None)
        close_export(pg)

        # the help topic says how entries are cited
        btn = pg.locator('[data-testid=help-synopsis]')
        btn.scroll_into_view_if_needed()
        btn.click()
        pg.wait_for_selector('[data-testid=help-dialog]')
        ht = pg.locator('[data-testid=help-dialog]').inner_text()
        check('help_explains_places', HELP['en'] in ht and 'negative apparatus' in ht and 'word numbers of α' not in ht, None)
        pg.keyboard.press('Escape')
        ctx.close()

        # ---- B. α cited by lines -------------------------------------------------------------------
        ctx, pg = page(b, 'en')
        collate(pg, ALPHA_LINES)
        ents = apparatus(pg)
        texts = [f"{e['ref']} {e['text']}" for e in ents]
        check('lines_entries_by_line', ents and all(re.fullmatch(r'll?\. \d+(–\d+)?', e['ref']) for e in ents), [e['ref'] for e in ents])
        bad = verify_against_alpha(ents, LINE_OF)
        check('lines_match_alpha_text', ents and not bad and 'l. 1 verbum² ] sermo β' in texts, {'bad': bad[:3], 'texts': texts})
        ctx.close()

        # ---- C. α without line breaks: word numbers, as before ------------------------------------------
        ctx, pg = page(b, 'en')
        collate(pg, ALPHA_FLAT)
        ents = apparatus(pg)
        texts = [f"{e['ref']} {e['text']}" for e in ents]
        n_verbum2 = WORDS.index('verbum', WORDS.index('verbum') + 1) + 1
        check('flat_word_numbers', ents and all(re.fullmatch(r'\d+(–\d+)?', e['ref']) and e['title'] == f"α {e['ref']}" for e in ents), [(e['ref'], e['title']) for e in ents][:5])
        check('flat_no_raised_numerals', not any(re.search(SUP_RE, e['text']) for e in ents) and f'{n_verbum2} verbum ] sermo β' in texts, texts)
        key = pg.locator('[data-testid=app-key]').inner_text()
        check('flat_key_numbers', _rs('en', 'app.numbers') in key and _rs('en', 'app.places') not in key, key[-200:])
        txt = open(download(pg, lambda: pg.locator('[data-testid=syn-download]').click()), encoding='utf-8-sig').read()
        heads = [ln for ln in txt.split('\n') if ln.startswith('§')]
        check('flat_txt', _rs('en', 'app.numbers') in txt and heads and all(re.fullmatch(r'§\d+  α \d+(–\d+)? \| β ll?\. \d+(–\d+)?', h) for h in heads), heads)
        open_export(pg)
        vr = rows_of(download(pg, lambda: pg.locator('[data-export=csv-variants]').click()))
        rows = [dict(zip(vr[0], r)) for r in vr[1:]]
        check('flat_csv_beta_refs_only', vr[0][8:] == ['alpha_ref', 'beta_ref'] and rows and all(r['alpha_ref'] == '' and r['beta_ref'].startswith('l') for r in rows), rows[:2])
        close_export(pg)
        ctx.close()

        # ---- D. the six other interface languages ------------------------------------------------------
        for lang in ('ja', 'zh', 'ko', 'de', 'la', 'it'):
            ctx, pg = page(b, lang)
            collate(pg, ALPHA)
            ents = apparatus(pg)
            texts = [f"{e['ref']} {e['text']}" for e in ents]
            key = pg.locator('[data-testid=app-key]').inner_text()
            check(f'{lang}_key_places', _rs(lang, 'app.places') in key and _rs(lang, 'app.numbers') not in key, key[-200:])
            check(f'{lang}_entries', '1:1 verbum² ] sermo β' in texts, texts)
            body = pg.locator('[data-testid=results]').inner_text()
            check(f'{lang}_subtitle', SUB[lang] in body, None)
            txt = open(download(pg, lambda: pg.locator('[data-testid=syn-download]').click()), encoding='utf-8-sig').read()
            check(f'{lang}_txt_key', _rs(lang, 'app.places') in txt and _rs(lang, 'app.title') in txt, txt[:300])
            btn = pg.locator('[data-testid=help-synopsis]')
            btn.scroll_into_view_if_needed()
            btn.click()
            pg.wait_for_selector('[data-testid=help-dialog]')
            ht = pg.locator('[data-testid=help-dialog]').inner_text()
            check(f'{lang}_help', HELP[lang] in ht and 'et²' in ht, ht[:200])
            pg.keyboard.press('Escape')
            ctx.close()

        # ---- E. the phone ---------------------------------------------------------------------------
        ctx, pg = page(b, 'de', viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
        collate(pg, ALPHA)
        ents = apparatus(pg)
        pg.locator('[data-testid=apparatus-list]').scroll_into_view_if_needed()
        pg.wait_for_timeout(300)
        geo = pg.evaluate("""() => { const vw = document.documentElement.clientWidth, bad = [];
          for (const el of document.querySelectorAll('[data-testid=app-ref], [data-testid=app-entry], [data-testid=app-key]')) {
            const r = el.getBoundingClientRect(); if (r.width && (r.left < -1 || r.right > vw + 1)) bad.push(el.textContent.slice(0, 30) + ' ' + Math.round(r.left) + '–' + Math.round(r.right));
            if (el.getAttribute('data-testid') === 'app-ref' && el.scrollWidth > el.clientWidth + 1) bad.push('cut: ' + el.textContent); }
          return {hscroll: document.documentElement.scrollWidth - vw, bad: bad.slice(0, 5)}; }""")
        check('phone_inside_window', ents and geo['hscroll'] <= 1 and not geo['bad'], geo)
        pg.screenshot(path=f'{OUT}/apparatus_places_390.png')
        v = axe(pg, '[data-testid=synopsis-panel]')
        check('axe_apparatus_390', v == [], v)
        ctx.close()
        b.close()

    fails = [k for k, v in R.items() if not (v is True or (isinstance(v, dict) and v.get('ok')))]
    print(json.dumps({'checks': len(R), 'FAILS': fails, 'details': {k: R[k] for k in fails}, 'errors': ERRS[:10]}, ensure_ascii=False, indent=1))


if __name__ == '__main__':
    main()
