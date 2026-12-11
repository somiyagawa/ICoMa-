"""Round 14 test: the aligned path of SIA's matches (word by word in the match inspector, as a
table in the exports, in the JSON and the research package), the second pass between
neighbouring parallels (summary, mark on the match, the option, the reports), matches that do
not overlap, right-to-left witnesses, interface languages, accessibility and phone layout
(the inspector's buttons stay inside it in German and Italian at a larger interface size)."""
import csv
import io
import json
import os
import re
import sys
import zipfile

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from playwright.sync_api import sync_playwright  # noqa: E402

from icoma_helpers import axe_source, launch, pick_example  # noqa: E402

OUT = sys.argv[1]
URL = sys.argv[2] if len(sys.argv) > 2 else 'http://127.0.0.1:3000/'
os.makedirs(OUT, exist_ok=True)
R = {}
AXE = axe_source()

BASE = ("localStorage.setItem('icoma-onboarding-dismissed','true');localStorage.setItem('icoma-ai-setup-done','skip');"
        "localStorage.setItem('icoma-auto-collapse','false');")
INIT_SIA = "if(!sessionStorage.getItem('i')){sessionStorage.setItem('i','1');localStorage.clear();" + BASE + "}"
INIT_LEV = ("if(!sessionStorage.getItem('i')){sessionStorage.setItem('i','1');localStorage.clear();" + BASE +
            "localStorage.setItem('icoma-config', JSON.stringify({windowSize:4,threshold:60,algorithm:'levenshtein',scriptMode:'auto'}));}")
AXE_RUN = "async () => (await axe.run(document, {runOnly: {type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']}})).violations.map(x => x.id + ' ' + x.nodes.length + ' ' + (x.nodes[0].target || []).join(' ').slice(0, 90))"
# Sixty verses of twelve words; in β every third verse is heavily reworded (the same text as in
# e2e/unit_services.ts, made in the page so that both use the same arithmetic).
PSEUDO = r"""() => {
  let st = 7 >>> 0;
  const rnd = () => (st = (Math.imul(st, 1664525) + 1013904223) >>> 0) / 4294967296;
  const syl = ['ka','to','mi','ne','su','ra','po','li','ve','du','gho','shi','ban','tor','mel','quin','zar','ost','ith','ump'];
  const word = () => syl[Math.floor(rnd() * 20)] + syl[Math.floor(rnd() * 20)] + (rnd() < 0.5 ? syl[Math.floor(rnd() * 20)] : '');
  const vocab = Array.from({ length: 300 }, word);
  const pick = () => vocab[Math.min(299, Math.floor(Math.pow(rnd(), 2.2) * 300))];
  const A = [], B = [];
  for (let v = 0; v < 60; v++) {
    const verse = Array.from({ length: 12 }, pick);
    const share = v % 3 === 2 ? 0.55 : 0.06;
    A.push(verse.join(' '));
    B.push(verse.map(w => (rnd() < share ? pick() : w)).join(' '));
  }
  return { a: A.join('\n'), b: B.join('\n') };
}"""
STEPS = r"""() => [...document.querySelectorAll('[data-testid=aligned-path] li[data-kind]')].map(li => {
  const s = li.querySelectorAll(':scope > span');
  return { kind: li.dataset.kind, a: s[0].innerText.trim(), sign: s[1].innerText.trim(), b: s[2].innerText.trim(), title: li.title };
})"""
OUTSIDE = r"""() => { const vw = document.documentElement.clientWidth, bad = [];
  const dlg = document.querySelector('[role=dialog]'); const box = dlg.getBoundingClientRect();
  for (const el of document.querySelectorAll('[data-testid=aligned-path], [data-testid=aligned-path] *')) {
    const r = el.getBoundingClientRect(); if (r.width && (r.left < box.left - 1 || r.right > box.right + 1)) bad.push(el.tagName + ' ' + Math.round(r.left) + '–' + Math.round(r.right)); }
  const sw = document.documentElement.scrollWidth; return {bad: bad.slice(0, 5), hscroll: sw > vw + 1 ? sw - vw : 0, dialog: [Math.round(box.left), Math.round(box.right), vw]}; }"""


def check(name, cond, info=None):
    R[name] = bool(cond) if info is None else {'ok': bool(cond), 'info': info}


def set_texts(pg, a, b):
    tas = pg.locator('textarea')
    tas.nth(0).fill(a)
    tas.nth(1).fill(b)


def run(pg):
    """Collate and wait for the result of this run (a result already shown stays until the new one arrives)."""
    shown = pg.evaluate("""() => { const el = document.querySelector('[data-testid=results]'); window.__fresh = !el;
      if (el) new MutationObserver((_, o) => { window.__fresh = true; o.disconnect(); }).observe(el, {subtree: true, childList: true, characterData: true});
      return !!el; }""")
    pg.locator('body').click(position={'x': 5, 'y': 400})
    pg.keyboard.press('Control+Enter')
    if shown:
        pg.wait_for_function('() => window.__fresh === true', timeout=120000)
    pg.wait_for_selector('[data-testid=results]', timeout=120000)
    pg.wait_for_timeout(1500)


def inspect(pg, k=0):
    pg.locator(f'[data-match-index="{k}"]').first.click()
    pg.wait_for_timeout(250)
    pg.locator(f'[data-match-index="{k}"] button').first.click()
    pg.wait_for_selector('#match-detail-title', timeout=8000)
    pg.wait_for_timeout(400)


def close_inspector(pg):
    pg.keyboard.press('Escape')
    pg.wait_for_selector('#match-detail-title', state='detached', timeout=8000)


def download(pg, click):
    with pg.expect_download(timeout=180000) as dl:
        click()
    path = os.path.join(OUT, dl.value.suggested_filename)
    dl.value.save_as(path)
    return path


def export(pg, fmt):
    pg.locator('[data-testid=export-button]').click()
    pg.wait_for_selector('[data-testid=export-center]')
    path = download(pg, lambda: pg.locator(f'[data-export={fmt}]').click())
    pg.wait_for_timeout(700)  # the centre ignores Esc while a file is being built
    pg.keyboard.press('Escape')
    pg.wait_for_selector('[data-testid=export-center]', state='detached', timeout=8000)
    return path


def rows_of(path):
    return list(csv.reader(io.StringIO(open(path, encoding='utf-8-sig').read())))


def page(b, init, errs, **kw):
    ctx = b.new_context(viewport=kw.get('viewport', {'width': 1440, 'height': 900}), accept_downloads=True, **{k: v for k, v in kw.items() if k != 'viewport'})
    ctx.add_init_script(init)
    pg = ctx.new_page()
    pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)[:300]))
    pg.on('console', lambda m: errs.append(m.text[:200]) if m.type == 'error' and 'favicon' not in m.text and '404' not in m.text else None)
    pg.goto(URL, wait_until='networkidle')
    return pg


RELATIONS = {'same', 'similar', 'different', 'alpha_only', 'beta_only', 'division'}

with sync_playwright() as p:
    b = launch(p)
    errs = []

    # ── 1. word by word in the match inspector (SIA is the default method) ──
    pg = page(b, INIT_SIA, errs)
    pick_example(pg, 'Latin (Gospel')
    run(pg)
    n_matches = pg.evaluate("() => new Set([...document.querySelectorAll('[data-match-index]')].map(e => e.dataset.matchIndex)).size")
    check('latin_matches', n_matches == 6, n_matches)
    inspect(pg, 0)
    ap = pg.locator('[data-testid=aligned-path]')
    check('aligned_view_shown', ap.count() == 1 and ap.is_visible())
    steps = pg.evaluate(STEPS)
    seen = {}
    for k in range(n_matches):
        steps = pg.evaluate(STEPS)
        counts = pg.locator('[data-testid=aligned-counts]').inner_text()
        phrase_a = ' '.join(s['a'] for s in steps if s['a'] != '–')
        phrase_b = ' '.join(s['b'] for s in steps if s['b'] != '–')
        seen[k] = {'steps': len(steps), 'kinds': sorted({s['kind'] for s in steps}), 'counts': counts, 'a': phrase_a, 'b': phrase_b,
                   'ends': steps[0]['kind'] not in ('alphaOnly', 'betaOnly') and steps[-1]['kind'] not in ('alphaOnly', 'betaOnly'),
                   'signs': all((s['kind'] == 'same') == (s['sign'] == '=') for s in steps), 'titles': all(s['title'] for s in steps)}
        pg.keyboard.press('ArrowRight')
        pg.wait_for_timeout(200)
    check('aligned_every_match', all(v['steps'] >= 4 for v in seen.values()), {k: v['steps'] for k, v in seen.items()})
    check('aligned_ends_correspond', all(v['ends'] for v in seen.values()))
    check('aligned_signs_and_titles', all(v['signs'] and v['titles'] for v in seen.values()))
    check('aligned_counts_text', all(re.match(r'^= \d+', v['counts']) for v in seen.values()), [v['counts'] for v in seen.values()])
    # the quotation of 1:3 ends with "nihil": the commentator's next words are not part of it
    omnia = [v for v in seen.values() if v['a'].startswith('Omnia')]
    check('quotation_ends_where_it_ends', len(omnia) == 1 and omnia[0]['a'] == 'Omnia per ipsum facta sunt et sine ipso factum est nihil' and omnia[0]['kinds'] == ['same'], omnia)
    # a word that one witness has alone is shown against a dash
    alone = [v for v in seen.values() if 'alphaOnly' in v['kinds'] or 'betaOnly' in v['kinds']]
    check('aligned_words_alone', len(alone) >= 1 and all('+' in v['counts'] for v in alone), [v['counts'] for v in alone])
    legend = pg.locator('[data-testid=aligned-legend]').inner_text()
    check('aligned_legend', all(x in legend for x in ('same word', 'similar word', 'different words', 'in one witness only', 'divided differently')), legend)
    pg.wait_for_timeout(600)
    pg.add_script_tag(content=AXE)
    v = pg.evaluate(AXE_RUN)
    check('axe_inspector_aligned', v == [], v)
    pg.screenshot(path=f'{OUT}/inspector_aligned.png')
    close_inspector(pg)

    # ── 2. the word-alignment table ──
    pg.locator('[data-testid=export-button]').click()
    pg.wait_for_selector('[data-testid=export-center]')
    item = pg.locator('[data-export=csv-alignment]')
    check('export_item_offered', item.count() == 1 and 'word alignment' in item.inner_text(), item.inner_text() if item.count() else None)
    pg.keyboard.press('Escape')
    pg.wait_for_selector('[data-testid=export-center]', state='detached', timeout=8000)
    al = rows_of(export(pg, 'csv-alignment'))
    mt = rows_of(export(pg, 'csv-matches'))
    check('alignment_header', al[0] == ['match', 'step', 'relation', 'alpha_token', 'alpha_word', 'beta_token', 'beta_word', 'alpha_ref', 'beta_ref'], al[0])
    check('alignment_relations', {r[2] for r in al[1:]} <= RELATIONS and 'same' in {r[2] for r in al[1:]}, sorted({r[2] for r in al[1:]}))
    h = mt[0]
    ia, ib = h.index('alpha_text'), h.index('beta_text')
    same_text = []
    for k, row in enumerate(mt[1:], start=1):
        rows = [r for r in al[1:] if r[0] == str(k)]
        same_text.append(' '.join(r[4] for r in rows if r[4]) == row[ia] and ' '.join(r[6] for r in rows if r[6]) == row[ib] and [r[1] for r in rows] == [str(i + 1) for i in range(len(rows))])
    check('alignment_agrees_with_matches', len(mt) - 1 == n_matches and all(same_text), same_text)
    # token numbers are those of the match table (1-based), and a word alone has no partner
    first = [r for r in al[1:] if r[0] == '1']
    check('alignment_token_numbers', first[0][3] == mt[1][h.index('alpha_start')] and first[0][5] == mt[1][h.index('beta_start')], [first[0], mt[1][:6]])
    lone = [r for r in al[1:] if r[2] in ('alpha_only', 'beta_only')]
    check('alignment_words_alone', len(lone) >= 1 and all((r[2] == 'alpha_only') == (r[5] == '' and r[6] == '') and (r[2] == 'beta_only') == (r[3] == '' and r[4] == '') for r in lone), lone[:3])
    check('alignment_refs', all(re.match(r'^1:\d+$', r[7]) for r in al[1:] if r[7]) and any(r[8].startswith('§') for r in al[1:]), [al[1][7], al[1][8]])
    check('matches_csv_no_pass_column', 'pass' not in h, h)
    # JSON: the path of every match, and what its characters mean
    doc = json.load(open(export(pg, 'json'), encoding='utf-8'))
    check('json_paths', all(re.match(r'^[=~xab2-9B-Z]+$', m.get('path', '')) for m in doc['matches']) and "'=' same word" in doc.get('path', ''), [m.get('path') for m in doc['matches']][:3])
    # the research package carries the table and says what it is
    z = zipfile.ZipFile(export(pg, 'package'))
    names = z.namelist()
    readme = z.read([n for n in names if n.endswith('README.md')][0]).decode('utf-8')
    wa = [n for n in names if n.endswith('data/word-alignment.csv')]
    check('package_word_alignment', len(wa) == 1 and 'data/word-alignment.csv' in readme and z.read(wa[0]).decode('utf-8-sig').startswith('match,step,relation'), [n for n in names if 'data/' in n])
    md = [n for n in names if n.endswith('report/report.md')]
    report = z.read(md[0]).decode('utf-8') if md else ''
    check('report_method_cut', 'ten or more words in a row match nothing' in report and 'Second pass between neighbouring parallels' in report, len(report))

    # ── 3. other methods record no path ──
    lv = page(b, INIT_LEV, errs)
    pick_example(lv, 'Latin (Gospel')
    run(lv)
    inspect(lv, 0)
    check('no_aligned_view_other_methods', lv.locator('[data-testid=aligned-path]').count() == 0 and lv.locator('text=/inline/i').count() >= 1)
    close_inspector(lv)
    lv.locator('[data-testid=export-button]').click()
    lv.wait_for_selector('[data-testid=export-center]')
    check('no_alignment_export_other_methods', lv.locator('[data-export=csv-alignment]').count() == 0 and lv.locator('[data-export=csv-index]').count() == 1)
    lv.keyboard.press('Escape')
    lv.context.close()

    # ── 4. the second pass between neighbouring parallels ──
    texts = pg.evaluate(PSEUDO)
    sp = page(b, INIT_SIA, errs)
    set_texts(sp, texts['a'], texts['b'])
    run(sp)
    note = sp.locator('[data-testid=sia-anchored-note]')
    check('second_pass_note', note.count() == 1 and note.inner_text().startswith('Second pass, between neighbouring parallels:'), note.inner_text() if note.count() else None)
    n2 = int(re.search(r': (\d+) more', note.inner_text()).group(1)) if note.count() else 0
    mt2 = rows_of(export(sp, 'csv-matches'))
    h2 = mt2[0]
    passes = [r[h2.index('pass')] for r in mt2[1:]] if 'pass' in h2 else []
    check('second_pass_column', passes.count('2') == n2 >= 1 and set(passes) == {'1', '2'}, [n2, passes.count('2'), len(passes)])
    # the summary counts the two passes apart: together they are the matches of the table
    summary = sp.locator('[data-testid=sia-summary]').inner_text()
    first = re.search(r'E ≤ 0\.01: (\d+) \(', summary)
    check('summary_counts_passes_apart', first is not None and int(first.group(1)) + n2 == len(passes), summary[:160])
    # no two matches share words on both sides
    spans = [(int(r[h2.index('alpha_start')]), int(r[h2.index('alpha_end')]), int(r[h2.index('beta_start')]), int(r[h2.index('beta_end')])) for r in mt2[1:]]
    over = sum(1 for i in range(len(spans)) for j in range(i + 1, len(spans)) if spans[i][0] <= spans[j][1] and spans[j][0] <= spans[i][1] and spans[i][2] <= spans[j][3] and spans[j][2] <= spans[i][3])
    check('no_overlapping_matches', over == 0, over)
    # the mark on the match, with its explanation
    rank2 = passes.index('2')
    total = len(passes)
    inspect(sp, 0)
    found = False
    for _ in range(total):
        if sp.locator('[data-testid=match-anchored]').count():
            found = True
            break
        sp.keyboard.press('ArrowRight')
        sp.wait_for_timeout(120)
    chip = sp.locator('[data-testid=match-anchored]')
    check('second_pass_mark', found and chip.inner_text() == 'second pass' and 'gaps only' in (chip.get_attribute('title') or ''), [found, rank2])
    check('second_pass_match_has_path', sp.locator('[data-testid=aligned-path] li[data-kind]').count() >= 2 and sp.locator('[data-testid=match-evalue]').count() == 1)
    sp.screenshot(path=f'{OUT}/inspector_second_pass.png')
    close_inspector(sp)
    md2 = open(export(sp, 'md'), encoding='utf-8').read()
    first_md = re.search(r'Alignments reaching the significance level E ≤ 0\.01: (\d+) ', md2)
    check('report_counts_passes_apart', first_md is not None and int(first_md.group(1)) + n2 == total and f'added {n2} more' in md2, md2[md2.find('Alignments reaching'):][:260])
    check('report_second_pass', 'Second pass: the ' in md2 and re.search(r'It added %d alignments?' % n2, md2) is not None and re.search(r'Second pass between neighbouring parallels\s*\|\s*✓', md2) is not None, md2[md2.find('Second pass: the'):][:200])
    # switched off under Advanced: nothing marked, and the setting is kept and reported
    if sp.locator('[data-testid=sia-anchored]').count() == 0:
        sp.locator('[data-testid=advanced-toggle]').click()
        sp.wait_for_timeout(300)
    opt = sp.locator('[data-testid=sia-anchored]')
    check('second_pass_option_default_on', opt.count() == 1 and opt.is_checked() and sp.locator('[data-testid=sia-learn]').is_checked())
    opt.uncheck()
    run(sp)
    mt1 = rows_of(export(sp, 'csv-matches'))
    check('second_pass_off', sp.locator('[data-testid=sia-anchored-note]').count() == 0 and 'pass' not in mt1[0] and len(mt1) - 1 == total - n2
          and json.loads(sp.evaluate("localStorage.getItem('icoma-config')")).get('anchored') is False, [len(mt1) - 1, total, n2])
    md1 = open(export(sp, 'md'), encoding='utf-8').read()
    check('report_second_pass_off', 'Second pass: the ' not in md1 and re.search(r'Second pass between neighbouring parallels\s*\|\s*—', md1) is not None)
    # the setting survives a reload
    sp.reload(wait_until='networkidle')
    if sp.locator('[data-testid=sia-anchored]').count() == 0:
        sp.locator('[data-testid=advanced-toggle]').click()
        sp.wait_for_timeout(300)
    check('second_pass_option_remembered', not sp.locator('[data-testid=sia-anchored]').is_checked())
    sp.locator('[data-testid=sia-anchored]').check()
    sp.context.close()

    # ── 5. right-to-left witnesses read from the right ──
    pick_example(pg, 'Syriac')
    run(pg)
    inspect(pg, 0)
    ol = pg.locator('[data-testid=aligned-path] ol')
    check('aligned_rtl', ol.count() == 1 and ol.get_attribute('dir') == 'rtl', ol.get_attribute('dir') if ol.count() else None)
    close_inspector(pg)

    # ── 6. interface languages ──
    titles = {}
    for code, want in [('ja', '語ごとの対応'), ('zh', '逐词对应'), ('ko', '낱말별 대응'), ('de', 'Wort für Wort'), ('la', 'Verbum pro verbo'), ('it', 'Parola per parola')]:
        lg = page(b, INIT_SIA + f"localStorage.setItem('icoma-lang','{code}');", errs)
        pick_example(lg, 'Latin (Gospel')
        run(lg)
        inspect(lg, 0)
        t = lg.locator('[data-testid=aligned-path]').inner_text()
        titles[code] = want.lower() in t.lower() and 'same word' not in t
        if code == 'ja':
            lg.screenshot(path=f'{OUT}/inspector_aligned_ja.png')
        lg.context.close()
    check('aligned_view_translated', all(titles.values()), titles)

    # ── 7. phone ──
    ph = page(b, INIT_SIA, errs, viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True)
    pick_example(ph, 'Latin (Gospel')
    run(ph)
    ph.locator('[data-match-index="0"]').first.scroll_into_view_if_needed()
    inspect(ph, 0)
    ph.locator('[data-testid=aligned-path]').scroll_into_view_if_needed()
    ph.wait_for_timeout(400)
    o = ph.evaluate(OUTSIDE)
    check('phone_aligned_in_window', o['bad'] == [] and o['hscroll'] == 0, o)
    ph.add_script_tag(content=AXE)
    v = ph.evaluate(AXE_RUN)
    check('axe_phone_inspector', v == [], v)
    ph.screenshot(path=f'{OUT}/phone_aligned.png')
    ph.context.close()

    # the buttons of the inspector stay inside it in the languages with the longest labels, at a larger interface size
    inside = {}
    for code in ('de', 'it'):
        big = page(b, INIT_SIA + f"localStorage.setItem('icoma-lang','{code}');localStorage.setItem('icoma-display', JSON.stringify({{uiScale:1.12}}));", errs,
                   viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True)
        pick_example(big, 'Latin (Gospel')
        run(big)
        big.locator('[data-match-index="0"]').first.scroll_into_view_if_needed()
        inspect(big, 0)
        inside[code] = big.evaluate(r"""() => { const dlg = document.querySelector('[role=dialog]'), B = dlg.getBoundingClientRect(), vw = document.documentElement.clientWidth, bad = [];
          for (const el of dlg.querySelectorAll('button, [role=radio], h3')) { const r = el.getBoundingClientRect(); if (r.width && (r.left < B.left - 1 || r.right > B.right + 1 || r.right > vw + 1)) bad.push(el.tagName + ' ' + el.innerText.slice(0, 16) + ' ' + Math.round(r.right) + '>' + Math.round(B.right)); }
          return bad; }""")
        big.context.close()
    check('phone_inspector_buttons_inside', all(v == [] for v in inside.values()), inside)

    check('no_console_errors', errs == [], errs[:5])
    b.close()

fails = {k: v for k, v in R.items() if (v is not True and not (isinstance(v, dict) and v.get('ok')))}
print(json.dumps({'checks': len(R), 'FAILS': fails}, ensure_ascii=False, indent=1))
sys.exit(1 if fails else 0)
