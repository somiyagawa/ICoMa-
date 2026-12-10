"""Round 12 test: menus, panels and the selection bar stay inside the window.

Opens every menu and panel at several window sizes (laptop, laptop at 125 %
interface size, tablet, two phone sizes) and checks that no positioned element
crosses the window edge and that the page never gains a horizontal scrollbar.
Also checks that all four result tabs are visible on a phone without scrolling
the tab strip, and runs axe-core on the phone layout.
"""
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
ERRS = []
AXE = axe_source()

A = "1:1 In principio erat verbum et verbum erat apud deum\n1:2 hoc erat in principio apud deum\n1:3 omnia per ipsum facta sunt et sine ipso factum est nihil\n1:4 in ipso vita erat et vita erat lux hominum"
B = "Commentarius.\nEvangelista dicit quod in principio erat verbum et verbum erat apud deum,\net addit: omnia per ipsum facta sunt et sine ipso factum est nihil.\nDe vita: in ipso vita erat et vita erat lux hominum."

# Positioned elements (absolute/fixed) that cross the left/right edge, fixed ones also top/bottom.
SCAN = r"""() => {
  const vw = document.documentElement.clientWidth, vh = window.innerHeight, bad = [];
  for (const el of document.querySelectorAll('body *')) {
    const cs = getComputedStyle(el);
    if (cs.position !== 'absolute' && cs.position !== 'fixed') continue;
    if (cs.visibility === 'hidden' || cs.display === 'none' || +cs.opacity === 0) continue;
    if (el.classList.contains('sr-only') || el.classList.contains('icoma-tour-spotlight')) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 4 || r.height < 4) continue;
    const out = [];
    if (r.left < -1) out.push('left ' + Math.round(r.left));
    if (r.right > vw + 1) out.push('right +' + Math.round(r.right - vw));
    if (cs.position === 'fixed' && r.bottom > vh + 1) out.push('bottom +' + Math.round(r.bottom - vh));
    if (cs.position === 'fixed' && r.top < -1) out.push('top ' + Math.round(r.top));
    if (out.length) bad.push((el.dataset.testid || el.getAttribute('role') || el.tagName) + ': ' + out.join(', '));
  }
  const sw = document.documentElement.scrollWidth;
  return {bad: bad.slice(0, 6), hscroll: sw > vw + 1 ? sw - vw : 0};
}"""


def init(scale):
    return ("if(!sessionStorage.getItem('i')){sessionStorage.setItem('i','1');localStorage.clear();"
            "localStorage.setItem('icoma-onboarding-dismissed','true');localStorage.setItem('icoma-ai-setup-done','skip');"
            "localStorage.setItem('icoma-auto-collapse','false');"
            "localStorage.setItem('icoma-config', JSON.stringify({windowSize:4,threshold:60,algorithm:'levenshtein',scriptMode:'auto'}));"
            f"localStorage.setItem('icoma-display', JSON.stringify({{uiScale:{scale}}}));}}")


def click(pg, sel, nth=0):
    vis = [x for x in pg.locator(sel).all() if x.is_visible()]
    if len(vis) <= nth:
        return False
    vis[nth].scroll_into_view_if_needed(timeout=2000)
    vis[nth].click(timeout=3000)
    return True


def go(pg, results):
    pg.goto(URL, wait_until='networkidle')
    pg.wait_for_timeout(500)
    if results:
        tas = pg.locator('textarea')
        tas.nth(0).fill(A)
        tas.nth(1).fill(B)
        pg.locator('body').click(position={'x': 3, 'y': 300})
        pg.keyboard.press('Control+Enter')
        pg.wait_for_selector('[data-testid=results]', timeout=60000)
        pg.wait_for_timeout(1200)


INPUT = [
    ('display', lambda pg: click(pg, '[data-testid=display-menu]')),
    ('examples', lambda pg: click(pg, '[data-testid=examples-menu]')),
    ('palette', lambda pg: click(pg, '[data-testid=palette-button]')),
    ('history', lambda pg: click(pg, 'header button:has-text("History")')),
]
RESULTS = [
    ('r-display', lambda pg: click(pg, '[data-testid=display-menu]')),
    ('r-export', lambda pg: click(pg, '[data-testid=export-button]')),
    ('r-select', lambda pg: click(pg, '[data-match-index="0"]')),
    ('r-inspector', lambda pg: click(pg, '[data-match-index="0"]') and click(pg, '[data-match-index="0"] button')),
]
CONFIGS = [(1280, 720, 1), (1280, 720, 1.25), (768, 1024, 1), (390, 844, 1), (375, 667, 1)]

with sync_playwright() as p:
    b = launch(p)
    for w, h, scale in CONFIGS:
        tag = f'{w}x{h}' + ('' if scale == 1 else f'@{scale}')
        ctx = b.new_context(viewport={'width': w, 'height': h}, has_touch=w < 500)
        ctx.add_init_script(init(scale))
        pg = ctx.new_page()
        pg.on('pageerror', lambda e: ERRS.append('pageerror: ' + str(e)[:300]))
        for results, items in ((False, INPUT), (True, RESULTS)):
            go(pg, results)
            for name, fn in items:
                opened = False
                try:
                    opened = bool(fn(pg))
                except Exception as e:  # noqa: BLE001
                    ERRS.append(f'{tag} {name}: {str(e)[:120]}')
                if opened:
                    pg.wait_for_timeout(450)
                    s = pg.evaluate(SCAN)
                    ok = not s['bad'] and not s['hscroll']
                    R[f'{tag}:{name}'] = True if ok else {'ok': False, 'info': s}
                    if not ok:
                        pg.screenshot(path=f'{OUT}/{tag}-{name}.png')
                else:
                    R[f'{tag}:{name}'] = {'ok': False, 'info': 'could not open'}
                go(pg, results)
        if w < 500:
            # all four result tabs visible without scrolling the strip
            vis = pg.evaluate("""() => { const vw = document.documentElement.clientWidth;
              return [...document.querySelectorAll('[data-testid=workspace-tabs] [role=tab]')].map(t => { const r = t.getBoundingClientRect(); return r.left >= 0 && r.right <= vw && r.width > 0; }); }""")
            R[f'{tag}:tabs_visible'] = True if (len(vis) == 4 and all(vis)) else {'ok': False, 'info': vis}
            click(pg, '[data-match-index="0"]')
            pg.wait_for_timeout(400)
            pg.screenshot(path=f'{OUT}/{tag}-results.png')
            pg.add_script_tag(content=AXE)
            v = pg.evaluate("async () => (await axe.run(document, {runOnly: {type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']}})).violations.map(x => x.id + ' ' + x.nodes.length)")
            R[f'{tag}:axe_clean'] = True if not v else {'ok': False, 'info': v}
        ctx.close()
    b.close()

fails = [k for k, v in R.items() if v is not True and not (isinstance(v, dict) and v.get('ok'))]
print(json.dumps({'R': R, 'FAILS': fails, 'errors': ERRS}, ensure_ascii=False, indent=1))
