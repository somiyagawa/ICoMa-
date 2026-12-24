"""Round 29 test: the cluster view (network graph) and the tooltips of the figures (3.14.4).

The network's labels keep their size at every zoom and stand beside their own node, clear of the
other nodes, of each other and of the edge of the figure (a small pair framed at 2×, the complete Greek
Gospels with 120 matches, zoomed in and out, a phone); more labels find room when zoomed in. The layout
keeps the places of the nodes that remain when the number shown (30 / 60 / 120) or the filter of the
matches changes, and gives them back when the filter is cleared; ▶ lets the physics move them, and the
places it leaves are kept in turn. The tooltip of a match in every figure cites its places as the cards
do (verse, line, or the siglum and the word number counted from 1; no “pos”), under a title in the
interface language (the network's links and the circos chords, whose shift is worded as in the
alignment flow). The help on the cluster view rewritten (what a node is, labels, layout); the hint
under the graph; the seven interface languages; axe-core at 1440 px and 390 px; no horizontal
scrolling on the phone."""
import json
import os
import re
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

ALPHA = "\n".join([
    "1:1 In principio erat verbum et verbum erat apud deum et deus erat verbum",
    "1:2 hoc erat in principio apud deum",
    "1:3 omnia per ipsum facta sunt et sine ipso factum est nihil quod factum est",
    "1:4 in ipso vita erat et vita erat lux hominum",
    "1:5 et lux in tenebris lucet et tenebrae eam non conprehenderunt",
    "1:6 fuit homo missus a deo cui nomen erat iohannes",
    "1:7 hic venit in testimonium ut testimonium perhiberet de lumine ut omnes crederent per illum",
])
BETA_LINES = [
    "Commentarius in evangelium.",
    "Evangelista dicit quod in principio erat verbum et verbum erat apud deum,",
    "et addit: omnia per ipsum facta sunt et sine ipso factum est nihil.",
    "Deinde de vita loquitur: in ipso vita erat et vita erat lux hominum.",
    "Postea narrat quod fuit homo missus a deo cui nomen erat iohannes.",
    "Et lux in tenebris lucet, ut scriptum est.",
]
BETA = "\n".join(BETA_LINES)
BETA_ONE_LINE = " ".join(BETA_LINES)

NET = '[data-testid=network-graph]'

# what the interface says in each language (services/i18nExtra.ts, services/helpContent.ts)
LANGS = {
    'en': dict(match='Match', hint='more labels find room', help_title='Cluster View (Network Graph)', help_frag='Labels keep their size'),
    'ja': dict(match='一致', hint='ラベルが増える', help_title='クラスタビュー（ネットワークグラフ）', help_frag='ラベルは拡大・縮小しても同じ大きさ'),
    'zh': dict(match='匹配', hint='可显示更多标签', help_title='群集视图（网络图）', help_frag='标签在任何缩放比例下大小不变'),
    'ko': dict(match='일치', hint='레이블이 늘어남', help_title='클러스터 보기(네트워크 그래프)', help_frag='레이블은 확대·축소해도 크기가 같고'),
    'de': dict(match='Treffer', hint='mehr Beschriftungen finden Platz', help_title='Cluster-Ansicht (Netzwerkdiagramm)', help_frag='Beschriftungen behalten bei jedem Zoom ihre Größe'),
    'la': dict(match='Congruentia', hint='plures tituli locum inveniunt', help_title='Aspectus Aggregati (Diagramma Retis)', help_frag='Tituli in omni amplificatione magnitudinem suam servant'),
    'it': dict(match='Corrispondenza', hint='più etichette trovano posto', help_title='Vista Cluster (Grafo di Rete)', help_frag='Le etichette mantengono la stessa dimensione'),
}
OLD_HELP = ['force-directed', '力有向', '力导向', 'vi directum', 'frasi simili sono raggruppate']


def check(name, cond, info=None):
    R[name] = bool(cond) if info is None else {'ok': bool(cond), 'info': info}


def init(lang='en'):
    return ("if(!sessionStorage.getItem('i')){sessionStorage.setItem('i','1');localStorage.clear();"
            "localStorage.setItem('icoma-onboarding-dismissed','true');localStorage.setItem('icoma-ai-setup-done','skip');"
            f"localStorage.setItem('icoma-auto-collapse','false');localStorage.setItem('icoma-lang','{lang}');"
            "localStorage.setItem('icoma-config', JSON.stringify({windowSize:4,threshold:60,algorithm:'levenshtein',scriptMode:'auto'}));}")


def page(b, lang='en', **kw):
    ctx = b.new_context(viewport=kw.pop('viewport', {'width': 1440, 'height': 900}), **kw)
    ctx.add_init_script(init(lang))
    pg = ctx.new_page()
    pg.on('pageerror', lambda e: ERRS.append('pageerror: ' + str(e)[:300]))
    pg.on('console', lambda m: ERRS.append(m.text[:200]) if m.type == 'error' and 'favicon' not in m.text and '404' not in m.text else None)
    pg.goto(URL, wait_until='networkidle')
    return ctx, pg


def collate(pg, a=ALPHA, b=BETA):
    if pg.locator('textarea').count() == 0:
        pg.locator('[data-testid=edit-texts]').click()
        pg.wait_for_timeout(300)
    tas = pg.locator('textarea')
    tas.nth(0).fill(a)
    tas.nth(1).fill(b)
    run(pg)


def run(pg):
    pg.locator('body').click(position={'x': 5, 'y': 400})
    pg.keyboard.press('Control+Enter')
    pg.wait_for_selector('[data-testid=results]', timeout=240000)
    pg.wait_for_timeout(1200)


def charts(pg):
    pg.locator('[data-tab=charts]').click()
    pg.wait_for_timeout(1500)
    pg.locator(NET).scroll_into_view_if_needed()
    pg.mouse.move(2, 2)
    pg.wait_for_timeout(700)


# Geometry of the network's labels in the window: labels that overlap (more than 2 px both ways), a
# label over a node (deeper than 1.5 px into the circle), outside the figure, or far from its own node.
GEO = """(sel) => {
  const root = document.querySelector(sel);
  const svg = root && root.querySelector('svg[data-kept-positions]');
  if (!svg) return {n: -1};
  const vr = svg.getBoundingClientRect();
  // the nodes (the witness keys' swatches carry no data)
  const circles = [...svg.querySelectorAll('circle')].filter(c => c.__data__ && c.__data__.id).map(c => { const r = c.getBoundingClientRect();
    return {id: c.__data__.id, x: r.x + r.width / 2, y: r.y + r.height / 2, r: r.width / 2}; });
  const byId = new Map(circles.map(c => [c.id, c]));
  const labs = [...svg.querySelectorAll('text.net-label')]
    .filter(t => getComputedStyle(t).display !== 'none' && t.textContent.trim())
    .map(t => ({id: t.__data__.id, t: t.textContent, b: t.getBoundingClientRect()}))
    .filter(l => l.b.right > vr.left && l.b.left < vr.right && l.b.bottom > vr.top && l.b.top < vr.bottom);
  let ol = 0, on = 0, out = 0, far = 0; const det = [];
  for (let i = 0; i < labs.length; i++) for (let j = i + 1; j < labs.length; j++) {
    const a = labs[i].b, c = labs[j].b;
    const ix = Math.min(a.right, c.right) - Math.max(a.left, c.left), iy = Math.min(a.bottom, c.bottom) - Math.max(a.top, c.top);
    if (ix > 2 && iy > 2) { ol++; det.push('labels ' + labs[i].t + ' / ' + labs[j].t); }
  }
  for (const l of labs) {
    const b = l.b;
    for (const c of circles) {
      const qx = Math.max(b.left, Math.min(c.x, b.right)), qy = Math.max(b.top, Math.min(c.y, b.bottom));
      if (Math.hypot(qx - c.x, qy - c.y) < c.r - 1.5) { on++; det.push('node under ' + l.t); }
    }
    if (b.left < vr.left - 1 || b.right > vr.right + 1 || b.top < vr.top - 1 || b.bottom > vr.bottom + 1) { out++; det.push('outside ' + l.t); }
    const own = byId.get(l.id);
    if (own) {
      const qx = Math.max(b.left, Math.min(own.x, b.right)), qy = Math.max(b.top, Math.min(own.y, b.bottom));
      if (Math.hypot(qx - own.x, qy - own.y) > own.r + 12) { far++; det.push('far ' + l.t); }
    }
  }
  const hs = labs.map(l => l.b.height).sort((a, b) => a - b);
  return {n: labs.length, nodes: circles.length, ol, on, out, far, h: hs.length ? hs[hs.length >> 1] : 0,
          kept: +svg.getAttribute('data-kept-positions'), det: det.slice(0, 4)};
}"""

POS = """(sel) => { const out = {}; document.querySelectorAll(sel + ' svg circle').forEach(c => { const d = c.__data__;
  if (d && d.id) out[d.id] = [d.x, d.y]; }); return out; }"""


def clear(g):
    return g.get('n', -1) >= 0 and g.get('ol', 1) == 0 and g.get('on', 1) == 0 and g.get('out', 1) == 0 and g.get('far', 1) == 0


def moved(a, b):
    common = [k for k in a if k in b]
    if not common:
        return {'common': 0, 'max': None}
    d = [((a[k][0] - b[k][0]) ** 2 + (a[k][1] - b[k][1]) ** 2) ** .5 for k in common]
    return {'common': len(common), 'max': round(max(d), 2)}


def radio(pg, n):
    pg.locator(f'{NET} [role=radio]').filter(has_text=re.compile(rf'^{n}$')).first.click()
    pg.wait_for_timeout(900)


def zoom(pg, which, times):
    name = 'Zoom in' if which == '+' else 'Zoom out'
    for _ in range(times):
        pg.locator(f'{NET} button[aria-label="{name}"]').click()
        pg.wait_for_timeout(330)
    pg.wait_for_timeout(500)


def fit(pg):
    pg.locator(f'{NET} button').filter(has_text=re.compile(r'^(Fit|全体|适应|맞춤|Einpassen|Totum|Adatta)$')).first.click()
    pg.wait_for_timeout(800)


# Hover an element of a figure by dispatching the events D3 listens to; returns the tooltip.
HOVER = """([sel, pick]) => {
  const els = [...document.querySelectorAll(sel)].filter(e => e.__data__);
  const el = els.find(e => { const d = e.__data__; const m = d.matchData || d; return pick ? (m.sourcePhrase || '').includes(pick) : !!m.sourcePhrase; });
  if (!el) return null;
  const r = el.getBoundingClientRect();
  const d = el.__data__; const m = d.matchData || d;
  el.dispatchEvent(new MouseEvent('mouseenter', {clientX: r.x + r.width / 2, clientY: r.y + r.height / 2, bubbles: false}));
  return {sp: m.sourcePhrase, tp: m.targetPhrase, spos: m.sourcePosition, tpos: m.targetPosition};
}"""
LEAVE = """(sel) => { document.querySelectorAll(sel).forEach(e => e.dispatchEvent(new MouseEvent('mouseleave', {bubbles: false}))); }"""


def tip(pg):
    pg.wait_for_timeout(250)
    t = pg.locator('[data-testid=chart-tooltip]')
    if not t.count():
        return None
    return {
        'title': t.locator('span.font-bold').first.inner_text().strip(),
        'a': t.locator('[data-testid=tip-place-a]').inner_text().strip() if t.locator('[data-testid=tip-place-a]').count() else None,
        'b': t.locator('[data-testid=tip-place-b]').inner_text().strip() if t.locator('[data-testid=tip-place-b]').count() else None,
        'text': t.inner_text(),
    }


def words(s):
    return re.findall(r'\w+', s.lower())


def beta_line(phrase):
    w = words(phrase)[:3]
    for i, line in enumerate(BETA_LINES):
        lw = words(line)
        if any(lw[j:j + 3] == w for j in range(len(lw))):
            return i + 1
    return None


def axe(pg, ctx_sel=None):
    pg.evaluate(AXE)
    target = f"document.querySelector('{ctx_sel}')" if ctx_sel else 'document'
    return pg.evaluate(
        "async () => (await axe.run(" + target + ", {runOnly: {type: 'tag', values: ['wcag2a','wcag2aa','wcag21a','wcag21aa']}}))"
        ".violations.map(v => v.id + ':' + v.nodes.length + ':' + v.nodes[0].target.join(' '))")


def no_hscroll(pg):
    return pg.evaluate('() => document.documentElement.scrollWidth <= window.innerWidth + 1')


def main():
    with sync_playwright() as p:
        b = launch(p)

        # ---- A. a short pair (α by verse, β by line), English, 1440 px --------------------------
        ctx, pg = page(b)
        collate(pg)
        charts(pg)
        g = pg.evaluate(GEO, NET)
        pg.locator(NET).screenshot(path=f'{OUT}/net_short_1440.png')
        check('short_labels_named', g['n'] >= 12 and g['nodes'] > 40, g)
        check('short_labels_clear', clear(g), g)
        check('short_first_layout_fresh', g['kept'] == 0, g['kept'])
        h_fit = g['h']
        zoom(pg, '+', 2)
        g2 = pg.evaluate(GEO, NET)
        check('short_zoomed_in_clear', clear(g2), g2)
        check('label_size_kept_when_zoomed', h_fit > 0 and abs(g2['h'] / h_fit - 1) < 0.06, {'fit': h_fit, 'zoomed': g2['h']})
        zoom(pg, '-', 4)
        g3 = pg.evaluate(GEO, NET)
        check('short_zoomed_out_clear', clear(g3), g3)
        check('label_size_kept_when_zoomed_out', g3['n'] == 0 or abs(g3['h'] / h_fit - 1) < 0.06, {'fit': h_fit, 'out': g3['h']})
        fit(pg)
        g4 = pg.evaluate(GEO, NET)
        check('fit_again_clear', clear(g4) and g4['n'] == g['n'], {'g4': g4, 'g': g['n']})

        # the hint and the Labels chip's description
        hint = pg.locator(NET).inner_text()
        check('hint_new', 'more labels find room' in hint and '1.3' not in hint, hint[-260:])
        chip = pg.locator(f'{NET} button[aria-pressed]').filter(has_text='Labels').first
        check('labels_chip_hint', 'without covering' in (chip.get_attribute('title') or ''), chip.get_attribute('title'))
        chip.click()
        pg.wait_for_timeout(300)
        check('labels_hidden_by_chip', pg.evaluate(GEO, NET)['n'] == 0)
        chip.click()
        pg.wait_for_timeout(300)
        check('labels_back_by_chip', pg.evaluate(GEO, NET)['n'] == g['n'])

        # the tooltip of a link: places as the cards cite them, title in the interface language
        hv = pg.evaluate(HOVER, [f'{NET} svg line', 'omnia'])
        t = tip(pg)
        bl = beta_line(hv['tp']) if hv else None
        check('net_link_tip_title', t and t['title'] == 'Match', t)
        check('net_link_tip_places', t and hv and (t['a'] or '').startswith('1:3') and t['b'] == f'l. {bl}' and 'pos ' not in t['text'],
              {'tip': t, 'hover': hv, 'beta_line': bl})
        pg.evaluate(LEAVE, f'{NET} svg line')
        pg.wait_for_timeout(200)
        check('net_link_tip_gone', pg.locator('[data-testid=chart-tooltip]').count() == 0)
        pg.mouse.move(2, 2)

        # the circos chords: the title and the shift worded as in the alignment flow
        pg.locator('[data-testid=circos]').scroll_into_view_if_needed()
        hv = pg.evaluate(HOVER, ['[data-testid=circos] svg path', None])
        t = tip(pg)
        sub_ok = bool(t) and ('Linear correspondence' in t['text'] or re.search(r'Appears \d+% (later|earlier) in ', t['text']) is not None)
        check('circos_tip', t and t['title'] == 'Match' and sub_ok and 'Chord' not in t['text'] and 'Positional shift' not in t['text']
              and re.match(r'^1:\d', t['a'] or '') and re.match(r'^l\. \d', t['b'] or ''), {'tip': t, 'hover': hv})
        pg.evaluate(LEAVE, '[data-testid=circos] svg path')

        # every figure whose elements carry a match: its tooltip cites places, no "pos"
        per_fig = pg.evaluate("""() => {
          const els = [...document.querySelectorAll('svg *')].filter(e => e.__data__ && (e.__data__.sourcePhrase || (e.__data__.matchData && e.__data__.matchData.sourcePhrase)) && e.__on);
          const seen = new Map();
          for (const e of els) { const panel = e.closest('.rounded-md.border'); const h = panel && panel.querySelector('h3'); const k = h ? h.textContent.trim().slice(0, 40) : '?';
            if (!seen.has(k)) seen.set(k, e); }
          return [...seen.keys()];
        }""")
        figs = {}
        for k in per_fig:
            pg.evaluate("""(k) => { const els = [...document.querySelectorAll('svg *')].filter(e => e.__data__ && (e.__data__.sourcePhrase || (e.__data__.matchData && e.__data__.matchData.sourcePhrase)) && e.__on);
              const e = els.find(e => { const panel = e.closest('.rounded-md.border'); const h = panel && panel.querySelector('h3'); return (h ? h.textContent.trim().slice(0, 40) : '?') === k; });
              e.scrollIntoView({block: 'center'}); const r = e.getBoundingClientRect();
              e.dispatchEvent(new MouseEvent('mouseenter', {clientX: r.x + r.width / 2, clientY: r.y + r.height / 2}));
              e.dispatchEvent(new MouseEvent('mouseover', {clientX: r.x + r.width / 2, clientY: r.y + r.height / 2, bubbles: true})); }""", k)
            t = tip(pg)
            figs[k] = t and {'title': t['title'], 'a': t['a'], 'b': t['b'], 'pos': 'pos ' in t['text']}
            pg.evaluate("""() => document.querySelectorAll('svg *').forEach(e => { if (e.__on) { e.dispatchEvent(new MouseEvent('mouseleave')); e.dispatchEvent(new MouseEvent('mouseout', {bubbles: true})); } })""")
            pg.mouse.move(2, 2)
            pg.wait_for_timeout(150)
        with_tip = {k: v for k, v in figs.items() if v and v['a'] is not None}
        check('figures_tips_cite_places', len(with_tip) >= 4 and all(re.match(r'^(1:\d|α \d)', v['a']) and re.match(r'^(l\. \d|ll\. \d|β \d)', v['b'] or '') and not v['pos'] for v in with_tip.values()),
              figs)

        # the help on the cluster view
        pg.locator('[data-testid=help-clusterView]').scroll_into_view_if_needed()
        pg.locator('[data-testid=help-clusterView]').click()
        pg.wait_for_selector('[role=dialog]')
        dlg = pg.locator('[role=dialog]').inner_text()
        check('help_rewritten', all(s in dlg for s in ['Labels keep their size', 'keep their places', 'blue in α, orange in β', 'cited as on the cards'])
              and not any(o in dlg for o in OLD_HELP), dlg[:400])
        v = axe(pg, '[role=dialog]')
        check('axe_help_dialog', v == [], v)
        pg.keyboard.press('Escape')
        pg.wait_for_timeout(300)

        v = axe(pg)
        check('axe_charts_1440', v == [], v)
        ctx.close()

        # ---- B. β without line breaks: places by the siglum and the word number ---------------
        ctx, pg = page(b)
        collate(pg, ALPHA, BETA_ONE_LINE)
        charts(pg)
        hv = pg.evaluate(HOVER, [f'{NET} svg line', 'omnia'])
        t = tip(pg)
        check('tip_word_number_from_one', t and hv and (t['a'] or '').startswith('1:3') and t['b'] == f"β {hv['tpos'] + 1}", {'tip': t, 'hover': hv})
        pg.evaluate(LEAVE, f'{NET} svg line')
        ctx.close()

        # ---- C. the complete Greek Gospels: places kept, dense labels ---------------------------
        ctx, pg = page(b)
        pick_example(pg, 'Greek Gospels')
        pg.wait_for_timeout(1500)
        run(pg)
        charts(pg)
        p60 = pg.evaluate(POS, NET)
        g60 = pg.evaluate(GEO, NET)
        check('greek_60_clear', clear(g60) and g60['n'] >= 1, g60)
        radio(pg, 30)
        p30 = pg.evaluate(POS, NET)
        g30 = pg.evaluate(GEO, NET)
        m = moved(p60, p30)
        check('places_kept_60_to_30', len(p30) > 0 and m['common'] == len(p30) and m['max'] < 0.5 and g30['kept'] == len(p30), {'moved': m, 'kept': g30['kept'], 'n': len(p30)})
        check('greek_30_clear_and_named', clear(g30) and g30['n'] >= 12, g30)
        pg.locator(NET).screenshot(path=f'{OUT}/net_greek30_1440.png')
        radio(pg, 120)
        p120 = pg.evaluate(POS, NET)
        g120 = pg.evaluate(GEO, NET)
        m = moved(p60, p120)
        finite = all(all(isinstance(c, (int, float)) for c in v) for v in p120.values())
        check('places_kept_60_to_120', m['common'] == len(p60) and m['max'] < 0.5 and len(p120) > len(p60) and g120['kept'] == len(p60) and finite,
              {'moved': m, 'n': len(p120), 'kept': g120['kept']})
        check('greek_120_clear', clear(g120), g120)
        pg.locator(NET).screenshot(path=f'{OUT}/net_greek120_1440.png')
        pg.evaluate("() => { window.__lt = []; new PerformanceObserver(l => { for (const e of l.getEntries()) window.__lt.push(Math.round(e.duration)); }).observe({entryTypes: ['longtask']}); }")
        # zoomed in about 3.7 times from the overview (five steps of 1.3), the dense middle is named
        zoom(pg, '+', 5)
        gz = pg.evaluate(GEO, NET)
        check('greek_zoomed_more_labels', gz['n'] > g120['n'] and clear(gz), {'fit': g120['n'], 'zoomed': gz})
        pg.locator(NET).screenshot(path=f'{OUT}/net_greek120_zoomed_1440.png')
        bb = pg.locator(f'{NET} svg[data-kept-positions]').bounding_box()
        pg.mouse.move(bb['x'] + bb['width'] / 2, bb['y'] + bb['height'] / 2)
        for _ in range(10):
            pg.mouse.wheel(0, 100)
            pg.wait_for_timeout(50)
        pg.mouse.move(2, 2)
        pg.wait_for_timeout(600)
        lt = pg.evaluate('window.__lt')
        check('zoom_without_long_tasks', max(lt or [0]) < 250, lt)
        gw = pg.evaluate(GEO, NET)
        check('greek_after_wheel_clear', clear(gw), gw)
        fit(pg)

        # the filter of the matches: the nodes that remain keep their places (weaker matches move up into
        # the 120 shown and are added); clearing the filter gives every node its place back
        f = pg.locator('[data-testid=match-filter]')
        f.fill('καὶ')
        pg.wait_for_timeout(1200)
        pf = pg.evaluate(POS, NET)
        gf = pg.evaluate(GEO, NET)
        m = moved(p120, pf)
        check('places_kept_filtered', 0 < m['common'] <= len(pf) and m['max'] < 0.5 and gf['kept'] == m['common'] and clear(gf), {'moved': m, 'n': len(pf), 'kept': gf['kept']})
        f.fill('')
        pg.wait_for_timeout(1200)
        pb = pg.evaluate(POS, NET)
        m = moved(p120, pb)
        check('places_back_after_filter', m['common'] == len(p120) == len(pb) and m['max'] < 0.5, m)

        # ▶ lets the physics move the nodes, and their new places are kept in turn
        pg.locator(f'{NET} button[aria-label="Re-run the layout physics"]').click()
        pg.wait_for_timeout(500)
        # the button turns back into ▶ when the physics has come to rest
        pg.wait_for_selector(f'{NET} button[aria-label="Re-run the layout physics"]', timeout=20000)
        pg.wait_for_timeout(300)
        pr = pg.evaluate(POS, NET)
        m = moved(pb, pr)
        check('rerun_moves', m['max'] is not None and m['max'] > 0.5, m)
        radio(pg, 60)
        p60b = pg.evaluate(POS, NET)
        m = moved(pr, p60b)
        check('places_after_rerun_kept', m['common'] == len(p60b) and m['max'] < 0.5, m)
        ctx.close()

        # ---- D. the phone ---------------------------------------------------------------------
        ctx, pg = page(b, viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True, device_scale_factor=2)
        collate(pg)
        charts(pg)
        g = pg.evaluate(GEO, NET)
        pg.locator(NET).screenshot(path=f'{OUT}/net_short_390.png')
        check('phone_labels_clear', clear(g) and g['n'] >= 3, g)
        check('phone_no_hscroll', no_hscroll(pg))
        v = axe(pg)
        check('axe_charts_390', v == [], v)
        ctx.close()

        # ---- E. the seven interface languages -------------------------------------------------
        langs = {}
        for lang, exp in LANGS.items():
            ctx, pg = page(b, lang)
            collate(pg)
            charts(pg)
            hint = pg.locator(NET).inner_text()
            pg.evaluate(HOVER, [f'{NET} svg line', 'omnia'])
            t = tip(pg)
            pg.evaluate(LEAVE, f'{NET} svg line')
            pg.locator('[data-testid=help-clusterView]').click()
            pg.wait_for_selector('[role=dialog]')
            dlg = pg.locator('[role=dialog]').inner_text()
            pg.keyboard.press('Escape')
            g = pg.evaluate(GEO, NET)
            ok = (exp['hint'] in hint and '1.3' not in hint and '1,3' not in hint and t and t['title'] == exp['match']
                  and exp['help_title'] in dlg and exp['help_frag'] in dlg and not any(o in dlg for o in OLD_HELP) and clear(g))
            langs[lang] = ok if ok else {'hint': hint[-200:], 'tip': t, 'dlg': dlg[:200], 'geo': g}
            ctx.close()
        check('seven_languages', all(v is True for v in langs.values()), langs)

        b.close()

    fails = [k for k, v in R.items() if not (v if isinstance(v, bool) else v['ok'])]
    print(json.dumps({'R': R, 'FAILS': fails, 'errors': ERRS}, ensure_ascii=False, indent=1))


main()
