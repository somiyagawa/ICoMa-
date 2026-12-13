"""Round 20 test: help for SIA's own figures and for the parallel reader, and the help dialog.

The "?" beside the significance level and the learned correspondences opened the topic on
alignments (3.13.2 and before), and the reader had no help. This test checks the new topics
(significance, learned, reader) where they are opened, the topics that were there before, the
names of the "?" buttons, the dialog (role, name, focus, Esc, Tab kept inside, the close
button, a click outside), axe-core with the dialog open, the six other interface languages,
and the phone layout."""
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

ALPHA = "\n".join([
    "1:1 In principio erat verbum et verbum erat apud deum et deus erat verbum",
    "1:2 hoc erat in principio apud deum",
    "1:3 omnia per ipsum facta sunt et sine ipso factum est nihil quod factum est",
    "1:4 in ipso vita erat et vita erat lux hominum",
    "1:5 et lux in tenebris lucet et tenebrae eam non comprehenderunt",
])
BETA = "\n".join([
    "Commentarius in Iohannem.",
    "Evangelista dicit quod in principio erat verbum et verbum erat apud deum,",
    "et addit: omnia per ipsum facta sunt et sine ipso factum est nihil.",
    "De vita: in ipso vita erat et vita erat lux hominum.",
    "Verbum igitur lux est, et lux in tenebris lucet.",
])
AXE_RUN = ("async () => (await axe.run(document, {runOnly: {type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']}}))"
           ".violations.map(x => x.id + ' ' + x.nodes.length + ' ' + (x.nodes[0].target || []).join(' ').slice(0, 90))")
INSIDE = r"""(sel) => { const vw = document.documentElement.clientWidth, vh = window.innerHeight, p = document.querySelector(sel), bad = [];
  if (!p) return {bad: ['none'], hscroll: 0}; const P = p.getBoundingClientRect();
  if (P.left < -1 || P.right > vw + 1 || P.top < -1 || P.bottom > vh + 1) bad.push('dialog ' + Math.round(P.left) + '–' + Math.round(P.right) + ' × ' + Math.round(P.top) + '–' + Math.round(P.bottom));
  for (const el of p.querySelectorAll('*')) { const r = el.getBoundingClientRect(); if (!r.width) continue;
    if (r.left < P.left - 1 || r.right > P.right + 1) bad.push(el.tagName + ' ' + Math.round(r.left) + '–' + Math.round(r.right)); }
  const sw = document.documentElement.scrollWidth; return {bad: bad.slice(0, 6), hscroll: sw > vw + 1 ? sw - vw : 0}; }"""
DIALOG = r"""() => { const d = document.querySelector('[data-testid=help-dialog]'); if (!d) return null;
  const h = document.getElementById(d.getAttribute('aria-labelledby') || '');
  const a = document.activeElement;
  return {role: d.getAttribute('role'), modal: d.getAttribute('aria-modal'), topic: d.dataset.topic, name: h ? h.textContent.trim() : '',
          text: d.innerText, focusInside: d.contains(a), close: (d.querySelector('[data-testid=help-close]') || {}).ariaLabel || ''}; }"""

# what each language calls the new topics, the close button and the reader's find box in the reader topic
TITLES = {
    'en': ('Significance level (E-value)', 'Parallel text reader', 'Close the help', 'Concordance'),
    'ja': ('有意水準（E 値）', '対照テクスト・リーダー', 'ヘルプを閉じる', '用例一覧'),
    'zh': ('显著性水平（E 值）', '平行文本阅读器', '关闭帮助', '语词索引'),
    'ko': ('유의 수준(E 값)', '대조 텍스트 리더', '도움말 닫기', '용례 색인'),
    'de': ('Signifikanzniveau (E-Wert)', 'Paralleler Textleser', 'Hilfe schließen', 'Konkordanz'),
    'la': ('Gradus significantiae (valor E)', 'Lector textuum parallelorum', 'Auxilium claude', 'Index verborum'),
    'it': ('Livello di significatività (valore E)', 'Lettore di testi paralleli', 'Chiudi l’aiuto', 'Concordanza'),
}
HELP_OF = {'en': 'Help: ', 'ja': 'ヘルプ：', 'zh': '帮助：', 'ko': '도움말: ', 'de': 'Hilfe: ', 'la': 'Auxilium: ', 'it': 'Aiuto: '}


def check(name, cond, info=None):
    R[name] = bool(cond) if info is None else {'ok': bool(cond), 'info': info}


def init(lang='en'):
    return ("if(!sessionStorage.getItem('i')){sessionStorage.setItem('i','1');localStorage.clear();"
            "localStorage.setItem('icoma-onboarding-dismissed','true');localStorage.setItem('icoma-ai-setup-done','skip');"
            f"localStorage.setItem('icoma-auto-collapse','false');localStorage.setItem('icoma-lang','{lang}');}}")


def page(b, errs, lang='en', **kw):
    ctx = b.new_context(viewport=kw.pop('viewport', {'width': 1440, 'height': 900}), **kw)
    ctx.add_init_script(init(lang))
    pg = ctx.new_page()
    pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)[:300]))
    pg.on('console', lambda m: errs.append(m.text[:200]) if m.type == 'error' and 'favicon' not in m.text and '404' not in m.text else None)
    pg.goto(URL, wait_until='networkidle')
    return ctx, pg


def collate(pg, a=ALPHA, b=BETA):
    tas = pg.locator('textarea')
    tas.nth(0).fill(a)
    tas.nth(1).fill(b)
    pg.locator('body').click(position={'x': 5, 'y': 400})
    pg.keyboard.press('Control+Enter')
    pg.wait_for_selector('[data-testid=results]', timeout=120000)
    pg.wait_for_timeout(1200)


def open_help(pg, testid, nth=0):
    btn = pg.locator(f'[data-testid={testid}]').nth(nth)
    btn.scroll_into_view_if_needed()
    btn.click()
    pg.wait_for_selector('[data-testid=help-dialog]', timeout=5000)
    pg.wait_for_timeout(150)
    return pg.evaluate(DIALOG)


def closed(pg):
    return pg.locator('[data-testid=help-dialog]').count() == 0


def main():
    errs = []
    with sync_playwright() as p:
        b = launch(p)

        # ── 1. SIA's figures and the reader (English, the default preset: SIA, E ≤ 0.01) ──
        ctx, pg = page(b, errs)
        collate(pg)
        check('sia_result', pg.locator('[data-testid=sia-summary]').count() == 1)

        # the significance tile opens its own topic, not the one on alignments
        d = open_help(pg, 'help-significance')
        check('significance_topic', d and d['topic'] == 'significance' and d['name'] == 'Significance level (E-value)'
              and 'random order' in d['text'] and 'E ≤ 0.01' in d['text'] and '10⁻⁶' in d['text'] and 'second pass' in d['text']
              and 'counts as 10 alignments' not in d['text'], d and {k: d[k] for k in ('topic', 'name')})
        check('dialog_semantics', d and d['role'] == 'dialog' and d['modal'] == 'true' and d['focusInside'], d and {k: d[k] for k in ('role', 'modal', 'focusInside')})
        check('close_named', d and d['close'] == 'Close the help', d and d['close'])
        pg.screenshot(path=f'{OUT}/significance_1440.png')
        pg.add_script_tag(content=AXE)
        v = pg.evaluate(f"({AXE_RUN})()")
        check('axe_dialog_open', v == [], v)

        # Tab stays inside; Esc closes and gives the focus back to the "?" that opened it
        inside = []
        for _ in range(4):
            pg.keyboard.press('Tab')
            inside.append(pg.evaluate("() => !!document.activeElement.closest('[data-testid=help-dialog]')"))
        pg.keyboard.press('Shift+Tab')
        inside.append(pg.evaluate("() => !!document.activeElement.closest('[data-testid=help-dialog]')"))
        check('tab_kept_inside', all(inside), inside)
        pg.keyboard.press('Escape')
        pg.wait_for_timeout(150)
        back = pg.evaluate("() => document.activeElement && document.activeElement.dataset.testid")
        check('esc_closes_focus_back', closed(pg) and back == 'help-significance', back)

        # the button is named by its topic
        names = pg.locator('[data-testid^=help-]').evaluate_all("els => els.filter(e => e.tagName === 'BUTTON').map(e => e.getAttribute('aria-label'))")
        check('buttons_named_by_topic', 'Help: Significance level (E-value)' in names and 'Help: Parallel text reader' in names
              and 'Help: Mean Similarity' in names and names.count('Help') == 0 and len(set(names)) == len(names), names)

        # the reader's topic, from the "?" beside its title
        d = open_help(pg, 'help-reader')
        check('reader_topic', d and d['topic'] == 'reader' and d['name'] == 'Parallel text reader'
              and 'Concordance' in d['text'] and 'princip*' in d['text'] and 'in * erat' in d['text'] and '1:3' in d['text']
              and 'Sync scroll' in d['text'] and 'Focus matches' in d['text'] and 'Inspect diff' in d['text'] and 'Y U N' in d['text'],
              d and d['name'])
        pg.screenshot(path=f'{OUT}/reader_1440.png')
        # the help body can be scrolled with the keyboard (it takes the focus)
        check('body_focusable', pg.locator('[data-testid=help-body]').get_attribute('tabindex') == '0')
        pg.locator('[data-testid=help-close]').click()
        pg.wait_for_timeout(150)
        check('close_button_closes', closed(pg))

        # a click outside closes; keys of the page do nothing while the help is open
        open_help(pg, 'help-reader')
        pg.keyboard.press('e')
        pg.wait_for_timeout(200)
        check('page_keys_wait', pg.locator('[data-testid=export-center]').count() == 0)
        pg.mouse.click(10, 10)
        pg.wait_for_timeout(150)
        check('click_outside_closes', closed(pg))

        # Esc closes the help only: a selected parallel stays selected
        pg.locator('.pv-s3, .pv-s2, .pv-s1').first.click()
        pg.wait_for_timeout(200)
        sel = pg.locator('.pv-sel').count()
        open_help(pg, 'help-reader')
        pg.keyboard.press('Escape')
        pg.wait_for_timeout(200)
        check('esc_keeps_selection', sel > 0 and closed(pg) and pg.locator('.pv-sel').count() == sel, [sel, pg.locator('.pv-sel').count()])

        # the SIA level under Advanced settings has the same "?"
        tog = pg.locator('[data-testid=advanced-toggle]')
        if pg.locator('[data-testid=advanced-body]').count() == 0:
            tog.click()
        pg.wait_for_selector('[data-testid=sia-controls]')
        lvl = pg.locator('[data-testid=sia-controls] [data-testid=help-significance]')
        check('level_has_help', lvl.count() == 1)
        lvl.click()
        pg.wait_for_selector('[data-testid=help-dialog]')
        d = pg.evaluate(DIALOG)
        check('level_opens_significance', d and d['topic'] == 'significance')
        pg.keyboard.press('Escape')
        pg.wait_for_timeout(150)
        check('level_focus_back', pg.evaluate("() => !!document.activeElement.closest('[data-testid=sia-controls]')"))

        # topics that were there before still open as they did
        d = open_help(pg, 'help-meanSimilarity')
        check('old_topic_mean', d and d['name'] == 'Mean Similarity' and '>90%' in d['text'])
        pg.keyboard.press('Escape')
        d = open_help(pg, 'help-algorithm')
        check('old_topic_algorithms', d and d['name'] == 'Analysis Algorithms' and 'Levenshtein' in d['text'] and 'SIA' in d['text'])
        pg.keyboard.press('Escape')
        ctx.close()

        # ── 2. the learned correspondences (complete Coptic Psalter: Sahidic against Bohairic) ──
        ctx, pg = page(b, errs)
        pg.locator('[data-testid=examples-menu]').click()
        pg.locator('[data-long=coptic_psalter]').click()
        pg.wait_for_selector('[data-testid=example-source]', timeout=60000)
        pg.wait_for_function("() => document.querySelector('[data-testid=examples-menu]').getAttribute('aria-busy') === 'false'", timeout=60000)
        pg.locator('body').click(position={'x': 5, 'y': 400})
        pg.keyboard.press('Control+Enter')
        pg.wait_for_selector('[data-testid=results]', timeout=180000)
        pg.wait_for_timeout(1500)
        d = open_help(pg, 'help-learned')
        check('learned_topic', d and d['topic'] == 'learned' and d['name'] == 'Learned correspondences'
              and 'E ≤ 10⁻³' in d['text'] and 'ⲁⲩⲱ ~ ⲟⲩⲟϩ' in d['text'] and 'Learn correspondences' in d['text']
              and 'counts as 10 alignments' not in d['text'], d and d['name'])
        pg.screenshot(path=f'{OUT}/learned_1440.png')
        pg.keyboard.press('Escape')
        ctx.close()

        # ── 3. the six other interface languages ──
        for lang in ['ja', 'zh', 'ko', 'de', 'la', 'it']:
            ctx, pg = page(b, errs, lang=lang)
            collate(pg)
            sig, rdr, close, conc = TITLES[lang]
            d1 = open_help(pg, 'help-significance')
            pg.keyboard.press('Escape')
            pg.wait_for_timeout(100)
            d2 = open_help(pg, 'help-reader')
            name = pg.locator('[data-testid=help-reader]').get_attribute('aria-label')
            ok = (d1 and d1['name'] == sig and len(d1['text']) > 400 and 'E ≤ 0.01' in d1['text']
                  and d2 and d2['name'] == rdr and d2['close'] == close and conc in d2['text'] and 'princip*' in d2['text']
                  and name == HELP_OF[lang] + rdr)
            check(f'lang_{lang}', ok, [d1 and d1['name'], d2 and d2['name'], d2 and d2['close'], name])
            if lang in ('ja', 'de'):
                pg.screenshot(path=f'{OUT}/reader_{lang}.png')
            ctx.close()

        # ── 4. the phone (390 px) ──
        ctx, pg = page(b, errs, viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True, device_scale_factor=2)
        collate(pg)
        for t in ('help-reader', 'help-significance'):
            d = open_help(pg, t)
            s = pg.evaluate(INSIDE, '[data-testid=help-dialog]')
            check(f'phone_{t}', d and not s['bad'] and not s['hscroll'], s)
            pg.screenshot(path=f'{OUT}/{t}_390.png')
            pg.locator('[data-testid=help-close]').click()
            pg.wait_for_timeout(150)
        open_help(pg, 'help-reader')
        pg.add_script_tag(content=AXE)
        v = pg.evaluate(f"({AXE_RUN})()")
        check('axe_phone', v == [], v)
        ctx.close()
        b.close()

    fails = [k for k, v in R.items() if not (v if isinstance(v, bool) else v['ok'])]
    print(json.dumps({'checks': len(R), 'FAILS': fails, 'errors': errs[:10], 'R': {k: R[k] for k in fails}}, ensure_ascii=False, indent=1))


main()
