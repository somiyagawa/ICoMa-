"""Round 23 test: the default names of the witnesses, and the reader's search normalised as the
collation was (both decided by the author on 2026-12-15).

Witness names
- A witness without a name of its own has an empty name field whose placeholder is “Witness α /
  β” in the interface language; the figures, the token count, the History, the reports and the
  link call it so, and follow the interface language when it changes (a report: its own language).
- A name typed is used everywhere; cleared, the default comes back.
- The English defaults of ICoMa ≤ 3.13.5 (“Source Text”, “Target Text”) in a draft or a link are
  read as no name; a name of the reader's own in a draft or a link is kept.
- A research package records an unnamed witness (`unnamed: true`, the name in the report's
  language) and reopens it without a name; a named witness keeps its name.

Normalised as collated
- A third way of comparing in the search bar (`find-collated`), exclusive with Exact form: case
  ignored and the collation's own normalisation applied to text and query (Coptic spellings:
  ϯⲛⲟⲩ finds ⲧⲓⲛⲟⲩ, ⲡⲉⲓⲣⲱⲙⲉ finds ⲡⲓⲣⲱⲙⲉ; no profile for marks: ϩⲛ̄ is not ϩⲛ).
- The normalisation is that of the result shown, not settings changed since; collating again
  takes the new one. The tooltip names it; the hint and the concordance's summary say the option
  is on; the choice is remembered in the browser (`icoma-find-form`).
- The six other interface languages; the reader's help; keyboard; axe-core at 1440 px and 390 px;
  nothing outside the window on the phone.
"""
import base64
import json
import os
import sys
import time
import zipfile
import zlib

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from playwright.sync_api import sync_playwright  # noqa: E402

from icoma_helpers import axe_source, launch  # noqa: E402

OUT = sys.argv[1]
URL = sys.argv[2] if len(sys.argv) > 2 else 'http://127.0.0.1:3000/'
os.makedirs(OUT, exist_ok=True)
R = {}
AXE = axe_source()

ALPHA = ("In principio erat verbum et verbum erat apud deum et deus erat verbum. Hoc erat in principio apud deum. "
         "Omnia per ipsum facta sunt et sine ipso factum est nihil quod factum est.")
BETA = ("Evangelista dicit quod in principio erat verbum et verbum erat apud deum, et addit: omnia per ipsum facta sunt "
        "et sine ipso factum est nihil.")
# Coptic: the same phrase with ϯ / ⲧⲓ, ⲉⲓ / ⲓ and a supralinear stroke written in α only
COP_A = "ⲁⲩⲱ ϯⲛⲟⲩ ⲁⲛⲟⲕ ϯⲥⲟⲟⲩⲛ ⲙ̄ⲡⲉⲓⲣⲱⲙⲉ ϩⲛ̄ ⲧⲡⲟⲗⲓⲥ ⲛ̄ⲧⲉ ⲡⲛⲟⲩⲧⲉ ⲁⲩⲱ ⲁϥϫⲟⲟⲥ ⲛⲁⲓ ϫⲉ ⲁⲙⲟⲩ ⲛ̄ⲅⲛⲁⲩ ⲉⲡⲙⲁ ⲉⲧⲉⲣⲉⲡⲉⲛϫⲟⲉⲓⲥ ⲛ̄ϩⲏⲧϥ"
COP_B = "ⲁⲩⲱ ⲧⲓⲛⲟⲩ ⲁⲛⲟⲕ ⲧⲓⲥⲟⲟⲩⲛ ⲙ̄ⲡⲓⲣⲱⲙⲉ ϩⲛ ⲧⲡⲟⲗⲓⲥ ⲛ̄ⲧⲉ ⲡⲛⲟⲩⲧⲉ ⲁⲩⲱ ⲁϥϫⲟⲟⲥ ⲛⲁⲓ ϫⲉ ⲁⲙⲟⲩ ⲛ̄ⲅⲛⲁⲩ ⲉⲡⲙⲁ ⲉⲧⲉⲣⲉⲡⲉⲛϫⲟⲉⲓⲥ ⲛ̄ϩⲏⲧϥ"

AXE_RUN = ("async () => (await axe.run(document, {runOnly: {type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']}}))"
           ".violations.map(x => x.id + ' ' + x.nodes.length + ' ' + (x.nodes[0].target || []).join(' ').slice(0, 90))")
OUTSIDE = r"""() => { const vw = document.documentElement.clientWidth, bad = [];
  for (const el of document.querySelectorAll('[data-testid=find-status] *, [data-testid=concordance] *, [data-testid=name-a], [data-testid=name-b]')) {
    if (el.closest('.conc-before') && !el.classList.contains('conc-before')) continue;
    const r = el.getBoundingClientRect(); if (r.width && (r.left < -1 || r.right > vw + 1)) bad.push(el.tagName + ' ' + Math.round(r.left) + '–' + Math.round(r.right)); }
  const sw = document.documentElement.scrollWidth; return {bad: bad.slice(0, 5), hscroll: sw > vw + 1 ? sw - vw : 0}; }"""
# every text the page shows, the figures' SVG text included
SHOWN = r"""() => document.body.innerText + '\n' + [...document.querySelectorAll('svg text')].map(t => t.textContent).join('\n')"""
FORM = r"""() => ({exact: document.querySelector('[data-testid=find-exact]')?.getAttribute('aria-pressed'),
  collated: document.querySelector('[data-testid=find-collated]')?.getAttribute('aria-pressed'),
  stored: localStorage.getItem('icoma-find-form'), storedExact: localStorage.getItem('icoma-find-exact')})"""

# per language: the default names, the button, and the name of the Coptic profile under Advanced settings
L10N = {
    'ja': ('証拠文本 α', '証拠文本 β', '照合と同じ正規化', 'コプト語の綴り'),
    'zh': ('证据文本 α', '证据文本 β', '按校勘规范化', '科普特语拼写'),
    'ko': ('증거 텍스트 α', '증거 텍스트 β', '대조와 같은 정규화', '콥트어 철자'),
    'de': ('Textzeuge α', 'Textzeuge β', 'Normalisiert wie bei der Kollation', 'Koptische Schreibungen'),
    'la': ('Testis α', 'Testis β', 'Normalizatio collationis', 'Scripturae Copticae'),
    'it': ('Testimone α', 'Testimone β', 'Normalizzazione della collazione', 'Grafie copte'),
}


def check(name, cond, info=None):
    R[name] = bool(cond) if info is None else {'ok': bool(cond), 'info': info}


def init(lang='en', norm=None, draft=None, form=None):
    cfg = {'windowSize': 4, 'threshold': 60, 'algorithm': 'levenshtein', 'scriptMode': 'auto'}
    if norm:
        cfg['normalize'] = norm
    extra = ''
    if draft is not None:
        extra += f"localStorage.setItem('icoma-draft', {json.dumps(json.dumps(draft, ensure_ascii=False))});"
    if form is not None:
        extra += f"localStorage.setItem('icoma-find-form', '{form}');"
    return ("if(!sessionStorage.getItem('i')){sessionStorage.setItem('i','1');localStorage.clear();"
            "localStorage.setItem('icoma-onboarding-dismissed','true');localStorage.setItem('icoma-ai-setup-done','skip');"
            f"localStorage.setItem('icoma-auto-collapse','false');localStorage.setItem('icoma-lang','{lang}');"
            f"localStorage.setItem('icoma-config', {json.dumps(json.dumps(cfg))});{extra}}}")


def page(b, errs, lang='en', url=None, **kw):
    viewport = kw.pop('viewport', {'width': 1440, 'height': 900})
    ctx = b.new_context(viewport=viewport, accept_downloads=True, **{k: v for k, v in kw.items() if k in ('is_mobile', 'has_touch', 'device_scale_factor')})
    ctx.add_init_script(init(lang, kw.get('norm'), kw.get('draft'), kw.get('form')))
    pg = ctx.new_page()
    pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)[:300]))
    pg.on('console', lambda m: errs.append(m.text[:200]) if m.type == 'error' and 'favicon' not in m.text and '404' not in m.text else None)
    pg.goto(url or URL, wait_until='networkidle')
    return ctx, pg


def fill(pg, a, b):
    if pg.locator('textarea').count() == 0:
        pg.locator('[data-testid=edit-texts]').click()
        pg.wait_for_timeout(300)
    tas = pg.locator('textarea')
    tas.nth(0).fill(a)
    tas.nth(1).fill(b)


def collate(pg, a=None, b=None):
    if a is not None:
        fill(pg, a, b)
    pg.locator('body').click(position={'x': 5, 'y': 400})
    pg.keyboard.press('Control+Enter')
    pg.wait_for_selector('[data-testid=results]', timeout=120000)
    pg.wait_for_timeout(1200)


def find(pg, q):
    f = pg.locator('[data-testid=reader-find]')
    f.scroll_into_view_if_needed()
    f.fill(q)
    pg.wait_for_timeout(250)
    c = pg.locator('[data-testid=find-count]')
    return c.inner_text().strip() if c.count() else ''


def set_lang(pg, code):
    pg.locator('select:has(option[value=ja])').first.select_option(code)
    pg.wait_for_timeout(400)


def download(pg, click):
    with pg.expect_download(timeout=180000) as dl:
        click()
    path = os.path.join(OUT, dl.value.suggested_filename)
    dl.value.save_as(path)
    return path


def close_export(pg):
    pg.wait_for_timeout(700)
    pg.keyboard.press('Escape')
    pg.wait_for_selector('[data-testid=export-center]', state='detached', timeout=8000)


def share_link(state):
    """A link as ICoMa writes it (raw DEFLATE of the JSON, base64url) — for links of earlier versions."""
    c = zlib.compressobj(9, zlib.DEFLATED, -15)
    raw = c.compress(json.dumps({'v': 1, **state}, ensure_ascii=False).encode('utf-8')) + c.flush()
    return URL.split('#')[0] + '#c=' + base64.urlsafe_b64encode(raw).decode().rstrip('=')


def pills(pg):
    return [pg.locator('[data-testid=tokens-a]').get_attribute('title'), pg.locator('[data-testid=tokens-b]').get_attribute('title')]


def main():
    errs = []
    with sync_playwright() as p:
        b = launch(p)

        # ── 1. No names of their own: “Witness α / β” in the interface language ──
        ctx, pg = page(b, errs)
        na, nb = pg.locator('[data-testid=name-a]'), pg.locator('[data-testid=name-b]')
        check('fields_empty_with_placeholders', na.input_value() == '' and nb.input_value() == ''
              and na.get_attribute('placeholder') == 'Witness α' and nb.get_attribute('placeholder') == 'Witness β',
              [na.input_value(), na.get_attribute('placeholder'), nb.get_attribute('placeholder')])
        pg.screenshot(path=os.path.join(OUT, 'names_input_1440.png'))
        collate(pg, ALPHA, BETA)
        check('pill_titles_default', pills(pg)[0].startswith('Witness α:') and pills(pg)[1].startswith('Witness β:'), pills(pg))
        shown = pg.evaluate(SHOWN)
        check('figures_name_default', 'Witness α' in shown and 'Witness β' in shown, None)
        check('no_old_default_shown', 'Source Text' not in shown and 'Target Text' not in shown,
              [x for x in ('Source Text', 'Target Text') if x in shown])
        # the interface language changes: so do the names
        set_lang(pg, 'ja')
        check('names_follow_language', pills(pg)[0].startswith('証拠文本 α') and pills(pg)[1].startswith('証拠文本 β')
              and '証拠文本 α' in pg.evaluate(SHOWN), pills(pg))
        fill_needed = pg.locator('[data-testid=name-a]').count() == 0
        if fill_needed:
            pg.locator('[data-testid=edit-texts]').click()
            pg.wait_for_timeout(300)
        check('placeholder_follows_language', pg.locator('[data-testid=name-a]').get_attribute('placeholder') == '証拠文本 α')
        set_lang(pg, 'en')
        # a name of one's own is used; cleared, the default returns
        pg.locator('[data-testid=name-a]').fill('Vulgata')
        pg.wait_for_timeout(300)
        check('own_name_used', pills(pg)[0].startswith('Vulgata:') and pills(pg)[1].startswith('Witness β:') and 'Vulgata' in pg.evaluate(SHOWN), pills(pg))
        pg.locator('[data-testid=name-a]').fill('')
        pg.wait_for_timeout(300)
        check('cleared_name_default', pills(pg)[0].startswith('Witness α:'), pills(pg))
        # the draft keeps no name (not the default)
        pg.wait_for_timeout(1500)
        d = json.loads(pg.evaluate("localStorage.getItem('icoma-draft')") or '{}')
        check('draft_no_name', d.get('an') == '' and d.get('bn') == '', {'an': d.get('an'), 'bn': d.get('bn')})

        # the History calls them by the default names
        hist = pg.locator('button[title="Session History"]').first
        hist.click()
        pg.wait_for_selector('[data-testid=history-entry]', timeout=15000)
        entry = pg.locator('[data-testid=history-entry]').first.inner_text()
        check('history_default_names', 'Witness α' in entry and 'Witness β' in entry and 'Source Text' not in entry, entry[:160])
        pg.keyboard.press('Escape')
        pg.wait_for_timeout(300)

        # ── 2. Reports in their own language; the package remembers that α had no name ──
        pg.locator('[data-testid=name-b]').fill('Evangelium')
        pg.wait_for_timeout(300)
        pg.locator('[data-testid=export-button]').click()
        pg.wait_for_selector('[data-testid=export-center]')
        head = pg.locator('[data-testid=export-center]').inner_text()
        check('export_header_names', 'Witness α · Evangelium' in head, None)
        pg.locator('[data-testid=report-lang]').select_option('de')
        md = open(download(pg, lambda: pg.locator('[data-export=md]').click()), encoding='utf-8').read()
        check('report_default_in_report_language', 'Textzeuge α' in md and 'Evangelium' in md and 'Witness α' not in md and 'Source Text' not in md,
              [x for x in ('Textzeuge α', 'Evangelium', 'Witness α', 'Source Text') if x in md])
        pkg = download(pg, lambda: pg.locator('[data-export=package]').click())
        z = zipfile.ZipFile(pkg)
        settings = json.loads(z.read([n for n in z.namelist() if n.endswith('/settings.json')][0]))
        w = settings['witnesses']
        check('package_records_unnamed', w['alpha'].get('unnamed') is True and w['alpha']['name'] == 'Textzeuge α'
              and 'unnamed' not in w['beta'] and w['beta']['name'] == 'Evangelium', w)
        check('package_file_name', os.path.basename(pkg).startswith('icoma-Textzeuge-α-vs-Evangelium'), os.path.basename(pkg))
        close_export(pg)
        # opened elsewhere, in Japanese: α without a name, β with its own
        ctx2, op = page(b, errs, 'ja')
        op.locator('[data-testid=package-input]').set_input_files(pkg)
        op.wait_for_selector('[data-testid=results]', timeout=90000)
        op.wait_for_timeout(1500)
        if op.locator('[data-testid=name-a]').count() == 0:
            op.locator('[data-testid=edit-texts]').click()
            op.wait_for_timeout(300)
        check('package_reopened_unnamed', op.locator('[data-testid=name-a]').input_value() == '' and op.locator('[data-testid=name-b]').input_value() == 'Evangelium'
              and pills(op)[0].startswith('証拠文本 α'), [op.locator('[data-testid=name-a]').input_value(), op.locator('[data-testid=name-b]').input_value(), pills(op)])
        ctx2.close()
        ctx.close()

        # ── 3. Drafts and links of earlier versions ──
        ctx, pg = page(b, errs, draft={'a': ALPHA, 'b': BETA, 'an': 'Source Text', 'bn': 'Target Text', 't': int(time.time() * 1000)})
        check('old_draft_defaults_dropped', pg.locator('textarea').nth(0).input_value() == ALPHA
              and pg.locator('[data-testid=name-a]').input_value() == '' and pg.locator('[data-testid=name-b]').input_value() == '',
              [pg.locator('[data-testid=name-a]').input_value(), pg.locator('[data-testid=name-b]').input_value()])
        ctx.close()
        ctx, pg = page(b, errs, draft={'a': ALPHA, 'b': BETA, 'an': 'Vulgata', 'bn': 'Target Text', 't': int(time.time() * 1000)})
        check('old_draft_own_name_kept', pg.locator('[data-testid=name-a]').input_value() == 'Vulgata' and pg.locator('[data-testid=name-b]').input_value() == '')
        ctx.close()
        ctx, pg = page(b, errs, url=share_link({'a': ALPHA, 'b': BETA, 'an': 'Source Text', 'bn': 'Target Text'}))
        pg.wait_for_selector('[data-testid=results]', timeout=90000)
        pg.wait_for_timeout(1200)
        toast = pg.locator('[data-testid=toasts]').inner_text()
        check('old_link_defaults_dropped', 'Witness α ↔ Witness β' in toast and pills(pg)[0].startswith('Witness α:'), [toast[:120], pills(pg)])
        ctx.close()
        ctx, pg = page(b, errs, url=share_link({'a': ALPHA, 'b': BETA, 'an': 'Vulgata', 'bn': ''}))
        pg.wait_for_selector('[data-testid=results]', timeout=90000)
        pg.wait_for_timeout(1200)
        check('link_own_and_no_name', pills(pg)[0].startswith('Vulgata:') and pills(pg)[1].startswith('Witness β:'), pills(pg))
        ctx.close()

        # ── 4. Search normalised as collated (Coptic spellings chosen for the collation) ──
        ctx, pg = page(b, errs, norm={'coptic': True})
        collate(pg, COP_A, COP_B)
        c0 = find(pg, 'ϯⲛⲟⲩ')
        st = pg.evaluate(FORM)
        check('collated_off_by_default', st['collated'] == 'false' and st['exact'] == 'false' and c0 == 'α 1 · β 0', [c0, st])
        btn = pg.locator('[data-testid=find-collated]')
        title = btn.get_attribute('title') or ''
        check('collated_title_names_profile', 'Coptic spellings' in title and 'Advanced settings' in title, title)
        btn.click()
        pg.wait_for_timeout(250)
        c1 = pg.locator('[data-testid=find-count]').inner_text().strip()
        st = pg.evaluate(FORM)
        check('collated_finds_ti', c1 == 'α 1 · β 1' and st['collated'] == 'true' and st['stored'] == 'collated' and st['storedExact'] == 'false', [c1, st])
        check('collated_marks_both_columns', pg.evaluate("() => ['A','B'].map(s => document.querySelectorAll('[data-testid=pv-text-' + s + '] .pv-find').length)") == [1, 1])
        check('collated_ei_i', find(pg, '*ⲡⲓⲣⲱⲙⲉ') == 'α 1 · β 1', pg.locator('[data-testid=find-count]').inner_text())
        # no profile for marks in this collation: the stroke counts
        c3 = find(pg, 'ϩⲛ')
        check('collated_stroke_counts', c3 == 'α 0 · β 1', c3)
        pg.locator('[data-testid=find-collated]').click()
        pg.wait_for_timeout(200)
        check('folded_ignores_stroke', pg.locator('[data-testid=find-count]').inner_text().strip() == 'α 1 · β 1', pg.locator('[data-testid=find-count]').inner_text())
        pg.locator('[data-testid=find-collated]').click()
        pg.wait_for_timeout(200)
        # nothing found: the hint says the option is on and names the normalisation
        find(pg, 'ⲁⲛⲟⲛ')
        hint = pg.locator('[data-testid=find-none-hint]').inner_text()
        check('collated_none_hint', 'Normalised as collated is on' in hint and 'Coptic spellings' in hint, hint)
        # the concordance says how it was searched
        find(pg, 'ϯⲛⲟⲩ')
        pg.locator('[data-testid=find-list-toggle]').click()
        pg.wait_for_timeout(300)
        summ = pg.locator('[data-testid=conc-summary]').inner_text()
        check('concordance_summary', 'Normalised as collated' in summ and summ.startswith('Occurrences of “ϯⲛⲟⲩ”: 2'), summ)
        pg.screenshot(path=os.path.join(OUT, 'collated_1440.png'))
        pg.locator('[data-testid=find-status]').screenshot(path=os.path.join(OUT, 'collated_bar_1440.png'))
        # exclusive with Exact form
        pg.locator('[data-testid=find-exact]').click()
        pg.wait_for_timeout(200)
        st = pg.evaluate(FORM)
        check('exact_turns_collated_off', st['exact'] == 'true' and st['collated'] == 'false' and st['stored'] == 'exact' and st['storedExact'] == 'true', st)
        pg.locator('[data-testid=find-collated]').click()
        pg.wait_for_timeout(200)
        st = pg.evaluate(FORM)
        check('collated_turns_exact_off', st['exact'] == 'false' and st['collated'] == 'true', st)
        # keyboard: Space on the button
        pg.locator('[data-testid=find-collated]').focus()
        pg.keyboard.press('Space')
        pg.wait_for_timeout(200)
        st1 = pg.evaluate(FORM)['collated']
        pg.keyboard.press('Space')
        pg.wait_for_timeout(200)
        check('keyboard_space', st1 == 'false' and pg.evaluate(FORM)['collated'] == 'true', st1)
        pg.evaluate(AXE)
        v = pg.evaluate(AXE_RUN)
        check('axe_1440', v == [], v)
        # settings changed after the collation do not change the search; collating again does
        if pg.locator('[data-testid=advanced-body]').count() == 0:
            if pg.locator('[data-testid=advanced-toggle]').count() == 0:
                pg.locator('[data-testid=edit-texts]').click()
                pg.wait_for_timeout(300)
            pg.locator('[data-testid=advanced-toggle]').click()
            pg.wait_for_timeout(300)
        pg.locator('[data-norm=coptic]').click()
        pg.wait_for_timeout(300)
        check('result_normalisation_kept', find(pg, 'ϯⲛⲟⲩ') == 'α 1 · β 1' and 'Coptic spellings' in (pg.locator('[data-testid=find-collated]').get_attribute('title') or ''),
              pg.locator('[data-testid=find-count]').inner_text())
        collate(pg)
        c2 = find(pg, 'ϯⲛⲟⲩ')
        t2 = pg.locator('[data-testid=find-collated]').get_attribute('title') or ''
        check('recollated_without_profile', c2 == 'α 1 · β 0' and 'no normalisation (diacritics and strokes count)' in t2, [c2, t2[-80:]])
        # remembered after a reload
        pg.reload(wait_until='networkidle')
        collate(pg)
        find(pg, 'ϯⲛⲟⲩ')
        check('remembered_after_reload', pg.evaluate(FORM)['collated'] == 'true')
        # the help on the reader
        pg.locator('[data-testid=help-reader]').click()
        pg.wait_for_selector('[data-testid=help-dialog]')
        dlg = pg.locator('[data-testid=help-dialog]').inner_text()
        check('help_mentions_option', 'Normalised as collated' in dlg and 'ϯ finds ⲧⲓ' in dlg, None)
        pg.keyboard.press('Escape')
        ctx.close()

        # ── 5. A form remembered by 3.13.5 (exact) is read; the semantic method has no forms ──
        ctx = b.new_context(viewport={'width': 1440, 'height': 900})
        ctx.add_init_script(init().replace("localStorage.setItem('icoma-auto-collapse'", "localStorage.setItem('icoma-find-exact','true');localStorage.setItem('icoma-auto-collapse'"))
        pg = ctx.new_page()
        pg.goto(URL, wait_until='networkidle')
        collate(pg, ALPHA, BETA)
        find(pg, 'Verbum')
        st = pg.evaluate(FORM)
        check('old_exact_choice_read', st['exact'] == 'true' and st['collated'] == 'false', st)
        ctx.close()

        # ── 6. Six other interface languages ──
        for lang, (wa, wb, label, coptic) in L10N.items():
            ctx, pg = page(b, errs, lang, norm={'coptic': True})
            ph = [pg.locator('[data-testid=name-a]').get_attribute('placeholder'), pg.locator('[data-testid=name-b]').get_attribute('placeholder')]
            collate(pg, COP_A, COP_B)
            find(pg, 'ϯⲛⲟⲩ')
            btn = pg.locator('[data-testid=find-collated]')
            t = btn.get_attribute('title') or ''
            btn.click()
            pg.wait_for_timeout(250)
            cnt = pg.locator('[data-testid=find-count]').inner_text().strip()
            check(f'{lang}_names_and_option', ph == [wa, wb] and label in btn.inner_text() and coptic in t and cnt.replace('\u00a0', ' ').count('1') >= 2
                  and pills(pg)[0].startswith(wa), [ph, btn.inner_text(), t[-60:], cnt, pills(pg)[0]])
            ctx.close()

        # ── 7. The phone (390 px) ──
        ctx, pg = page(b, errs, viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True, device_scale_factor=2, norm={'coptic': True})
        pg.screenshot(path=os.path.join(OUT, 'names_input_390.png'))
        pg.evaluate(AXE)
        v0 = pg.evaluate(AXE_RUN)
        check('axe_390_input', v0 == [], v0)
        collate(pg, COP_A, COP_B)
        find(pg, 'ϯⲛⲟⲩ')
        pg.locator('[data-testid=find-collated]').click()
        pg.wait_for_timeout(300)
        pg.locator('[data-testid=find-status]').scroll_into_view_if_needed()
        pg.screenshot(path=os.path.join(OUT, 'collated_390.png'))
        keys = pg.evaluate(r"""() => [...document.querySelectorAll('svg text tspan')].map(t => t.textContent).filter(t => /^Witnes/.test(t))""")
        check('phone_figure_keys_keep_siglum', len(keys) >= 2 and all(k.endswith(' α') or k.endswith(' β') for k in keys) and any('…' in k for k in keys), keys)
        o = pg.evaluate(OUTSIDE)
        check('phone_inside', o['bad'] == [] and o['hscroll'] == 0, o)
        pg.evaluate(AXE)
        v = pg.evaluate(AXE_RUN)
        check('axe_390_results', v == [], v)
        ctx.close()
        b.close()

    fails = [k for k, v in R.items() if v is not True and not (isinstance(v, dict) and v.get('ok'))]
    print(json.dumps({'checks': len(R), 'FAILS': fails, 'errors': errs, 'R': R}, ensure_ascii=False, indent=1))


if __name__ == '__main__':
    main()
