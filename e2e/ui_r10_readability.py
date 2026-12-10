"""Round 10 test: readability + usability (language detection/persistence, interface size,
focus ring, contrast, tab switching, back-to-top, localised charts, mobile)."""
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


def check(name, cond, info=None):
    R[name] = bool(cond) if info is None else {'ok': bool(cond), 'info': info}


def axe(pg):
    pg.evaluate(AXE)
    return pg.evaluate("""async () => (await axe.run(document, {runOnly: {type: 'tag', values: ['wcag2a','wcag2aa','wcag21a','wcag21aa']}})).violations.map(v => v.id + ':' + v.nodes.length)""")


def run(pg):
    pg.locator('body').click(position={'x': 5, 'y': 400})
    pg.keyboard.press('Control+Enter')
    pg.wait_for_selector('[data-testid=results]', timeout=90000)
    pg.wait_for_timeout(1500)


with sync_playwright() as p:
    b = launch(p)
    errs = []

    # 1. Japanese browser → Japanese interface on first visit
    ctx = b.new_context(viewport={'width': 1440, 'height': 900}, locale='ja-JP')
    ctx.add_init_script("if(!sessionStorage.getItem('i')){sessionStorage.setItem('i','1');localStorage.clear();localStorage.setItem('icoma-onboarding-dismissed','true');localStorage.setItem('icoma-ai-setup-done','skip');}")
    pg = ctx.new_page()
    pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)[:300]))
    pg.goto(URL, wait_until='networkidle')
    check('ja_detected', pg.evaluate('document.documentElement.lang') == 'ja')
    check('ja_select', pg.locator('header select').first.input_value() == 'ja')
    pick_example(pg, 'Coptic')
    run(pg)
    check('ja_tabs', pg.locator('[data-tab=overview]').inner_text().strip().endswith('概要'))
    seg = pg.locator('[role=radiogroup] [role=radio]').all_inner_texts()
    check('ja_chart_labels', '類似度' in seg and '転置' in seg, seg[:6])
    body = pg.inner_text('[data-testid=results]')
    check('ja_reader_title', '対照テクスト・リーダー' in body)
    check('ja_no_click_ribbon_en', 'Click a ribbon' not in body)
    check('live_region', '一致' in pg.locator('[data-testid=result-live]').inner_text())
    pg.screenshot(path=f'{OUT}/ja_overview.png')
    # switch to English → persists after reload
    pg.locator('header select').first.select_option('en')
    pg.reload(wait_until='networkidle')
    check('lang_persisted', pg.evaluate('document.documentElement.lang') == 'en' and pg.locator('header select').first.input_value() == 'en')
    ctx.close()

    # 2. Display settings: interface size, persistence, reset; focus ring; tabs; back to top
    ctx = b.new_context(viewport={'width': 1440, 'height': 900})
    ctx.add_init_script("if(!sessionStorage.getItem('i')){sessionStorage.setItem('i','1');localStorage.clear();localStorage.setItem('icoma-onboarding-dismissed','true');localStorage.setItem('icoma-ai-setup-done','skip');}")
    pg = ctx.new_page()
    pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)[:300]))
    pg.goto(URL, wait_until='networkidle')
    fs0 = pg.evaluate("parseFloat(getComputedStyle(document.documentElement).fontSize)")
    check('base_16', abs(fs0 - 16) < 0.01, fs0)
    pg.locator('[data-testid=display-menu]').click()
    pg.locator('[data-testid=ui-scale] [data-scale="1.25"]').click()
    fs1 = pg.evaluate("parseFloat(getComputedStyle(document.documentElement).fontSize)")
    check('ui_scale_125', abs(fs1 - 20) < 0.01, fs1)
    pg.locator('[data-testid=text-bigger]').click()
    pg.keyboard.press('Escape')
    pg.reload(wait_until='networkidle')
    fs2 = pg.evaluate("parseFloat(getComputedStyle(document.documentElement).fontSize)")
    prefs = json.loads(pg.evaluate("localStorage.getItem('icoma-display')") or '{}')
    check('ui_scale_persisted', abs(fs2 - 20) < 0.01 and prefs.get('fontSize') == 15, {'fs': fs2, 'prefs': prefs})
    pg.screenshot(path=f'{OUT}/scale_125.png')
    pg.locator('[data-testid=display-menu]').click()
    pg.locator('[data-testid=display-reset]').click()
    fs3 = pg.evaluate("parseFloat(getComputedStyle(document.documentElement).fontSize)")
    check('display_reset', abs(fs3 - 16) < 0.01 and json.loads(pg.evaluate("localStorage.getItem('icoma-display')"))['fontSize'] == 14)
    pg.keyboard.press('Escape')

    # keyboard focus ring on a button
    pg.locator('body').click(position={'x': 5, 'y': 400})
    for _ in range(15):
        pg.keyboard.press('Tab')
        if pg.evaluate("document.activeElement.tagName") == 'BUTTON':
            break
    oc = pg.evaluate("(() => { const e = document.activeElement; const s = getComputedStyle(e); return {tag: e.tagName, style: s.outlineStyle, w: s.outlineWidth, c: s.outlineColor}; })()")
    check('focus_ring_visible', oc['tag'] == 'BUTTON' and oc['style'] != 'none' and oc['w'] not in ('0px',) and 'rgba(0, 0, 0, 0)' not in oc['c'], oc)

    pick_example(pg, 'English')
    run(pg)
    # deep scroll, then switch tab → view starts at toolbar
    pg.evaluate('window.scrollTo(0, 2600)')
    pg.wait_for_timeout(500)
    check('to_top_visible', pg.locator('[data-testid=to-top]').is_visible())
    pg.keyboard.press('3')
    pg.wait_for_timeout(600)
    top = pg.evaluate("document.querySelector('[data-testid=result-toolbar]').getBoundingClientRect().top")
    y = pg.evaluate('window.scrollY')
    check('tab_switch_scrolls_to_toolbar', -2 <= top <= 40, {'top': top, 'scrollY': y})
    pg.evaluate('window.scrollTo(0, 3000)')
    pg.wait_for_timeout(300)
    pg.locator('[data-testid=to-toolbar]').click()
    pg.wait_for_timeout(500)
    top = pg.evaluate("document.querySelector('[data-testid=result-toolbar]').getBoundingClientRect().top")
    check('to_toolbar_button', -2 <= top <= 40, top)
    pg.evaluate('window.scrollTo(0, 3000)')
    pg.wait_for_timeout(300)
    pg.locator('[data-testid=to-top]').click()
    pg.wait_for_timeout(1200)
    check('to_top_works', pg.evaluate('window.scrollY') < 5)
    tabs = pg.locator('[role=tablist] [role=tab]')
    check('tabs_aria', tabs.count() == 4 and pg.locator('[role=tab][aria-selected=true]').count() == 1)
    # accessibility scan on overview + charts
    pg.locator('[data-tab=overview]').click()
    pg.wait_for_timeout(800)
    v1 = axe(pg)
    pg.locator('[data-tab=charts]').click()
    pg.wait_for_timeout(1200)
    v2 = axe(pg)
    pg.locator('[data-tab=findings]').click()
    pg.wait_for_timeout(800)
    v3 = axe(pg)
    check('axe_clean', not v1 and not v2 and not v3, {'overview': v1, 'charts': v2, 'findings': v3})
    # match detail dialog semantics
    pg.locator('[data-tab=overview]').click()
    pg.wait_for_timeout(500)
    pg.locator('[data-match-index="0"]').first.hover()
    pg.locator('[data-match-index="0"] button').first.click()
    pg.wait_for_timeout(500)
    check('dialog_role', pg.locator('[role=dialog][aria-modal=true]').count() == 1)
    check('dialog_focused', pg.evaluate("!!document.activeElement.closest('[role=dialog]')"))
    pg.keyboard.press('Escape')
    ctx.close()

    # 3. mobile
    m = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
    m.add_init_script("localStorage.setItem('icoma-onboarding-dismissed','true'); localStorage.setItem('icoma-ai-setup-done','skip');")
    mp = m.new_page()
    mp.on('pageerror', lambda e: errs.append('m pageerror: ' + str(e)[:300]))
    mp.goto(URL, wait_until='networkidle')
    pick_example(mp, 'Latin')
    mp.get_by_role('button', name='RUN COLLATION ENGINE').click()
    mp.wait_for_selector('[data-testid=results]', timeout=90000)
    mp.wait_for_timeout(1500)
    w = mp.evaluate("({doc: document.documentElement.scrollWidth, vw: innerWidth})")
    check('mobile_no_overflow', w['doc'] <= w['vw'] + 1, w)
    tl = mp.evaluate("(() => { const t = document.querySelector('[role=tablist]'); const r = t.getBoundingClientRect(); const bs = [...t.querySelectorAll('[role=tab]')].map(b => b.getBoundingClientRect().height); return {h: r.height, tabH: Math.max(...bs)}; })()")
    check('mobile_tabs_one_row', tl['tabH'] < 40, tl)
    op = mp.evaluate("getComputedStyle(document.querySelector('[data-match-index] button')).opacity")
    check('mobile_inspect_visible', op == '1', op)
    gh = mp.evaluate("document.querySelector('[data-match-index]').closest('.overflow-hidden.h-\\\\[64vh\\\\], [class*=\"h-[64vh]\"]')?.getBoundingClientRect().height || 0")
    check('mobile_gallery_tall', gh > 400, gh)
    mp.screenshot(path=f'{OUT}/mobile_results.png')
    m.close()
    b.close()

R['errors'] = errs
fails = [k for k, v in R.items() if k != 'errors' and not (v if isinstance(v, bool) else v['ok'])]
R['FAILS'] = fails + (['errors'] if errs else [])
print(json.dumps(R, indent=1, ensure_ascii=False))
