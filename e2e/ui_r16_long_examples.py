"""Round 16 test: long examples (complete texts). The menu with the complete texts beside the
short examples; fetching one (texts, names, references, sources and licence); collating the
Bohairic Gospels and the Coptic Psalter with SIA; a link that names the example instead of
carrying its text; a failed fetch and trying again; the command palette; the other interface
languages; accessibility; phone layout."""
import json
import os
import re
import sys
import time
import unicodedata

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from playwright.sync_api import sync_playwright  # noqa: E402

from icoma_helpers import axe_source, launch, pick_example  # noqa: E402

OUT = sys.argv[1]
URL = sys.argv[2] if len(sys.argv) > 2 else 'http://127.0.0.1:3000/'
os.makedirs(OUT, exist_ok=True)
R = {}
AXE = axe_source()

BASE = ("localStorage.setItem('icoma-onboarding-dismissed','true');localStorage.setItem('icoma-ai-setup-done','skip');"
        "localStorage.setItem('icoma-auto-collapse','false');")
INIT = "if(!sessionStorage.getItem('i')){sessionStorage.setItem('i','1');localStorage.clear();" + BASE + "}"
AXE_RUN = "async () => (await axe.run(document, {runOnly: {type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']}})).violations.map(x => x.id + ' ' + x.nodes.length + ' ' + (x.nodes[0].target || []).join(' ').slice(0, 90))"
LONG = ['coptic_gospels', 'greek_gospels', 'english_bibles', 'coptic_psalter']  # the Psalter last: it is collated next
# the first and the last line of each witness (references are part of the text)
ENDS = {  # (compared in Unicode NFC)
    'coptic_gospels': ('1:1 ⲧⲁⲣⲭⲏ ⲙⲡⲓⲉⲩⲁⲅⲅⲉⲗⲓⲟⲛ', '1:1 ⲡϫⲱⲙ ⲙⲙⲓⲥⲓ'),
    'coptic_psalter': ('1:1 ⲛⲁⲓⲁⲧϥ ⲙⲡⲣⲱⲙⲉ', '1:1 ⲟⲩⲙⲁⲕⲁⲣⲓⲟⲥ ⲡⲉ ⲡⲓⲣⲱⲙⲓ'),
    'greek_gospels': ('1:1 Ἀρχὴ τοῦ εὐαγγελίου', '1:1 Βίβλος γενέσεως'),
    'english_bibles': ('1:1 In the beginnynge was the worde', '1:1 IN the beginning was the Word'),
}


def check(name, cond, info=None):
    R[name] = bool(cond) if info is None else {'ok': bool(cond), 'info': info}


def page(b, init, errs, **kw):
    ctx = b.new_context(viewport=kw.pop('viewport', {'width': 1440, 'height': 900}), accept_downloads=True, **kw)
    ctx.add_init_script(init)
    pg = ctx.new_page()
    pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)[:300]))
    pg.on('console', lambda m: errs.append(m.text[:200]) if m.type == 'error' and 'favicon' not in m.text and 'ERR_FAILED' not in m.text else None)
    pg.goto(URL, wait_until='networkidle')
    return pg


def witness_starts(pg):
    """The beginnings of both witnesses (a long witness is shown as a preview, not a textarea)."""
    return [unicodedata.normalize('NFC', x.strip()) for x in pg.evaluate("""() => [...document.querySelectorAll('textarea, [data-testid=large-a], [data-testid=large-b]')]
      .map(e => (e.tagName === 'TEXTAREA' ? e.value : e.innerText).slice(0, 120))""")]


def run(pg):
    """Collate and wait for the result of this run: a result already shown stays until the new one
    arrives, so wait for a summary other than the one on the page (each run here is of other texts)."""
    pg.evaluate("() => { const s = document.querySelector('[data-testid=sia-summary]'); window.__prevSummary = s ? s.innerText : null; }")
    t0 = time.time()
    pg.locator('body').click(position={'x': 5, 'y': 400})
    pg.keyboard.press('Control+Enter')
    pg.wait_for_function("() => { const s = document.querySelector('[data-testid=sia-summary]'); return !!s && s.innerText !== window.__prevSummary; }", timeout=240000)
    pg.wait_for_timeout(1200)
    return time.time() - t0


def pick_long(pg, ex_id):
    if pg.locator('[data-testid=examples-menu]').count() == 0:
        pg.locator('[data-testid=edit-texts]').click()
    pg.locator('[data-testid=examples-menu]').click()
    pg.locator(f'[data-long={ex_id}]').click()


with sync_playwright() as p:
    b = launch(p)
    errs = []
    pg = page(b, INIT, errs)

    # ── 1. the menu ──
    pg.locator('[data-testid=examples-menu]').click()
    pg.wait_for_timeout(300)
    long_opts = pg.locator('[data-testid=examples-long] [role=option]')
    short_opts = pg.locator('[data-testid=examples-short] [role=option]')
    check('menu_groups', long_opts.count() == 10 and short_opts.count() == 10, [long_opts.count(), short_opts.count()])  # 3.14.0: ten complete texts
    first = pg.evaluate("() => document.querySelector('[role=listbox] [role=option]').dataset.long")
    check('menu_long_first', first == 'coptic_psalter', first)
    box = pg.locator('[role=listbox]').bounding_box()
    lb, sb = pg.locator('[data-testid=examples-long]').bounding_box(), pg.locator('[data-testid=examples-short]').bounding_box()
    check('menu_two_columns', abs(lb['y'] - sb['y']) < 2 and lb['x'] < sb['x'] and box['x'] + box['width'] <= 1440, [lb, sb, box])
    infos = [o.inner_text() for o in long_opts.all()]
    check('menu_long_details', all(re.search(r'\d{1,3}(,\d{3})* \+ \d{1,3}(,\d{3})* (words|characters)', t) for t in infos) and 'CC BY-SA 4.0' in infos[0] and 'Public domain' in infos[3] and 'Tyndale' in infos[3]
          and sum('characters' in t for t in infos) == 2, infos)
    pg.add_script_tag(content=AXE)
    v = pg.evaluate(AXE_RUN)
    check('axe_menu', v == [], v)
    pg.screenshot(path=f'{OUT}/menu.png')
    pg.keyboard.press('Escape')

    # ── 2. fetching each example ──
    loaded = {}
    for ex in LONG:
        t0 = time.time()
        pick_long(pg, ex)
        pg.wait_for_selector('[data-testid=example-source]', timeout=60000)
        pg.wait_for_function(f"() => document.querySelector('[data-testid=examples-menu]').getAttribute('aria-busy') === 'false'", timeout=60000)
        dt = time.time() - t0
        src = pg.locator('[data-testid=example-source]').inner_text()
        menu = pg.locator('[data-testid=examples-menu]').inner_text()
        names = pg.evaluate("() => [...document.querySelectorAll('input[type=text][style*=\"185px\"]')].map(i => i.value)")
        starts = witness_starts(pg)
        loaded[ex] = {'s': round(dt, 1), 'names': names, 'menu': menu[:60], 'starts': [x[:40] for x in starts]}
        a0, b0 = (unicodedata.normalize('NFC', x) for x in ENDS[ex])
        check(f'load_{ex}', dt < 30 and any(x.startswith(a0) for x in starts) and any(x.startswith(b0) for x in starts) and 'Sources:' in src and 'Licence:' in src, loaded[ex])
    check('names_set', loaded['english_bibles']['names'] == ['John, Tyndale', 'John, King James'] and loaded['coptic_psalter']['names'] == ['Psalms, Sahidic', 'Psalms, Bohairic'], {k: v['names'] for k, v in loaded.items()})
    lic = pg.locator('[data-testid=example-source] a').first
    check('licence_link', lic.inner_text() == 'CC BY-SA 4.0' and lic.get_attribute('href') == 'https://creativecommons.org/licenses/by-sa/4.0/', [lic.inner_text(), lic.get_attribute('href')])
    more = pg.locator('[data-testid=example-source] a', has_text='About the examples')
    check('about_link', more.count() == 1 and more.get_attribute('href').endswith('/docs/examples.md'), more.get_attribute('href') if more.count() else None)
    check('menu_shows_example', pg.locator('[data-testid=examples-menu]').inner_text().find('Coptic Psalter') >= 0, pg.locator('[data-testid=examples-menu]').inner_text())
    pg.screenshot(path=f'{OUT}/psalter_loaded.png')

    # ── 3. collating the complete Coptic Psalter: dialects, verses numbered differently ──
    secs = run(pg)
    summary = pg.locator('[data-testid=sia-summary]').inner_text()
    n = int(re.search(r'E ≤ 0\.01: ([\d,]+)', summary).group(1).replace(',', ''))
    check('psalter_collated', n >= 1200 and secs < 120, [n, round(secs, 1), summary[:200]])
    learned = int(re.search(r'(\d+) word correspondences learned', summary).group(1))
    pg.locator('[data-testid=sia-learned-toggle]').click()
    pg.wait_for_timeout(300)
    lw = pg.locator('[data-testid=sia-learned]').inner_text()
    check('psalter_learns_dialect_pairs', learned >= 30 and 'ⲡϫⲟⲉⲓⲥ' in lw and 'ⲡϭⲟⲓⲥ' in lw, [learned, lw[:200]])
    labels = pg.locator('[data-testid=labels-note]')
    check('psalter_references', labels.count() == 1 and re.search(r'2,531.*2,314', labels.inner_text()) is not None, labels.inner_text()[:160] if labels.count() else None)
    pg.locator('[data-tab=findings]').click()
    pg.wait_for_timeout(1500)
    rows = [r.replace('\n', ' ') for r in pg.locator('[data-testid=idx-row]').all_inner_texts()]
    # Sahidic 50:3 is Bohairic 50:1: the Sahidic counts the heading as verse 1 (and 2), the Bohairic as verse 0
    check('psalter_index', len(rows) >= 40 and rows[0].startswith('1:1') and ' 1:1' in rows[0], rows[:3])
    pg.screenshot(path=f'{OUT}/psalter_findings.png')

    # ── 4. the Bohairic Gospels, and a link that names the example ──
    pg.locator('[data-tab=overview]').click()
    pick_long(pg, 'coptic_gospels')
    pg.wait_for_selector('[data-testid=example-source]', timeout=60000)
    secs = run(pg)
    summary = pg.locator('[data-testid=sia-summary]').inner_text()
    n_go = int(re.search(r'E ≤ 0\.01: ([\d,]+)', summary).group(1).replace(',', ''))
    second = re.search(r'Second pass, between neighbouring parallels: (\d+) more', summary)
    check('gospels_collated', 400 <= n_go and second is not None and secs < 90, [n_go, round(secs, 1), summary[:220]])
    count_text = pg.locator('[data-testid=match-count]').inner_text()
    ctx_clip = b.new_context(viewport={'width': 1440, 'height': 900}, permissions=['clipboard-read', 'clipboard-write'], accept_downloads=True)
    ctx_clip.add_init_script(INIT)
    sp = ctx_clip.new_page()
    sp.on('pageerror', lambda e: errs.append('pageerror(share): ' + str(e)[:300]))
    sp.goto(URL, wait_until='networkidle')
    pick_long(sp, 'coptic_gospels')
    sp.wait_for_selector('[data-testid=example-source]', timeout=60000)
    run(sp)
    sp.locator('[data-testid=export-button]').click()
    sp.wait_for_timeout(300)
    sp.locator('[data-testid=xc-share]').click()
    sp.wait_for_timeout(600)
    link = sp.evaluate('navigator.clipboard.readText()')
    check('share_names_example', '#c=' in link and len(link) < 2000, [len(link)])
    sp.keyboard.press('Escape')
    # another visitor: the example is fetched, the comparison opens and is collated
    other = b.new_context(viewport={'width': 1440, 'height': 900})
    op = other.new_page()
    op.on('pageerror', lambda e: errs.append('pageerror(open): ' + str(e)[:300]))
    op.goto(link, wait_until='networkidle')
    op.wait_for_selector('[data-testid=sia-summary]', timeout=240000)
    op.wait_for_timeout(1500)
    check('share_opens_example', op.locator('[data-testid=match-count]').inner_text() == count_text and op.evaluate('location.hash') == '', [op.locator('[data-testid=match-count]').inner_text(), count_text])
    if op.locator('[data-testid=edit-texts]').count():
        op.locator('[data-testid=edit-texts]').click()
    op.wait_for_timeout(400)
    check('share_example_source', op.locator('[data-testid=example-source]').count() == 1 and 'Mark, Bohairic' in op.evaluate("() => [...document.querySelectorAll('input[type=text]')].map(i => i.value).join('|')"))
    other.close()
    if sp.locator('[data-testid=edit-texts]').count():
        sp.locator('[data-testid=edit-texts]').click()
    sp.wait_for_timeout(300)
    # editing the text: it is no longer the example, so the sources go and the link would have to carry the text
    ta = sp.locator('textarea')
    if ta.count():
        ta.nth(0).press('End')
        ta.nth(0).type(' ⲁⲙⲏⲛ')
    else:
        sp.locator('[data-testid=large-a-edit]').click()
        sp.wait_for_timeout(300)
        sp.locator('textarea').nth(0).press('Control+End')
        sp.locator('textarea').nth(0).type(' ⲁⲙⲏⲛ')
    sp.wait_for_timeout(500)
    check('edited_is_not_example', sp.locator('[data-testid=example-source]').count() == 0 and 'Choose a sample pair' in sp.locator('[data-testid=examples-menu]').inner_text())
    ctx_clip.close()

    # ── 5. a failed fetch, then trying again ──
    fp = page(b, INIT, errs)
    blocked = {'on': True}
    fp.route('**/examples/english_bibles.json', lambda route: route.abort() if blocked['on'] else route.continue_())
    pick_long(fp, 'english_bibles')
    fp.wait_for_timeout(1500)
    toast = fp.locator('[data-testid=toasts]').inner_text()
    check('fetch_failed_notice', 'Could not load the example' in toast and fp.locator('[data-testid=example-source]').count() == 0 and fp.locator('[data-testid=examples-menu]').get_attribute('aria-busy') == 'false', toast[:120])
    blocked['on'] = False
    fp.locator('[data-testid=toasts] button', has_text='Try again').click()
    fp.wait_for_selector('[data-testid=example-source]', timeout=60000)
    check('fetch_retry', any(x.startswith(ENDS['english_bibles'][0]) for x in witness_starts(fp)))

    # ── 6. the command palette ──
    fp.locator('body').click(position={'x': 5, 'y': 400})
    fp.keyboard.press('Control+k')
    fp.keyboard.type('Nestle 1904')
    fp.wait_for_timeout(300)
    fp.keyboard.press('Enter')
    fp.wait_for_selector('[data-testid=example-source]', timeout=60000)
    fp.wait_for_timeout(500)
    check('palette_long_example', 'Greek Gospels' in fp.locator('[data-testid=example-source]').inner_text() and any(x.startswith(ENDS['greek_gospels'][0]) for x in witness_starts(fp)))
    fp.context.close()

    # short examples are still where they were
    pick_example(pg, 'Latin (Gospel')
    pg.wait_for_timeout(400)
    check('short_examples_unchanged', pg.locator('textarea').nth(0).input_value().startswith('1:1 In principio erat Verbum') and pg.locator('[data-testid=example-source]').count() == 0)

    # ── 7. interface languages ──
    heads = {}
    for code, want in [('ja', '全文（長い例）'), ('zh', '全文（长示例）'), ('ko', '전문(긴 예)'), ('de', 'Vollständige Texte'), ('la', 'Textus integri'), ('it', 'Testi completi')]:
        lg = page(b, INIT + f"localStorage.setItem('icoma-lang','{code}');", errs)
        lg.locator('[data-testid=examples-menu]').click()
        lg.wait_for_timeout(200)
        t = lg.locator('[data-testid=examples-long]').inner_text()
        heads[code] = want.lower() in t.lower() and 'complete texts' not in t.lower()  # the heading is set in capitals
        if code == 'ja':
            lg.screenshot(path=f'{OUT}/menu_ja.png')
        lg.context.close()
    check('menu_translated', all(heads.values()), heads)

    # ── 8. phone ──
    ph = page(b, INIT, errs, viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True)
    ph.locator('[data-testid=examples-menu]').click()
    ph.wait_for_timeout(300)
    o = ph.evaluate("""() => { const L = document.querySelector('[role=listbox]').getBoundingClientRect(), vw = document.documentElement.clientWidth;
      const lg = document.querySelector('[data-testid=examples-long]').getBoundingClientRect(), sh = document.querySelector('[data-testid=examples-short]').getBoundingClientRect();
      return {inside: L.left >= 0 && L.right <= vw + 1, stacked: sh.top >= lg.bottom - 1, hs: document.documentElement.scrollWidth - vw}; }""")
    check('phone_menu', o['inside'] and o['stacked'] and o['hs'] <= 0, o)
    ph.add_script_tag(content=AXE)
    v = ph.evaluate(AXE_RUN)
    check('axe_phone_menu', v == [], v)
    ph.screenshot(path=f'{OUT}/phone_menu.png')
    ph.locator('[data-long=coptic_gospels]').click()
    ph.wait_for_selector('[data-testid=example-source]', timeout=60000)
    ph.wait_for_timeout(400)
    o2 = ph.evaluate("""() => { const vw = document.documentElement.clientWidth, el = document.querySelector('[data-testid=example-source]').getBoundingClientRect();
      return {inside: el.left >= 0 && el.right <= vw + 1, hs: document.documentElement.scrollWidth - vw}; }""")
    check('phone_source', o2['inside'] and o2['hs'] <= 0, o2)
    ph.screenshot(path=f'{OUT}/phone_source.png')
    ph.context.close()

    check('no_console_errors', errs == [], errs[:5])
    b.close()

fails = {k: v for k, v in R.items() if (v is not True and not (isinstance(v, dict) and v.get('ok')))}
print(json.dumps({'checks': len(R), 'FAILS': fails}, ensure_ascii=False, indent=1))
sys.exit(1 if fails else 0)
