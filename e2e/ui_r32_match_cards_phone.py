"""Round 32 test: the match table as cards on phones (3.14.7; the author's answer of 2026-12-27).

Below 640 px the match table's seven columns no longer fit (at 390 px only #, the similarity and α's place were
visible). There each match is now a card with the same items — the verdict and #, Sim. (with the E-value under
SIA, which wide screens give only in a tooltip), Len., α pos., β pos. and both wordings — fifty at a time
(“Show … more”), sorted by a menu (Sort by: the seven columns) and a button that reverses the order. Wide screens
keep the table. The test compares every card with the row of the wide table for the same match, and the order of
the cards with the order of the table for each of the seven sorts in both directions; it checks the page of fifty,
the selection by tap and by ↓ / ↑ (one tab stop, the focus following, across the page boundary), a match selected
while beyond the fifty shown, resizing between the two layouts, the help on the phone (every label of the card view
quoted) in the seven languages, axe-core at 390 px and 1440 px, and no horizontal scrolling on the phone."""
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
ERRS = []
PHONE = {'width': 390, 'height': 844}
WIDE = {'width': 1440, 'height': 900}

ALPHA = "\n".join([
    "1:1 In principio erat verbum et verbum erat apud deum et deus erat verbum",
    "1:2 hoc erat in principio apud deum",
    "1:3 omnia per ipsum facta sunt et sine ipso factum est nihil quod factum est",
    "1:4 in ipso vita erat et vita erat lux hominum",
    "1:5 et lux in tenebris lucet et tenebrae eam non conprehenderunt",
    "1:6 fuit homo missus a deo cui nomen erat iohannes",
    "1:7 hic venit in testimonium ut testimonium perhiberet de lumine ut omnes crederent per illum",
])
BETA = "\n".join([
    "Commentarius in evangelium.",
    "Evangelista dicit quod in principio erat verbum et verbum erat apud deum,",
    "et addit: omnia per ipsum facta sunt et sine ipso factum est nihil.",
    "Deinde de vita loquitur: in ipso vita erat et vita erat lux hominum.",
    "Postea narrat quod fuit homo missus a deo cui nomen erat iohannes.",
    "Et lux in tenebris lucet, ut scriptum est.",
])

KEYS = ['rank', 'sim', 'alpha', 'beta', 'len', 'alphaText', 'betaText']
# what each language shows in the card view (services/i18nExtra.ts) and the help item's label (services/helpContent.ts)
LANGS = {
    'en': dict(sort='Sort by', asc='Ascending', desc='Descending', item='On a phone', count='of 65 matches shown',
               opts=['# (order of the gallery)', 'Similarity', 'Place in α', 'Place in β', 'Length', 'Wording of α', 'Wording of β']),
    'ja': dict(sort='並べ替え', asc='昇順', desc='降順', item='スマートフォンでは', count='65 件中 50 件を表示',
               opts=['#（ギャラリーの順）', '類似度', 'α 位置', 'β 位置', '長さ', 'α 本文', 'β 本文']),
    'zh': dict(sort='排序方式', asc='升序', desc='降序', item='在手机上', count='显示 65 个中的 50 个',
               opts=['#（匹配库的顺序）', '相似度', 'α 位置', 'β 位置', '长度', 'α 文本', 'β 文本']),
    'ko': dict(sort='정렬 기준', asc='오름차순', desc='내림차순', item='스마트폰에서', count='65개 중 50개 표시',
               opts=['#(갤러리 순서)', '유사도', 'α 위치', 'β 위치', '길이', 'α 본문', 'β 본문']),
    'de': dict(sort='Sortieren nach', asc='Aufsteigend', desc='Absteigend', item='Auf dem Telefon', count='50 von 65 Treffern angezeigt',
               opts=['# (Reihenfolge der Galerie)', 'Ähnlichkeit', 'Stelle in α', 'Stelle in β', 'Länge', 'Wortlaut von α', 'Wortlaut von β']),
    'la': dict(sort='Ordina secundum', asc='Ascendens', desc='Descendens', item='In telephono', count='50 ex 65 concordantiis ostensae',
               opts=['# (series peristasii)', 'Similitudo', 'Locus in α', 'Locus in β', 'Longitudo', 'Verba α', 'Verba β']),
    'it': dict(sort='Ordina per', asc='Crescente', desc='Decrescente', item='Sul telefono', count='50 di 65 corrispondenze mostrate',
               opts=['# (sequenza della galleria)', 'Somiglianza', 'Posizione in α', 'Posizione in β', 'Lunghezza', 'Testo di α', 'Testo di β']),
}


def check(name, cond, info=None):
    R[name] = bool(cond) if info is None else {'ok': bool(cond), 'info': info}


def init(lang='en', algorithm='levenshtein'):
    return ("if(!sessionStorage.getItem('i')){sessionStorage.setItem('i','1');localStorage.clear();"
            "localStorage.setItem('icoma-onboarding-dismissed','true');localStorage.setItem('icoma-ai-setup-done','skip');"
            f"localStorage.setItem('icoma-auto-collapse','false');localStorage.setItem('icoma-lang','{lang}');"
            f"localStorage.setItem('icoma-config', JSON.stringify({{windowSize:4,threshold:60,algorithm:'{algorithm}',scriptMode:'auto'}}));}}")


def page(b, lang='en', viewport=WIDE, algorithm='levenshtein'):
    kw = {'is_mobile': True, 'has_touch': True} if viewport['width'] < 640 else {}
    ctx = b.new_context(viewport=viewport, **kw)
    ctx.add_init_script(init(lang, algorithm))
    pg = ctx.new_page()
    pg.on('pageerror', lambda e: ERRS.append('pageerror: ' + str(e)[:300]))
    pg.on('console', lambda m: ERRS.append(m.text[:200]) if m.type == 'error' and 'favicon' not in m.text and '404' not in m.text else None)
    pg.goto(URL, wait_until='networkidle')
    return ctx, pg


def collate(pg):
    if pg.locator('textarea').count() == 0:
        pg.locator('[data-testid=edit-texts]').click()
        pg.wait_for_timeout(300)
    tas = pg.locator('textarea')
    tas.nth(0).fill(ALPHA)
    tas.nth(1).fill(BETA)
    pg.locator('body').click(position={'x': 5, 'y': 400})
    pg.keyboard.press('Control+Enter')
    pg.wait_for_selector('[data-testid=results]', timeout=240000)
    pg.wait_for_timeout(1200)
    pg.locator('[data-tab=findings]').click()
    pg.wait_for_timeout(900)


def axe(pg, ctx_sel=None):
    pg.add_script_tag(content=AXE)
    target = f"document.querySelector('{ctx_sel}')" if ctx_sel else 'document'
    return pg.evaluate(
        "async () => (await axe.run(" + target + ", {runOnly: {type: 'tag', values: ['wcag2a','wcag2aa','wcag21a','wcag21aa']}}))"
        ".violations.map(v => ({id: v.id, n: v.nodes.length, t: v.nodes.slice(0,3).map(x => x.target.join(' '))}))")


def no_hscroll(pg):
    return pg.evaluate('() => document.documentElement.scrollWidth <= window.innerWidth + 1')


PANEL = "document.querySelector('[data-testid=help-matchTable]').closest('header').parentElement"

# every row of the virtualised table, scrolled through from top to bottom: rank and the six values
TABLE_ROWS = """async () => {
  const panel = """ + PANEL + """;
  const box = panel.querySelector('[role=grid] [role=rowgroup]');
  const got = new Map();
  box.scrollTop = 0;
  for (let k = 0; k < 400; k++) {
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    box.querySelectorAll('[role=row]').forEach(row => {
      const c = [...row.querySelectorAll('[role=gridcell]')];
      const simTitle = c[1].querySelector('[title]');
      got.set(+row.getAttribute('aria-rowindex'), {
        rank: +c[0].textContent.replace(/\\D+/g, ''), sim: c[1].textContent.trim(), a: c[2].textContent.trim(), b: c[3].textContent.trim(),
        len: c[4].textContent.trim(), at: c[5].textContent.trim(), bt: c[6].textContent.trim(),
        e: simTitle ? (simTitle.getAttribute('title').match(/E = (.+?) · /) || [])[1] || null : null });
    });
    if (box.scrollTop + box.clientHeight >= box.scrollHeight - 1) break;
    box.scrollTop += 240;
  }
  await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  box.querySelectorAll('[role=row]').forEach(row => {
    const c = [...row.querySelectorAll('[role=gridcell]')];
    if (!got.has(+row.getAttribute('aria-rowindex'))) got.set(+row.getAttribute('aria-rowindex'), {rank: +c[0].textContent.replace(/\\D+/g, '')});
  });
  return [...got.entries()].sort((x, y) => x[0] - y[0]).map(e => e[1]);
}"""

CARDS = """() => [...document.querySelectorAll('[data-testid=match-card]')].map(c => {
  const v = id => { const el = c.querySelector(`[data-testid=${id}] > span:last-child`); return el ? el.textContent.trim() : null; };
  const e = c.querySelector('[data-testid=card-e]');
  return {row: +c.getAttribute('data-row'), rank: +c.querySelector('[data-testid=card-rank]').textContent.replace(/\\D+/g, ''),
          sim: v('card-sim'), a: v('card-alpha'), b: v('card-beta'), len: v('card-len'), at: v('card-alpha-text'), bt: v('card-beta-text'),
          e: e ? e.textContent.replace('E =', '').trim() : null, pressed: c.getAttribute('aria-pressed'), tab: c.getAttribute('tabindex')};
})"""

# the labels the card view shows (for the help): the menu's label and options, the direction button's word, the cards' labels
CARD_LABELS = """() => {
  const v = document.querySelector('[data-testid=match-cards]');
  const sel = v.querySelector('[data-testid=match-cards-sort]');
  const card = v.querySelector('[data-testid=match-card]');
  const lab = id => card.querySelector(`[data-testid=${id}] > span:first-child`) && card.querySelector(`[data-testid=${id}] .font-semibold`).textContent.trim();
  const more = v.querySelector('[data-testid=match-cards-more]');
  return {label: sel.labels[0].textContent.trim(), name: sel.labels.length, opts: [...sel.options].map(o => o.textContent.trim()),
          dir: v.querySelector('[data-testid=match-cards-dir]').textContent.replace(/[▲▼]/g, '').trim(),
          dirTitle: v.querySelector('[data-testid=match-cards-dir]').getAttribute('title'),
          cardLabels: ['card-sim', 'card-len', 'card-alpha', 'card-beta'].map(lab),
          more: more ? more.textContent.trim() : null, count: v.querySelector('[data-testid=match-cards-count]').textContent.trim(),
          subtitle: """ + PANEL + """.querySelector('header p').textContent.trim()};
}"""


def set_wide_sort(pg, key, direction):
    i = KEYS.index(key)
    want = 'ascending' if direction == 1 else 'descending'
    for _ in range(3):
        h = pg.locator('[data-testid=help-matchTable]').locator('xpath=ancestor::header/..').locator('[role=columnheader]').nth(i)
        if h.get_attribute('aria-sort') == want:
            return True
        h.click()
        pg.wait_for_timeout(120)
    return False


def set_card_sort(pg, key, direction, lang='en'):
    pg.locator('[data-testid=match-cards-sort]').select_option(key)
    pg.wait_for_timeout(120)
    want = LANGS[lang]['asc'] if direction == 1 else LANGS[lang]['desc']
    btn = pg.locator('[data-testid=match-cards-dir]')
    if want not in btn.text_content():
        btn.click()
        pg.wait_for_timeout(120)
    return want in btn.text_content()


def show_all(pg):
    for _ in range(10):
        more = pg.locator('[data-testid=match-cards-more]')
        if more.count() == 0:
            return
        more.click()
        pg.wait_for_timeout(150)


def missing(labels, text):
    low = text.lower()
    return [lab for lab in labels if lab and lab.lower() not in low]


def open_help(pg):
    btn = pg.locator('[data-testid=help-matchTable]')
    btn.scroll_into_view_if_needed()
    btn.click()
    pg.wait_for_selector('[data-testid=help-dialog]')
    pg.wait_for_timeout(250)
    return pg.evaluate("() => document.querySelector('[data-testid=help-dialog]').textContent")


def close_help(pg):
    pg.keyboard.press('Escape')
    pg.wait_for_timeout(250)


def main():
    with sync_playwright() as p:
        b = launch(p)

        # ---- A. the wide table, read once per sort: the reference ------------------------------------
        wctx, wp = page(b, 'en', WIDE)
        collate(wp)
        check('wide_table_kept', wp.locator('[data-testid=match-cards]').count() == 0 and wp.evaluate(f"() => !!{PANEL}.querySelector('[role=grid]')"))
        table = wp.evaluate(TABLE_ROWS)
        check('wide_table_rows', len(table) == 65 and all('sim' in r for r in table), len(table))
        wide_orders = {}
        for key in KEYS:
            for d in (1, -1):
                ok = set_wide_sort(wp, key, d)
                wide_orders[(key, d)] = [r['rank'] for r in wp.evaluate(TABLE_ROWS)] if ok else None
        set_wide_sort(wp, 'rank', 1)
        wp.locator('[data-testid=help-matchTable]').scroll_into_view_if_needed()
        wp.screenshot(path=f'{OUT}/r32_table_1440.png')
        v = axe(wp)
        check('axe_1440', v == [], v)

        # resizing the window: the table becomes cards and back
        wp.set_viewport_size(PHONE)
        wp.wait_for_timeout(500)
        to_cards = wp.locator('[data-testid=match-cards]').count() == 1 and wp.evaluate(f"() => !{PANEL}.querySelector('[role=grid]')")
        sub_cards = wp.evaluate(f"() => {PANEL}.querySelector('header p').textContent.trim()")
        wp.set_viewport_size(WIDE)
        wp.wait_for_timeout(500)
        back = wp.locator('[data-testid=match-cards]').count() == 0 and wp.evaluate(f"() => !!{PANEL}.querySelector('[role=grid]')")
        sub_table = wp.evaluate(f"() => {PANEL}.querySelector('header p').textContent.trim()")
        check('resize_switches_layout', to_cards and back and 'one card each' in sub_cards and 'virtualised table' in sub_table,
              {'toCards': to_cards, 'back': back, 'sub': [sub_cards, sub_table]})
        wctx.close()

        # ---- B. the cards on a phone, in English -------------------------------------------------------
        ctx, pg = page(b, 'en', PHONE)
        collate(pg)
        check('phone_cards_not_grid', pg.locator('[data-testid=match-cards]').count() == 1 and pg.evaluate(f"() => !{PANEL}.querySelector('[role=grid]')"))
        lab = pg.evaluate(CARD_LABELS)
        cards = pg.evaluate(CARDS)
        check('phone_first_fifty', len(cards) == 50 and lab['count'] == '50 of 65 matches shown' and lab['more'] == 'Show 15 more', {'n': len(cards), 'count': lab['count'], 'more': lab['more']})
        check('phone_sort_menu', lab['label'] == 'Sort by' and lab['name'] == 1 and lab['opts'] == LANGS['en']['opts'] and lab['dir'] == 'Ascending'
              and lab['dirTitle'] == 'Reverse the order' and pg.get_by_label('Sort by', exact=True).count() == 1, lab)
        check('phone_card_labels', lab['cardLabels'] == ['Sim.', 'Len.', 'α pos.', 'β pos.'], lab['cardLabels'])
        check('phone_subtitle', lab['subtitle'].startswith('Every match currently shown, one card each.'), lab['subtitle'])

        # every card inside the window, every value visible and inside its card
        geo = pg.evaluate("""() => { const W = window.innerWidth; const bad = [];
          document.querySelectorAll('[data-testid=match-card]').forEach(c => { const r = c.getBoundingClientRect();
            if (r.left < -0.5 || r.right > W + 0.5) bad.push(['card', c.dataset.row, r.left, r.right]);
            ['card-rank','card-sim','card-len','card-alpha','card-beta','card-alpha-text','card-beta-text'].forEach(id => {
              const e = c.querySelector(`[data-testid=${id}]`); const q = e && e.getBoundingClientRect();
              if (!e || q.width < 4 || q.height < 4 || q.left < r.left - 0.5 || q.right > r.right + 0.5) bad.push([id, c.dataset.row, q && q.left, q && q.right]); });
            const t = c.querySelector('[data-testid=card-alpha-text] > span:last-child');
            if (t.scrollWidth > t.clientWidth + 1) bad.push(['wrap', c.dataset.row]); });
          return bad.slice(0, 8); }""")
        check('phone_cards_inside_window', geo == [], geo)
        check('phone_no_hscroll', no_hscroll(pg))

        # the values of every card equal the table's row for the same match
        show_all(pg)
        cards = pg.evaluate(CARDS)
        lab = pg.evaluate(CARD_LABELS)
        by_rank = {r['rank']: r for r in table}
        diff = [(c['rank'], k) for c in cards for k in ('sim', 'a', 'b', 'len', 'at', 'bt') if by_rank.get(c['rank'], {}).get(k) != c[k]]
        check('phone_more_shows_rest', len(cards) == 65 and lab['more'] is None and lab['count'] == '65 of 65 matches shown', {'n': len(cards), 'count': lab['count']})
        check('cards_equal_table_rows', len(cards) == 65 and diff == [], diff[:8])

        # the order of the cards equals the table's for each sort, both ways (the first direction as the table's)
        bad = []
        for key in KEYS:
            first = pg.locator('[data-testid=match-cards-sort]').select_option(key)
            pg.wait_for_timeout(120)
            first_dir = pg.locator('[data-testid=match-cards-dir]').text_content()
            exp_first = 'Descending' if key in ('sim', 'len') else 'Ascending'
            if exp_first not in first_dir:
                bad.append((key, 'first direction', first_dir))
            for d in (1, -1):
                set_card_sort(pg, key, d)
                show_all(pg)
                got = [c['rank'] for c in pg.evaluate(CARDS)]
                if got != wide_orders[(key, d)]:
                    bad.append((key, d, got[:6], (wide_orders[(key, d)] or [])[:6]))
        check('cards_order_equals_table', bad == [], bad[:6])
        set_card_sort(pg, 'sim', -1)
        n_after_sort = pg.locator('[data-testid=match-card]').count()
        check('sort_resets_to_fifty', n_after_sort == 50, n_after_sort)

        # selection by tap: one card pressed, the one tab stop
        set_card_sort(pg, 'rank', 1)
        pg.locator('[data-testid=match-card]').nth(2).tap()
        pg.wait_for_timeout(300)
        cs = pg.evaluate(CARDS)
        check('tap_selects', [c['row'] for c in cs if c['pressed'] == 'true'] == [2] and [c['row'] for c in cs if c['tab'] == '0'] == [2],
              {'pressed': [c['row'] for c in cs if c['pressed'] == 'true'], 'tab0': [c['row'] for c in cs if c['tab'] == '0']})
        bar = pg.evaluate("""() => { const a = document.querySelector('[data-testid=stepper-actions]'); const c = document.querySelector('[data-testid=match-card][aria-pressed=true] [data-testid=card-alpha-text] > span:last-child');
          return !!a && !!c && a.parentElement.textContent.includes('"' + c.textContent.trim() + '"'); }""")
        check('selection_in_every_view', bar)

        # ↓ / ↑ select and move the focus
        pg.locator('[data-testid=match-card]').nth(2).focus()
        pg.keyboard.press('ArrowDown')
        pg.wait_for_timeout(250)
        st = pg.evaluate("() => ({row: document.activeElement.getAttribute('data-row'), pressed: [...document.querySelectorAll('[data-testid=match-card][aria-pressed=true]')].map(c => c.dataset.row)})")
        pg.keyboard.press('ArrowUp')
        pg.wait_for_timeout(250)
        st2 = pg.evaluate("() => ({row: document.activeElement.getAttribute('data-row'), pressed: [...document.querySelectorAll('[data-testid=match-card][aria-pressed=true]')].map(c => c.dataset.row)})")
        check('arrows_select_and_focus', st == {'row': '3', 'pressed': ['3']} and st2 == {'row': '2', 'pressed': ['2']}, [st, st2])
        # Enter on a focused card selects it
        pg.keyboard.press('Tab')
        pg.keyboard.press('Shift+Tab')
        pg.wait_for_timeout(150)
        refocus = pg.evaluate("() => document.activeElement.getAttribute('data-row')")
        check('one_tab_stop_returns_to_selected', refocus == '2', refocus)

        # across the page boundary: ↓ on the fiftieth card shows the next ones and focuses the fifty-first
        pg.locator('[data-testid=match-card]').nth(49).scroll_into_view_if_needed()
        pg.locator('[data-testid=match-card]').nth(49).click()
        pg.wait_for_timeout(200)
        pg.keyboard.press('ArrowDown')
        pg.wait_for_timeout(400)
        st = pg.evaluate("() => ({row: document.activeElement.getAttribute('data-row'), n: document.querySelectorAll('[data-testid=match-card]').length, pressed: [...document.querySelectorAll('[data-testid=match-card][aria-pressed=true]')].map(c => c.dataset.row)})")
        check('arrow_past_fifty', st == {'row': '50', 'n': 65, 'pressed': ['50']}, st)

        # a match selected while beyond the fifty shown: the cards reach it and it is scrolled into view inside the list
        set_card_sort(pg, 'rank', -1)
        pg.locator('[data-testid=match-card]').nth(0).click()
        pg.wait_for_timeout(200)
        pg.locator('[data-testid=match-cards-dir]').click()
        pg.wait_for_timeout(500)
        st = pg.evaluate("""() => { const ol = document.querySelector('[data-testid=match-cards] ol'); const c = ol.querySelector('[aria-pressed=true]');
          if (!c) return null; const r = c.getBoundingClientRect(), o = ol.getBoundingClientRect();
          return {row: c.dataset.row, n: ol.querySelectorAll('[data-testid=match-card]').length, inView: r.top >= o.top - 1 && r.bottom <= o.bottom + 1}; }""")
        check('selected_beyond_fifty_reached', st == {'row': '64', 'n': 65, 'inView': True}, st)

        # the help on the phone quotes every label of the card view
        lab = pg.evaluate(CARD_LABELS)
        t = open_help(pg)
        labels = [lab['label'], *lab['opts'], LANGS['en']['asc'], LANGS['en']['desc'], *lab['cardLabels'], 'Show 50 more']
        check('phone_help_quotes_labels', LANGS['en']['item'] in t and not missing(labels, t), {'missing': missing(labels, t)})
        pg.screenshot(path=f'{OUT}/r32_help_390.png')
        close_help(pg)

        # axe on the phone with a card selected and focused
        pg.locator('[data-testid=match-cards]').scroll_into_view_if_needed()
        pg.locator('[data-testid=match-card][aria-pressed=true]').focus()
        pg.wait_for_timeout(200)
        pg.screenshot(path=f'{OUT}/r32_cards_390.png')
        v = axe(pg)
        check('axe_390', v == [], v)
        ctx.close()

        # ---- C. SIA: the E-value on the cards (a tooltip in the table) --------------------------------
        wctx, wp = page(b, 'en', WIDE, 'sia')
        collate(wp)
        t_sia = wp.evaluate(TABLE_ROWS)
        wctx.close()
        ctx, pg = page(b, 'en', PHONE, 'sia')
        collate(pg)
        show_all(pg)
        c_sia = pg.evaluate(CARDS)
        by_rank = {r['rank']: r for r in t_sia}
        ediff = [(c['rank'], c['e'], by_rank.get(c['rank'], {}).get('e')) for c in c_sia if c['e'] != by_rank.get(c['rank'], {}).get('e')]
        check('sia_e_value_on_cards', len(c_sia) == len(t_sia) and len(c_sia) > 0 and all(c['e'] for c in c_sia) and ediff == [],
              {'n': [len(c_sia), len(t_sia)], 'diff': ediff[:5]})
        pg.locator('[data-testid=match-cards]').scroll_into_view_if_needed()
        pg.screenshot(path=f'{OUT}/r32_cards_sia_390.png')
        ctx.close()

        # ---- D. the seven languages on the phone --------------------------------------------------------
        per = {}
        for lang, exp in LANGS.items():
            ctx, pg = page(b, lang, PHONE)
            collate(pg)
            lab = pg.evaluate(CARD_LABELS)
            res = {'menu': lab['label'] == exp['sort'] and lab['opts'] == exp['opts'] and lab['dir'] == exp['asc'],
                   'count': lab['count'] == (exp['count'] if lang != 'en' else '50 of 65 matches shown')}
            pg.locator('[data-testid=match-cards-dir]').click()
            pg.wait_for_timeout(150)
            desc = pg.locator('[data-testid=match-cards-dir]').text_content().replace('▲', '').replace('▼', '').strip()
            res['desc'] = desc == exp['desc']
            t = open_help(pg)
            more50 = re.sub(r'\d+', '50', lab['more'] or '')
            labels = [lab['label'], *lab['opts'], exp['asc'], exp['desc'], *lab['cardLabels'], more50]
            res['help'] = exp['item'] in t and not missing(labels, t)
            if not res['help']:
                res['help_missing'] = missing(labels, t)
            close_help(pg)
            res['nohscroll'] = no_hscroll(pg)
            if lang in ('de', 'la'):
                pg.locator('[data-testid=match-cards]').scroll_into_view_if_needed()
                pg.screenshot(path=f'{OUT}/r32_cards_{lang}_390.png')
            if not all(v for k, v in res.items() if k != 'help_missing'):
                res['lab'] = lab
            per[lang] = res
            ctx.close()
        check('seven_languages', all(all(v for k, v in r.items() if k not in ('help_missing', 'lab')) for r in per.values()),
              {k: v for k, v in per.items() if not all(x for kk, x in v.items() if kk not in ('help_missing', 'lab'))})

        b.close()

    fails = [k for k, v in R.items() if not (v if isinstance(v, bool) else v['ok'])]
    print(json.dumps({'R': R, 'FAILS': fails, 'errors': ERRS[:10]}, ensure_ascii=False, indent=1))


if __name__ == '__main__':
    main()
