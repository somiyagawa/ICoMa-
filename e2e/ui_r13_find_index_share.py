"""Round 13 test: find in the texts and the concordance, index locorum (view, copy, CSV,
reports, workbook, package), a link to a comparison (copy, open, damaged, too long,
pasted into the open app), the notice after an update, reference labels as citations
(verse numbers in the reader, the option, exports, reviews), right-to-left witnesses,
accessibility and phone layout."""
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
INIT = ("if(!sessionStorage.getItem('i')){sessionStorage.setItem('i','1');localStorage.clear();"
        "localStorage.setItem('icoma-onboarding-dismissed','true');localStorage.setItem('icoma-ai-setup-done','skip');"
        "localStorage.setItem('icoma-auto-collapse','false');"
        "localStorage.setItem('icoma-config', JSON.stringify({windowSize:4,threshold:60,algorithm:'levenshtein',scriptMode:'auto'}));}")
AXE_RUN = "async () => (await axe.run(document, {runOnly: {type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']}})).violations.map(x => x.id + ' ' + x.nodes.length + ' ' + (x.nodes[0].target || []).join(' ').slice(0, 90))"
OUTSIDE = r"""() => { const vw = document.documentElement.clientWidth, bad = [];
  for (const el of document.querySelectorAll('[data-testid=concordance] *, [data-testid=find-status] *, [data-testid=index-locorum] *')) {
    if (el.closest('.conc-before') && !el.classList.contains('conc-before')) continue; // the context before a keyword is cut on purpose
    const r = el.getBoundingClientRect(); if (r.width && (r.left < -1 || r.right > vw + 1)) bad.push(el.tagName + ' ' + Math.round(r.left) + '–' + Math.round(r.right)); }
  const sw = document.documentElement.scrollWidth; return {bad: bad.slice(0, 5), hscroll: sw > vw + 1 ? sw - vw : 0}; }"""


def check(name, cond, info=None):
    R[name] = bool(cond) if info is None else {'ok': bool(cond), 'info': info}


def set_texts(pg, a, b):
    tas = pg.locator('textarea')
    tas.nth(0).fill(a)
    tas.nth(1).fill(b)


def run(pg):
    pg.locator('body').click(position={'x': 5, 'y': 400})
    pg.keyboard.press('Control+Enter')
    pg.wait_for_selector('[data-testid=results]', timeout=90000)
    pg.wait_for_timeout(1500)


def find(pg, q):
    f = pg.locator('[data-testid=reader-find]')
    f.scroll_into_view_if_needed()
    f.fill(q)
    pg.wait_for_timeout(250)
    c = pg.locator('[data-testid=find-count]')
    return c.inner_text() if c.count() else ''


def download(pg, click):
    with pg.expect_download(timeout=180000) as dl:
        click()
    path = os.path.join(OUT, dl.value.suggested_filename)
    dl.value.save_as(path)
    return path


def close_export(pg):
    pg.wait_for_timeout(700)  # the centre ignores Esc while a file is being built
    pg.keyboard.press('Escape')
    pg.wait_for_selector('[data-testid=export-center]', state='detached', timeout=8000)


def rows_of(path):
    return list(csv.reader(io.StringIO(open(path, encoding='utf-8-sig').read())))


with sync_playwright() as p:
    b = launch(p)
    errs = []
    ctx = b.new_context(viewport={'width': 1440, 'height': 900}, accept_downloads=True, permissions=['clipboard-read', 'clipboard-write'])
    ctx.add_init_script(INIT)
    pg = ctx.new_page()
    pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)[:300]))
    pg.on('console', lambda m: errs.append(m.text[:200]) if m.type == 'error' and 'favicon' not in m.text and '404' not in m.text else None)
    pg.goto(URL, wait_until='networkidle')
    check('first_visit_no_update_notice', 'updated' not in pg.locator('[data-testid=toasts]').inner_text())
    set_texts(pg, ALPHA, BETA)
    run(pg)

    # ── 1. find in the texts ──
    c = find(pg, 'verbum')
    check('find_counts', 'α 3' in c and 'β 3' in c, c)
    check('find_marks', pg.locator('.pv-find').count() == 6, pg.locator('.pv-find').count())
    check('find_no_current_yet', pg.locator('[data-testid=find-pos]').inner_text().startswith('–/6'))
    pg.locator('[data-testid=reader-find]').press('Enter')
    pg.wait_for_timeout(400)
    check('find_enter_first', pg.locator('[data-testid=find-pos]').inner_text() == '1/6' and pg.locator('.pv-find-cur').count() == 1)
    pg.locator('[data-testid=reader-find]').press('Shift+Enter')
    pg.wait_for_timeout(400)
    check('find_shift_enter_wraps', pg.locator('[data-testid=find-pos]').inner_text() == '6/6')
    pg.locator('[data-testid=find-next]').click()
    pg.wait_for_timeout(300)
    check('find_next_button', pg.locator('[data-testid=find-pos]').inner_text() == '1/6')
    c = find(pg, 'in principio')
    check('find_phrase', 'α 2' in c and 'β 1' in c, c)
    check('find_phrase_marks_both_words', pg.locator('.pv-find').count() == 6, pg.locator('.pv-find').count())
    c = find(pg, 'fact*')
    check('find_wildcard', 'α 3' in c and 'β 2' in c, c)
    c = find(pg, 'in * erat')
    check('find_any_word', 'α 1' in c and 'β 1' in c, c)
    c = find(pg, 'VERBUM')
    check('find_case', 'α 3' in c and 'β 3' in c, c)
    c = find(pg, 'zzz')
    check('find_none', pg.locator('.pv-find').count() == 0 and pg.locator('[data-testid=find-prev]').count() == 0 and len(c) > 3, c)
    pg.locator('[data-testid=reader-find]').press('Escape')
    pg.wait_for_timeout(200)
    check('find_escape_clears', pg.locator('[data-testid=reader-find]').input_value() == '' and pg.locator('[data-testid=find-status]').count() == 0)
    # marks survive a change of selection (React rewrites the classes of the selected words)
    find(pg, 'verbum')
    pg.locator('[data-match-index="0"]').first.click()
    pg.wait_for_timeout(500)
    check('find_marks_after_selection', pg.locator('.pv-find').count() == 6, pg.locator('.pv-find').count())
    pg.keyboard.press('Escape')

    # ── 2. concordance ──
    pg.locator('[data-testid=find-list-toggle]').click()
    pg.wait_for_timeout(300)
    rows = pg.locator('[data-testid=conc-row]')
    check('conc_rows', rows.count() == 6, rows.count())
    refs = pg.locator('[data-testid=conc-ref]').all_inner_texts()
    check('conc_refs', refs[:3] == ['1:1', '1:1', '1:1'] and all(r.startswith('l.') for r in refs[3:]), refs)
    check('conc_keywords', [k.lower() for k in pg.locator('[data-testid=conc-kw]').all_inner_texts()] == ['verbum'] * 6)
    check('conc_summary', '6' in pg.locator('[data-testid=conc-summary]').inner_text() and 'verbum' in pg.locator('[data-testid=conc-summary]').inner_text())
    rows.nth(4).click()
    pg.wait_for_timeout(500)
    cur_in_b = pg.evaluate("() => { const el = document.querySelector('.pv-find-cur'); const panes = document.querySelectorAll('[role=region][tabindex]'); return !!el && panes[1].contains(el); }")
    check('conc_row_jumps', pg.locator('[data-testid=find-pos]').inner_text() == '5/6' and cur_in_b)
    in_match = pg.locator('[data-testid=conc-match]')
    check('conc_in_parallel_marks', in_match.count() >= 4, in_match.count())
    in_match.first.click()
    pg.wait_for_timeout(400)
    check('conc_selects_parallel', pg.locator('[data-testid=stepper-actions]').count() == 1)
    pg.screenshot(path=f'{OUT}/find-concordance.png')
    path = download(pg, lambda: pg.locator('[data-testid=conc-csv]').click())
    cr = rows_of(path)
    check('conc_csv', cr[0] == ['witness', 'name', 'reference', 'token', 'left', 'keyword', 'right', 'parallel_similarity'] and len(cr) == 7 and cr[1][0] == 'alpha' and cr[1][2] == '1:1' and cr[4][0] == 'beta', cr[:2])
    pg.add_script_tag(content=AXE)
    v = pg.evaluate(AXE_RUN)
    check('axe_reader_find', not v, v)
    pg.keyboard.press('Escape')

    # F from another view switches to the reader and puts the cursor in the box
    pg.locator('[data-tab=findings]').click()
    pg.wait_for_timeout(400)
    pg.locator('body').click(position={'x': 5, 'y': 300})
    pg.keyboard.press('f')
    pg.wait_for_timeout(500)
    check('find_key_f', pg.evaluate("document.activeElement?.dataset?.testid") == 'reader-find' and pg.locator('[data-tab=reader][aria-selected=true]').count() == 1)
    pg.keyboard.press('Escape')
    pg.locator('body').click(position={'x': 5, 'y': 300})
    pg.keyboard.press('Control+k')
    pg.keyboard.type('Find in the texts')
    pg.keyboard.press('Enter')
    pg.wait_for_timeout(500)
    check('find_from_palette', pg.evaluate("document.activeElement?.dataset?.testid") == 'reader-find')

    # ── 3. index locorum ──
    pg.locator('[data-tab=findings]').click()
    pg.wait_for_timeout(600)
    il = pg.locator('[data-testid=index-locorum]')
    il.scroll_into_view_if_needed()
    irows = pg.locator('[data-testid=idx-row]')
    irefs = pg.locator('[data-testid=idx-ref]').all_inner_texts()
    check('index_default_view', irows.count() >= 4 and irefs[0].startswith('1:1'), irefs)
    par = irows.first.locator('[data-testid=idx-parallel]').first.inner_text()
    check('index_parallel_ref', 'l' in par and '%' in par, par)
    check('index_refs_note_absent', pg.locator('[data-testid=idx-norefs]').count() == 0)
    irows.first.locator('[data-testid=idx-parallel]').first.click()
    pg.wait_for_timeout(400)
    check('index_click_selects', irows.first.locator('[data-testid=idx-parallel][aria-pressed=true]').count() == 1 and pg.locator('[data-testid=stepper-actions]').count() == 1)
    pg.screenshot(path=f'{OUT}/index-locorum.png')
    pg.locator('[data-testid=idx-copy]').click()
    pg.wait_for_timeout(300)
    tsv = pg.evaluate('navigator.clipboard.readText()')
    lines = tsv.split('\n')
    check('index_copy_table', lines[0].startswith('α · ') and lines[0].count('\t') == 3 and len(lines) == irows.count() + 1 and lines[1].startswith('1:1\t'), lines[:2])
    path = download(pg, lambda: pg.locator('[data-testid=idx-csv]').click())
    ir = rows_of(path)
    check('index_csv', ir[0] == ['alpha_reference', 'beta_parallels', 'max_similarity', 'alpha_text'] and ir[1][0].startswith('1:1') and 'l.' in ir[1][1] and '%' in ir[1][1], ir[:2])
    pg.add_script_tag(content=AXE)
    v = pg.evaluate(AXE_RUN)
    check('axe_index', not v, v)
    il.locator('[role=radio]').nth(1).click()
    pg.wait_for_timeout(300)
    brefs = pg.locator('[data-testid=idx-ref]').all_inner_texts()
    check('index_by_beta', all(r.startswith('l') for r in brefs) and '1:' in irows.first.locator('[data-testid=idx-parallel]').first.inner_text(), brefs)
    path = download(pg, lambda: pg.locator('[data-testid=idx-csv]').click())
    check('index_csv_beta', rows_of(path)[0][0] == 'beta_reference' and path.endswith('-by-beta.csv'))
    # the transpositions list cites by reference too
    pg.locator('[role=radio]', has_text='Transpositions').click()
    pg.wait_for_timeout(300)
    tr = pg.locator('[data-testid=index-locorum]').count()
    check('findings_other_views_still_open', tr == 0)
    # synopsis headers
    pg.locator('[data-tab=reader]').click()
    pg.wait_for_timeout(700)
    syn = pg.locator('[data-testid=syn-ref-a]').first
    syn.scroll_into_view_if_needed()
    pg.wait_for_timeout(300)
    check('synopsis_refs', '1:' in syn.inner_text() and 'l' in pg.locator('[data-testid=syn-ref-b]').first.inner_text(), syn.inner_text())

    # ── 4. exports ──
    pg.keyboard.press('Escape')
    pg.locator('[data-testid=export-button]').click()
    pg.wait_for_timeout(400)
    path = download(pg, lambda: pg.locator('[data-export=csv-index]').click())
    check('export_csv_index', rows_of(path)[0][0] == 'alpha_reference' and path.endswith('-index-locorum.csv'))
    path = download(pg, lambda: pg.locator('[data-export=md]').click())
    md = open(path, encoding='utf-8').read()
    check('report_md_index', 'Index locorum' in md and re.search(r'\| 1:1[^|]* \| l', md) is not None, md[md.find('Index locorum'):md.find('Index locorum') + 300])
    path = download(pg, lambda: pg.locator('[data-export=csv-passages]').click())
    ph = rows_of(path)
    check('passages_csv_refs', ph[0][-2:] == ['alpha_ref', 'beta_ref'] and ph[1][-2].startswith('1:') and ph[1][-1].startswith('l'), ph[0][-3:])
    path = download(pg, lambda: pg.locator('[data-export=xlsx]').click())
    wb = zipfile.ZipFile(path).read('xl/workbook.xml').decode('utf-8')
    check('xlsx_index_sheets', 'Index locorum α' in wb and 'Index locorum β' in wb, re.findall(r'name="([^"]+)"', wb))
    path = download(pg, lambda: pg.locator('[data-export=html]').click())
    html = open(path, encoding='utf-8').read()
    check('report_html_index', 'id="index"' in html and 'Index locorum' in html)
    path = download(pg, lambda: pg.locator('[data-export=docx]').click())
    docx = zipfile.ZipFile(path).read('word/document.xml').decode('utf-8')
    check('report_docx_index', 'Index locorum' in docx and 'l. 2' in docx)
    path = download(pg, lambda: pg.locator('[data-export=pdf]').click())
    check('report_pdf_builds', os.path.getsize(path) > 20000, os.path.getsize(path))
    path = download(pg, lambda: pg.locator('[data-export=latex]').click())
    texsrc = zipfile.ZipFile(path).read('report.tex').decode('utf-8')
    check('report_latex_index', '\\section{Index locorum}' in texsrc and '\\%' in texsrc[texsrc.find('\\section{Index locorum}'):texsrc.find('\\section{Index locorum}') + 1500])
    path = download(pg, lambda: pg.locator('[data-export=package]').click())
    z = zipfile.ZipFile(path)
    names = [n.split('/', 1)[1] for n in z.namelist()]
    readme = z.read([n for n in z.namelist() if n.endswith('/README.md')][0]).decode('utf-8')
    check('package_index_files', 'data/index-locorum.csv' in names and 'data/index-locorum-by-beta.csv' in names and 'index-locorum.csv' in readme, [n for n in names if n.startswith('data/')])

    # ── 5. a link to this comparison ──
    close_export(pg)
    pg.locator('[data-tab=overview]').click()
    pg.wait_for_timeout(500)
    pg.locator('[data-match-index="0"]').first.click()
    pg.keyboard.press('y')
    pg.wait_for_timeout(600)
    pg.locator('[data-testid=export-button]').click()
    pg.wait_for_timeout(300)
    pg.locator('[data-testid=xc-share]').click()
    pg.wait_for_timeout(500)
    link = pg.evaluate('navigator.clipboard.readText()')
    msg = pg.locator('[data-testid=export-center] [aria-live=polite]').inner_text()
    check('share_copied', '#c=' in link and link.startswith(URL.rstrip('/')) and str(len(link)) in msg.replace(',', ''), [len(link), msg])
    pg.add_script_tag(content=AXE)
    v = pg.evaluate(AXE_RUN)
    check('axe_export_centre', not v, v)
    close_export(pg)

    # another visitor opens it — a first visit: no tour and no set-up screen stand before the comparison
    ctx_first = b.new_context(viewport={'width': 1440, 'height': 900})
    pg2 = ctx_first.new_page()
    pg2.on('pageerror', lambda e: errs.append('pageerror(2): ' + str(e)[:300]))
    pg2.goto(link, wait_until='networkidle')
    pg2.wait_for_selector('[data-testid=results]', timeout=90000)
    pg2.wait_for_timeout(1500)
    toast = pg2.locator('[data-testid=toasts]').inner_text()
    check('share_opens_and_collates', pg2.locator('[data-testid=match-count]').inner_text() == pg.locator('[data-testid=match-count]').inner_text() and 'Source Text' in toast, toast[:80])
    check('share_first_visit_no_dialogs', pg2.locator('[role=dialog]').count() == 0 and pg2.locator('.icoma-tour-popover').count() == 0 and 'Back to' not in toast)
    ctx2 = b.new_context(viewport={'width': 1440, 'height': 900}, permissions=['clipboard-read', 'clipboard-write'])
    ctx2.add_init_script("if(!sessionStorage.getItem('i')){sessionStorage.setItem('i','1');localStorage.clear();localStorage.setItem('icoma-onboarding-dismissed','true');localStorage.setItem('icoma-ai-setup-done','skip');}")
    check('share_hash_removed', pg2.evaluate('location.hash') == '')
    cfg = json.loads(pg2.evaluate("localStorage.getItem('icoma-config')"))
    check('share_settings', cfg['algorithm'] == 'levenshtein' and cfg['windowSize'] == 4 and cfg['threshold'] == 60, cfg)
    check('share_review', pg2.locator('[data-testid=review-progress]').inner_text().startswith('1 /'), pg2.locator('[data-testid=review-progress]').inner_text())
    pg2.locator('[data-testid=edit-texts]').click()
    pg2.wait_for_timeout(300)
    check('share_texts', pg2.locator('textarea').nth(0).input_value() == ALPHA and pg2.locator('textarea').nth(1).input_value() == BETA)
    check('share_notice', pg2.locator('[data-testid=import-session]').count() == 1)
    # a reload does not bring the link back over later edits: the texts are kept as the draft
    pg2.reload(wait_until='networkidle')
    pg2.wait_for_timeout(600)
    check('share_then_reload_is_draft', pg2.locator('textarea').nth(0).input_value() == ALPHA and pg2.locator('[data-testid=results]').count() == 0)

    # damaged link: nothing loaded, the notice says so (a context of its own: no draft from the page above)
    ctx3 = b.new_context(viewport={'width': 1440, 'height': 900})
    ctx3.add_init_script("if(!sessionStorage.getItem('i')){sessionStorage.setItem('i','1');localStorage.clear();localStorage.setItem('icoma-onboarding-dismissed','true');localStorage.setItem('icoma-ai-setup-done','skip');}")
    pg3 = ctx3.new_page()
    pg3.on('pageerror', lambda e: errs.append('pageerror(3): ' + str(e)[:300]))
    pg3.goto(URL + '#c=' + link.split('#c=')[1][:40], wait_until='networkidle')
    pg3.wait_for_timeout(500)
    check('share_damaged', pg3.locator('[data-testid=import-session][role=alert]').count() == 1 and pg3.locator('textarea').nth(0).input_value() == '' and pg3.evaluate('location.hash') == '')
    # pasted into the address bar of the open app
    pg3.evaluate("h => { location.hash = h; }", '#c=' + link.split('#c=')[1])
    pg3.wait_for_selector('[data-testid=results]', timeout=90000)
    pg3.wait_for_timeout(800)
    check('share_hashchange', pg3.locator('[data-testid=match-count]').inner_text() == pg.locator('[data-testid=match-count]').inner_text() and pg3.evaluate('location.hash') == '')
    # a link replaces what was in the editor: the notice brings it back
    ctx4 = b.new_context(viewport={'width': 1440, 'height': 900})
    ctx4.add_init_script("if(!localStorage.getItem('icoma-onboarding-dismissed')){localStorage.setItem('icoma-onboarding-dismissed','true');localStorage.setItem('icoma-ai-setup-done','skip');}")
    own = ctx4.new_page()
    own.on('pageerror', lambda e: errs.append('pageerror(own): ' + str(e)[:300]))
    own.goto(URL, wait_until='networkidle')
    set_texts(own, 'meus textus primus de rebus gestis', 'meus textus secundus de rebus gestis')
    own.wait_for_timeout(1700)  # the draft is written
    own.goto(link, wait_until='networkidle')  # same page, new fragment
    own.wait_for_selector('[data-testid=results]', timeout=90000)
    own.wait_for_timeout(600)
    own.locator('[data-testid=toasts] button', has_text='Back to my texts').click()
    own.wait_for_timeout(500)
    check('share_back_to_my_texts', own.locator('textarea').nth(0).input_value().startswith('meus textus primus') and own.locator('textarea').nth(1).input_value().startswith('meus textus secundus') and own.locator('[data-testid=results]').count() == 0)
    own.wait_for_timeout(1700)
    own2 = ctx4.new_page()  # the app opened from the link: the draft is what would be lost
    own2.goto(link, wait_until='networkidle')
    own2.wait_for_selector('[data-testid=results]', timeout=90000)
    own2.wait_for_timeout(600)
    own2.locator('[data-testid=toasts] button', has_text='Back to my texts').click()
    own2.wait_for_timeout(500)
    check('share_back_to_my_draft', own2.locator('textarea').nth(0).input_value().startswith('meus textus primus') and own2.locator('[data-testid=results]').count() == 0)

    # from the palette, before any collation; too long for a link
    pg4 = ctx2.new_page()
    pg4.goto(URL, wait_until='networkidle')
    set_texts(pg4, ALPHA, BETA)
    pg4.locator('body').click(position={'x': 5, 'y': 400})
    pg4.keyboard.press('Control+k')
    pg4.keyboard.type('Copy a link')
    pg4.keyboard.press('Enter')
    pg4.wait_for_timeout(600)
    l2 = pg4.evaluate('navigator.clipboard.readText()')
    check('share_from_palette', '#c=' in l2 and 'Link copied' in pg4.locator('[data-testid=toasts]').inner_text(), pg4.locator('[data-testid=toasts]').inner_text()[:80])
    noise = pg4.evaluate("() => Array.from({length: 30000}, () => Math.random().toString(36).slice(2, 9)).join(' ')")
    pg4.evaluate("() => navigator.clipboard.writeText('unchanged')")
    # (a witness this long is shown as a preview, not a textarea: fill β first, then α)
    pg4.locator('textarea').nth(1).fill(noise[::-1])
    pg4.locator('textarea').nth(0).fill(noise)
    pg4.wait_for_timeout(400)
    pg4.locator('body').click(position={'x': 5, 'y': 400})
    pg4.keyboard.press('Control+k')
    pg4.keyboard.type('Copy a link')
    pg4.keyboard.press('Enter')
    pg4.wait_for_timeout(1500)
    check('share_too_long', 'too long' in pg4.locator('[data-testid=toasts]').inner_text() and pg4.evaluate('navigator.clipboard.readText()') == 'unchanged', pg4.locator('[data-testid=toasts]').inner_text()[:90])

    # ── 6. notice after an update ──
    pg5 = ctx2.new_page()
    pg5.goto(URL, wait_until='networkidle')
    pg5.evaluate("localStorage.setItem('icoma-seen-version', '3.0.0')")
    pg5.reload(wait_until='networkidle')
    pg5.wait_for_timeout(500)
    t5 = pg5.locator('[data-testid=toasts]').inner_text()
    check('update_notice', 'updated to v' in t5, t5[:80])
    pg5.locator('[data-testid=toasts] button').first.click()
    pg5.wait_for_timeout(300)
    version = re.search(r'v(\d+\.\d+\.\d+)', t5).group(1) if re.search(r'v(\d+\.\d+\.\d+)', t5) else '?'
    check('update_notice_opens_changelog', pg5.locator('h3', has_text=f'v{version}').count() >= 1 and pg5.evaluate("localStorage.getItem('icoma-seen-version')") == version, version)
    pg5.reload(wait_until='networkidle')
    pg5.wait_for_timeout(400)
    check('update_notice_once', 'updated' not in pg5.locator('[data-testid=toasts]').inner_text())

    # ── 7. texts without line breaks: the index says how to get references ──
    pg6 = ctx.new_page()
    pg6.goto(URL, wait_until='networkidle')
    pick_example(pg6, 'Latin')
    run(pg6)
    pg6.locator('[data-tab=findings]').click()
    pg6.wait_for_timeout(600)
    check('index_without_lines', pg6.locator('[data-testid=idx-norefs]').count() == 1 and pg6.locator('[data-testid=idx-row]').count() >= 1 and re.match(r'^\d', pg6.locator('[data-testid=idx-ref]').first.inner_text()) is not None)
    pg6.close()

    # ── 8. a long witness: words in blocks the reader has not drawn are found and brought into view ──
    filler = ' '.join(f'verbum{i} sermo{i} dictum{i}' for i in range(900))
    long_a = filler + ' et tandem apparuit hippopotamus magnus in flumine'
    long_b = 'Narratur quod tandem apparuit hippopotamus magnus in flumine. ' + ' '.join(f'aliud{i} verbum{i}' for i in range(700))
    pg7 = ctx.new_page()
    pg7.goto(URL, wait_until='networkidle')
    set_texts(pg7, long_a, long_b)
    run(pg7)
    before = pg7.evaluate("() => document.body.innerText.includes('hippopotamus magnus in flumine') && !![...document.querySelectorAll('[data-token-index]')].find(e => e.textContent === 'hippopotamus' && e.closest('[role=region]') === document.querySelectorAll('[role=region][tabindex]')[0])")
    c = find(pg7, 'hippopotamus')
    pg7.locator('[data-testid=reader-find]').press('Enter')
    pg7.wait_for_timeout(1200)
    shown = pg7.evaluate("() => { const el = document.querySelector('.pv-find-cur'); if (!el) return null; const pane = el.closest('[role=region]'); const a = el.getBoundingClientRect(), b = pane.getBoundingClientRect(); return {text: el.textContent, inside: a.top >= b.top && a.bottom <= b.bottom}; }")
    check('find_in_unmounted_block', (not before) and 'α 1' in c and 'β 1' in c and shown and shown['text'] == 'hippopotamus' and shown['inside'], [before, c, shown])
    pg7.close()

    # ── 9. phone ──
    m = b.new_context(viewport={'width': 390, 'height': 844}, has_touch=True, permissions=['clipboard-read', 'clipboard-write'])
    m.add_init_script(INIT)
    mp = m.new_page()
    mp.on('pageerror', lambda e: errs.append('pageerror(m): ' + str(e)[:300]))
    mp.goto(URL, wait_until='networkidle')
    set_texts(mp, ALPHA, BETA)
    run(mp)
    find(mp, 'verbum')
    mp.locator('[data-testid=find-list-toggle]').click()
    mp.wait_for_timeout(300)
    mp.locator('[data-testid=conc-row]').nth(1).click()
    mp.wait_for_timeout(400)
    s = mp.evaluate(OUTSIDE)
    check('phone_find_in_window', not s['bad'] and not s['hscroll'] and mp.locator('[data-testid=conc-row]').count() == 6, s)
    mp.screenshot(path=f'{OUT}/phone-find.png')
    mp.add_script_tag(content=AXE)
    v = mp.evaluate(AXE_RUN)
    check('phone_axe_find', not v, v)
    mp.locator('[data-tab=findings]').click()
    mp.wait_for_timeout(600)
    mp.locator('[data-testid=index-locorum]').scroll_into_view_if_needed()
    s = mp.evaluate(OUTSIDE)
    check('phone_index_in_window', not s['bad'] and not s['hscroll'] and mp.locator('[data-testid=idx-row]').count() >= 4, s)
    mp.screenshot(path=f'{OUT}/phone-index.png')
    mp.add_script_tag(content=AXE)
    v = mp.evaluate(AXE_RUN)
    check('phone_axe_index', not v, v)

    # ── 10. reference labels are citations, not text ──
    INIT_DEFAULT = ("if(!sessionStorage.getItem('i')){sessionStorage.setItem('i','1');localStorage.clear();"
                    "localStorage.setItem('icoma-onboarding-dismissed','true');localStorage.setItem('icoma-ai-setup-done','skip');"
                    "localStorage.setItem('icoma-auto-collapse','false');}")
    lctx = b.new_context(viewport={'width': 1440, 'height': 900}, accept_downloads=True, permissions=['clipboard-read', 'clipboard-write'])
    lctx.add_init_script(INIT_DEFAULT)
    lp = lctx.new_page()
    lp.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)[:300]))
    lp.on('console', lambda m: errs.append(m.text[:200]) if m.type == 'error' and 'favicon' not in m.text and '404' not in m.text else None)
    lp.goto(URL, wait_until='networkidle')
    pick_example(lp, 'Latin (Gospel')
    # the option is on by default; first collate with the labels as words, as earlier versions did
    lp.locator('[data-testid=advanced-toggle]').click() if lp.locator('[data-testid=labels-cite]').count() == 0 else None
    lp.wait_for_timeout(300)
    opt = lp.locator('[data-testid=labels-cite]')
    check('labels_option_default_on', opt.count() == 1 and opt.is_checked())
    opt.uncheck()
    run(lp)
    note = lp.locator('[data-testid=labels-note]').inner_text()
    # the token count under the figures: "α 173" and "β 140" (S: and T: until 3.13.3)
    pills = lambda page: [int(''.join(ch for ch in page.locator(f'[data-testid=tokens-{w}]').inner_text() if ch.isdigit())) for w in 'ab']  # noqa: E731
    as_text_tokens = pills(lp)
    check('labels_as_text_result', 'collated as words' in note and as_text_tokens == [201, 146] and lp.locator('.pv-ref').count() == 0 and json.loads(lp.evaluate("localStorage.getItem('icoma-config')")).get('labelsAsText') is True, [note, as_text_tokens])
    # a verdict on the exact quotation of 1:1, given while the labels still count as words
    lp.locator('[data-tab=overview]').click()
    lp.wait_for_timeout(500)
    cards = lp.locator('[data-match-index]')
    first_ref = lp.locator('[data-testid=card-refs]').first.inner_text()
    lp.locator('[data-match-index="0"]').first.click()
    lp.keyboard.press('y')
    lp.wait_for_timeout(700)
    check('labels_as_text_verdict', first_ref.replace(' ', '') in ('1:1↔§1',) and lp.locator('[data-testid=review-progress]').inner_text().startswith('1 /'), [first_ref, lp.locator('[data-testid=review-progress]').inner_text()])
    store = json.loads(lp.evaluate("localStorage.getItem('icoma-reviews')"))
    check('labels_review_store_plain_key', len(store) == 1 and not list(store)[0].endswith('~L'), list(store))

    # now as citations (the note's own switch): the labels leave the collation, the verdict comes along
    lp.locator('[data-testid=labels-switch]').click()
    lp.wait_for_timeout(2500)
    note = lp.locator('[data-testid=labels-note]').inner_text()
    check('labels_cited_note', '14 in α' in note and '6 in β' in note and 'citations' in note, note)
    check('labels_cited_tokens', pills(lp) == [173, 140], pills(lp))
    check('labels_cited_config', 'labelsAsText' not in json.loads(lp.evaluate("localStorage.getItem('icoma-config')")))
    lp.wait_for_timeout(600)
    store = json.loads(lp.evaluate("localStorage.getItem('icoma-reviews')"))
    moved = [k for k in store if k.endswith('~L')]
    check('labels_review_carried_over', lp.locator('[data-testid=review-progress]').inner_text().startswith('1 /') and len(moved) == 1 and list(store[moved[0]]['r'])[0].startswith('0+'), [lp.locator('[data-testid=review-progress]').inner_text(), {k: list(v['r']) for k, v in store.items()}])
    # no label in any wording
    lp.locator('[data-tab=findings]').click()
    lp.wait_for_timeout(600)
    path = download(lp, lambda: lp.get_by_role('button', name='CSV · matches').first.click())
    mrows = list(csv.DictReader(io.StringIO(open(path, encoding='utf-8-sig').read())))
    check('labels_not_in_wordings', len(mrows) >= 5 and not any(re.search(r'\d|§', r['alpha_text'] + r['beta_text']) for r in mrows), [r['alpha_text'][:40] for r in mrows])
    check('labels_refs_in_csv', mrows[0]['alpha_ref'].startswith('1:') and mrows[0]['beta_ref'].startswith('§'), [mrows[0]['alpha_ref'], mrows[0]['beta_ref']])
    # the index goes verse by verse, also where one alignment runs through several verses
    irefs = lp.locator('[data-testid=idx-ref]').all_inner_texts()
    check('index_verse_by_verse', len(irefs) >= 8 and all(re.fullmatch(r'1:\d+', r) for r in irefs) and '1:4' in irefs and '1:5' in irefs, irefs)
    ipar = lp.locator('[data-testid=idx-row]').nth(irefs.index('1:4')).locator('[data-testid=idx-parallel]').first
    ipar.click()
    lp.wait_for_timeout(400)
    check('index_verse_selects', '§ 3' in ipar.inner_text() and ipar.get_attribute('aria-pressed') == 'true' and lp.locator('[data-testid=stepper-actions]').count() == 1, ipar.inner_text())
    # the reader shows the labels as verse numbers; they are not words
    lp.locator('[data-tab=reader]').click()
    lp.wait_for_timeout(600)
    marks = lp.locator('.pv-ref').all_inner_texts()
    check('reader_verse_numbers', marks[:3] == ['1:1', '1:2', '1:3'] and marks[14:] == ['§ 1', '§ 2', '§ 3', '§ 4', '§ 5', '§ 6'] and lp.locator('.pv-ref[data-token-index]').count() == 0, marks)
    first_word = lp.locator('[data-testid=pv-text-A] [data-token-index]').first.inner_text()
    check('reader_first_word_is_text', first_word == 'In' and lp.locator('[data-testid=pv-text-A]').get_attribute('dir') is None, first_word)
    # a reference in the search box goes to its verse; a number is no word of the texts any more
    c = find(lp, '1:6')
    lp.locator('[data-testid=reader-find]').press('Enter')
    lp.wait_for_timeout(500)
    cur = lp.locator('.pv-find-cur').all_inner_texts()
    check('find_reference', 'α 1' in c and 'β 0' in c and cur == ['Fuit'], [c, cur])
    c = find(lp, '§ 3')
    check('find_reference_section', 'α 0' in c and 'β 1' in c, c)
    c = find(lp, 'verbum')
    check('find_word_still_first', 'α 4' in c and 'β 5' in c, c)
    find(lp, '')
    lp.add_script_tag(content=AXE)
    v = lp.evaluate(AXE_RUN)
    check('axe_labels', not v, v)
    lp.locator('[data-testid=labels-note]').scroll_into_view_if_needed()
    lp.screenshot(path=f'{OUT}/labels-cited.png')
    # exports: the report says how the labels were treated, TEI gives them as milestones,
    # the package and the link say which way the review counts
    lp.locator('[data-testid=export-button]').click()
    lp.wait_for_timeout(400)
    path = download(lp, lambda: lp.locator('[data-export=md]').click())
    md = open(path, encoding='utf-8').read()
    check('report_labels_row', re.search(r'References at line start \| citations, left out of the collation \(α: 28 tokens, β: 6 tokens\)', md) is not None, [ln for ln in md.split('\n') if 'References' in ln])
    path = download(lp, lambda: lp.locator('[data-export=tei]').click())
    tei = open(path, encoding='utf-8').read()
    check('tei_milestones', '<milestone unit="section" n="1:1"/><w xml:id="a1">In</w>' in tei and '<milestone unit="section" n="§ 1"/><w xml:id="b1">Evangelista</w>' in tei and tei.count('<milestone ') == 20 and 'are citations, not tokens' in tei)
    path = download(lp, lambda: lp.locator('[data-export=package]').click())
    z = zipfile.ZipFile(path)
    rj = json.loads(z.read([n for n in z.namelist() if n.endswith('/review.json')][0]))
    check('package_review_label_free', rj.get('labels') == 'excluded' and len(rj['reviews']) == 1 and list(rj['reviews'])[0].startswith('0+'), rj)
    lp.locator('[data-testid=xc-share]').click()
    lp.wait_for_timeout(500)
    link = lp.evaluate('navigator.clipboard.readText()')
    close_export(lp)
    # the package opened elsewhere: verdict in place after the collation
    octx = b.new_context(viewport={'width': 1440, 'height': 900})
    octx.add_init_script(INIT_DEFAULT)
    op = octx.new_page()
    op.goto(URL, wait_until='networkidle')
    op.locator('[data-testid=package-input]').set_input_files(path)
    op.wait_for_selector('[data-testid=results]', timeout=90000)
    op.wait_for_timeout(1800)
    st2 = json.loads(op.evaluate("localStorage.getItem('icoma-reviews')"))
    check('package_review_restored', op.locator('[data-testid=review-progress]').inner_text().startswith('1 /') and all(k.endswith('~L') for k in st2), [op.locator('[data-testid=review-progress]').inner_text(), list(st2)])
    op.close()
    # and the link
    op2 = octx.new_page()
    op2.goto(link, wait_until='networkidle')
    op2.wait_for_selector('[data-testid=results]', timeout=90000)
    op2.wait_for_timeout(1800)
    check('share_review_label_free', op2.locator('[data-testid=review-progress]').inner_text().startswith('1 /') and pills(op2) == [173, 140], op2.locator('[data-testid=review-progress]').inner_text())
    octx.close()
    # back to "as text" with the switch: the verdict follows in that direction too
    lp.locator('[data-testid=labels-switch]').click()
    lp.wait_for_timeout(2500)
    check('labels_back_as_text', 'collated as words' in lp.locator('[data-testid=labels-note]').inner_text() and pills(lp) == [201, 146] and lp.locator('[data-testid=review-progress]').inner_text().startswith('1 /'), lp.locator('[data-testid=review-progress]').inner_text())
    lctx.close()

    # ── 11. a right-to-left witness runs from right to left in the reader ──
    HEB_A = "\n".join(["1 בראשית ברא אלהים את השמים ואת הארץ", "2 והארץ היתה תהו ובהו וחשך על פני תהום ורוח אלהים מרחפת על פני המים", "3 ויאמר אלהים יהי אור ויהי אור"])
    HEB_B = "\n".join(["§ 1 הכתוב אומר בראשית ברא אלהים את השמים ואת הארץ וזה ראש הדברים", "§ 2 ועוד נאמר ויאמר אלהים יהי אור ויהי אור ומכאן למדנו"])
    rctx = b.new_context(viewport={'width': 1440, 'height': 900})
    rctx.add_init_script(INIT_DEFAULT)
    rp = rctx.new_page()
    rp.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)[:300]))
    rp.goto(URL, wait_until='networkidle')
    set_texts(rp, HEB_A, HEB_B)
    run(rp)
    rp.locator('[data-tab=reader]').click()
    rp.wait_for_timeout(600)
    geo = rp.evaluate("""() => { const w = [...document.querySelectorAll('[data-testid=pv-text-A] [data-token-index]')].slice(0, 2).map(e => e.getBoundingClientRect().left);
      const m = document.querySelector('[data-testid=pv-text-A] .pv-ref'); return { firstRightOfSecond: w[0] > w[1], mark: m.textContent, markRightOfFirst: m.getBoundingClientRect().left > w[0] }; }""")
    check('rtl_reader_direction', rp.locator('[data-testid=pv-text-A]').get_attribute('dir') == 'rtl' and rp.locator('[data-testid=pv-text-B]').get_attribute('dir') == 'rtl' and geo['firstRightOfSecond'] and geo['markRightOfFirst'], geo)
    check('rtl_labels_ltr', rp.locator('[data-testid=pv-text-B] .pv-ref').first.inner_text() == '§ 1' and rp.locator('[data-testid=pv-text-B] .pv-ref').first.evaluate("e => getComputedStyle(e).direction") == 'ltr')
    rp.screenshot(path=f'{OUT}/reader-rtl.png')
    rctx.close()

    b.close()

fails = [k for k, v in R.items() if v is not True and not (isinstance(v, dict) and v.get('ok'))]
print(json.dumps({'R': R, 'FAILS': fails, 'errors': errs}, ensure_ascii=False, indent=1))
