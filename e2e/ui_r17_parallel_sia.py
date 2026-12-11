"""Round 17 test: SIA shared among helper workers. A long comparison with several cores is
divided among helpers (the worker that runs it plus helpers that take searches); the result —
summary and exported passages — is the same as in one worker; the progress bar and the summary
say how many helpers worked; a short comparison stays in one worker; with two cores there are no
helpers; a run can be cancelled while helpers work, and the next run is complete; no errors."""
import csv
import io
import os
import re
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from playwright.sync_api import sync_playwright  # noqa: E402

from icoma_helpers import launch, pick_example  # noqa: E402

OUT = sys.argv[1]
URL = sys.argv[2] if len(sys.argv) > 2 else 'http://127.0.0.1:3000/'
os.makedirs(OUT, exist_ok=True)
R = {}

BASE = ("localStorage.setItem('icoma-onboarding-dismissed','true');localStorage.setItem('icoma-ai-setup-done','skip');"
        "localStorage.setItem('icoma-auto-collapse','false');")


def init(cores):
    """A fresh store, `cores` processor cores reported, and a count of the workers the page starts."""
    return ("if(!sessionStorage.getItem('i')){sessionStorage.setItem('i','1');localStorage.clear();" + BASE + "}"
            f"Object.defineProperty(navigator,'hardwareConcurrency',{{get:()=>{cores}}});"
            "window.__workers=0;const W0=window.Worker;window.Worker=class extends W0{constructor(...a){super(...a);window.__workers++;}};")


def check(name, cond, info=None):
    R[name] = bool(cond) if info is None else {'ok': bool(cond), 'info': info}


def page(b, cores, errs):
    ctx = b.new_context(viewport={'width': 1440, 'height': 900}, accept_downloads=True)
    ctx.add_init_script(init(cores))
    pg = ctx.new_page()
    pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)[:300]))
    pg.on('console', lambda m: errs.append(m.text[:200]) if m.type == 'error' and 'favicon' not in m.text else None)
    pg.goto(URL, wait_until='networkidle')
    return pg


def pick_long(pg, ex_id):
    if pg.locator('[data-testid=examples-menu]').count() == 0:
        pg.locator('[data-testid=edit-texts]').click()
    pg.locator('[data-testid=examples-menu]').click()
    pg.locator(f'[data-long={ex_id}]').click()
    pg.wait_for_selector('[data-testid=example-source]', timeout=60000)
    pg.wait_for_function("() => document.querySelector('[data-testid=examples-menu]').getAttribute('aria-busy') === 'false'", timeout=60000)


def run(pg):
    """Collate; while it runs, note what the progress bar says about workers. Returns seconds."""
    pg.evaluate("""() => {
      window.__workers = 0; window.__seen = [];
      const s = document.querySelector('[data-testid=sia-summary]'); window.__prev = s ? s.innerText : null;
      const tick = () => { const w = document.querySelector('[data-testid=progress-workers]'); if (w) window.__seen.push(w.innerText);
        const t = document.querySelector('[data-testid=sia-summary]'); if (!t || t.innerText === window.__prev) setTimeout(tick, 50); };
      tick(); }""")
    t0 = time.time()
    pg.locator('body').click(position={'x': 5, 'y': 400})
    pg.keyboard.press('Control+Enter')
    pg.wait_for_function("() => { const s = document.querySelector('[data-testid=sia-summary]'); return !!s && s.innerText !== window.__prev; }", timeout=240000)
    secs = time.time() - t0
    pg.wait_for_timeout(800)
    return secs


def summary(pg):
    """The summary without its time and without the note on workers (the rest must not differ)."""
    s = pg.locator('[data-testid=sia-summary]').inner_text()
    s = re.sub(r'; [\d.]+ s\)', ')', s)
    s = re.sub(r'Shared among \d+ parallel workers \(the same result as in one\)\.\s*', '', s)
    return s


def export_rows(pg, fmt='csv-passages'):
    pg.locator('[data-testid=export-button]').click()
    pg.wait_for_selector('[data-testid=export-center]')
    with pg.expect_download(timeout=180000) as dl:
        pg.locator(f'[data-export={fmt}]').click()
    path = os.path.join(OUT, f'{time.time():.3f}-' + dl.value.suggested_filename)
    dl.value.save_as(path)
    pg.wait_for_timeout(700)
    pg.keyboard.press('Escape')
    pg.wait_for_selector('[data-testid=export-center]', state='detached', timeout=8000)
    return list(csv.reader(io.StringIO(open(path, encoding='utf-8-sig').read())))


with sync_playwright() as p:
    b = launch(p)
    results = {}

    # ── 1. the Bohairic Gospels: one worker (two cores) and with helpers (four and sixteen cores) ──
    for cores in (2, 4, 16):
        errs = []
        pg = page(b, cores, errs)
        pick_long(pg, 'coptic_gospels')
        secs = run(pg)
        info = {
            'secs': round(secs, 1),
            'workers': pg.evaluate('() => window.__workers'),
            'seen': sorted(set(pg.evaluate('() => window.__seen'))),
            'note': pg.locator('[data-testid=sia-workers]').inner_text().strip() if pg.locator('[data-testid=sia-workers]').count() else None,
            'summary': summary(pg),
            'rows': export_rows(pg),
            'errs': errs,
        }
        results[cores] = info
        if cores == 4:
            pg.screenshot(path=f'{OUT}/gospels_helpers.png')
        pg.context.close()
    one, four, many = results[2], results[4], results[16]
    check('two_cores_one_worker', one['workers'] == 1 and one['note'] is None and one['seen'] == [], {k: one[k] for k in ('workers', 'note', 'seen')})
    check('four_cores_three_helpers', four['workers'] == 4 and four['note'] == 'Shared among 3 parallel workers (the same result as in one).' and '3 parallel workers' in ' '.join(four['seen']), {k: four[k] for k in ('workers', 'note', 'seen')})
    check('sixteen_cores_six_helpers', many['workers'] == 7 and many['note'] is not None and '6 parallel workers' in many['note'], {k: many[k] for k in ('workers', 'note')})
    check('same_summary', one['summary'] == four['summary'] == many['summary'] and 'E ≤ 0.01: 458' in one['summary'], [one['summary'][:240], four['summary'][:240]])
    check('same_passages', len(one['rows']) > 400 and one['rows'] == four['rows'] == many['rows'], [len(one['rows']), len(four['rows']), len(many['rows'])])
    check('no_errors_gospels', not (one['errs'] or four['errs'] or many['errs']), one['errs'] + four['errs'] + many['errs'])

    # ── 2. a short example stays in one worker, even with many cores ──
    errs = []
    pg = page(b, 16, errs)
    pick_example(pg, 'Coptic')
    run(pg)
    w = pg.evaluate('() => window.__workers')
    check('short_one_worker', w == 1 and pg.locator('[data-testid=sia-workers]').count() == 0, w)

    # ── 3. cancelling while helpers work, then a complete run; the Greek Gospels the same as in one worker ──
    pick_long(pg, 'greek_gospels')
    pg.locator('body').click(position={'x': 5, 'y': 400})
    pg.keyboard.press('Control+Enter')
    pg.wait_for_selector('[data-testid=progress-workers]', timeout=60000)
    pg.wait_for_timeout(1500)
    pg.locator('[data-testid=run-cancel]').click()
    pg.wait_for_selector('[data-testid=run-cancel]', state='detached', timeout=10000)
    check('cancel_stops', pg.locator('[data-testid=progress-workers]').count() == 0)
    run(pg)
    greek_helpers = summary(pg)
    greek_workers = pg.evaluate('() => window.__workers')
    check('after_cancel_complete', greek_workers == 7 and 'E ≤ 0.01: 5' in greek_helpers, [greek_workers, greek_helpers[:160]])
    check('no_errors_cancel', not errs, errs)
    pg.context.close()
    errs = []
    pg = page(b, 2, errs)
    pick_long(pg, 'greek_gospels')
    run(pg)
    check('greek_same_in_one_worker', summary(pg) == greek_helpers, [summary(pg)[:200], greek_helpers[:200]])
    pg.context.close()

    R['_times'] = {c: results[c]['secs'] for c in results}
    b.close()

ok = all((v if isinstance(v, bool) else v['ok']) for k, v in R.items() if not k.startswith('_'))
for k, v in R.items():
    print(k, v if isinstance(v, bool) or k.startswith('_') else (v['ok'], str(v['info'])[:300]))
print('ALL OK' if ok else 'FAILURES', sum(1 for k, v in R.items() if not k.startswith('_') and (v if isinstance(v, bool) else v['ok'])), '/', sum(1 for k in R if not k.startswith('_')))
