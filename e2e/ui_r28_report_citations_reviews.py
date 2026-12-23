"""Round 28 test: the reports cite places as the index locorum does, and carry the review.

- Every report format (Markdown, HTML, Word, LaTeX, PDF) cites the places of the synopsis, the
  transpositions, the unique material, the recurring formulae, the strongest matches, the longest
  passage and the summary by the witnesses' references (verse labels in α, lines in β), and says
  how each witness is cited; a witness without line breaks is cited by token numbers.
- With verdicts and notes, the reports have a section "Reviewed matches" (verdict, places,
  similarity, both wordings, note; in the order of α), a Review column in the strongest matches and
  a statistics row; without them neither.
- What the matches were chosen by (the filter, the review counts, rejected matches left out) is
  said in the report's language; the data files keep the English note (JSON `scope`).
- In ICoMa, the Findings' unique material, recurring phrases and longest passage cite references.
- Seven report languages; axe-core on the new parts of the HTML report and on the Findings at
  1440 px and 390 px; no horizontal scrolling on the phone.
"""
import json
import os
import re
import sys
import zipfile

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from playwright.sync_api import sync_playwright  # noqa: E402

from icoma_helpers import axe_source, launch  # noqa: E402

OUT = sys.argv[1]
URL = sys.argv[2] if len(sys.argv) > 2 else 'http://127.0.0.1:3000/'
os.makedirs(OUT, exist_ok=True)
R = {}
AXE = axe_source()
AXE_RUN = ("async (sel) => (await axe.run(sel ? {include: sel} : document, {runOnly: {type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']}}))"
           ".violations.map(x => x.id + ' ' + x.nodes.length + ' ' + (x.nodes[0].target || []).join(' ').slice(0, 90))")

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
    "Iterum dicit: in principio erat verbum et verbum erat apud deum.",
])
INIT = ("if(!sessionStorage.getItem('i')){sessionStorage.setItem('i','1');localStorage.clear();"
        "localStorage.setItem('icoma-onboarding-dismissed','true');localStorage.setItem('icoma-ai-setup-done','skip');"
        "localStorage.setItem('icoma-auto-collapse','false');localStorage.setItem('icoma-lang','en');"
        "localStorage.setItem('icoma-config', JSON.stringify({windowSize:4,threshold:60,algorithm:'levenshtein',scriptMode:'auto'}));}")
NOTE = 'Quoted with ut scriptum est.'
# (section title, "places cited by", verdict "accepted", the filter as the report says it) per report language
LANGS = {
    'en': ('Reviewed matches', 'Places cited by', 'accepted', 'filtered: search “verbum”'),
    'ja': ('判定・メモのあるマッチ', '箇所の示し方', '採用', '絞り込み：検索「verbum」'),
    'zh': ('已判定或附备注的匹配', '出处标注方式', '采纳', '筛选：搜索“verbum”'),
    'ko': ('판정·메모가 있는 일치', '위치 표기', '채택', '필터: 검색 “verbum”'),
    'de': ('Geprüfte Treffer', 'Stellen zitiert nach', 'angenommen', 'gefiltert: Suche „verbum“'),
    'la': ('Concordantiae iudicatae', 'Loci citantur per', 'probata', 'selectae: quaestio “verbum”'),
    'it': ('Corrispondenze valutate', 'Luoghi citati per', 'accettata', 'filtrate: ricerca «verbum»'),
}
OVERFLOW = r"""() => { const vw = document.documentElement.clientWidth, sw = document.documentElement.scrollWidth, bad = [];
  for (const el of document.querySelectorAll('[data-testid=unique-row] *, [data-testid=formula-list] *')) {
    const r = el.getBoundingClientRect(); if (r.width && (r.left < -1 || r.right > vw + 1)) bad.push(el.tagName + ' ' + Math.round(r.left) + '–' + Math.round(r.right)); }
  return {hscroll: sw > vw + 1 ? sw - vw : 0, bad: bad.slice(0, 4)}; }"""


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


def download(pg, click):
    with pg.expect_download(timeout=180000) as dl:
        click()
    path = os.path.join(OUT, dl.value.suggested_filename)
    dl.value.save_as(path)
    return path


def open_export(pg, esc=True):
    if esc:  # (Esc in the filter field would clear it)
        pg.keyboard.press('Escape')
    pg.locator('[data-testid=export-button]').click()
    pg.wait_for_selector('[data-testid=export-center]')
    pg.wait_for_timeout(300)


def close_export(pg):
    pg.wait_for_timeout(700)
    pg.keyboard.press('Escape')
    pg.wait_for_selector('[data-testid=export-center]', state='detached', timeout=8000)


def md_export(pg, lang=None):
    if lang:
        pg.locator('[data-testid=report-lang]').select_option(lang)
    return open(download(pg, lambda: pg.locator('[data-export=md]').click()), encoding='utf-8').read()


def section(md, title):
    """The text of a numbered section ("## 9. Strongest matches") up to the next one."""
    m = re.search(r'^## \d+\. ' + re.escape(title) + r'\n', md, re.M)
    if not m:
        return ''
    rest = md[m.end():]
    n = re.search(r'^## \d+\. ', rest, re.M)
    return rest[:n.start()] if n else rest


def table_rows(sec):
    """Rows of the first Markdown table of a section, as lists of cells (header and rule dropped)."""
    lines = [ln for ln in sec.split('\n') if ln.startswith('| ')]
    return [[c.strip() for c in re.split(r'(?<!\\)\|', ln)[1:-1]] for ln in lines[2:]]


def view(pg, k):
    """0 index · 1 transpositions · 2 unique · 3 recurring phrases"""
    v = pg.locator('[data-testid=findings-views] [role=radio]').nth(k)
    v.scroll_into_view_if_needed()
    v.click()
    pg.wait_for_timeout(300)


VERSE = re.compile(r'^1:\d+(–\d+(:\d+)?)?$')
LINE = re.compile(r'^l{1,2}\. \d+(–\d+)?$')

with sync_playwright() as p:
    b = launch(p)
    errs = []
    ctx = b.new_context(viewport={'width': 1440, 'height': 900}, accept_downloads=True)
    ctx.add_init_script(INIT)
    pg = ctx.new_page()
    pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)[:300]))
    pg.on('console', lambda m: errs.append(m.text[:200]) if m.type == 'error' and 'favicon' not in m.text and '404' not in m.text else None)
    pg.goto(URL, wait_until='networkidle')
    set_texts(pg, ALPHA, BETA)
    run(pg)

    # ── 1. the Findings in ICoMa cite references ──
    pg.locator('[data-tab=findings]').click()
    pg.wait_for_timeout(800)
    longest = pg.locator('text=/tokens, α/').first.inner_text() if pg.locator('text=/tokens, α/').count() else ''
    check('app_longest_cites_verse', re.search(r'tokens, α 1:\d', longest) is not None, longest)
    view(pg, 2)
    urefs = pg.locator('[data-testid=unique-ref]').all_inner_texts()
    check('app_unique_cites_refs', len(urefs) >= 2 and all(re.match(r'^α 1:\d', u) or re.match(r'^β l{1,2}\. \d', u) for u in urefs)
          and any(u.startswith('α') for u in urefs) and any(u.startswith('β') for u in urefs), urefs)
    titles = pg.locator('[data-testid=unique-ref]').evaluate_all("els => els.map(e => e.title)")
    check('app_unique_title_tokens', all(re.match(r'^[αβ] \d+–\d+$', t) for t in titles), titles[:4])
    pg.screenshot(path=f'{OUT}/desktop-findings-unique.png')
    pg.add_script_tag(content=AXE)
    v = pg.evaluate(AXE_RUN, None)
    check('axe_desktop_unique', v == [], v)
    view(pg, 3)
    wheres = pg.locator('[data-testid=formula-row] .fm-where').all_inner_texts()
    check('app_formulae_cite_refs', len(wheres) >= 1 and all(re.search(r'α (1:\d|\d)', w) and ('β l' in w or re.search(r'β \d', w) is None) for w in wheres), wheres[:4])

    # ── 2. reports without a review: references, no review section ──
    open_export(pg)
    md = md_export(pg)
    close_export(pg)
    cites = [ln for ln in md.split('\n') if ln.startswith('| Places cited by')]
    check('md_cites_row', cites == ['| Places cited by | α: the labels that open its lines (1:1 …); β: line numbers (l. 1 …) |'], cites)
    heads = re.findall(r'^\*\*Passage \d+\*\* — α (.+?) · β (.+?) · Similarity', md, re.M)
    check('md_synopsis_refs', len(heads) >= 3 and all(VERSE.match(a) and LINE.match(b_) for a, b_ in heads), heads[:4])
    strong = table_rows(section(md, 'Strongest matches'))
    check('md_strongest_refs', len(strong) >= 5 and all(VERSE.match(r[2]) and LINE.match(r[3]) for r in strong), [r[:4] for r in strong[:4]])
    check('md_strongest_no_review_col', all(len(r) == 6 for r in strong), len(strong[0]) if strong else None)
    trans = table_rows(section(md, 'Transposed and repeated passages'))
    check('md_transpositions_refs', len(trans) >= 1 and all(VERSE.match(r[0]) and LINE.match(r[1]) for r in trans), trans[:3])
    uq = section(md, 'Material unique to each witness')
    ua = table_rows(uq.split('### β')[0])
    ub = table_rows('### β' + uq.split('### β')[1]) if '### β' in uq else []
    check('md_unique_refs', ua and ub and all(VERSE.match(r[0]) for r in ua) and all(LINE.match(r[0]) for r in ub), [ua[:2], ub[:2]])
    fo = table_rows(section(md, 'Recurring formulae'))
    check('md_formulae_where', len(fo) >= 1 and all(re.match(r'^α 1:\d.* · β (l\. \d|$)', r[4]) for r in fo), [r[4] for r in fo[:3]])
    summ = section(md, 'Summary')
    check('md_summary_longest_refs', re.search(r'\(α 1:\d+(–\d+)?, β ll?\. \d+(–\d+)?\)', summ) is not None, summ[-200:])
    stats = section(md, 'Statistics')
    check('md_stats_longest_ref', re.search(r'Longest parallel passage \| \d+ \(α 1:\d', stats) is not None, [ln for ln in stats.split('\n') if 'Longest' in ln])
    check('md_no_review_section', '## ' not in md or section(md, 'Reviewed matches') == '' and 'Reviewed matches' not in stats)
    check('md_scope_all', '| Matches in this report | all ' in md, [ln for ln in md.split('\n') if 'Matches in this report' in ln])

    # ── 3. a review: accepted, uncertain with a note, rejected ──
    pg.locator('[data-tab=overview]').click()
    pg.wait_for_timeout(500)
    pg.locator('[data-match-index="0"]').first.scroll_into_view_if_needed()
    pg.locator('[data-match-index="0"] button').first.click()
    pg.wait_for_selector('[role=dialog]')
    pg.locator('[role=dialog]').focus()
    pg.keyboard.press('y')
    pg.wait_for_timeout(300)
    pg.locator('[data-testid=review-note]').fill(NOTE)
    pg.wait_for_timeout(900)
    pg.locator('[data-testid=review-controls] [data-verdict=maybe]').click()
    pg.keyboard.press('Escape')
    pg.wait_for_timeout(300)
    pg.locator('body').click(position={'x': 5, 'y': 5})
    pg.keyboard.press('ArrowRight')
    pg.wait_for_timeout(200)
    pg.keyboard.press('ArrowRight')
    pg.wait_for_timeout(200)
    pg.keyboard.press('n')
    pg.wait_for_timeout(500)
    prog = pg.locator('[data-testid=review-progress]').inner_text()
    check('three_reviewed', prog.startswith('3 /'), prog)
    total = int(re.search(r'/\s*([\d,]+)', pg.locator('[data-testid=match-count]').inner_text()).group(1).replace(',', ''))

    open_export(pg)
    md = md_export(pg)
    rev = section(md, 'Reviewed matches')
    rr = table_rows(rev)
    check('md_reviewed_section', rev.strip().startswith('_Every match given a verdict or a note in ICoMa') and len(rr) == 2, rr)
    check('md_reviewed_verdicts', sorted(r[0].split(' — ')[0] for r in rr) == ['accepted', 'uncertain'] and any(r[0] == f'uncertain — {NOTE}' for r in rr), [r[0] for r in rr])
    check('md_reviewed_refs', all(VERSE.match(r[1]) and LINE.match(r[2]) for r in rr), [r[1:3] for r in rr])
    first_verse = [int(re.match(r'1:(\d+)', r[1]).group(1)) for r in rr]
    check('md_reviewed_alpha_order', first_verse == sorted(first_verse), first_verse)
    strong = table_rows(section(md, 'Strongest matches'))
    check('md_strongest_review_col', all(len(r) == 7 for r in strong) and sum(1 for r in strong if r[6]) == 2 and any(r[6] == f'uncertain — {NOTE}' for r in strong), [r[6] for r in strong if r[6]])
    stats = section(md, 'Statistics')
    check('md_stats_reviewed', f'| Reviewed matches | 2 of {total - 1} matches reviewed (1 accepted, 1 uncertain, 0 rejected) |' in stats, [ln for ln in stats.split('\n') if 'Reviewed' in ln])
    scope = [ln for ln in md.split('\n') if ln.startswith('| Matches in this report')]
    check('md_scope_review', scope == [f'| Matches in this report | {total - 1} matches (3 of {total} matches reviewed (1 accepted, 1 uncertain, 1 rejected); 1 rejected matches left out) |'], scope)

    # rejected kept: the section lists it too
    pg.locator('[data-testid=xc-exclude-rejected] input').uncheck()
    pg.wait_for_timeout(300)
    md2 = md_export(pg)
    rr2 = table_rows(section(md2, 'Reviewed matches'))
    check('md_rejected_kept_listed', sorted(r[0].split(' — ')[0] for r in rr2) == ['accepted', 'rejected', 'uncertain'], [r[0] for r in rr2])
    pg.locator('[data-testid=xc-exclude-rejected] input').check()
    pg.wait_for_timeout(300)

    # HTML, Word, LaTeX, PDF
    html_path = download(pg, lambda: pg.locator('[data-export=html]').click())
    html = open(html_path, encoding='utf-8').read()
    check('html_reviewed', 'id="reviewed"' in html and 'class="verdict v-yes">✓ accepted</span>' in html and f'<span class="rnote">{NOTE}</span>' in html)
    check('html_synopsis_refs', re.search(r'<span>α 1:\d[^<]*</span><span>β ll?\. \d', html) is not None)
    check('html_no_token_positions', re.search(r'<span>α \d+–\d+</span>', html) is None)
    docx = zipfile.ZipFile(download(pg, lambda: pg.locator('[data-export=docx]').click())).read('word/document.xml').decode('utf-8')
    check('docx_reviewed', 'Reviewed matches' in docx and NOTE in docx and 'Places cited by' in docx and re.search(r'α 1:\d', docx) is not None)
    texsrc = zipfile.ZipFile(download(pg, lambda: pg.locator('[data-export=latex]').click())).read('report.tex').decode('utf-8')
    check('latex_reviewed', '\\section{Reviewed matches}' in texsrc and NOTE in texsrc and 'p{3.8cm} p{3.8cm} p{2.6cm}' in texsrc)
    check('latex_synopsis_refs', re.search(r'\\quad α 1:\d[^ ]* \\quad β ll?\. \d', texsrc) is not None, re.findall(r'\\quad α [^\\]+', texsrc)[:2])
    pdf_path = download(pg, lambda: pg.locator('[data-export=pdf]').click())
    try:
        import pypdf
        ptxt = ' '.join((pg_.extract_text() or '') for pg_ in pypdf.PdfReader(pdf_path).pages)
    except Exception as e:  # noqa: BLE001
        ptxt = 'ERR ' + str(e)
    check('pdf_builds', os.path.getsize(pdf_path) > 20000, os.path.getsize(pdf_path))
    ptxt = ' '.join(ptxt.split())
    check('pdf_reviewed', '10 Reviewed matches' in ptxt and 'uncertain — Quoted' in ptxt and 'Places cited by' in ptxt, ptxt[:200])

    # the JSON data file keeps the English note
    js = json.loads(open(download(pg, lambda: pg.locator('[data-export=json]').click()), encoding='utf-8').read())
    sc = js.get('scope')
    check('json_scope_english', isinstance(sc, str) and sc.startswith('review: 3 of'), sc)
    close_export(pg)

    # the HTML report: axe on the new parts
    hp = ctx.new_page()
    hp.route(re.compile(r'https://fonts\.(googleapis|gstatic)\.com/.*'), lambda r: r.abort())
    hp.goto('file://' + os.path.abspath(html_path))
    hp.add_script_tag(content=AXE)
    v = hp.evaluate(AXE_RUN, [['#reviewed'], ['#matches'], ['#settings']])
    check('axe_html_report_reviewed', v == [], v)
    hp.locator('#reviewed').scroll_into_view_if_needed()
    hp.screenshot(path=f'{OUT}/report-html-reviewed.png')
    hp.close()

    # ── 4. the filter and the review said in the report's language ──
    pg.locator('[data-testid=match-filter]').fill('verbum')
    pg.wait_for_timeout(500)
    pg.locator('[data-testid=match-filter]').press('Tab')
    open_export(pg, esc=False)
    for lg, (title, cites_lbl, yes, filt) in LANGS.items():
        mdl = md_export(pg, lg)
        sec = section(mdl, title)
        rows = table_rows(sec)
        check(f'lang_{lg}', bool(sec) and any(r[0].startswith(yes) for r in rows) and f'| {cites_lbl} |' in mdl and filt in mdl, [title in mdl, cites_lbl in mdl, filt in mdl, [r[0] for r in rows]])
        if lg != 'en':
            check(f'lang_{lg}_no_english_scope', 'filtered:' not in mdl and 'review:' not in mdl and 'rejected left out' not in mdl,
                  [ln for ln in mdl.split('\n') if 'filtered' in ln or 'review:' in ln])
    pg.locator('[data-testid=report-lang]').select_option('ja')
    mdj = md_export(pg)
    scj = [ln for ln in mdj.split('\n') if ln.startswith('| 本レポートの対象')]
    check('ja_scope_sentence', len(scj) == 1 and '絞り込み：検索「verbum」' in scj[0] and '判定済み（採用' in scj[0] and '却下した 1 件を除外' in scj[0], scj)
    check('ja_cites_row', '| 箇所の示し方 | α: 行頭の章節番号など（1:1 …）; β: 行番号（l. 1 …） |' in mdj, [ln for ln in mdj.split('\n') if '箇所の示し方' in ln])
    pdfj = download(pg, lambda: pg.locator('[data-export=pdf]').click())
    check('pdf_ja_builds', os.path.getsize(pdfj) > 20000, os.path.getsize(pdfj))
    pg.locator('[data-testid=report-lang]').select_option('de')
    pdfd = download(pg, lambda: pg.locator('[data-export=pdf]').click())
    try:
        import pypdf
        dtxt = ' '.join(' '.join((pg_.extract_text() or '') for pg_ in pypdf.PdfReader(pdfd).pages).split())
    except Exception as e:  # noqa: BLE001
        dtxt = 'ERR ' + str(e)
    check('pdf_de_reviewed', 'Geprüfte Treffer' in dtxt and 'unsicher — Quoted' in dtxt and 'Stellen zitiert nach' in dtxt, dtxt[:160])
    pg.locator('[data-testid=report-lang]').select_option('en')
    close_export(pg)
    pg.locator('[data-testid=match-filter]').fill('')
    pg.wait_for_timeout(300)

    # ── 5. a witness without line breaks is cited by token numbers ──
    pg.locator('[data-testid=edit-texts]').click() if pg.locator('[data-testid=edit-texts]').count() else None
    pg.wait_for_timeout(400)
    set_texts(pg, ALPHA, ' '.join(BETA.split('\n')))
    run(pg)
    open_export(pg)
    md3 = md_export(pg)
    close_export(pg)
    cites = [ln for ln in md3.split('\n') if ln.startswith('| Places cited by')]
    check('md_token_cites_row', cites == ['| Places cited by | α: the labels that open its lines (1:1 …); β: token numbers, counted from 1 (no line breaks) |'], cites)
    strong = table_rows(section(md3, 'Strongest matches'))
    check('md_token_positions_beta', len(strong) >= 3 and all(VERSE.match(r[2]) and re.match(r'^\d+(–\d+)?$', r[3]) for r in strong), [r[2:4] for r in strong[:3]])
    check('md_new_texts_no_review', section(md3, 'Reviewed matches') == '' and all(len(r) == 6 for r in strong))
    pg.locator('[data-tab=findings]').click()
    pg.wait_for_timeout(600)
    view(pg, 2)
    urefs = pg.locator('[data-testid=unique-ref]').all_inner_texts()
    check('app_unique_tokens_beta', any(re.match(r'^β \d+(–\d+)?$', u) for u in urefs), urefs)

    # ── 6. phone ──
    ph = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True, accept_downloads=True)
    ph.add_init_script(INIT)
    pp = ph.new_page()
    pp.on('pageerror', lambda e: errs.append('pageerror(phone): ' + str(e)[:300]))
    pp.goto(URL, wait_until='networkidle')
    set_texts(pp, ALPHA, BETA)
    run(pp)
    pp.locator('[data-tab=findings]').click()
    pp.wait_for_timeout(800)
    view(pp, 2)
    o = pp.evaluate(OVERFLOW)
    check('phone_unique_inside', o['hscroll'] == 0 and not o['bad'], o)
    pp.locator('[data-testid=unique-ref]').first.scroll_into_view_if_needed()
    pp.screenshot(path=f'{OUT}/phone-findings-unique.png')
    pp.add_script_tag(content=AXE)
    v = pp.evaluate(AXE_RUN, None)
    check('axe_phone_unique', v == [], v)
    view(pp, 3)
    o = pp.evaluate(OVERFLOW)
    check('phone_formulae_inside', o['hscroll'] == 0 and not o['bad'], o)
    ph.close()
    b.close()

FAILS = [k for k, v in R.items() if not (v if isinstance(v, bool) else v['ok'])]
print(json.dumps({'R': R, 'FAILS': FAILS, 'errors': errs[:10]}, ensure_ascii=False, indent=1))
