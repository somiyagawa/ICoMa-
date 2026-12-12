"""Round 19 test: failures that the reader is told about (3.13.2).

A collation that fails is reported above the texts (role="alert", in the interface language),
with what to do for its kind (memory, a part of the program that did not load, a download) and
the engine's message under Details, instead of the browser's alert box; "Try again" and "Reload
the page" work, the texts come back after the reload, the notice can be closed and is seen when
the input is folded. Verdicts that the browser cannot store, and a quick export that fails, are
said in a notice too (once for the verdicts)."""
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
    "evangelista dicit quod in principio erat verbum et verbum erat apud deum,",
    "et addit: omnia per ipsum facta sunt et sine ipso factum est nihil.",
    "De vita: in ipso vita erat et vita erat lux hominum.",
])
LEV = {'windowSize': 4, 'threshold': 60, 'algorithm': 'levenshtein', 'scriptMode': 'auto'}


def init(collapse=False, lang='en'):
    return ("if(!sessionStorage.getItem('i')){sessionStorage.setItem('i','1');localStorage.clear();"
            "localStorage.setItem('icoma-onboarding-dismissed','true');localStorage.setItem('icoma-ai-setup-done','skip');"
            f"localStorage.setItem('icoma-auto-collapse','{'true' if collapse else 'false'}');localStorage.setItem('icoma-lang','{lang}');"
            f"localStorage.setItem('icoma-config', JSON.stringify({json.dumps(LEV)}));}}")


# The collation worker, made to fail on demand: `window.__failWorker` = 'memory' (the worker throws
# the error V8 gives when an array cannot be allocated) or 'missing' (its script does not load).
FAIL_WORKER = r"""(() => { const W = window.Worker;
  window.Worker = class extends W { constructor(url, opts) {
    const mode = window.__failWorker;
    if (mode === 'memory') super(URL.createObjectURL(new Blob(["throw new RangeError('Array buffer allocation failed')"], {type: 'text/javascript'})), opts);
    else if (mode === 'missing') super('/__no_such_worker__.js?' + Math.random(), opts);
    else super(url, opts);
  } }; })();"""
# The review store, full: every write of `icoma-reviews` fails as a full storage does.
FULL_REVIEWS = r"""(() => { const set = Storage.prototype.setItem;
  Storage.prototype.setItem = function (k, v) { if (k === 'icoma-reviews') throw new DOMException('Quota exceeded', 'QuotaExceededError'); return set.call(this, k, v); }; })();"""
AXE_RUN = ("async (sel) => (await axe.run(sel ? document.querySelector(sel) : document, {runOnly: {type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']}}))"
           ".violations.map(x => x.id + ' ' + x.nodes.length + ' ' + (x.nodes[0].target || []).join(' ').slice(0, 90))")
INSIDE = r"""(sel) => { const vw = document.documentElement.clientWidth, p = document.querySelector(sel), bad = [];
  if (!p) return {bad: ['none'], hscroll: 0}; const P = p.getBoundingClientRect();
  for (const el of p.querySelectorAll('*')) { const r = el.getBoundingClientRect(); if (!r.width) continue;
    if (r.left < Math.max(0, P.left) - 1 || r.right > Math.min(vw, P.right) + 1) bad.push(el.tagName + ' ' + Math.round(r.left) + '–' + Math.round(r.right)); }
  const sw = document.documentElement.scrollWidth; return {bad: bad.slice(0, 6), hscroll: sw > vw + 1 ? sw - vw : 0}; }"""
FAILED = {'en': 'Collation failed', 'ja': '照合に失敗しました', 'zh': '校勘失败', 'ko': '대조에 실패했습니다', 'de': 'Kollation fehlgeschlagen', 'la': 'Collatio defecit', 'it': 'Collazione non riuscita'}
RETRY = {'en': 'Try again', 'ja': 'もう一度', 'zh': '重试', 'ko': '다시 시도', 'de': 'Erneut versuchen', 'la': 'Iterum tenta', 'it': 'Riprova'}
MEMORY = {'en': 'ran out of memory', 'ja': 'メモリが足りませんでした', 'zh': '内存不足', 'ko': '메모리가 부족', 'de': 'Speicher ausgegangen', 'la': 'memoria', 'it': 'esaurito la memoria'}


def check(name, cond, info=None):
    R[name] = bool(cond) if info is None else {'ok': bool(cond), 'info': info}


def page(b, errs, dialogs, extra='', collapse=False, lang='en', **kw):
    ctx = b.new_context(viewport=kw.pop('viewport', {'width': 1440, 'height': 900}), **kw)
    ctx.add_init_script(init(collapse, lang) + extra)
    pg = ctx.new_page()
    pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)[:300]))
    pg.on('console', lambda m: errs.append(m.text[:200]) if m.type == 'error' and 'favicon' not in m.text and '404' not in m.text
          and 'Collation failed' not in m.text and 'Export failed' not in m.text and 'Array buffer allocation' not in m.text
          and '__no_such_worker__' not in m.text and 'MIME type' not in m.text else None)
    pg.on('dialog', lambda d: (dialogs.append(d.message[:120]), d.dismiss()))
    pg.goto(URL, wait_until='networkidle')
    return ctx, pg


def fill(pg):
    tas = pg.locator('textarea')
    tas.nth(0).fill(ALPHA)
    tas.nth(1).fill(BETA)
    pg.locator('body').click(position={'x': 5, 'y': 400})


def run(pg):
    pg.keyboard.press('Control+Enter')


def notice(pg, timeout=30000):
    pg.wait_for_selector('[data-testid=run-error]', timeout=timeout)
    pg.wait_for_timeout(400)
    el = pg.locator('[data-testid=run-error]')
    return {'kind': el.get_attribute('data-kind'), 'role': el.get_attribute('role'), 'text': el.inner_text(),
            'detail': el.locator('code').text_content() if el.locator('code').count() else ''}


with sync_playwright() as p:
    b = launch(p)
    errs, dialogs = [], []

    # ── 1. out of memory: the notice, its advice and details; Try again; no alert box ──
    ctx, pg = page(b, errs, dialogs, FAIL_WORKER)
    fill(pg)
    pg.evaluate("() => { window.__failWorker = 'memory'; }")
    run(pg)
    n = notice(pg)
    check('memory_notice', n['role'] == 'alert' and n['kind'] == 'memory' and 'Collation failed' in n['text'] and 'ran out of memory' in n['text']
          and 'Very long texts, quick look' in n['text'], n)
    check('memory_details', 'Array buffer allocation failed' in n['detail'] and pg.locator('[data-testid=run-error] details').get_attribute('open') is None, n['detail'])
    check('memory_no_reload_button', pg.locator('[data-testid=run-error-reload]').count() == 0)
    check('texts_kept', pg.locator('textarea').nth(0).input_value() == ALPHA and pg.locator('[data-testid=results]').count() == 0)
    pg.screenshot(path=f'{OUT}/memory-1440.png')
    pg.add_script_tag(content=AXE)
    v = pg.evaluate(AXE_RUN, '[data-testid=run-error]')
    check('axe_notice', v == [], v)
    pg.evaluate("() => { window.__failWorker = null; }")
    pg.locator('[data-testid=run-error-retry]').click()
    pg.wait_for_selector('[data-testid=results]', timeout=60000)
    pg.wait_for_timeout(500)
    check('retry_collates_and_clears', pg.locator('[data-testid=run-error]').count() == 0 and pg.locator('[data-match-index]').count() > 0)

    # ── 2. a part of the program that did not load: Reload, and the texts come back ──
    pg.evaluate("() => { window.__failWorker = 'missing'; }")
    run(pg)
    n = notice(pg)
    check('load_notice', n['kind'] == 'load' and 'could not be loaded' in n['text'] and pg.locator('[data-testid=run-error-reload]').count() == 1, n)
    check('old_results_stay', pg.locator('[data-testid=results]').count() == 1)
    pg.wait_for_timeout(1500)  # the draft is written 1.2 s after the last change
    pg.locator('[data-testid=run-error-reload]').click()
    pg.wait_for_load_state('networkidle')
    pg.wait_for_timeout(800)
    vals = [pg.locator('textarea').nth(k).input_value() for k in (0, 1)] if pg.locator('textarea').count() >= 2 else []
    check('reload_brings_texts_back', vals == [ALPHA, BETA] and pg.locator('[data-testid=run-error]').count() == 0, [len(x) for x in vals])

    # ── 3. closing the notice ──
    pg.evaluate("() => { window.__failWorker = 'memory'; }")
    pg.locator('body').click(position={'x': 5, 'y': 400})
    run(pg)
    notice(pg)
    check('close_named', pg.locator('[data-testid=run-error-close]').get_attribute('aria-label') == 'Close')
    pg.locator('[data-testid=run-error-close]').click()
    pg.wait_for_timeout(200)
    check('close_removes', pg.locator('[data-testid=run-error]').count() == 0)
    ctx.close()

    # ── 4. the input folded after a run: the notice is above the results and in view ──
    ctx, pg = page(b, errs, dialogs, FAIL_WORKER, collapse=True)
    fill(pg)
    run(pg)
    pg.wait_for_selector('[data-testid=rerun]', timeout=60000)
    pg.wait_for_timeout(1500)
    pg.evaluate("() => { window.__failWorker = 'memory'; window.scrollTo(0, 600); }")
    pg.locator('[data-testid=rerun]').click()
    notice(pg)
    pg.wait_for_timeout(800)
    box = pg.evaluate("() => { const r = document.querySelector('[data-testid=run-error]').getBoundingClientRect(); return {top: Math.round(r.top), bottom: Math.round(r.bottom), vh: innerHeight}; }")
    check('folded_notice_in_view', box['top'] >= 0 and box['bottom'] <= box['vh'] and pg.locator('[data-testid=results]').count() == 1, box)
    ctx.close()

    # ── 5. the six other interface languages; the phone ──
    for lang in ['ja', 'zh', 'ko', 'de', 'la', 'it']:
        ctx, pg = page(b, errs, dialogs, FAIL_WORKER, lang=lang)
        fill(pg)
        pg.evaluate("() => { window.__failWorker = 'memory'; }")
        run(pg)
        n = notice(pg)
        s = pg.evaluate(INSIDE, '[data-testid=run-error]')
        check(f'lang_{lang}', FAILED[lang] in n['text'] and RETRY[lang] in n['text'] and MEMORY[lang] in n['text'] and 'Try again' not in n['text'] and not s['bad'],
              {'text': n['text'][:200], 'inside': s})
        if lang == 'ja':
            pg.screenshot(path=f'{OUT}/memory-ja-1440.png')
        ctx.close()
    ctx, pg = page(b, errs, dialogs, FAIL_WORKER, viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True)
    fill(pg)
    pg.evaluate("() => { window.__failWorker = 'missing'; }")
    pg.locator('button', has_text='Run Collation Engine').first.click() if pg.locator('button', has_text='Run Collation Engine').count() else run(pg)
    notice(pg)
    s = pg.evaluate(INSIDE, '[data-testid=run-error]')
    check('phone_notice_inside', s['bad'] == [] and s['hscroll'] == 0, s)
    pg.locator('[data-testid=run-error]').scroll_into_view_if_needed()
    pg.screenshot(path=f'{OUT}/load-390.png')
    pg.add_script_tag(content=AXE)
    v = pg.evaluate(AXE_RUN, '[data-testid=run-error]')
    check('axe_phone', v == [], v)
    ctx.close()

    # ── 6. verdicts that cannot be stored: said once, with the way to the export ──
    ctx, pg = page(b, errs, dialogs, FULL_REVIEWS)
    fill(pg)
    run(pg)
    pg.wait_for_selector('[data-testid=results]', timeout=60000)
    pg.wait_for_timeout(1000)
    pg.locator('[data-match-index="0"]').first.click()
    pg.wait_for_timeout(300)
    pg.keyboard.press('y')
    pg.wait_for_timeout(1200)
    toasts = pg.locator('[data-testid=toasts]').inner_text()
    check('review_store_said', 'cannot be kept in this browser' in toasts, toasts[:200])
    pg.keyboard.press('ArrowRight')
    pg.wait_for_timeout(200)
    pg.keyboard.press('n')
    pg.wait_for_timeout(1200)
    k = pg.locator('[data-testid=toasts] > div').filter(has_text='cannot be kept in this browser').count()
    prog = pg.locator('[data-testid=review-progress]').inner_text() if pg.locator('[data-testid=review-progress]').count() else ''
    check('review_store_said_once', k == 1 and prog.startswith('2 /'), {'toasts': k, 'progress': prog})
    pg.locator('[data-testid=toasts] > div').filter(has_text='cannot be kept in this browser').locator('button', has_text='Export').click()
    pg.wait_for_timeout(500)
    check('review_store_to_export', pg.locator('[data-testid=export-center]').count() == 1)
    pg.keyboard.press('Escape')
    ctx.close()

    # ── 7. a quick export that fails: a notice instead of the alert box ──
    ctx, pg = page(b, errs, dialogs, "(() => { URL.createObjectURL = () => { throw new Error('Downloads are blocked'); }; })();")
    fill(pg)
    run(pg)
    pg.wait_for_selector('[data-testid=results]', timeout=60000)
    pg.wait_for_timeout(800)
    pg.locator('[data-tab=findings]').click()
    pg.wait_for_timeout(600)
    pg.evaluate("() => { const s = [...document.querySelectorAll('span')].find(x => x.textContent.trim() === 'Export' && x.nextElementSibling && x.nextElementSibling.tagName === 'BUTTON'); s.nextElementSibling.click(); }")
    pg.wait_for_timeout(1500)
    toasts = pg.locator('[data-testid=toasts]').inner_text()
    check('export_failure_notice', 'Export failed: Downloads are blocked' in toasts, toasts[:200])
    ctx.close()

    check('no_alert_boxes', dialogs == [], dialogs)
    R['errors'] = errs
    b.close()

FAILS = [k for k, v in R.items() if k != 'errors' and not (v is True or (isinstance(v, dict) and v.get('ok')))]
print(json.dumps({'R': R, 'FAILS': FAILS, 'errors': R.get('errors', [])}, ensure_ascii=False, indent=1))
