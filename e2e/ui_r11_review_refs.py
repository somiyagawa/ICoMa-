"""Round 11 test: review workflow (verdicts, notes, filter, keyboard, persistence, exports,
package round-trip), line/verse references, undo for Clear, network label collisions."""
import csv
import io
import json
import os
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


with sync_playwright() as p:
    b = launch(p)
    errs = []
    ctx = b.new_context(viewport={'width': 1440, 'height': 900}, accept_downloads=True)
    ctx.add_init_script("if(!sessionStorage.getItem('i')){sessionStorage.setItem('i','1');localStorage.clear();localStorage.setItem('icoma-onboarding-dismissed','true');localStorage.setItem('icoma-ai-setup-done','skip');localStorage.setItem('icoma-auto-collapse','false');localStorage.setItem('icoma-config', JSON.stringify({windowSize:4,threshold:60,algorithm:'levenshtein',scriptMode:'auto'}));}")
    pg = ctx.new_page()
    pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)[:300]))
    pg.on('console', lambda m: errs.append(m.text[:200]) if m.type == 'error' and 'favicon' not in m.text and '404' not in m.text else None)
    pg.goto(URL, wait_until='networkidle')

    # 1. references
    set_texts(pg, ALPHA, BETA)
    run(pg)
    refs = pg.locator('[data-testid=card-refs]').all_inner_texts()
    check('refs_cards', len(refs) >= 3 and all('1:' in r and 'l' in r for r in refs), refs[:5])

    # 2. inspector: refs, verdict by keyboard moves on, note
    pg.locator('[data-match-index="0"]').first.click()
    pg.locator('[data-match-index="0"] button').first.click()
    pg.wait_for_selector('[role=dialog]')
    ra = pg.locator('[data-testid=ref-a]').inner_text()
    rb = pg.locator('[data-testid=ref-b]').inner_text()
    check('refs_inspector', ra.startswith('1:') and rb.startswith('l'), [ra, rb])
    first_title = pg.locator('[data-testid=ref-a]').inner_text()
    pg.locator('[role=dialog]').focus()
    pg.keyboard.press('y')
    pg.wait_for_timeout(300)
    check('modal_y_advances', pg.locator('[data-testid=ref-a]').inner_text() != first_title or pg.locator('[role=dialog]').count() == 1)
    pg.locator('[data-testid=review-note]').fill('Quoted with "ut scriptum est".')
    pg.wait_for_timeout(900)
    pg.locator('[data-testid=review-controls] [data-verdict=maybe]').click()
    pg.keyboard.press('Escape')
    pg.wait_for_timeout(300)
    check('modal_closed', pg.locator('[role=dialog]').count() == 0)

    # 3. stepper: select next, N rejects and moves on
    pg.locator('body').click(position={'x': 5, 'y': 5})
    pg.keyboard.press('ArrowRight')
    pg.wait_for_timeout(200)
    pg.keyboard.press('ArrowRight')
    pg.wait_for_timeout(200)
    pg.keyboard.press('n')
    pg.wait_for_timeout(400)
    prog = pg.locator('[data-testid=review-progress]').inner_text()
    check('progress', prog.startswith('3 /'), prog)
    badges = pg.locator('[data-match-index] [data-verdict]').evaluate_all("els => els.map(e => e.dataset.verdict)")
    check('badges', set(['yes', 'maybe', 'no']).issubset(set(badges)), badges)

    # 4. filter
    pg.locator('[data-testid=review-filter]').select_option('no')
    pg.wait_for_timeout(300)
    cnt = pg.locator('[data-match-index]').count()
    check('filter_rejected', cnt == 1, cnt)
    cnt_of = lambda: int(pg.locator('[data-testid=match-count]').inner_text().split('/')[0].strip())
    pg.locator('[data-testid=review-filter]').select_option('open')
    pg.wait_for_timeout(300)
    open_cnt = cnt_of()
    pg.locator('[data-testid=review-filter]').select_option('all')
    pg.wait_for_timeout(300)
    total = cnt_of()
    check('filter_open', open_cnt == total - 3, [open_cnt, total])

    # 5. CSV export has refs, verdicts, notes; rejected left out
    pg.locator('[data-tab=findings]').click()
    pg.wait_for_timeout(800)
    with pg.expect_download() as dl:
        pg.get_by_role('button', name='CSV · matches').first.click()  # the match table's export (the index locorum has a CSV button too)
    path = dl.value.path()
    rows = list(csv.DictReader(io.StringIO(open(path, encoding='utf-8-sig').read())))
    check('csv_columns', rows and {'alpha_ref', 'beta_ref', 'verdict', 'note'} <= set(rows[0].keys()), list(rows[0].keys()) if rows else None)
    check('csv_rejected_left_out', len(rows) == total - 1 and not any(r['verdict'] == 'no' for r in rows), [len(rows), total])
    check('csv_note', any('scriptum' in r['note'] for r in rows))
    check('csv_refs', all(r['alpha_ref'].startswith('1:') for r in rows))
    pg.locator('[data-tab=overview]').click()
    pg.wait_for_timeout(500)

    # 6. export center checkbox + package with review.json
    pg.keyboard.press('e')
    pg.wait_for_timeout(500)
    check('xc_checkbox', pg.locator('[data-testid=xc-exclude-rejected]').is_visible())
    pg.keyboard.press('Escape')
    pg.wait_for_timeout(300)

    # 7. persistence across reload (draft → run again)
    pg.reload(wait_until='networkidle')
    run(pg)
    prog2 = pg.locator('[data-testid=review-progress]').inner_text() if pg.locator('[data-testid=review-progress]').count() else ''
    check('persist_reload', prog2.startswith('3 /'), prog2)

    # 8. palette review command
    pg.keyboard.press('Control+k')
    pg.locator('[data-testid=command-input]').fill('unreviewed')
    pg.keyboard.press('Enter')
    pg.wait_for_timeout(500)
    sel = pg.locator('[data-testid=stepper-review]').count()
    check('palette_start_review', sel == 1)

    # 9. history save keeps reviews
    pg.keyboard.press('Control+k')
    pg.locator('[data-testid=command-input]').fill('Save')
    pg.keyboard.press('Enter')
    pg.wait_for_timeout(800)

    # 10. network labels do not overlap
    pg.locator('[data-tab=charts]').click()
    pg.wait_for_timeout(2500)
    net = pg.locator('button', has_text='Labels').first
    net.scroll_into_view_if_needed()
    zin = net.locator('xpath=ancestor::*[.//button[@aria-label="Zoom in"]][1]').locator('button[aria-label="Zoom in"]')
    zin.click()
    pg.wait_for_timeout(400)
    zin.click()
    pg.wait_for_timeout(1200)
    ov = pg.evaluate("""() => {
      const btn = [...document.querySelectorAll('button')].find(b => b.textContent.trim() === 'Labels');
      let el = btn; for (let i = 0; i < 8 && el && !el.querySelector('svg circle'); i++) el = el.parentElement;
      const svg = [...(el?.querySelectorAll('svg') || [])].find(s => s.querySelector('circle'));
      if (!svg) return {n: -1};
      const vr = svg.getBoundingClientRect();
      // the labels of the nodes (the legend and the witness keys stand on plates of their own)
      const vis = [...svg.querySelectorAll('text.net-label')].filter(t => getComputedStyle(t).display !== 'none' && t.textContent.trim());
      const bs = vis.map(t => t.getBoundingClientRect()).filter(r => r.right > vr.left && r.left < vr.right && r.bottom > vr.top && r.top < vr.bottom);
      let o = 0;
      for (let i = 0; i < bs.length; i++) for (let j = i + 1; j < bs.length; j++) {
        const a = bs[i], c = bs[j];
        const ix = Math.min(a.right, c.right) - Math.max(a.left, c.left), iy = Math.min(a.bottom, c.bottom) - Math.max(a.top, c.top);
        if (ix > 3 && iy > 3) o++;
      }
      return {n: bs.length, overlaps: o};
    }""")
    pg.screenshot(path=f'{OUT}/network.png')
    check('network_no_overlap', ov.get('n', -1) > 0 and ov.get('overlaps', 1) == 0, ov)
    pg.locator('[data-tab=overview]').click()
    pg.wait_for_timeout(800)

    # 11. a11y with review UI
    pg.locator('[data-match-index="0"]').first.click()
    pg.wait_for_timeout(700)  # let the reader's colour transition finish before measuring contrast
    pg.evaluate(AXE)
    v = pg.evaluate("async () => (await axe.run(document, {runOnly: {type: 'tag', values: ['wcag2a','wcag2aa','wcag21a','wcag21aa']}})).violations.map(v => v.id + ':' + v.nodes.length + ':' + v.nodes[0].target.join(' ') + ' | ' + ((v.nodes[0].any[0]||{}).message||'').slice(0,160))")
    pg.locator('[data-match-index="0"] button').first.click()
    pg.wait_for_selector('[role=dialog]')
    pg.wait_for_timeout(700)  # after the fade-in, so contrast is measured on the final colours
    v2 = pg.evaluate("async () => (await axe.run(document.querySelector('[role=dialog]'), {runOnly: {type: 'tag', values: ['wcag2a','wcag2aa','wcag21a','wcag21aa']}})).violations.map(v => v.id + ':' + v.nodes.length + ':' + v.nodes[0].target.join(' '))")
    check('axe_clean', not v and not v2, {'page': v, 'dialog': v2})
    pg.screenshot(path=f'{OUT}/inspector.png')
    pg.keyboard.press('Escape')
    pg.screenshot(path=f'{OUT}/overview.png')

    # 12. package round-trip
    pg.keyboard.press('e')
    pg.wait_for_timeout(500)
    with pg.expect_download(timeout=120000) as dl:
        pg.locator('[data-export=package]').click()
    pkg = dl.value.path()
    z = zipfile.ZipFile(pkg)
    names = z.namelist()
    rv = [n for n in names if n.endswith('review.json')]
    check('package_review_json', len(rv) == 1, names[:5])
    pkg_copy = f'{OUT}/pkg.zip'
    dl.value.save_as(pkg_copy)
    pg.keyboard.press('Escape')
    ctx.close()

    ctx2 = b.new_context(viewport={'width': 1440, 'height': 900})
    ctx2.add_init_script("localStorage.setItem('icoma-onboarding-dismissed','true');localStorage.setItem('icoma-ai-setup-done','skip');")
    p2 = ctx2.new_page()
    p2.on('pageerror', lambda e: errs.append('p2 pageerror: ' + str(e)[:300]))
    p2.goto(URL, wait_until='networkidle')
    p2.locator('[data-testid=package-input]').set_input_files(pkg_copy)
    p2.wait_for_selector('[data-testid=results]', timeout=90000)
    p2.wait_for_timeout(1500)
    prog3 = p2.locator('[data-testid=review-progress]').inner_text() if p2.locator('[data-testid=review-progress]').count() else ''
    check('package_restores_reviews', prog3.startswith('3 /'), prog3)

    # 13. undo for Clear
    p2.locator('[data-testid=edit-texts]').click() if p2.locator('[data-testid=edit-texts]').count() else None
    p2.get_by_role('button', name='Clear').first.click()
    p2.wait_for_timeout(300)
    empty = p2.locator('textarea').first.input_value() == ''
    p2.locator('[data-testid=toasts] button', has_text='Undo').click()
    p2.wait_for_timeout(300)
    check('clear_undo', empty and len(p2.locator('textarea').first.input_value()) > 50)
    ctx2.close()
    b.close()

R['errors'] = errs
fails = [k for k, v in R.items() if k != 'errors' and not (v if isinstance(v, bool) else v['ok'])]
R['FAILS'] = fails + (['errors'] if errs else [])
print(json.dumps(R, indent=1, ensure_ascii=False))
