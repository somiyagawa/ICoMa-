"""Round 18 test: a History that stays light (3.13.1).

The history keeps the results of the newest sessions only, up to a budget of tokens; older
sessions keep their texts, names, settings and reviews and are collated again when loaded.
Sessions kept with Save, and sessions with a review, keep their results. The list reads what
it shows of each session and lets go of it when closed; it is a dialog in the interface
language, says when the browser's storage cannot be used, and survives a full storage."""
import json
import os
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from playwright.sync_api import sync_playwright  # noqa: E402

from icoma_helpers import axe_source, launch  # noqa: E402

OUT = sys.argv[1]
URL = sys.argv[2] if len(sys.argv) > 2 else 'http://127.0.0.1:3000/'
os.makedirs(OUT, exist_ok=True)
R = {}
AXE = axe_source()
BUDGET = 200_000
HEAVY = 46_500  # tokens of a comparison of two complete texts (the Coptic Psalter: 46,499)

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
INIT = ("if(!sessionStorage.getItem('i')){sessionStorage.setItem('i','1');localStorage.clear();"
        "localStorage.setItem('icoma-onboarding-dismissed','true');localStorage.setItem('icoma-ai-setup-done','skip');"
        "localStorage.setItem('icoma-auto-collapse','false');"
        f"localStorage.setItem('icoma-config', JSON.stringify({json.dumps(LEV)}));")
AXE_RUN = ("async (sel) => (await axe.run(sel ? document.querySelector(sel) : document, {runOnly: {type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']}}))"
           ".violations.map(x => x.id + ' ' + x.nodes.length + ' ' + (x.nodes[0].target || []).join(' ').slice(0, 90))")

# Sessions as earlier versions wrote them (no flags), oldest first; `heavy` builds a result of that
# many tokens, `latin` the short texts above with a small result.
SEED = r"""async (recs) => {
  const db = await new Promise((res, rej) => { const r = indexedDB.open('icoma-history', 1);
    r.onupgradeneeded = () => { const s = r.result.createObjectStore('sessions', {keyPath: 'id', autoIncrement: true}); s.createIndex('by-timestamp', 'timestamp'); s.createIndex('by-label', 'label'); };
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  const words = ['ⲡϫⲟⲉⲓⲥ', 'ⲛⲧⲟϥ', 'ⲁⲩⲱ', 'ⲉⲃⲟⲗ', 'ϩⲛ', 'ⲛⲛⲟⲩⲧⲉ', 'ⲡⲉϥ', 'ⲉⲣⲟϥ'];
  const tok = n => Array.from({length: n}, (_, i) => ({text: words[i % 8], normalized: words[i % 8], start: i * 7, end: i * 7 + 6, type: 'coptic', index: i}));
  const result = n => { const a = Math.floor(n / 2), b = n - a;
    const matches = Array.from({length: Math.max(2, Math.floor(n / 40))}, (_, i) => ({sourceIndex: i, targetIndex: i, sourcePhrase: 'ⲡϫⲟⲉⲓⲥ ⲛⲧⲟϥ ⲁⲩⲱ ⲉⲃⲟⲗ', targetPhrase: 'ⲡϭⲟⲓⲥ ⲛⲧⲟϥ ⲁⲩⲱ ⲉⲃⲟⲗ', similarity: 80, sourcePosition: i * 9, targetPosition: i * 9, length: 4}));
    return {tokensA: tok(a), tokensB: tok(b), matches, alignments: [], stats: {totalAlignments: 0, meanSimilarity: 80, coverage: 50, uniqueNgrams: matches.length,
      engine: {mode: 'indexed', totalFound: matches.length, kept: matches.length, truncated: false, maxMatches: 20000, elapsedMs: 900, tokensA: a, tokensB: b}}}; };
  const big = Array.from({length: 2000}, (_, i) => words[i % 8]).join(' ');
  const t0 = Date.now() - 3 * 86400000;
  let k = 0;
  for (const d of recs) {
    const latin = d.kind === 'latin';
    const rec = {timestamp: t0 + (k++) * 60000, label: d.label, witnessAlphaName: d.label + ' α', witnessBetaName: d.label + ' β',
      sourceText: latin ? d.a : big, targetText: latin ? d.b : big, config: d.config, result: result(latin ? 120 : d.tokens)};
    if (d.kept) rec.kept = true;
    if (d.reviews) rec.reviews = d.reviews;
    await new Promise((res, rej) => { const tx = db.transaction('sessions', 'readwrite'); tx.objectStore('sessions').add(rec); tx.oncomplete = res; tx.onerror = () => rej(tx.error); });
  }
  db.close();
  return k;
}"""
DBSTATE = r"""() => new Promise((res, rej) => { const r = indexedDB.open('icoma-history'); r.onerror = () => rej(r.error);
  r.onsuccess = () => { const db = r.result, out = [];
    const c = db.transaction('sessions').objectStore('sessions').openCursor();
    c.onsuccess = () => { const cur = c.result; if (!cur) { db.close(); return res(out); } const v = cur.value;
      out.push({label: v.label, result: !!v.result, tokens: v.result ? v.result.tokensA.length + v.result.tokensB.length : 0, dropped: !!v.resultDropped,
        summary: v.summary || null, kept: !!v.kept, reviews: v.reviews ? Object.keys(v.reviews).length : 0, chars: (v.sourceText || '').length + (v.targetText || '').length,
        config: v.config ? v.config.algorithm : null}); cur.continue(); }; }; })"""
# every element of the panel inside the window and the panel; the page does not scroll sideways
INSIDE = r"""() => { const vw = document.documentElement.clientWidth, p = document.querySelector('[data-testid=history-panel]'), bad = [];
  if (!p) return {bad: ['no panel'], hscroll: 0}; const P = p.getBoundingClientRect();
  for (const el of p.querySelectorAll('*')) { const r = el.getBoundingClientRect(); if (!r.width) continue;
    if (r.left < Math.max(0, P.left) - 1 || r.right > Math.min(vw, P.right) + 1) bad.push(el.tagName + ' ' + (el.textContent || '').slice(0, 30) + ' ' + Math.round(r.left) + '–' + Math.round(r.right)); }
  const sw = document.documentElement.scrollWidth; return {bad: bad.slice(0, 6), hscroll: sw > vw + 1 ? sw - vw : 0}; }"""
SUB = {'en': 'Past collations', 'ja': 'これまでの照合', 'zh': '以往的校勘', 'ko': '지난 대조', 'de': 'Frühere Kollationen', 'la': 'Collationes priores', 'it': 'Collazioni precedenti'}
RECOLLATE = {'en': 'collated again when loaded', 'ja': '開くと照合し直す', 'zh': '打开时重新校勘', 'ko': '열면 다시 대조', 'de': 'wird beim Öffnen neu kollationiert',
             'la': 'aperta denuo confertur', 'it': "ricollazionata all'apertura"}


def check(name, cond, info=None):
    R[name] = bool(cond) if info is None else {'ok': bool(cond), 'info': info}


def page(b, errs, init_extra='', **kw):
    ctx = b.new_context(viewport=kw.pop('viewport', {'width': 1440, 'height': 900}), **kw)
    ctx.add_init_script(INIT + '}' + init_extra)  # the extra on every load (also after a reload)
    pg = ctx.new_page()
    pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)[:300]))
    pg.on('console', lambda m: errs.append(m.text[:200]) if m.type == 'error' and 'favicon' not in m.text and '404' not in m.text
          and 'Failed to save session' not in m.text and 'Failed to load sessions' not in m.text else None)
    pg.goto(URL, wait_until='networkidle')
    return ctx, pg


def collate(pg, a=ALPHA, b=BETA):
    tas = pg.locator('textarea')
    tas.nth(0).fill(a)
    tas.nth(1).fill(b)
    pg.locator('body').click(position={'x': 5, 'y': 400})
    pg.keyboard.press('Control+Enter')
    pg.wait_for_selector('[data-testid=results]', timeout=90000)
    pg.wait_for_timeout(800)


TITLE = {'en': 'Session History', 'ja': 'セッション履歴', 'zh': '会话历史', 'ko': '세션 기록', 'de': 'Sitzungsverlauf', 'la': 'Historia Sessionum', 'it': 'Cronologia Sessioni'}


def open_history(pg, lang='en'):
    """The History button of the header (its title is the translated "Session History")."""
    pg.locator(f'header button[title="{TITLE[lang]}"]').click()
    pg.wait_for_selector('[data-testid=history-panel]')
    pg.wait_for_function("() => !document.querySelector('[data-testid=history-panel] [role=status]')", timeout=60000)


def wait_pruned(pg, timeout=40):
    """Until no session beyond the budget keeps its result (the walk runs when the page is idle)."""
    t = time.time()
    while time.time() - t < timeout:
        st = pg.evaluate(DBSTATE)
        free = [s for s in st if s['result'] and not s['kept'] and not s['reviews']]
        if sum(s['tokens'] for s in free) <= BUDGET:
            return st
        pg.wait_for_timeout(500)
    return pg.evaluate(DBSTATE)


with sync_playwright() as p:
    b = launch(p)
    errs = []

    # ── 1. a history written by an earlier version: twelve sessions with the results of complete texts ──
    ctx, pg = page(b, errs)
    recs = [{'label': 'Old Latin', 'kind': 'latin', 'a': ALPHA, 'b': BETA, 'config': LEV},
            {'label': 'Kept old', 'kind': 'heavy', 'tokens': HEAVY, 'config': LEV, 'kept': True},
            {'label': 'Reviewed old', 'kind': 'heavy', 'tokens': HEAVY, 'config': LEV, 'reviews': {'0+4:0+4': {'v': 'yes', 't': 1}}}]
    recs += [{'label': f'Heavy {k}', 'kind': 'heavy', 'tokens': HEAVY, 'config': LEV} for k in range(1, 10)]
    pg.evaluate(SEED, recs)
    cdp = ctx.new_cdp_session(pg)
    pg.reload(wait_until='networkidle')
    st = wait_pruned(pg)
    by = {s['label']: s for s in st}
    free = [s for s in st if s['result'] and not s['kept'] and not s['reviews']]
    check('prune_on_idle_within_budget', sum(s['tokens'] for s in free) <= BUDGET and len(free) == 4, [(s['label'], s['tokens']) for s in free])
    check('prune_keeps_newest', all(by[f'Heavy {k}']['result'] for k in (6, 7, 8, 9)) and not any(by[f'Heavy {k}']['result'] for k in (1, 2, 3, 4, 5)),
          {k: by[f'Heavy {k}']['result'] for k in range(1, 10)})
    check('prune_keeps_saved_and_reviewed', by['Kept old']['result'] and by['Reviewed old']['result'], [by['Kept old'], by['Reviewed old']])
    d = by['Heavy 1']
    check('dropped_keeps_texts_summary', d['dropped'] and d['chars'] > 19000 and d['summary'] and d['summary']['matches'] == HEAVY // 40
          and d['summary']['tokensA'] + d['summary']['tokensB'] == HEAVY and d['config'] == 'levenshtein', d)
    check('old_latin_dropped', by['Old Latin']['dropped'] and not by['Old Latin']['result'] and by['Old Latin']['chars'] == len(ALPHA) + len(BETA), by['Old Latin'])

    # ── 2. the list: what it shows, read without holding the sessions ──
    cdp.send('HeapProfiler.collectGarbage')
    h0 = cdp.send('Runtime.getHeapUsage')['usedSize']
    t = time.time()
    open_history(pg)
    t_open = time.time() - t
    h1 = cdp.send('Runtime.getHeapUsage')['usedSize']
    entries = pg.locator('[data-testid=history-entry]')
    check('list_all_sessions', entries.count() == 12, entries.count())
    first = entries.nth(0).inner_text()
    check('list_newest_first', 'Heavy 9' in first, first[:80])
    rec = pg.locator('[data-testid=history-recollate]')
    check('list_marks_recollate', rec.count() == 6 and pg.locator('[data-testid=history-entry][data-stored=false]').count() == 6, rec.count())
    kept = pg.locator('[data-testid=history-entry][data-kept=true]')
    check('list_marks_saved', kept.count() == 1 and 'Kept old' in kept.inner_text() and 'saved' in kept.inner_text(), kept.count())
    rv = pg.locator('[data-testid=history-entry]').filter(has_text='Reviewed old').inner_text()
    check('list_shows_review', '1 reviewed' in rv, rv[:160])
    hv = pg.locator('[data-testid=history-entry]').filter(has_text='Heavy 1 α').first.inner_text()
    check('list_counts_from_summary', f'{HEAVY // 40:,} matches' in hv and '80.0%' in hv, hv[:160])
    check('list_note', 'newest results are stored' in pg.locator('[data-testid=history-note]').inner_text())
    dlg = pg.evaluate("() => { const d = document.querySelector('[data-testid=history-panel]'); const h = document.getElementById(d.getAttribute('aria-labelledby')); "
                      "return {role: d.getAttribute('role'), modal: d.getAttribute('aria-modal'), title: h && h.textContent, focus: d.contains(document.activeElement)}; }")
    check('dialog_semantics', dlg == {'role': 'dialog', 'modal': 'true', 'title': 'Session History', 'focus': True}, dlg)
    pg.screenshot(path=f'{OUT}/history-1440.png')
    pg.add_script_tag(content=AXE)
    v = pg.evaluate(AXE_RUN, '[data-testid=history-panel]')
    check('axe_history_panel', v == [], v)
    pg.keyboard.press('Escape')
    pg.wait_for_timeout(300)
    back = pg.evaluate("() => document.activeElement && document.activeElement.closest('header') && document.activeElement.textContent.includes('History')")
    check('escape_closes_focus_back', pg.locator('[data-testid=history-panel]').count() == 0 and back, back)
    cdp.send('HeapProfiler.collectGarbage')
    h2 = cdp.send('Runtime.getHeapUsage')['usedSize']
    check('memory_let_go_after_close', h2 - h0 < 25e6, {'before_MB': round(h0 / 1e6), 'open_MB': round(h1 / 1e6), 'after_close_MB': round(h2 / 1e6), 'open_s': round(t_open, 2)})

    # ── 3. rename and delete, kept when the list is read again ──
    open_history(pg)
    pg.locator('[data-testid=history-entry]').filter(has_text='Heavy 2 α').locator('[data-testid=history-label]').click()
    inp = pg.locator('[data-testid=history-panel] input[type=text]')
    check('rename_field_named', inp.get_attribute('aria-label') == 'Name of the session')
    inp.fill('Psalter, second try')
    inp.press('Enter')
    pg.wait_for_timeout(300)
    pg.locator('[data-testid=history-entry]').filter(has_text='Heavy 3 α').locator('[data-testid=history-delete]').click()
    pg.locator('[data-testid=history-delete-yes]').click()
    pg.wait_for_timeout(300)
    pg.locator('[data-testid=history-close]').click()
    open_history(pg)
    labels = pg.locator('[data-testid=history-label]').all_inner_texts()
    check('rename_persists', 'Psalter, second try' in labels and 'Heavy 2' not in ' '.join(labels), labels)
    check('delete_persists', pg.locator('[data-testid=history-entry]').count() == 11 and not any(x.startswith('Heavy 3') for x in labels), labels)
    st = {s['label']: s for s in pg.evaluate(DBSTATE)}
    check('rename_keeps_record', st['Psalter, second try']['chars'] > 19000 and st['Psalter, second try']['summary'] is not None, st.get('Psalter, second try'))

    # ── 4. loading a session whose result was given up collates it again ──
    pg.locator('[data-testid=history-entry]').filter(has_text='Old Latin α').locator('[data-testid=history-load]').click()
    pg.wait_for_selector('[data-testid=results]', timeout=60000)
    pg.wait_for_timeout(1500)
    tas = pg.locator('textarea')
    vals = (tas.nth(0).input_value(), tas.nth(1).input_value()) if tas.count() >= 2 else ('', '')
    nm = pg.locator('[data-match-index]').count()
    check('load_dropped_recollates', vals == (ALPHA, BETA) and nm > 0, {'texts': vals == (ALPHA, BETA), 'matches': nm})

    # ── 5. a collation and Save: the new sessions keep their results, Save marks its own ──
    pg.locator('header button[title="Save Session"]').click()
    pg.wait_for_timeout(1500)
    st = wait_pruned(pg)
    saved = [s for s in st if s['kept'] and s['label'].startswith('Old Latin α')]
    check('save_kept_with_result', len(saved) == 1 and saved[0]['result'], saved)
    newest_auto = [s for s in st if s['label'].startswith('Old Latin α') and not s['kept']]
    check('autosave_with_result', len(newest_auto) >= 1 and newest_auto[-1]['result'], newest_auto)
    free = [s for s in st if s['result'] and not s['kept'] and not s['reviews']]
    check('budget_after_saves', sum(s['tokens'] for s in free) <= BUDGET, [(s['label'], s['tokens']) for s in free])
    open_history(pg)
    top = pg.locator('[data-testid=history-entry]').nth(0)
    check('saved_on_top_marked', top.get_attribute('data-kept') == 'true' and top.get_attribute('data-stored') == 'true', top.inner_text()[:120])

    # ── 6. loading a stored session shows its result without collating again (no new session) ──
    n0 = len(pg.evaluate(DBSTATE))
    pg.locator('[data-testid=history-entry]').nth(0).locator('[data-testid=history-load]').click()
    pg.wait_for_timeout(3000)
    nm = pg.locator('[data-match-index]').count()
    n1 = len(pg.evaluate(DBSTATE))
    check('load_stored_no_recollation', nm > 0 and n1 == n0, {'matches': nm, 'sessions_before': n0, 'after': n1})
    ctx.close()

    # ── 7. the six other interface languages; the phone ──
    for lang in ['ja', 'zh', 'ko', 'de', 'la', 'it']:
        ctx, pg = page(b, errs, f"localStorage.setItem('icoma-lang','{lang}');")
        pg.evaluate(SEED, [{'label': 'Kept', 'kind': 'latin', 'a': ALPHA, 'b': BETA, 'config': LEV, 'kept': True}]
                    + [{'label': f'H{k}', 'kind': 'heavy', 'tokens': HEAVY, 'config': LEV} for k in range(5)])
        pg.reload(wait_until='networkidle')
        wait_pruned(pg)
        open_history(pg, lang)
        sub = pg.locator('[data-testid=history-panel] h2 + p').text_content()
        rc = pg.locator('[data-testid=history-recollate]').first.text_content() if pg.locator('[data-testid=history-recollate]').count() else ''
        en_left = [w for w in ('Load', 'Past Analyses', 'matches', 'Clear All') if w in pg.locator('[data-testid=history-panel]').inner_text()]
        s = pg.evaluate(INSIDE)
        check(f'lang_{lang}', sub == SUB[lang] and rc == RECOLLATE[lang] and not en_left and not s['bad'], {'sub': sub, 'recollate': rc, 'english': en_left, 'inside': s})
        if lang == 'ja':
            pg.screenshot(path=f'{OUT}/history-ja-1440.png')
        ctx.close()
    ctx, pg = page(b, errs, viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True)
    pg.evaluate(SEED, [{'label': 'A session with a rather long name that has to be cut at the edge', 'kind': 'latin', 'a': ALPHA, 'b': BETA, 'config': LEV, 'kept': True,
                        'reviews': {'0+4:0+4': {'v': 'yes', 't': 1}, '5+4:5+4': {'v': 'no', 't': 1}}}]
                + [{'label': f'H{k}', 'kind': 'heavy', 'tokens': HEAVY, 'config': LEV} for k in range(5)])
    pg.reload(wait_until='networkidle')
    wait_pruned(pg)
    open_history(pg)
    s = pg.evaluate(INSIDE)
    check('phone_inside_window', s['bad'] == [] and s['hscroll'] == 0, s)
    pg.screenshot(path=f'{OUT}/history-390.png')
    pg.add_script_tag(content=AXE)
    v = pg.evaluate(AXE_RUN, '[data-testid=history-panel]')
    check('axe_phone', v == [], v)
    ctx.close()

    # ── 8. storage that cannot be used: the list says so, Save says so, the app works on ──
    blocked = "Object.defineProperty(window, 'indexedDB', {configurable: true, get() { throw new DOMException('The operation is insecure.', 'SecurityError'); }});"
    ctx, pg = page(b, errs, blocked)
    collate(pg)
    check('blocked_collates', pg.locator('[data-match-index]').count() > 0)
    pg.locator('header button[title="Save Session"]').click()
    pg.wait_for_timeout(800)
    toast = pg.locator('[data-testid=toasts]').inner_text()
    check('blocked_save_says_so', 'could not be saved to the history' in toast, toast[:200])
    open_history(pg)
    err = pg.locator('[data-testid=history-error]')
    check('blocked_list_says_so', err.count() == 1 and err.get_attribute('role') == 'alert' and 'could not be read' in err.inner_text()
          and pg.locator('[data-testid=history-empty]').count() == 0, err.inner_text() if err.count() else None)
    pg.screenshot(path=f'{OUT}/history-blocked.png')
    ctx.close()

    # ── 9. a full storage: the results of other sessions are given up and the session is saved ──
    full = ("(() => { const add = IDBObjectStore.prototype.add; let n = 0;"
            "IDBObjectStore.prototype.add = function (...a) { if (window.__full && n++ === 0) throw new DOMException('Quota exceeded', 'QuotaExceededError'); return add.apply(this, a); }; })();")
    ctx, pg = page(b, errs, full)
    pg.evaluate(SEED, [{'label': f'F{k}', 'kind': 'heavy', 'tokens': 20_000, 'config': LEV} for k in range(4)]
                + [{'label': 'Fkept', 'kind': 'heavy', 'tokens': 20_000, 'config': LEV, 'kept': True}])
    pg.reload(wait_until='networkidle')
    pg.wait_for_timeout(1500)
    pg.evaluate("() => { window.__full = true; }")
    collate(pg)
    t = time.time()
    st = []
    while time.time() - t < 20:
        st = pg.evaluate(DBSTATE)
        if len(st) == 6:
            break
        pg.wait_for_timeout(400)
    new = [s for s in st if s['label'].startswith('Untitled') or s['label'].startswith('Witness') or (not s['label'].startswith('F'))]
    check('full_storage_saved', len(st) == 6 and len(new) == 1 and new[0]['result'], [(s['label'][:30], s['result']) for s in st])
    check('full_storage_gave_up_others', not any(s['result'] for s in st if s['label'].startswith('F') and s['label'] != 'Fkept')
          and any(s['result'] for s in st if s['label'] == 'Fkept'), [(s['label'][:30], s['result'], s['dropped']) for s in st])
    ctx.close()

    R['errors'] = errs
    b.close()

FAILS = [k for k, v in R.items() if k != 'errors' and not (v is True or (isinstance(v, dict) and v.get('ok')))]
print(json.dumps({'R': R, 'FAILS': FAILS, 'errors': R.get('errors', [])}, ensure_ascii=False, indent=1))
