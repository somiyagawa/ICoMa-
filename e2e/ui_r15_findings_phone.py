"""Round 15 test: the lists of transpositions and of recurring phrases (Findings) on phones and
with assistive technology, and the summary tiles above them — no column outside the window, cells that name themselves where the
header row is hidden, the table's columns on wide screens, the selected row announced
(aria-pressed), rows chosen with the keyboard, the seven interface languages, axe-core."""
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from playwright.sync_api import sync_playwright  # noqa: E402

from icoma_helpers import axe_source, launch  # noqa: E402

OUT = sys.argv[1]
URL = sys.argv[2] if len(sys.argv) > 2 else 'http://127.0.0.1:3000/'
os.makedirs(OUT, exist_ok=True)
R = {}
AXE = axe_source()

# a commentary that takes the verses of α out of order, and a formula that recurs in both
ALPHA = "\n".join([
    "1:1 In principio erat verbum et verbum erat apud deum et deus erat verbum",
    "1:2 hoc erat in principio apud deum amen amen dico vobis quia",
    "1:3 omnia per ipsum facta sunt et sine ipso factum est nihil quod factum est",
    "1:4 in ipso vita erat et vita erat lux hominum",
    "1:5 et lux in tenebris lucet et tenebrae eam non comprehenderunt amen amen dico vobis quia",
    "1:6 fuit homo missus a deo cui nomen erat iohannes",
    "1:7 hic venit in testimonium ut testimonium perhiberet de lumine",
])
BETA = "\n".join([
    "Commentarius in Iohannem.",
    "fuit homo missus a deo cui nomen erat iohannes, dicit evangelista.",
    "et lux in tenebris lucet et tenebrae eam non comprehenderunt.",
    "Amen amen dico vobis quia evangelista dicit quod in principio erat verbum et verbum erat apud deum,",
    "hic venit in testimonium ut testimonium perhiberet de lumine.",
    "et addit: omnia per ipsum facta sunt et sine ipso factum est nihil. Amen amen dico vobis quia",
    "De vita: in ipso vita erat et vita erat lux hominum.",
])
INIT = ("if(!sessionStorage.getItem('i')){sessionStorage.setItem('i','1');localStorage.clear();"
        "localStorage.setItem('icoma-onboarding-dismissed','true');localStorage.setItem('icoma-ai-setup-done','skip');"
        "localStorage.setItem('icoma-auto-collapse','false');"
        "localStorage.setItem('icoma-config', JSON.stringify({windowSize:4,threshold:60,algorithm:'levenshtein',scriptMode:'auto'}));")
AXE_RUN = "async () => (await axe.run(document, {runOnly: {type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']}})).violations.map(x => x.id + ' ' + x.nodes.length + ' ' + (x.nodes[0].target || []).join(' ').slice(0, 90))"
# every element of a list inside the window (and inside the list's box); the page does not scroll sideways
INSIDE = r"""(sel) => { const vw = document.documentElement.clientWidth, list = document.querySelector(sel), bad = [];
  if (!list) return {bad: ['no list'], hscroll: 0};
  const L = list.getBoundingClientRect();
  for (const el of list.querySelectorAll('*')) { const r = el.getBoundingClientRect();
    if (!r.width || el.closest('.sr-only') || getComputedStyle(el).position === 'absolute') continue;
    if (r.left < Math.max(0, L.left) - 1 || r.right > Math.min(vw, L.right) + 1) bad.push(el.tagName + '.' + String(el.className).split(' ')[0] + ' ' + Math.round(r.left) + '–' + Math.round(r.right)); }
  const sw = document.documentElement.scrollWidth; return {bad: bad.slice(0, 6), hscroll: sw > vw + 1 ? sw - vw : 0, list: [Math.round(L.left), Math.round(L.right), vw]}; }"""
# tile labels cut off (wider than their box, or more lines than shown)
TILES_CUT = r"""() => [...document.querySelectorAll('[data-testid=tile-label]')].filter(e => e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1).map(e => e.innerText)"""
# per row: the cells' boxes (top, left, right, height) and whether each column's label is shown
ROWS = r"""(sel) => [...document.querySelectorAll(sel)].slice(0, 4).map(row => {
  const cell = c => { const e = row.querySelector(c); if (!e) return null; const r = e.getBoundingClientRect(); return {top: Math.round(r.top), left: Math.round(r.left), right: Math.round(r.right), h: Math.round(r.height), text: e.innerText.trim()}; };
  const labels = [...row.querySelectorAll('span.font-semibold')].map(s => { const r = s.getBoundingClientRect(); return {text: s.innerText.trim(), shown: r.width > 2 && r.height > 2}; });
  return {pressed: row.getAttribute('aria-pressed'), a: cell('.tr-a') || cell('.fm-phrase'), b: cell('.tr-b') || cell('.fm-len'), drift: cell('.tr-drift') || cell('.fm-occ'), sim: cell('.tr-sim') || cell('.fm-where'), text: cell('.tr-text'), labels};
})"""


def check(name, cond, info=None):
    R[name] = bool(cond) if info is None else {'ok': bool(cond), 'info': info}


def page(b, init, errs, **kw):
    ctx = b.new_context(viewport=kw.get('viewport', {'width': 1440, 'height': 900}), **{k: v for k, v in kw.items() if k != 'viewport'})
    ctx.add_init_script(init + '}')
    pg = ctx.new_page()
    pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)[:300]))
    pg.on('console', lambda m: errs.append(m.text[:200]) if m.type == 'error' and 'favicon' not in m.text and '404' not in m.text else None)
    pg.goto(URL, wait_until='networkidle')
    return pg


def collate(pg):
    tas = pg.locator('textarea')
    tas.nth(0).fill(ALPHA)
    tas.nth(1).fill(BETA)
    pg.locator('body').click(position={'x': 5, 'y': 400})
    pg.keyboard.press('Control+Enter')
    pg.wait_for_selector('[data-testid=results]', timeout=90000)
    pg.wait_for_timeout(1200)
    pg.locator('[data-tab=findings]').click()
    pg.wait_for_timeout(500)


def view(pg, k):
    """0 index · 1 transpositions · 2 unique · 3 recurring phrases"""
    v = pg.locator('[data-testid=findings-views] [role=radio]').nth(k)
    v.scroll_into_view_if_needed()
    v.click()
    pg.wait_for_timeout(300)


with sync_playwright() as p:
    b = launch(p)
    errs = []

    # ── 1. phone: transpositions ──
    ph = page(b, INIT, errs, viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True)
    collate(ph)
    view(ph, 1)
    rows = ph.locator('[data-testid=trans-row]')
    check('trans_rows', rows.count() >= 3, rows.count())
    ph.locator('[data-testid=trans-list]').scroll_into_view_if_needed()
    s = ph.evaluate(INSIDE, '[data-testid=trans-list]')
    check('phone_trans_in_window', s['bad'] == [] and s['hscroll'] == 0, s)
    hdr = ph.evaluate("() => getComputedStyle(document.querySelector('[data-testid=trans-list] > div')).display")
    check('phone_trans_header_hidden', hdr == 'none', hdr)
    rr = ph.evaluate(ROWS, '[data-testid=trans-row]')
    r0 = rr[0]
    shown = {x['text']: x['shown'] for x in r0['labels']}
    check('phone_trans_cells_named', shown.get('α') and shown.get('β') and shown.get('sim.'), r0['labels'])
    # places and similarity on the first line, the drift and the wording beneath, each line in full
    check('phone_trans_card', r0['a']['top'] == r0['b']['top'] and abs(r0['sim']['top'] - r0['a']['top']) <= 3
          and r0['drift']['top'] > r0['a']['top'] and r0['text']['top'] > r0['drift']['top']
          and ('later' in r0['drift']['text'] or 'earlier' in r0['drift']['text']), r0)
    ph.screenshot(path=f'{OUT}/phone-transpositions.png')
    cut = ph.evaluate(TILES_CUT)
    check('phone_tile_labels_whole', cut == [] and ph.locator('[data-testid=tile-label]').count() == 6, cut)
    rows.nth(1).click()
    ph.wait_for_timeout(400)
    check('phone_trans_select', rows.nth(1).get_attribute('aria-pressed') == 'true' and rows.nth(0).get_attribute('aria-pressed') == 'false'
          and ph.locator('[data-testid=stepper-actions]').count() == 1)
    ph.add_script_tag(content=AXE)
    v = ph.evaluate(AXE_RUN)
    check('axe_phone_transpositions', v == [], v)

    # ── 2. phone: recurring phrases ──
    view(ph, 3)
    frows = ph.locator('[data-testid=formula-row]')
    check('formula_rows', frows.count() >= 1, frows.count())
    ph.locator('[data-testid=formula-list]').scroll_into_view_if_needed()
    s = ph.evaluate(INSIDE, '[data-testid=formula-list]')
    check('phone_formula_in_window', s['bad'] == [] and s['hscroll'] == 0, s)
    fr = ph.evaluate(ROWS, '[data-testid=formula-row]')[0]
    # the phrase on its own line, the length (in words), the occurrences and the places beneath
    check('phone_formula_card', fr['b']['top'] > fr['a']['top'] and fr['b']['top'] == fr['drift']['top'] and 'tokens' in fr['b']['text']
          and any(x['shown'] and '×' in x['text'] for x in fr['labels']), fr)
    ph.screenshot(path=f'{OUT}/phone-formulae.png')
    ph.add_script_tag(content=AXE)
    v = ph.evaluate(AXE_RUN)
    check('axe_phone_formulae', v == [], v)
    ph.context.close()

    # ── 3. wide screen: the table, labels for screen readers only, keyboard ──
    pg = page(b, INIT, errs)
    collate(pg)
    view(pg, 1)
    hdr = pg.evaluate("() => getComputedStyle(document.querySelector('[data-testid=trans-list] > div')).display")
    rr = pg.evaluate(ROWS, '[data-testid=trans-row]')
    r0 = rr[0]
    tops = [r0[k]['top'] for k in ('a', 'b', 'drift', 'sim', 'text')]
    one_line = max(tops) - min(tops) <= 4  # one line (the cells sit on a common baseline)
    check('desktop_trans_table', hdr == 'grid' and one_line and r0['a']['left'] < r0['b']['left'] < r0['drift']['left'] < r0['sim']['left'] < r0['text']['left'], {'hdr': hdr, 'row': r0})
    check('desktop_labels_for_screen_readers', all(not x['shown'] for x in r0['labels']) and len(r0['labels']) >= 3, r0['labels'])
    acc = pg.evaluate("() => { const b = document.querySelector('[data-testid=trans-row]'); return b.textContent.replace(/\\s+/g, ' ').trim(); }")
    check('desktop_row_text_names_columns', acc.startswith('α ') and ' β ' in acc and ' drift ' in acc and ' sim. ' in acc and ' Text: ' in acc, acc)
    pg.screenshot(path=f'{OUT}/desktop-transpositions.png')
    # keyboard: focus a row, Enter selects it; Space the next
    rows = pg.locator('[data-testid=trans-row]')
    rows.nth(0).focus()
    pg.keyboard.press('Enter')
    pg.wait_for_timeout(300)
    k1 = rows.nth(0).get_attribute('aria-pressed')
    pg.keyboard.press('Tab')
    pg.wait_for_timeout(100)
    focused = pg.evaluate("() => document.activeElement?.dataset?.testid")
    pg.keyboard.press('Space')
    pg.wait_for_timeout(300)
    check('keyboard_rows', k1 == 'true' and focused == 'trans-row' and rows.nth(1).get_attribute('aria-pressed') == 'true', {'enter': k1, 'tab': focused})
    pg.add_script_tag(content=AXE)
    v = pg.evaluate(AXE_RUN)
    check('axe_desktop_transpositions', v == [], v)
    view(pg, 3)
    fr = pg.evaluate(ROWS, '[data-testid=formula-row]')[0]
    check('desktop_formula_table', abs(fr['a']['top'] - fr['sim']['top']) <= 4 and fr['a']['left'] < fr['b']['left'] < fr['drift']['left'] < fr['sim']['left'], fr)
    pg.context.close()

    # ── 4. the six other interface languages on a phone, also at a larger interface size ──
    inside = {}
    for code, scale in [('ja', 1), ('zh', 1), ('ko', 1), ('de', 1.12), ('la', 1), ('it', 1.12)]:
        lg = page(b, INIT + f"localStorage.setItem('icoma-lang','{code}');localStorage.setItem('icoma-display', JSON.stringify({{uiScale:{scale}}}));", errs,
                  viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True)
        collate(lg)
        res = {}
        for k, sel in [(1, '[data-testid=trans-list]'), (3, '[data-testid=formula-list]')]:
            view(lg, k)
            lg.locator(sel).scroll_into_view_if_needed()
            s = lg.evaluate(INSIDE, sel)
            res[sel[13:-1]] = s['bad'] + ([f"hscroll {s['hscroll']}"] if s['hscroll'] else [])
        res['tiles'] = lg.evaluate(TILES_CUT)
        inside[code] = res
        if code == 'de':
            view(lg, 1)
            lg.locator('[data-testid=trans-list]').scroll_into_view_if_needed()
            lg.screenshot(path=f'{OUT}/phone-transpositions-de.png')
        lg.context.close()
    check('phone_languages_in_window', all(not x for r in inside.values() for x in r.values()), inside)

    check('no_console_errors', errs == [], errs[:5])
    b.close()

fails = {k: v for k, v in R.items() if (v is not True and not (isinstance(v, dict) and v.get('ok')))}
print(json.dumps({'checks': len(R), 'FAILS': fails}, ensure_ascii=False, indent=1))
sys.exit(1 if fails else 0)
