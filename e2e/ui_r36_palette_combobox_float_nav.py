"""Round 36 test: the command palette for screen readers and the keyboard, and the floating buttons on phones.

- The command palette is a combobox whose list is always open (WAI-ARIA 1.2): the input has role combobox,
  aria-expanded, aria-haspopup, aria-autocomplete, aria-controls (the listbox) and a name; the highlighted
  command is its aria-activedescendant (exactly one option aria-selected, and it is that one), so ↑ ↓ are read
  out while the focus stays in the input. Before 3.14.11 the input had none of this, and all 44 options were tab
  stops: Tab left the input for the first option, after which ↑ ↓ did nothing.
- The options are not tab stops (tabindex −1, unique ids); Tab and Shift+Tab keep the focus in the input; a
  click on an option does not take the focus from it. ↓ ↑ and Page Down / Page Up (eight options) move the
  highlight, which stays in view inside the list; ↑ on the first option stays there.
- Without a query the commands stand in named groups (role group, aria-labelledby its visible heading), and
  every option is in a group; with a query the list is flat and each option names its group (“Examples ›”).
- The number of commands found is said (role status) once typing pauses, in the interface language; a query
  that finds nothing says so, the message stands outside the listbox and there is no active descendant.
- Enter runs the highlighted command (Larger text); with a result a place (1:4) puts the place commands first
  and the first is the active descendant.
- Seven interface languages: the combobox's name, the group names equal to their headings, the count.
- axe-core with the palette open (grouped, filtered, empty) at 1440 px and 390 px.
- Phones (390 px): the floating ☰ and ↑ step aside (transparent, not hit by a tap) while the page is scrolled
  down, and come back when it is scrolled up and at the end of the page; ↑ still goes to the top; reached by
  the keyboard (Shift+Tab) they show themselves while still aside; with reduced motion they do not slide. On a
  wide screen they stay while scrolling down (r10 checks them there as before).
"""
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from playwright.sync_api import sync_playwright  # noqa: E402

from icoma_helpers import axe_source, launch, pick_example  # noqa: E402

OUT = sys.argv[1]
URL = sys.argv[2] if len(sys.argv) > 2 else 'http://127.0.0.1:3000/'
os.makedirs(OUT, exist_ok=True)
R = {}
AXE = axe_source()
ERRS = []
PHONE = {'width': 390, 'height': 844}
WIDE = {'width': 1440, 'height': 900}

ALPHA = "\n".join([
    "1:1 In principio erat Verbum et verbum erat apud Deum et deus erat verbum",
    "1:2 hoc erat in principio apud deum",
    "1:3 omnia per ipsum facta sunt et sine ipso factum est nihil quod factum est",
    "1:4 in ipso vita erat et vita erat lux hominum",
    "1:5 et lux in tenebris lucet et tenebrae eam non comprehenderunt",
])
BETA = ("Evangelista dicit quod in principio erat verbum et verbum erat apud deum, et addit: omnia per ipsum facta sunt "
        "et sine ipso factum est nihil. De vita: in ipso vita erat et vita erat lux hominum. Verbum igitur lux est, "
        "et lux in tenebris lucet.")

# per language: the palette's name, the count (n), the count (1), "none", the group "Collation"
L10N = {
    'en': ('Command palette', '{n} commands', '1 command', 'No matching command', 'Collation'),
    'ja': ('コマンドパレット', 'コマンド {n} 件', 'コマンド 1 件', '該当するコマンドはありません', '照合'),
    'zh': ('命令面板', '{n} 个命令', '1 个命令', '没有匹配的命令', None),
    'ko': ('명령 팔레트', '명령 {n}개', '명령 1개', '일치하는 명령이 없습니다', None),
    'de': ('Befehlspalette', '{n} Befehle', '1 Befehl', 'Kein passender Befehl', None),
    'la': (None, '{n} mandata', '1 mandatum', 'Nullum mandatum congruit', None),
    'it': (None, '{n} comandi', '1 comando', 'Nessun comando corrispondente', None),
}

AXE_RUN = ("async () => (await axe.run(document, {runOnly: {type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']}}))"
           ".violations.map(x => x.id + ' ' + x.nodes.length + ' ' + (x.nodes[0].target || []).join(' ').slice(0, 90))")
HSCROLL = "() => Math.max(0, document.documentElement.scrollWidth - document.documentElement.clientWidth)"

# the combobox and its list, as a screen reader is given them
STATE = r"""() => { const i = document.querySelector('[data-testid=command-input]'); const lb = document.getElementById(i.getAttribute('aria-controls'));
  const opts = [...lb.querySelectorAll('[role=option]')]; const ad = i.getAttribute('aria-activedescendant');
  const act = ad ? document.getElementById(ad) : null; const selected = opts.filter(o => o.getAttribute('aria-selected') === 'true');
  const groups = [...lb.querySelectorAll('[role=group]')].map(g => { const h = document.getElementById(g.getAttribute('aria-labelledby'));
    return { name: h ? h.textContent.trim() : null, n: g.querySelectorAll('[role=option]').length, parentIsList: g.parentElement === lb }; });
  let inView = null; if (act) { const a = act.getBoundingClientRect(), b = lb.getBoundingClientRect(); inView = a.top >= b.top - 1 && a.bottom <= b.bottom + 1; }
  return { role: i.getAttribute('role'), expanded: i.getAttribute('aria-expanded'), popup: i.getAttribute('aria-haspopup'),
    auto: i.getAttribute('aria-autocomplete'), controls: i.getAttribute('aria-controls'), listRole: lb ? lb.getAttribute('role') : null,
    name: i.getAttribute('aria-label'), ad, actRole: act ? act.getAttribute('role') : null, actInList: act ? lb.contains(act) : null,
    actIdx: act ? +act.dataset.idx : -1, actText: act ? act.textContent.trim() : null, inView,
    nSelected: selected.length, selIsAct: selected.length === 1 && selected[0] === act, n: opts.length,
    ids: new Set(opts.map(o => o.id)).size, noIds: opts.filter(o => !o.id).length, tabbable: opts.filter(o => o.tabIndex >= 0).length,
    groups, ungrouped: opts.filter(o => !o.closest('[role=group]')).length, focusIsInput: document.activeElement === i,
    count: document.querySelector('[data-testid=command-count]').textContent.trim(),
    countRole: document.querySelector('[data-testid=command-count]').getAttribute('role'),
    noneInList: !!lb.querySelector('[data-testid=command-none]'), none: (document.querySelector('[data-testid=command-none]') || {}).textContent || null,
    prefixed: opts.filter(o => o.textContent.includes('›')).length }; }"""


def axe(pg):
    if not pg.evaluate("() => typeof axe !== 'undefined'"):
        pg.add_script_tag(content=AXE)
    return pg.evaluate(AXE_RUN)


def check(name, cond, info=None):
    R[name] = bool(cond) if info is None else {'ok': bool(cond), 'info': info}


def init(lang='en'):
    cfg = "localStorage.setItem('icoma-config', JSON.stringify({windowSize:4,threshold:60,algorithm:'levenshtein',scriptMode:'auto'}));"
    return ("if(!sessionStorage.getItem('i')){sessionStorage.setItem('i','1');localStorage.clear();"
            "localStorage.setItem('icoma-onboarding-dismissed','true');localStorage.setItem('icoma-ai-setup-done','skip');"
            f"localStorage.setItem('icoma-auto-collapse','false');localStorage.setItem('icoma-lang','{lang}');{cfg}}}")


def page(b, lang='en', **kw):
    ctx = b.new_context(viewport=kw.pop('viewport', WIDE), **kw)
    ctx.add_init_script(init(lang))
    pg = ctx.new_page()
    pg.on('pageerror', lambda e: ERRS.append('pageerror: ' + str(e)[:300]))
    pg.on('console', lambda m: ERRS.append(m.text[:200]) if m.type == 'error' and 'favicon' not in m.text and '404' not in m.text else None)
    pg.goto(URL, wait_until='networkidle')
    return ctx, pg


def run(pg):
    pg.locator('body').click(position={'x': 5, 'y': 400})
    pg.keyboard.press('Control+Enter')
    pg.wait_for_selector('[data-testid=results]', timeout=240000)
    pg.wait_for_timeout(1200)


def collate(pg, a=ALPHA, b=BETA):
    if pg.locator('textarea').count() == 0:
        pg.locator('[data-testid=edit-texts]').click()
        pg.wait_for_timeout(300)
    tas = pg.locator('textarea')
    tas.nth(0).fill(a)
    tas.nth(1).fill(b)
    run(pg)


def open_palette(pg):
    if pg.locator('[data-testid=command-palette]').count() == 0:
        pg.evaluate("() => document.activeElement && document.activeElement.blur && document.activeElement.blur()")
        pg.keyboard.press('Control+k')
        pg.wait_for_selector('[data-testid=command-input]')
        pg.wait_for_timeout(150)


def typed(pg, q, wait=650):
    pg.locator('[data-testid=command-input]').fill(q)
    pg.wait_for_timeout(wait)
    return pg.evaluate(STATE)


def float_state(pg):
    return pg.evaluate("""() => { const n = document.querySelector('[data-testid=float-nav]'); if (!n) return null;
      const s = getComputedStyle(n), r = n.getBoundingClientRect();
      const hit = document.elementFromPoint(r.left + r.width / 2, r.bottom - 20);
      return { aside: n.dataset.aside, opacity: +s.opacity, pe: s.pointerEvents, dur: s.transitionDuration,
               hitsNav: !!(hit && n.contains(hit)), y: Math.round(window.scrollY) }; }""")


def wheel(pg, dy, times=1, pause=120):
    for _ in range(times):
        pg.mouse.wheel(0, dy)
        pg.wait_for_timeout(pause)
    pg.wait_for_timeout(400)


with sync_playwright() as p:
    b = launch(p)

    # ---------- the palette without a result ----------
    ctx, pg = page(b)
    open_palette(pg)
    s = pg.evaluate(STATE)
    check('combobox_role', s['role'] == 'combobox' and s['expanded'] == 'true' and s['popup'] == 'listbox' and s['auto'] == 'list'
          and s['controls'] == 'command-list' and s['listRole'] == 'listbox', {k: s[k] for k in ('role', 'expanded', 'popup', 'auto', 'controls', 'listRole')})
    check('combobox_named', s['name'] == 'Command palette', s['name'])
    check('active_is_first', s['ad'] == 'command-opt-0' and s['actRole'] == 'option' and s['actInList'] and s['actIdx'] == 0 and s['selIsAct'],
          {k: s[k] for k in ('ad', 'actRole', 'actIdx', 'nSelected', 'selIsAct')})
    check('options_not_tab_stops', s['n'] >= 30 and s['tabbable'] == 0 and s['ids'] == s['n'] and s['noIds'] == 0,
          {k: s[k] for k in ('n', 'tabbable', 'ids', 'noIds')})
    check('groups_named', len(s['groups']) >= 5 and all(g['name'] and g['n'] > 0 and g['parentIsList'] for g in s['groups'])
          and s['ungrouped'] == 0 and sum(g['n'] for g in s['groups']) == s['n'] and s['groups'][0]['name'] == 'Collation'
          and s['prefixed'] == 0, {'groups': s['groups'], 'ungrouped': s['ungrouped']})
    names = [g['name'] for g in s['groups']]
    check('groups_distinct_runs', len(names) == len(set(names)), names)
    check('count_silent_unfiltered', s['count'] == '' and s['countRole'] == 'status', s['count'])
    pg.screenshot(path=f'{OUT}/palette_grouped_1440.png')
    v = axe(pg)
    check('axe_palette_grouped_1440', not v, v)

    # ↓ ↑ Page Down / Page Up, the highlight in view, the focus in the input
    for _ in range(3):
        pg.keyboard.press('ArrowDown')
    s = pg.evaluate(STATE)
    check('arrow_down_moves_active', s['ad'] == 'command-opt-3' and s['selIsAct'] and s['focusIsInput'], {k: s[k] for k in ('ad', 'selIsAct', 'focusIsInput')})
    pg.keyboard.press('PageDown')
    s = pg.evaluate(STATE)
    check('page_down_moves_8', s['actIdx'] == 11 and s['selIsAct'] and s['inView'], {k: s[k] for k in ('actIdx', 'inView')})
    for _ in range(5):
        pg.keyboard.press('PageDown')
    s = pg.evaluate(STATE)
    check('page_down_stops_at_last', s['actIdx'] == min(s['n'] - 1, 11 + 40) and s['inView'], {k: s[k] for k in ('actIdx', 'n', 'inView')})
    pg.keyboard.press('PageUp')
    s2 = pg.evaluate(STATE)
    check('page_up_moves_8', s2['actIdx'] == max(0, s['actIdx'] - 8) and s2['inView'], s2['actIdx'])
    for _ in range(12):
        pg.keyboard.press('PageUp')
    pg.keyboard.press('ArrowUp')
    s = pg.evaluate(STATE)
    check('arrow_up_stays_at_first', s['actIdx'] == 0 and s['inView'], s['actIdx'])
    # Tab and Shift+Tab stay in the input
    pg.keyboard.press('Tab')
    t1 = pg.evaluate(STATE)
    pg.keyboard.press('Shift+Tab')
    t2 = pg.evaluate(STATE)
    check('tab_stays_in_input', t1['focusIsInput'] and t2['focusIsInput'] and pg.locator('[data-testid=command-palette]').count() == 1,
          pg.evaluate("document.activeElement.getAttribute('data-cmd') || document.activeElement.tagName"))
    pg.keyboard.press('ArrowDown')
    check('arrows_work_after_tab', pg.evaluate(STATE)['actIdx'] == 1)
    # hover follows; pressing on an option keeps the focus in the input
    opt5 = pg.locator('[data-idx="5"]')
    bb = opt5.bounding_box()
    pg.mouse.move(bb['x'] + 20, bb['y'] + bb['height'] / 2)
    pg.wait_for_timeout(100)
    s = pg.evaluate(STATE)
    check('hover_moves_active', s['ad'] == 'command-opt-5' and s['selIsAct'], s['ad'])

    # a query: flat list, each option names its group, the count is said
    s = typed(pg, 'exam')
    check('filtered_flat', s['n'] > 0 and not s['groups'] and s['prefixed'] == s['n'] and s['ad'] == 'command-opt-0' and s['selIsAct'],
          {k: s[k] for k in ('n', 'groups', 'prefixed', 'ad')})
    exp = '1 command' if s['n'] == 1 else f"{s['n']} commands"
    check('count_said', s['count'] == exp, {'count': s['count'], 'expected': exp})
    v = axe(pg)
    check('axe_palette_filtered_1440', not v, v)
    # nothing found
    s = typed(pg, 'zzqqxxjj')
    check('none_said', s['n'] == 0 and s['count'] == 'No matching command' and s['ad'] is None and not s['noneInList']
          and (s['none'] or '').strip() == 'No matching command', {k: s[k] for k in ('n', 'count', 'ad', 'noneInList', 'none')})
    v = axe(pg)
    check('axe_palette_empty_1440', not v, v)
    # pressing on an option does not take the focus; the click runs it (English: the language already chosen)
    s = typed(pg, 'English')
    en = pg.locator('[role=option]', has_text='English').first
    bb = en.bounding_box()
    pg.mouse.move(bb['x'] + 20, bb['y'] + bb['height'] / 2)
    pg.mouse.down()
    focus_kept = pg.evaluate(STATE)['focusIsInput']
    pg.mouse.up()
    pg.wait_for_timeout(300)
    check('press_keeps_focus_then_runs', focus_kept and pg.locator('[data-testid=command-palette]').count() == 0, focus_kept)
    # Enter runs the highlighted command
    fs0 = pg.evaluate("() => (JSON.parse(localStorage.getItem('icoma-display') || '{}').fontSize) || 14")
    open_palette(pg)
    s = typed(pg, 'Larger text')
    first = s['actText']
    pg.keyboard.press('Enter')
    pg.wait_for_timeout(400)
    fs1 = pg.evaluate("() => (JSON.parse(localStorage.getItem('icoma-display') || '{}').fontSize) || 14")
    check('enter_runs_active', 'Larger text' in (first or '') and fs1 == fs0 + 1 and pg.locator('[data-testid=command-palette]').count() == 0,
          {'first': first, 'fs0': fs0, 'fs1': fs1})
    pg.evaluate("() => localStorage.removeItem('icoma-display')")

    # ---------- with a result: the place commands first ----------
    collate(pg)
    open_palette(pg)
    s = typed(pg, '1:4')
    first_cmd = pg.evaluate("() => document.querySelector('[data-idx=\"0\"]').dataset.cmd")
    check('place_first_active', s['ad'] == 'command-opt-0' and s['selIsAct'] and first_cmd.startswith('place') and not s['groups'],
          {'first': first_cmd, 'ad': s['ad']})
    exp = '1 command' if s['n'] == 1 else f"{s['n']} commands"
    check('place_count_said', s['count'] == exp, {'count': s['count'], 'expected': exp})
    pg.keyboard.press('ArrowDown')
    s = pg.evaluate(STATE)
    check('place_second_active', s['actIdx'] == 1 and s['selIsAct'], s['actIdx'])
    pg.screenshot(path=f'{OUT}/palette_place_1440.png')
    v = axe(pg)
    check('axe_palette_place_1440', not v, v)
    pg.keyboard.press('Escape')
    ctx.close()

    # ---------- seven languages ----------
    lang_bad = {}
    for lang, (name, cn, c1, none, g0) in L10N.items():
        ctx, pg = page(b, lang=lang)
        open_palette(pg)
        s = pg.evaluate(STATE)
        heads = pg.evaluate("() => [...document.querySelectorAll('#command-list [role=group]')].map(g => [g.querySelector('[aria-hidden]').textContent.trim(), document.getElementById(g.getAttribute('aria-labelledby')).textContent.trim()])")
        bad = []
        if name and s['name'] != name:
            bad.append(('name', s['name']))
        if not s['name'] or s['name'] != pg.evaluate("document.querySelector('[data-testid=command-palette] [role=dialog]').getAttribute('aria-label')"):
            bad.append(('name_vs_dialog', s['name']))
        if g0 and s['groups'][0]['name'] != g0:
            bad.append(('group0', s['groups'][0]['name']))
        if any(a != c for a, c in heads) or s['ungrouped']:
            bad.append(('groups', heads[:3], s['ungrouped']))
        s = typed(pg, 'a')
        expect = c1 if s['n'] == 1 else cn.replace('{n}', str(s['n']))
        if s['n'] == 0 or s['count'] != expect:
            bad.append(('count', s['count'], expect))
        s = typed(pg, 'zzqqxxjj')
        if s['count'] != none:
            bad.append(('none', s['count'], none))
        if bad:
            lang_bad[lang] = bad
        ctx.close()
    check('seven_languages', not lang_bad, lang_bad)

    # ---------- the phone ----------
    ctx, pg = page(b, viewport=PHONE, has_touch=True)
    open_palette(pg)
    s = pg.evaluate(STATE)
    check('phone_palette_combobox', s['role'] == 'combobox' and s['ad'] == 'command-opt-0' and s['tabbable'] == 0)
    pg.screenshot(path=f'{OUT}/palette_grouped_390.png')
    v = axe(pg)
    check('axe_palette_390', not v, v)
    typed(pg, 'exam')
    v = axe(pg)
    check('axe_palette_filtered_390', not v, v)
    pg.keyboard.press('Escape')
    pick_example(pg, 'English')
    run(pg)
    pg.evaluate('window.scrollTo(0, 0)')
    pg.wait_for_timeout(300)
    # reading on: scrolled down past a screen and a bit, the buttons step aside
    wheel(pg, 500, times=4)
    f = float_state(pg)
    check('phone_aside_scrolling_down', f and f['aside'] == 'true' and f['opacity'] < 0.05 and f['pe'] == 'none' and not f['hitsNav'], f)
    pg.screenshot(path=f'{OUT}/phone_scrolled_down_aside.png')
    # scrolled up: back
    wheel(pg, -120, times=1)
    f = float_state(pg)
    check('phone_back_scrolling_up', f and f['aside'] == 'false' and f['opacity'] > 0.95 and f['pe'] == 'auto' and f['hitsNav'], f)
    pg.screenshot(path=f'{OUT}/phone_scrolled_up_back.png')
    # a short jitter downwards does not hide them
    wheel(pg, 10, times=1)
    f = float_state(pg)
    check('phone_small_scroll_keeps', f and f['aside'] == 'false', f)
    # ↑ still goes to the top
    pg.locator('[data-testid=to-top]').click()
    pg.wait_for_timeout(1400)
    check('phone_to_top_works', pg.evaluate('window.scrollY') < 5)
    # down again, then the end of the page: back
    wheel(pg, 600, times=4)
    f1 = float_state(pg)
    pg.evaluate('window.scrollTo(0, document.documentElement.scrollHeight)')
    pg.wait_for_timeout(500)
    f2 = float_state(pg)
    check('phone_back_at_end', f1 and f1['aside'] == 'true' and f2 and f2['aside'] == 'false' and f2['opacity'] > 0.95, {'down': f1, 'end': f2})
    # aside, then reached by the keyboard: shown while focused
    pg.evaluate('window.scrollTo(0, 0)')
    pg.wait_for_timeout(300)
    wheel(pg, 500, times=4)
    f = float_state(pg)
    pg.evaluate("() => document.querySelector('header select').focus({preventScroll: true})")
    reached = False
    for _ in range(8):
        pg.keyboard.press('Shift+Tab')
        if pg.evaluate("document.activeElement && document.activeElement.dataset.testid") == 'to-top':
            reached = True
            break
    pg.wait_for_timeout(350)
    fk = float_state(pg)
    check('phone_keyboard_reveals', f and f['aside'] == 'true' and reached and fk and fk['opacity'] > 0.95 and fk['pe'] == 'auto',
          {'before': f, 'reached': reached, 'focused': fk})
    check('phone_no_hscroll', pg.evaluate(HSCROLL) == 0, pg.evaluate(HSCROLL))
    v = axe(pg)
    check('axe_phone_results', not v, v)
    # the match cards while reading on: the bottom left is the card's, not the button's
    pg.evaluate("() => document.activeElement && document.activeElement.blur()")
    pg.locator('[data-tab=findings]').click()
    pg.wait_for_timeout(800)
    pg.evaluate("() => { const c = document.querySelector('[data-testid=match-cards]'); if (c) window.scrollTo(0, c.getBoundingClientRect().top + window.scrollY - 500); }")
    pg.wait_for_timeout(200)
    wheel(pg, 150, times=2)
    f = float_state(pg)
    check('phone_cards_clear', f and f['aside'] == 'true' and not f['hitsNav'], f)
    pg.screenshot(path=f'{OUT}/phone_cards_aside.png')
    ctx.close()

    # reduced motion: no slide
    ctx, pg = page(b, viewport=PHONE, has_touch=True, reduced_motion='reduce')
    pick_example(pg, 'English')
    run(pg)
    wheel(pg, 500, times=4)
    f = float_state(pg)
    check('phone_reduced_motion', f and f['aside'] == 'true' and max(float(x.strip().rstrip('s')) for x in f['dur'].split(',')) < 0.001, f)
    ctx.close()

    # a wide screen: they stay while scrolling down
    ctx, pg = page(b)
    pick_example(pg, 'English')
    run(pg)
    wheel(pg, 700, times=5)
    f = float_state(pg)
    check('wide_stays', f and f['aside'] == 'false' and f['opacity'] > 0.95 and f['hitsNav'], f)
    pg.screenshot(path=f'{OUT}/wide_scrolled_down.png')
    ctx.close()
    b.close()

FAILS = [k for k, v in R.items() if not (v if isinstance(v, bool) else v['ok'])]
print(json.dumps({'R': R, 'FAILS': FAILS, 'errors': ERRS[:10]}, ensure_ascii=False, indent=1))
