"""Round 22 test: the two options of the reader's search, and the place of a match where only
one witness is cited by references.

- Exact form: case and diacritics count (Verbum ≠ verbum, θεὸς ≠ θεός), a query typed in
  decomposed form still finds the precomposed word, the choice is remembered in the browser,
  the hint when nothing is found says that the option is on.
- Search in α + β / α / β: counts, marks, the order of Enter, the concordance and its summary
  follow the witness searched; when that witness has nothing, the bar says how many the other
  has and a button searches both; the scope is kept from one query to the next; a reference
  (1:3) is looked for in the witness searched only.
- Cards and the reader's bar: α cited by verse labels, β a single paragraph → "1:3 ↔ β 12",
  never a bare number for β.
- The help on the reader, keyboard use, the six other interface languages, axe-core, the
  phone (390 px).
"""
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from playwright.sync_api import sync_playwright  # noqa: E402

from icoma_helpers import axe_source, launch  # noqa: E402

OUT = sys.argv[1]
URL = sys.argv[2] if len(sys.argv) > 2 else 'http://127.0.0.1:3000/'
os.makedirs(OUT, exist_ok=True)
R = {}
AXE = axe_source()

ALPHA = "\n".join([
    "1:1 In principio erat Verbum et verbum erat apud Deum et deus erat verbum",
    "1:2 hoc erat in principio apud deum",
    "1:3 omnia per ipsum facta sunt et sine ipso factum est nihil quod factum est",
    "1:4 in ipso vita erat et vita erat lux hominum",
    "1:5 et lux in tenebris lucet et tenebrae eam non comprehenderunt",
])
# one paragraph: β has no lines to cite by
BETA = ("Evangelista dicit quod in principio erat verbum et verbum erat apud deum, et addit: omnia per ipsum facta sunt "
        "et sine ipso factum est nihil. De vita: in ipso vita erat et vita erat lux hominum. Verbum igitur lux est, "
        "et lux in tenebris lucet.")
GRK_A = "Ἐν ἀρχῇ ἦν ὁ λόγος, καὶ ὁ λόγος ἦν πρὸς τὸν θεόν, καὶ θεὸς ἦν ὁ λόγος."
GRK_B = "ἐν ἀρχῇ ἦν ὁ λόγος καὶ ὁ λόγος ἦν πρὸς τὸν θεόν καὶ θεός ἦν ὁ λόγος οὗτος ἦν ἐν ἀρχῇ πρὸς τὸν θεόν"

AXE_RUN = ("async () => (await axe.run(document, {runOnly: {type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']}}))"
           ".violations.map(x => x.id + ' ' + x.nodes.length + ' ' + (x.nodes[0].target || []).join(' ').slice(0, 90))")
OUTSIDE = r"""() => { const vw = document.documentElement.clientWidth, bad = [];
  for (const el of document.querySelectorAll('[data-testid=find-status] *, [data-testid=concordance] *')) {
    if (el.closest('.conc-before') && !el.classList.contains('conc-before')) continue;
    const r = el.getBoundingClientRect(); if (r.width && (r.left < -1 || r.right > vw + 1)) bad.push(el.tagName + ' ' + Math.round(r.left) + '–' + Math.round(r.right)); }
  const sw = document.documentElement.scrollWidth; return {bad: bad.slice(0, 5), hscroll: sw > vw + 1 ? sw - vw : 0}; }"""
# marks per witness column
MARKS = r"""() => ['A', 'B'].map(s => document.querySelectorAll('[data-testid=pv-text-' + s + '] .pv-find').length)"""
CUR_SIDE = r"""() => { const c = document.querySelector('.pv-find-cur'); if (!c) return null;
  return c.closest('[data-testid=pv-text-A]') ? 'A' : c.closest('[data-testid=pv-text-B]') ? 'B' : '?'; }"""
STATE = r"""() => ({exact: document.querySelector('[data-testid=find-exact]')?.getAttribute('aria-pressed'),
  scope: [...document.querySelectorAll('[data-testid=find-scope] button')].filter(b => b.getAttribute('aria-pressed') === 'true').map(b => b.dataset.testid)})"""
DIALOG = r"""() => { const d = document.querySelector('[data-testid=help-dialog]'); return d ? d.innerText : null; }"""

# per language: the exact button, the scope label (group name), "none in β" for an exact 'Deum',
# the button that offers α's occurrence, and the summary tag of a search in α only
L10N = {
    'ja': ('字形を区別', '検索対象', 'β には該当なし', 'α に 1 件', 'α のみ'),
    'zh': ('区分字形', '查找范围', 'β 中没有找到', 'α 中有 1 处', '仅 α'),
    'ko': ('글자 모양 구별', '검색 대상', 'β에는 찾은 곳 없음', 'α에 1곳', 'α만'),
    'de': ('Genaue Form', 'Suchen in', 'Keine Belege in β', '1 in α', 'nur α'),
    'la': ('Forma accurata', 'Quaere in', 'Nihil in β', '1 in α', 'α tantum'),
    'it': ('Forma esatta', 'Cerca in', 'Nessuna occorrenza in β', '1 in α', 'solo α'),
}


def check(name, cond, info=None):
    R[name] = bool(cond) if info is None else {'ok': bool(cond), 'info': info}


def init(lang='en', exact=None):
    keep = '' if exact is None else f"localStorage.setItem('icoma-find-exact','{exact}');"
    return ("if(!sessionStorage.getItem('i')){sessionStorage.setItem('i','1');localStorage.clear();"
            "localStorage.setItem('icoma-onboarding-dismissed','true');localStorage.setItem('icoma-ai-setup-done','skip');"
            f"localStorage.setItem('icoma-auto-collapse','false');localStorage.setItem('icoma-lang','{lang}');{keep}"
            "localStorage.setItem('icoma-config', JSON.stringify({windowSize:4,threshold:60,algorithm:'levenshtein',scriptMode:'auto'}));}")


def page(b, errs, lang='en', exact=None, **kw):
    ctx = b.new_context(viewport=kw.pop('viewport', {'width': 1440, 'height': 900}), **kw)
    ctx.add_init_script(init(lang, exact))
    pg = ctx.new_page()
    pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)[:300]))
    pg.on('console', lambda m: errs.append(m.text[:200]) if m.type == 'error' and 'favicon' not in m.text and '404' not in m.text else None)
    pg.goto(URL, wait_until='networkidle')
    return ctx, pg


def collate(pg, a=ALPHA, b=BETA):
    if pg.locator('textarea').count() == 0:
        pg.locator('[data-testid=edit-texts]').click()
        pg.wait_for_timeout(300)
    tas = pg.locator('textarea')
    tas.nth(0).fill(a)
    tas.nth(1).fill(b)
    pg.locator('body').click(position={'x': 5, 'y': 400})
    pg.keyboard.press('Control+Enter')
    pg.wait_for_selector('[data-testid=results]', timeout=120000)
    pg.wait_for_timeout(1200)


def find(pg, q):
    f = pg.locator('[data-testid=reader-find]')
    f.scroll_into_view_if_needed()
    f.fill(q)
    pg.wait_for_timeout(250)
    c = pg.locator('[data-testid=find-count]')
    return c.inner_text().strip() if c.count() else ''


def pos(pg):
    p = pg.locator('[data-testid=find-pos]')
    return p.inner_text().strip() if p.count() else ''


def main():
    errs = []
    with sync_playwright() as p:
        b = launch(p)
        ctx, pg = page(b, errs)
        collate(pg)

        # ── 1. The options appear with the first query; nothing changes by default ──
        c = find(pg, 'verbum')
        st = pg.evaluate(STATE)
        check('options_shown', pg.locator('[data-testid=find-options]').is_visible() and st == {'exact': 'false', 'scope': ['find-scope-both']}, st)
        check('folded_counts', c == 'α 3 · β 3' and pg.evaluate(MARKS) == [3, 3], [c, pg.evaluate(MARKS)])
        check('scope_group_named', pg.locator('[data-testid=find-scope]').get_attribute('role') == 'group'
              and pg.locator('[data-testid=find-scope]').get_attribute('aria-label') == 'Search in')
        ta = pg.locator('[data-testid=find-scope-A]').get_attribute('title')
        check('scope_titles_name_witness', ta == 'Witness α only', ta)  # unnamed witnesses are not named twice (3.13.6)
        check('exact_title', 'θεός is then not θεὸς' in (pg.locator('[data-testid=find-exact]').get_attribute('title') or ''))
        check('input_hint_mentions_exact', 'unless Exact form is on' in (pg.locator('[data-testid=reader-find]').get_attribute('title') or ''))

        # ── 2. Exact form ──
        pg.locator('[data-testid=find-exact]').click()
        pg.wait_for_timeout(250)
        c = pg.locator('[data-testid=find-count]').inner_text().strip()
        check('exact_pressed', pg.evaluate(STATE)['exact'] == 'true')
        check('exact_lowercase', c == 'α 2 · β 2' and pg.evaluate(MARKS) == [2, 2], [c, pg.evaluate(MARKS)])
        c = find(pg, 'Verbum')
        check('exact_capital', c == 'α 1 · β 1', c)
        c = find(pg, 'Deum')
        check('exact_deum', c == 'α 1 · β 0', c)  # β writes only “deum”
        check('exact_remembered', pg.evaluate("localStorage.getItem('icoma-find-exact')") == 'true')
        c = find(pg, 'VERBUM')
        hint = pg.locator('[data-testid=find-none-hint]')
        check('exact_none_hint', c == 'No occurrences' and hint.count() == 1 and 'Exact form is on' in hint.inner_text(), [c, hint.count() and hint.inner_text()])
        # the concordance says that the exact form was used
        find(pg, 'verbum')
        pg.locator('[data-testid=find-list-toggle]').click()
        pg.wait_for_timeout(300)
        s = pg.locator('[data-testid=conc-summary]').inner_text()
        check('conc_summary_exact', 'Exact form' in s and pg.locator('[data-testid=conc-row]').count() == 4, [s, pg.locator('[data-testid=conc-row]').count()])

        # ── 3. Search in α only ──
        pg.locator('[data-testid=find-scope-A]').click()
        pg.wait_for_timeout(250)
        c = pg.locator('[data-testid=find-count]').inner_text().strip()
        check('scope_a_pressed', pg.evaluate(STATE)['scope'] == ['find-scope-A'])
        check('scope_a_count', c == 'α 2' and pg.evaluate(MARKS) == [2, 0], [c, pg.evaluate(MARKS)])
        rows = pg.locator('[data-testid=conc-row]')
        sides = [rows.nth(i).get_attribute('data-side') for i in range(rows.count())]
        s = pg.locator('[data-testid=conc-summary]').inner_text()
        check('scope_a_concordance', sides == ['A', 'A'] and 'α only' in s, [sides, s])
        pg.locator('[data-testid=reader-find]').press('Enter')
        pg.wait_for_timeout(350)
        first = (pos(pg), pg.evaluate(CUR_SIDE))
        pg.locator('[data-testid=reader-find]').press('Enter')
        pg.wait_for_timeout(350)
        pg.locator('[data-testid=reader-find]').press('Enter')
        pg.wait_for_timeout(350)
        check('scope_a_enter_stays_in_a', first == ('1/2', 'A') and pos(pg) == '1/2' and pg.evaluate(CUR_SIDE) == 'A', [first, pos(pg)])
        # the scope is kept for the next query
        c = find(pg, 'lux')
        check('scope_kept_for_next_query', c == 'α 2' and pg.evaluate(STATE)['scope'] == ['find-scope-A'], c)
        pg.locator('[data-testid=find-list-toggle]').click()  # close the concordance
        pg.wait_for_timeout(200)

        # ── 4. β only: none there, the other witness's count, and the way back to both ──
        find(pg, 'Deum')
        pg.locator('[data-testid=find-scope-B]').click()
        pg.wait_for_timeout(250)
        c = pg.locator('[data-testid=find-count]').inner_text().strip()
        other = pg.locator('[data-testid=find-in-other]')
        check('scope_b_none', c == 'None in β' and pg.evaluate(MARKS) == [0, 0] and pg.locator('[data-testid=find-prev]').count() == 0, c)
        check('scope_b_offers_alpha', other.count() == 1 and other.inner_text().strip() == '1 in α — search both', other.count() and other.inner_text())
        other.click()
        pg.wait_for_timeout(250)
        c = pg.locator('[data-testid=find-count]').inner_text().strip()
        check('in_other_searches_both', c == 'α 1 · β 0' and pg.evaluate(STATE)['scope'] == ['find-scope-both'], c)

        # ── 5. A reference is looked for in the witness searched ──
        pg.locator('[data-testid=find-exact]').click()  # exact off
        pg.wait_for_timeout(150)
        c = find(pg, '1:3')
        check('ref_both', c == 'α 1 · β 0', c)
        pg.locator('[data-testid=find-scope-B]').click()
        pg.wait_for_timeout(250)
        other = pg.locator('[data-testid=find-in-other]')
        check('ref_scope_b', pg.locator('[data-testid=find-count]').inner_text().strip() == 'None in β' and other.count() == 1 and other.inner_text().startswith('1 in α'))
        pg.locator('[data-testid=find-scope-both]').click()
        pg.wait_for_timeout(150)

        # ── 6. Keyboard: Tab from the box reaches the options; Space toggles ──
        find(pg, 'verbum')
        pg.locator('[data-testid=find-exact]').focus()
        pg.keyboard.press('Space')
        pg.wait_for_timeout(200)
        check('keyboard_exact', pg.evaluate(STATE)['exact'] == 'true' and pg.locator('[data-testid=find-count]').inner_text().strip() == 'α 2 · β 2')
        pg.keyboard.press('Tab')  # Normalised as collated (3.13.6)
        pg.keyboard.press('Tab')
        pg.keyboard.press('Tab')
        focused = pg.evaluate("document.activeElement && document.activeElement.dataset.testid")
        pg.keyboard.press('Enter')
        pg.wait_for_timeout(200)
        check('keyboard_scope', focused == 'find-scope-A' and pg.evaluate(STATE)['scope'] == ['find-scope-A'], focused)
        pg.locator('[data-testid=find-scope-both]').click()

        # ── 7. Cards and the reader's bar: β without references reads “β 12”, not “12” ──
        refs = [t.strip() for t in pg.locator('[data-testid=card-refs]').all_inner_texts()]
        good = [t for t in refs if re.fullmatch(r'1:\d(–\d)? ↔ β \d+', t)]
        check('cards_beta_siglum', refs and len(good) == len(refs), refs)
        pg.locator('[data-match-index="0"]').first.click()
        pg.wait_for_timeout(400)
        place = pg.locator('[data-testid=reader-place]').inner_text().strip()
        check('reader_place_beta_siglum', re.fullmatch(r'1:\d(–\d)? ↔ β \d+', place) is not None and place == refs[0], [place, refs[:1]])
        pg.keyboard.press('Escape')

        # axe-core with the options shown, exact on, α only, the concordance open
        find(pg, 'verbum')
        pg.locator('[data-testid=find-scope-A]').click()
        pg.locator('[data-testid=find-list-toggle]').click()
        pg.wait_for_timeout(300)
        pg.locator('[data-testid=find-status]').scroll_into_view_if_needed()
        pg.screenshot(path=f'{OUT}/r22_find_options_1440.png')
        pg.locator('[data-testid=find-status]').screenshot(path=f'{OUT}/r22_find_status_1440.png')
        pg.add_script_tag(content=AXE)
        v = pg.evaluate(f"({AXE_RUN})()")
        check('axe_options', not v, v)
        o = pg.evaluate(OUTSIDE)
        check('wide_inside', not o['bad'] and not o['hscroll'], o)

        # ── 8. The help on the reader describes both options ──
        pg.locator('[data-testid=help-reader]').first.click()
        pg.wait_for_selector('[data-testid=help-dialog]', timeout=4000)
        t = pg.evaluate(DIALOG) or ''
        check('help_reader', 'Exact form' in t and 'Search in α + β, α or β' in t and 'θεός is then not θεὸς' in t)
        pg.keyboard.press('Escape')
        pg.wait_for_timeout(150)

        # ── 9. Diacritics (Greek), a decomposed query, the option kept after another collation ──
        pg.locator('[data-testid=find-scope-both]').click()
        collate(pg, GRK_A, GRK_B)
        c = find(pg, 'θεὸς')
        check('greek_exact_kept', pg.evaluate(STATE)['exact'] == 'true' and c == 'α 1 · β 0', c)
        c = find(pg, 'θεός')
        check('greek_exact_acute', c == 'α 0 · β 1', c)
        c = find(pg, 'θεὸς')
        check('greek_exact_nfd_query', c == 'α 1 · β 0', c)
        c = find(pg, 'λόγος')
        check('greek_exact_logos', c == 'α 3 · β 3', c)
        pg.locator('[data-testid=find-exact]').click()
        pg.wait_for_timeout(200)
        c = pg.locator('[data-testid=find-count]').inner_text().strip()
        c2 = find(pg, 'θεος')
        check('greek_folded', c == 'α 3 · β 3' and c2 == 'α 1 · β 1', [c, c2])
        check('exact_off_remembered', pg.evaluate("localStorage.getItem('icoma-find-exact')") == 'false')
        ctx.close()

        # ── 10. The six other interface languages ──
        for lang, (exact_lbl, scope_lbl, none_b, in_a, only_a) in L10N.items():
            ctx, pg = page(b, errs, lang=lang, exact='true')
            collate(pg)
            find(pg, 'Deum')
            ex = pg.locator('[data-testid=find-exact]').inner_text().strip()
            grp = pg.locator('[data-testid=find-scope]').get_attribute('aria-label')
            pg.locator('[data-testid=find-scope-B]').click()
            pg.wait_for_timeout(250)
            c = pg.locator('[data-testid=find-count]').inner_text().strip()
            o = pg.locator('[data-testid=find-in-other]')
            ot = o.inner_text().strip() if o.count() else ''
            check(f'{lang}_labels', ex.endswith(exact_lbl) and grp == scope_lbl, [ex, grp])
            check(f'{lang}_none_and_other', c == none_b and ot.startswith(in_a), [c, ot])
            find(pg, 'verbum')
            pg.locator('[data-testid=find-scope-A]').click()
            pg.locator('[data-testid=find-list-toggle]').click()
            pg.wait_for_timeout(300)
            s = pg.locator('[data-testid=conc-summary]').inner_text()
            check(f'{lang}_summary', only_a in s and exact_lbl in s, s)
            check(f'{lang}_hint_untranslated_none', 'Exact form' not in (pg.locator('[data-testid=reader-find]').get_attribute('title') or ''))
            if lang in ('de', 'ja'):
                pg.locator('[data-testid=find-status]').screenshot(path=f'{OUT}/r22_find_status_{lang}.png')
            ctx.close()

        # ── 11. The phone (390 px) ──
        ctx, pg = page(b, errs, viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
        collate(pg)
        find(pg, 'Deum')
        pg.locator('[data-testid=find-exact]').click()
        pg.locator('[data-testid=find-scope-B]').click()
        pg.wait_for_timeout(300)
        pg.locator('[data-testid=find-status]').scroll_into_view_if_needed()
        pg.screenshot(path=f'{OUT}/r22_find_none_390.png')
        o = pg.evaluate(OUTSIDE)
        check('phone_none_inside', not o['bad'] and not o['hscroll'], o)
        pg.locator('[data-testid=find-in-other]').click()
        find(pg, 'verbum')
        pg.locator('[data-testid=find-list-toggle]').click()
        pg.wait_for_timeout(300)
        pg.locator('[data-testid=find-status]').scroll_into_view_if_needed()
        pg.screenshot(path=f'{OUT}/r22_find_options_390.png')
        o = pg.evaluate(OUTSIDE)
        check('phone_inside', not o['bad'] and not o['hscroll'], o)
        box = pg.locator('[data-testid=find-exact]').bounding_box()
        check('phone_target_size', box and box['height'] >= 24 and box['width'] >= 24, box)
        pg.add_script_tag(content=AXE)
        v = pg.evaluate(f"({AXE_RUN})()")
        check('phone_axe', not v, v)
        refs = [t.strip() for t in pg.locator('[data-testid=card-refs]').all_inner_texts()]
        check('phone_cards_beta_siglum', refs and all(' ↔ β ' in t for t in refs), refs[:3])
        ctx.close()
        b.close()

    fails = [k for k, v in R.items() if not (v if isinstance(v, bool) else v['ok'])]
    print(json.dumps({'checks': len(R), 'FAILS': fails, 'details': {k: R[k] for k in fails}, 'errors': errs[:10]}, ensure_ascii=False, indent=1))


if __name__ == '__main__':
    main()
