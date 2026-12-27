"""Round 30 test: the cluster view from the keyboard, and the changelog as a dialog (3.14.5).

The cluster view (network graph) is one tab stop: Tab enters at the strongest wording (or at the
α wording of a match selected elsewhere, or at the wording last visited), and goes on to the next
control; the arrow keys move to the nearest wording in their direction without stepping through the
matches as they do elsewhere on the page; Home goes to the strongest; every wording can be reached
from every other; a wording outside the frame is brought into view; Enter and Space select its
strongest match (aria-pressed) and Esc clears the selection, the focus staying where it is. The
wording reached is ringed (the ring follows zooming), named with its neighbours and described in a
tooltip that names the Enter key; a click on a node shows no ring. The figure is a named group
described by the keyboard hint; each wording is a button named by its witness, wording, connections
and strongest similarity. The focus survives a new layout (a resize). The help on the cluster view
says how to use the keyboard. The changelog is a dialog: role, name, focus moved in and back, Esc,
Tab kept inside, a named close button, a click outside, the page's keys inert. Seven interface
languages; axe-core at 1440 px and 390 px; no horizontal scrolling on the phone."""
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

NET = '[data-testid=network-graph]'
SVG = f'{NET} svg[data-kept-positions]'

# what the interface says in each language (services/i18nExtra.ts, services/helpContent.ts)
LANGS = {
    'en': dict(keys='the arrow keys move to the nearest wording', enter='Enter', group='Cluster view:', witness='Witness α',
               node_frag='connections:', help_label='Keyboard', help_frag='the graph is a single stop', close='Close the changelog', title='Changelog'),
    'ja': dict(keys='矢印キーでその方向の最も近い文言へ', enter='Enter キー', group='クラスタビュー：', witness='証拠文本 α',
               node_frag='結びつき', help_label='キーボード', help_frag='グラフ全体で一つの停止位置', close='更新履歴を閉じる', title=None),
    'zh': dict(keys='方向键移到该方向上最近的措辞', enter='回车键', group='群集视图：', witness=None,
               node_frag='连接数', help_label='键盘', help_frag='整个图只占一个停留位置', close='关闭更新日志', title=None),
    'ko': dict(keys='화살표 키로 그 방향의 가장 가까운 문구로', enter='Enter 키', group='클러스터 보기:', witness=None,
               node_frag='연결', help_label='키보드', help_frag='그래프 전체가 하나의 정지 위치', close='변경 내역 닫기', title=None),
    'de': dict(keys='die Pfeiltasten gehen zum nächsten Wortlaut', enter='Eingabetaste', group='Cluster-Ansicht:', witness='Textzeuge α',
               node_frag='Verbindungen:', help_label='Tastatur', help_frag='das Diagramm ist ein einziger Halt', close='Änderungsprotokoll schließen', title=None),
    'la': dict(keys='sagittae ad formam proximam', enter='Enter', group='Aspectus aggregati:', witness=None,
               node_frag='nexus:', help_label='Claviatura', help_frag='diagramma unus locus consistendi est', close='Commentarium mutationum claude', title=None),
    'it': dict(keys='i tasti freccia vanno alla formulazione più vicina', enter='Invio', group='Vista cluster:', witness=None,
               node_frag='collegamenti:', help_label='Tastiera', help_frag='il grafo è una sola fermata', close='Chiudi il registro delle modifiche', title=None),
}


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


# The element that has the focus, as the graph sees it
ACTIVE = """() => {
  const a = document.activeElement;
  const svg = document.querySelector('[data-testid=network-graph] svg[data-kept-positions]');
  const inGraph = !!(svg && a && svg.contains(a));
  if (!inGraph) return {inGraph: false, tag: a && a.tagName, name: a && (a.getAttribute('aria-label') || a.textContent || '').trim().slice(0, 60)};
  const r = a.getBoundingClientRect(), vr = svg.getBoundingClientRect();
  const ring = svg.querySelector('circle.net-focus-ring');
  const rr = ring && getComputedStyle(ring).display !== 'none' ? ring.getBoundingClientRect() : null;
  const lab = [...svg.querySelectorAll('text.net-label')].find(t => t.__data__ && t.__data__.id === a.__data__.id);
  return {inGraph: true, id: a.getAttribute('data-node-id'), role: a.getAttribute('role'), name: a.getAttribute('aria-label'),
    tabindex: a.getAttribute('tabindex'), pressed: a.getAttribute('aria-pressed'),
    x: r.x + r.width / 2, y: r.y + r.height / 2, r: r.width / 2,
    inside: r.x >= vr.x && r.right <= vr.right && r.y >= vr.y && r.bottom <= vr.bottom,
    ring: rr && {x: rr.x + rr.width / 2, y: rr.y + rr.height / 2, r: rr.width / 2},
    label: !!(lab && getComputedStyle(lab).display !== 'none'),
    stops: [...svg.querySelectorAll('circle[tabindex="0"]')].length};
}"""

# Every node's id, screen centre, and whether it is pressed (selected)
NODES = """() => [...document.querySelectorAll('[data-testid=network-graph] svg[data-kept-positions] circle[data-node-id]')].map(c => {
  const r = c.getBoundingClientRect();
  return {id: c.getAttribute('data-node-id'), x: r.x + r.width / 2, y: r.y + r.height / 2, pressed: c.getAttribute('aria-pressed'), tab: c.getAttribute('tabindex'),
          name: c.getAttribute('aria-label'), role: c.getAttribute('role')};
})"""

FOCUS_NODE = """(id) => { const c = document.querySelector(`[data-testid=network-graph] circle[data-node-id="${CSS.escape(id)}"]`); c.focus(); return document.activeElement === c; }"""


def tip(pg):
    t = pg.locator('[data-testid=chart-tooltip]')
    return t.inner_text() if t.count() else None


def axe(pg, ctx_sel=None):
    pg.evaluate(AXE)
    target = f"document.querySelector('{ctx_sel}')" if ctx_sel else 'document'
    return pg.evaluate(
        "async () => (await axe.run(" + target + ", {runOnly: {type: 'tag', values: ['wcag2a','wcag2aa','wcag21a','wcag21aa']}}))"
        ".violations.map(v => v.id + ':' + v.nodes.length + ':' + v.nodes[0].target.join(' '))")


def no_hscroll(pg):
    return pg.evaluate('() => document.documentElement.scrollWidth <= window.innerWidth + 1')


def fit_button(pg):
    return pg.locator(f'{NET} button').filter(has_text='Fit').first


def enter_graph(pg):
    """Focus the Fit button (the last control before the figure) and press Tab."""
    fit_button(pg).focus()
    pg.keyboard.press('Tab')
    pg.wait_for_timeout(450)
    return pg.evaluate(ACTIVE)


def main():
    with sync_playwright() as p:
        b = launch(p)

        # ---- A. the cluster view from the keyboard, English, 1440 px ----------------------------
        ctx, pg = page(b)
        collate(pg)
        charts(pg)
        nodes = pg.evaluate(NODES)
        first_id = nodes[0]['id']
        # the figure: a named group described by the keyboard hint; every wording a named button
        grp = pg.evaluate("""() => { const s = document.querySelector('[data-testid=network-graph] svg[data-kept-positions]');
          const d = s.getAttribute('aria-describedby'); const el = d && document.getElementById(d);
          return {role: s.getAttribute('role'), name: s.getAttribute('aria-label'), desc: el && el.textContent, links: s.querySelectorAll('line').length}; }""")
        check('graph_named_group', grp['role'] == 'group' and grp['name'] == f"Cluster view: {len(nodes)} wordings joined by {grp['links']} matches", grp)
        hint = pg.locator('[data-testid=network-kbd-hint]')
        check('graph_described_by_keys', grp['desc'] and 'Tab enters the graph' in grp['desc'] and 'Esc clears the selection' in grp['desc']
              and hint.is_visible(), grp['desc'])
        check('nodes_named_buttons', len(nodes) > 30 and all(n['role'] == 'button' and n['name'] and ('Witness α: “' in n['name'] or 'Witness β: “' in n['name'])
              and 'connections: ' in n['name'] and 'strongest similarity ' in n['name'] for n in nodes), nodes[:3])
        check('one_tab_stop', sum(1 for n in nodes if n['tab'] == '0') == 1 and nodes[0]['tab'] == '0', [n['tab'] for n in nodes[:5]])

        # Tab enters at the strongest wording; the ring, the label and the tooltip
        a0 = enter_graph(pg)
        t0 = tip(pg)
        check('tab_enters_at_strongest', a0['inGraph'] and a0['id'] == first_id, a0)
        check('focus_ring_on_node', a0.get('ring') and abs(a0['ring']['x'] - a0['x']) < 1.5 and abs(a0['ring']['y'] - a0['y']) < 1.5 and a0['ring']['r'] > a0['r'] + 2, a0)
        check('focused_label_shown', a0.get('label'), a0)
        check('keyboard_tooltip', t0 and 'Enter' in t0 and 'inspect the best match' in t0 and 'Click' not in t0, t0)
        pg.locator(NET).screenshot(path=f'{OUT}/net_keyboard_focus_1440.png')

        # the arrow keys move in the graph (not through the matches), in their direction
        moves = {}
        for key, axis, sign in (('ArrowRight', 'x', 1), ('ArrowDown', 'y', 1), ('ArrowLeft', 'x', -1), ('ArrowUp', 'y', -1)):
            before = pg.evaluate(ACTIVE)
            pg.keyboard.press(key)
            pg.wait_for_timeout(420)
            after = pg.evaluate(ACTIVE)
            moves[key] = {'from': before.get('id'), 'to': after.get('id'), 'ok': after['inGraph'] and after['id'] != before['id']
                          and (after[axis] - before[axis]) * sign > 0}
        check('arrows_move_in_their_direction', all(m['ok'] for m in moves.values()), moves)
        pressed = [n for n in pg.evaluate(NODES) if n['pressed'] == 'true']
        check('arrows_do_not_step_matches', pressed == [], pressed)
        a1 = pg.evaluate(ACTIVE)
        check('one_tab_stop_follows', a1['stops'] == 1 and a1['tabindex'] == '0', a1)
        check('ring_follows_focus', a1.get('ring') and abs(a1['ring']['x'] - a1['x']) < 1.5, a1)
        pg.keyboard.press('Home')
        pg.wait_for_timeout(420)
        check('home_goes_to_strongest', pg.evaluate(ACTIVE)['id'] == first_id)

        # Enter selects the wording's strongest match; Esc clears it; the focus stays
        pg.keyboard.press('ArrowRight')
        pg.wait_for_timeout(420)
        cur = pg.evaluate(ACTIVE)
        pg.keyboard.press('Enter')
        pg.wait_for_timeout(900)
        after = pg.evaluate(ACTIVE)
        pressed = [n['id'] for n in pg.evaluate(NODES) if n['pressed'] == 'true']
        check('enter_selects_best_match', after['inGraph'] and after['id'] == cur['id'] and after['pressed'] == 'true' and len(pressed) == 2
              and cur['id'] in pressed, {'cur': cur, 'after': after, 'pressed': pressed})
        check('ring_after_camera_move', after.get('ring') and abs(after['ring']['x'] - after['x']) < 1.5 and abs(after['ring']['y'] - after['y']) < 1.5, after)
        pg.keyboard.press('Escape')
        pg.wait_for_timeout(600)
        pressed = [n for n in pg.evaluate(NODES) if n['pressed'] == 'true']
        a2 = pg.evaluate(ACTIVE)
        check('esc_clears_selection', pressed == [] and a2['inGraph'] and a2['id'] == cur['id'], {'pressed': pressed, 'a': a2})
        pg.keyboard.press(' ')
        pg.wait_for_timeout(700)
        pressed = [n['id'] for n in pg.evaluate(NODES) if n['pressed'] == 'true']
        check('space_selects', cur['id'] in pressed, pressed)
        pg.keyboard.press('Escape')
        pg.wait_for_timeout(500)

        # Tab leaves the graph for the next control; Shift+Tab comes back to the wording last visited
        pg.keyboard.press('Tab')
        pg.wait_for_timeout(250)
        out = pg.evaluate(ACTIVE)
        check('tab_leaves_graph', not out['inGraph'], out)
        check('tooltip_gone_on_blur', tip(pg) is None)
        check('ring_hidden_on_blur', pg.evaluate("() => getComputedStyle(document.querySelector('circle.net-focus-ring')).display") == 'none')
        pg.keyboard.press('Shift+Tab')
        pg.wait_for_timeout(400)
        back = pg.evaluate(ACTIVE)
        check('shift_tab_back_to_last', back['inGraph'] and back['id'] == cur['id'], back)

        # every wording can be reached from every other by the arrow keys (from each node, its moves)
        ids = [n['id'] for n in pg.evaluate(NODES)]
        edges = {}
        for nid in ids:
            edges[nid] = set()
            for key in ('ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp'):
                pg.evaluate(FOCUS_NODE, nid)
                pg.keyboard.press(key)
                to = pg.evaluate("() => document.activeElement && document.activeElement.getAttribute('data-node-id')")
                if to and to != nid:
                    edges[nid].add(to)
        pg.wait_for_timeout(400)

        def reach(start):
            seen = {start}
            stack = [start]
            while stack:
                for n in edges[stack.pop()]:
                    if n not in seen:
                        seen.add(n)
                        stack.append(n)
            return seen
        from_first = reach(ids[0])
        to_first = [i for i in ids if ids[0] not in reach(i)]
        check('every_wording_reachable', len(from_first) == len(ids) and not to_first,
              {'nodes': len(ids), 'reached_from_strongest': len(from_first), 'cannot_return': to_first[:5]})

        # zoomed in: a wording outside the frame is brought into view
        pg.locator(f'{NET} button[aria-label="Zoom in"]').click()
        pg.wait_for_timeout(330)
        for _ in range(4):
            pg.locator(f'{NET} button[aria-label="Zoom in"]').click()
            pg.wait_for_timeout(330)
        pg.wait_for_timeout(500)
        enter_graph(pg)
        seen_inside = []
        pans = 0
        TRANSFORM = f"() => document.querySelector('{SVG} > g').getAttribute('transform')"
        for key in ['ArrowRight'] * 6 + ['ArrowDown'] * 4 + ['ArrowLeft'] * 8 + ['Home']:
            t_before = pg.evaluate(TRANSFORM)
            pg.keyboard.press(key)
            pg.wait_for_timeout(450)
            a = pg.evaluate(ACTIVE)
            seen_inside.append(a['inGraph'] and a['inside'])
            pans += pg.evaluate(TRANSFORM) != t_before
        check('focused_wording_kept_in_view', all(seen_inside) and pans >= 1, {'inside': seen_inside, 'pans': pans})
        a = pg.evaluate(ACTIVE)
        check('ring_scales_with_zoom', a.get('ring') and a['ring']['r'] > a['r'] + 2 and abs(a['ring']['r'] - a['r'] - 4) < 2.5, a)
        pg.locator(NET).screenshot(path=f'{OUT}/net_keyboard_zoomed_1440.png')
        fit_button(pg).click()
        pg.wait_for_timeout(800)

        # a click on a node: selected, but no ring (the ring is for the keyboard)
        box = pg.locator(f'{SVG} circle[data-node-id]').nth(3).bounding_box()
        pg.mouse.click(box['x'] + box['width'] / 2, box['y'] + box['height'] / 2)
        pg.wait_for_timeout(800)
        ring_after_click = pg.evaluate("() => getComputedStyle(document.querySelector('circle.net-focus-ring')).display")
        check('click_shows_no_ring', ring_after_click == 'none', ring_after_click)
        pg.mouse.move(2, 2)
        pg.keyboard.press('Escape')
        pg.wait_for_timeout(500)

        # a match selected elsewhere (the page's → key): Tab enters at its α wording
        pg.locator('body').click(position={'x': 3, 'y': 3})
        pg.keyboard.press('ArrowRight')
        pg.wait_for_timeout(900)
        stop = [n for n in pg.evaluate(NODES) if n['tab'] == '0']
        check('tab_stop_follows_selection', len(stop) == 1 and stop[0]['id'].startswith('A::') and stop[0]['pressed'] == 'true', stop)
        a = enter_graph(pg)
        check('tab_enters_at_selected', a['inGraph'] and a['pressed'] == 'true' and a['id'].startswith('A::'), a)

        # the focus survives a new layout (the window resized)
        a = pg.evaluate(ACTIVE)
        pg.set_viewport_size({'width': 1200, 'height': 900})
        pg.wait_for_timeout(1500)
        a2 = pg.evaluate(ACTIVE)
        check('focus_kept_after_resize', a2['inGraph'] and a2['id'] == a['id'], {'before': a.get('id'), 'after': a2})
        pg.set_viewport_size({'width': 1440, 'height': 900})
        pg.wait_for_timeout(1500)

        # the help on the cluster view: how to use the keyboard
        pg.locator('[data-testid=help-clusterView]').scroll_into_view_if_needed()
        pg.locator('[data-testid=help-clusterView]').click()
        pg.wait_for_selector('[data-testid=help-dialog]')
        dlg = pg.locator('[data-testid=help-dialog]').inner_text()
        check('help_keyboard', all(s in dlg for s in ['Keyboard', 'the graph is a single stop', 'Home goes to the strongest', 'Esc clears the selection',
                                                     'screen reader reads its witness']), dlg[-700:])
        pg.keyboard.press('Escape')
        pg.wait_for_timeout(300)

        # axe with a wording focused
        enter_graph(pg)
        v = axe(pg)
        check('axe_charts_focused_1440', v == [], v)
        pg.keyboard.press('Tab')

        # ---- B. the changelog as a dialog ---------------------------------------------------------
        pg.locator('body').click(position={'x': 3, 'y': 3})
        pg.keyboard.press('Escape')
        pg.wait_for_timeout(500)
        check('no_selection_before_changelog', [n for n in pg.evaluate(NODES) if n['pressed'] == 'true'] == [])
        opener = pg.locator('[data-testid=changelog-open]')
        opener.scroll_into_view_if_needed()
        check('changelog_opener_named', opener.get_attribute('aria-haspopup') == 'dialog' and opener.get_attribute('type') == 'button')
        opener.focus()
        pg.keyboard.press('Enter')
        pg.wait_for_selector('[data-testid=changelog-dialog]')
        pg.wait_for_timeout(300)
        d = pg.evaluate("""() => { const d = document.querySelector('[data-testid=changelog-dialog]'); const t = document.getElementById(d.getAttribute('aria-labelledby'));
          const c = d.querySelector('[data-testid=changelog-close]');
          return {role: d.getAttribute('role'), modal: d.getAttribute('aria-modal'), title: t && t.textContent.trim(), focusIn: d.contains(document.activeElement),
                  close: c && c.getAttribute('aria-label'), newest: d.querySelector('h3') && d.querySelector('h3').textContent}; }""")
        check('changelog_dialog_semantics', d['role'] == 'dialog' and d['modal'] == 'true' and d['title'] == 'Changelog' and d['focusIn'], d)
        check('changelog_close_named', d['close'] == 'Close the changelog', d)
        # the newest entry is the current version (read from reportModel.ts; it was fixed at 3.14.5 until 3.14.6)
        cur = re.search(r"ICOMA_VERSION = '([^']+)'", open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'services', 'export', 'reportModel.ts'), encoding='utf-8').read()).group(1)
        check('changelog_newest_first', (d['newest'] or '').startswith(f'v{cur} '), d['newest'])
        pg.screenshot(path=f'{OUT}/changelog_dialog_1440.png')
        inside = []
        for _ in range(4):
            pg.keyboard.press('Tab')
            inside.append(pg.evaluate("() => document.querySelector('[data-testid=changelog-dialog]').contains(document.activeElement)"))
        pg.keyboard.press('Shift+Tab')
        pg.keyboard.press('Shift+Tab')
        pg.keyboard.press('Shift+Tab')
        inside.append(pg.evaluate("() => document.querySelector('[data-testid=changelog-dialog]').contains(document.activeElement)"))
        check('changelog_tab_kept_inside', all(inside), inside)
        # the body scrolls with the keyboard
        pg.locator('[data-testid=changelog-body]').focus()
        pg.keyboard.press('PageDown')
        pg.wait_for_timeout(300)
        check('changelog_body_scrolls', pg.evaluate("() => document.querySelector('[data-testid=changelog-body]').scrollTop") > 100)
        # the page's keys are inert while it is open (→ would select the first match)
        pg.keyboard.press('ArrowRight')
        pg.wait_for_timeout(300)
        check('page_keys_inert', [n for n in pg.evaluate(NODES) if n['pressed'] == 'true'] == [])
        v = axe(pg, '[data-testid=changelog-dialog]')
        check('axe_changelog_1440', v == [], v)
        pg.keyboard.press('Escape')
        pg.wait_for_timeout(300)
        gone = pg.locator('[data-testid=changelog-dialog]').count() == 0
        back = pg.evaluate("() => document.activeElement && document.activeElement.getAttribute('data-testid')")
        check('changelog_esc_closes_focus_back', gone and back == 'changelog-open', back)
        opener.click()
        pg.wait_for_selector('[data-testid=changelog-dialog]')
        pg.mouse.click(8, 450)
        pg.wait_for_timeout(300)
        check('changelog_click_outside_closes', pg.locator('[data-testid=changelog-dialog]').count() == 0)
        opener.click()
        pg.wait_for_selector('[data-testid=changelog-dialog]')
        pg.locator('[data-testid=changelog-close]').click()
        pg.wait_for_timeout(300)
        check('changelog_close_button', pg.locator('[data-testid=changelog-dialog]').count() == 0)
        # from the command palette
        pg.locator('body').click(position={'x': 3, 'y': 3})
        pg.keyboard.press('Control+k')
        pg.wait_for_timeout(300)
        pg.keyboard.type('Changelog')
        pg.wait_for_timeout(300)
        pg.keyboard.press('Enter')
        pg.wait_for_timeout(400)
        check('changelog_from_palette', pg.locator('[data-testid=changelog-dialog][role=dialog]').count() == 1
              and pg.evaluate("() => document.querySelector('[data-testid=changelog-dialog]').contains(document.activeElement)"))
        pg.keyboard.press('Escape')
        ctx.close()

        # ---- C. the phone ---------------------------------------------------------------------
        ctx, pg = page(b, viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True, device_scale_factor=2)
        collate(pg)
        charts(pg)
        pg.locator(NET).screenshot(path=f'{OUT}/net_390.png')
        hint_hidden = not pg.locator('[data-testid=network-kbd-hint]').is_visible()
        desc = pg.evaluate("""() => { const s = document.querySelector('[data-testid=network-graph] svg[data-kept-positions]');
          const el = document.getElementById(s.getAttribute('aria-describedby')); return el && el.textContent; }""")
        check('phone_hint_hidden_description_kept', hint_hidden and desc and 'Tab enters the graph' in desc, desc)
        check('phone_no_hscroll', no_hscroll(pg))
        v = axe(pg)
        check('axe_charts_390', v == [], v)
        pg.locator('[data-testid=changelog-open]').scroll_into_view_if_needed()
        pg.locator('[data-testid=changelog-open]').click()
        pg.wait_for_selector('[data-testid=changelog-dialog]')
        pg.wait_for_timeout(300)
        bb = pg.locator('[data-testid=changelog-dialog]').bounding_box()
        check('phone_changelog_in_window', bb['x'] >= 0 and bb['x'] + bb['width'] <= 390 and bb['y'] >= 0 and bb['y'] + bb['height'] <= 844, bb)
        pg.screenshot(path=f'{OUT}/changelog_dialog_390.png')
        v = axe(pg, '[data-testid=changelog-dialog]')
        check('axe_changelog_390', v == [], v)
        check('phone_no_hscroll_dialog', no_hscroll(pg))
        ctx.close()

        # ---- D. the seven interface languages -------------------------------------------------
        langs = {}
        for lang, exp in LANGS.items():
            ctx, pg = page(b, lang)
            collate(pg)
            charts(pg)
            hint = pg.locator('[data-testid=network-kbd-hint]').inner_text()
            grp = pg.locator(SVG).get_attribute('aria-label') or ''
            nodes = pg.evaluate(NODES)
            # the last control before the figure: the Fit button, whatever its name
            pg.locator(f'{NET} button').last.focus()
            pg.keyboard.press('Tab')
            pg.wait_for_timeout(450)
            t = tip(pg) or ''
            a = pg.evaluate(ACTIVE)
            pg.keyboard.press('Tab')
            pg.locator('[data-testid=help-clusterView]').click()
            pg.wait_for_selector('[data-testid=help-dialog]')
            dlg = pg.locator('[data-testid=help-dialog]').inner_text()
            pg.keyboard.press('Escape')
            pg.wait_for_timeout(200)
            pg.locator('[data-testid=changelog-open]').click()
            pg.wait_for_selector('[data-testid=changelog-dialog]')
            close = pg.locator('[data-testid=changelog-close]').get_attribute('aria-label')
            title = pg.locator('#changelog-title').inner_text().strip()
            pg.keyboard.press('Escape')
            ok = (exp['keys'] in hint and grp.startswith(exp['group']) and a['inGraph'] and exp['enter'] in t
                  and all(exp['node_frag'] in (n['name'] or '') for n in nodes)
                  and (exp['witness'] is None or all((n['name'] or '').startswith(exp['witness']) or 'β' in (n['name'] or '')[:20] for n in nodes))
                  and exp['help_label'] in dlg and exp['help_frag'] in dlg and close == exp['close'] and title and (exp['title'] is None or title == exp['title']))
            langs[lang] = ok if ok else {'hint': hint, 'group': grp, 'tip': t, 'active': a, 'node': nodes[0]['name'] if nodes else None,
                                         'dlg': dlg[-400:], 'close': close, 'title': title}
            ctx.close()
        check('seven_languages', all(v is True for v in langs.values()), langs)

        b.close()

    fails = [k for k, v in R.items() if not (v if isinstance(v, bool) else v['ok'])]
    print(json.dumps({'R': R, 'FAILS': fails, 'errors': ERRS}, ensure_ascii=False, indent=1))


main()
