"""Round 35 test: the position axes of the figures cite each witness's places (3.14.10).

The heatmap's axes and the alignment flow's tracks were marked by word positions (0, 2,000 …) and
shares (0 %, 25 % …). They are now marked by the witnesses' places: chapters where the labels have
chapters (the complete Greek Gospels: Mark 1–16, Matthew 1–28), the labels themselves when zoomed into
fewer than three chapters (3:16) or when there are no chapters (a short pair, 1:1–1:7), the numbers of
lines for a witness cited by lines, and word positions or shares only for a witness without line
breaks. Every mark is checked against the text: it stands at the first word of its chapter, verse or
line, counted as the collation counts words (Python mirrors the tokenizer; the totals 11,277 and 18,299
are checked first). β's name beside the heatmap reads downwards and no longer runs over the marks; the
titles say what the marks count and follow the zoom; the flow's keys say it where there is room. The SVG
export keeps the marks. The help on both axes and the flow (rewritten) in the seven languages; axe-core
at 1440 px and 390 px; no overlaps and no horizontal scrolling on a phone."""
import json
import os
import re
import sys
import unicodedata

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from playwright.sync_api import sync_playwright  # noqa: E402

from icoma_helpers import axe_source, launch, pick_example  # noqa: E402

OUT = sys.argv[1]
URL = sys.argv[2] if len(sys.argv) > 2 else 'http://127.0.0.1:3000/'
os.makedirs(OUT, exist_ok=True)
R = {}
AXE = axe_source()
ERRS = []
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')

ALPHA = "\n".join([
    "1:1 In principio erat verbum et verbum erat apud deum et deus erat verbum",
    "1:2 hoc erat in principio apud deum",
    "1:3 omnia per ipsum facta sunt et sine ipso factum est nihil quod factum est",
    "1:4 in ipso vita erat et vita erat lux hominum",
    "1:5 et lux in tenebris lucet et tenebrae eam non conprehenderunt",
    "1:6 fuit homo missus a deo cui nomen erat iohannes",
    "1:7 hic venit in testimonium ut testimonium perhiberet de lumine ut omnes crederent per illum",
])
BETA_LINES = [
    "Commentarius in evangelium.",
    "Evangelista dicit quod in principio erat verbum et verbum erat apud deum,",
    "et addit: omnia per ipsum facta sunt et sine ipso factum est nihil.",
    "Deinde de vita loquitur: in ipso vita erat et vita erat lux hominum.",
    "Postea narrat quod fuit homo missus a deo cui nomen erat iohannes.",
    "Et lux in tenebris lucet, ut scriptum est.",
]
BETA = "\n".join(BETA_LINES)
BETA_ONE_LINE = " ".join(BETA_LINES)

# what the interface says in each language (services/i18nExtra.ts, services/helpContent.ts)
LANGS = {
    'en': dict(places='places', lines='lines', ticks='ticks: places', ax='verses or sections (3:16)', flow='Macro-Level Alignment Flow', flow_frag='Parallel (under 12 %)'),
    'ja': dict(places='箇所', lines='行', ticks='目盛り：箇所', ax='節や段落（3:16）', flow='マクロレベルのアラインメントフロー', flow_frag='平行（12 % 未満）'),
    'zh': dict(places='位置', lines='行', ticks='刻度：位置', ax='节或段（3:16）', flow='宏观层面的对齐流', flow_frag='平行（小于 12 %）'),
    'ko': dict(places='위치', lines='행', ticks='눈금: 위치', ax='절이나 단락(3:16)', flow='거시적 수준의 정렬 흐름', flow_frag='평행(12 % 미만)'),
    'de': dict(places='Stellen', lines='Zeilen', ticks='Teilung: Stellen', ax='Versen oder Abschnitten (3:16)', flow='Ausrichtungsfluss auf Makroebene', flow_frag='Parallel (unter 12 %)'),
    'la': dict(places='loci', lines='lineae', ticks='notae: loci', ax='versibus vel sectionibus (3:16)', flow='Fluxus Congruentiae Macro-Gradus', flow_frag='Parallela (infra 12 %)'),
    'it': dict(places='luoghi', lines='righe', ticks='tacche: luoghi', ax='i versetti o le sezioni (3:16)', flow='Flusso di Allineamento Macro', flow_frag='Parallelo (sotto il 12 %)'),
}
OLD_FLOW = ['high-level', 'Criss-crossing', 'Testimone S', '高レベル', '高级视觉', 'hochrangige', 'altioris ordinis']


def check(name, cond, info=None):
    R[name] = bool(cond) if info is None else {'ok': bool(cond), 'info': info}


# ── the words of a text as the collation counts them (services/collationEngine.ts `tokenize`; labels at
#    the start of lines are citations and are left out, services/refs.ts) ──
def ntok(s):
    n, inw = 0, False
    for ch in s:
        if unicodedata.category(ch)[0] in 'LMN':
            if not inw:
                n += 1
                inw = True
        else:
            inw = False
    return n


def places_of(text):
    """Token index of the first word of every chapter, verse and line of a witness, and its total."""
    t = unicodedata.normalize('NFC', text)
    total, chap, verse, line = 0, {}, {}, {}
    for k, ln in enumerate(t.split('\n')):
        m = re.match(r'^\s*(\d+):(\d+)\s', ln)
        rest = ln[m.end():] if m else ln
        n = ntok(rest)
        if n:
            line.setdefault(str(k + 1), total)
        if m:
            chap.setdefault(m.group(1), total)
            verse.setdefault(f'{m.group(1)}:{m.group(2)}', total)
        total += n
    return dict(chapter=chap, label=verse, line=line, total=total)


def init(lang='en'):
    return ("if(!sessionStorage.getItem('i')){sessionStorage.setItem('i','1');localStorage.clear();"
            "localStorage.setItem('icoma-onboarding-dismissed','true');localStorage.setItem('icoma-ai-setup-done','skip');"
            f"localStorage.setItem('icoma-auto-collapse','false');localStorage.setItem('icoma-lang','{lang}');}}")


def page(b, lang='en', **kw):
    ctx = b.new_context(viewport=kw.pop('viewport', {'width': 1440, 'height': 900}), accept_downloads=True, **kw)
    ctx.add_init_script(init(lang))
    pg = ctx.new_page()
    pg.on('pageerror', lambda e: ERRS.append('pageerror: ' + str(e)[:300]))
    pg.on('console', lambda m: ERRS.append(m.text[:200]) if m.type == 'error' and 'favicon' not in m.text and '404' not in m.text else None)
    pg.goto(URL, wait_until='networkidle')
    return ctx, pg


def run(pg):
    pg.locator('body').click(position={'x': 5, 'y': 400})
    pg.keyboard.press('Control+Enter')
    pg.wait_for_selector('[data-testid=results]', timeout=300000)
    pg.wait_for_timeout(1200)


def collate(pg, a=ALPHA, b=BETA):
    if pg.locator('textarea').count() == 0:
        pg.locator('[data-testid=edit-texts]').click()
        pg.wait_for_timeout(300)
    tas = pg.locator('textarea')
    tas.nth(0).fill(a)
    tas.nth(1).fill(b)
    run(pg)


def charts(pg):
    pg.locator('[data-tab=charts]').click()
    pg.wait_for_timeout(1500)
    pg.mouse.move(2, 2)


# The marks of an axis: level, each tick's token (its datum), text and box; the title; the plot's box.
HEAT = r"""(side) => {
  const g = document.querySelector('[data-testid=heatmap-axis-' + side + ']');
  if (!g) return null;
  const ticks = [...g.querySelectorAll('.tick')].map(t => { const tx = t.querySelector('text'); const r = tx.getBoundingClientRect();
    return {pos: t.__data__, text: tx.textContent, box: [r.left, r.top, r.right, r.bottom]}; });
  const title = document.querySelector('[data-testid=heatmap-title-' + side + ']');
  const tr = title && title.querySelector('text').getBoundingClientRect();
  const svg = g.ownerSVGElement; const sr = svg.getBoundingClientRect();
  const cont = svg.parentElement.getBoundingClientRect();
  const leg = svg.querySelector('.legend-similarity'); const lr = leg && leg.getBoundingClientRect();
  const spans = el => [...el.querySelectorAll('tspan')].map(t => t.textContent).join('');
  return {level: g.getAttribute('data-level'), ticks, title: title ? spans(title) : null,
          titleTransform: title ? title.parentElement.getAttribute('transform') : null,
          titleBox: tr ? [tr.left, tr.top, tr.right, tr.bottom] : null, svg: [sr.left, sr.top, sr.right, sr.bottom],
          cont: [cont.left, cont.top, cont.right, cont.bottom], legBox: lr ? [lr.left, lr.top, lr.right, lr.bottom] : null};
}"""
FLOW = r"""(side) => {
  const g = document.querySelector('[data-testid=flow-ticks-' + side + ']');
  if (!g) return null;
  const ticks = [...g.querySelectorAll('text')].map(t => { const r = t.getBoundingClientRect();
    return {pos: t.hasAttribute('data-pos') ? Number(t.getAttribute('data-pos')) : null, text: t.textContent, box: [r.left, r.top, r.right, r.bottom]}; });
  const key = document.querySelector('[data-testid=flow-key-' + side + ']');
  const kr = key && key.querySelector('text').getBoundingClientRect();
  const svg = g.ownerSVGElement; const sr = svg.getBoundingClientRect();
  const leg = svg.querySelector('.legend-similarity, .legend-transposition'); const lr = leg && leg.getBoundingClientRect();
  const spans = el => [...el.querySelectorAll('tspan')].map(t => t.textContent).join('');
  return {level: g.getAttribute('data-level'), ticks, key: key ? spans(key) : null,
          keyBox: kr ? [kr.left, kr.top, kr.right, kr.bottom] : null, legBox: lr ? [lr.left, lr.top, lr.right, lr.bottom] : null,
          svg: [sr.left, sr.top, sr.right, sr.bottom]};
}"""
DIALOG = r"""() => { const d = document.querySelector('[data-testid=help-dialog]'); if (!d) return null;
  const h = document.getElementById(d.getAttribute('aria-labelledby') || '');
  return {name: h ? h.textContent.trim() : '', text: d.innerText}; }"""


def overlap(a, b, slack=1.0):
    return a[0] < b[2] - slack and b[0] < a[2] - slack and a[1] < b[3] - slack and b[1] < a[3] - slack


def no_overlaps(ticks):
    bs = [t['box'] for t in ticks]
    return all(not overlap(bs[i], bs[j]) for i in range(len(bs)) for j in range(i + 1, len(bs)))


def inside(box, frame, slack=1.5):
    return box[0] >= frame[0] - slack and box[2] <= frame[2] + slack and box[1] >= frame[1] - slack and box[3] <= frame[3] + slack


def marks_true(info, expect):
    """Every mark at the first word of the place it names (chapter, verse or line), in order."""
    if not info or info['level'] not in expect:
        return False, ['level', info and info['level']]
    want = expect[info['level']]
    bad = [t for t in info['ticks'] if want.get(t['text']) != t['pos']]
    order = [t['pos'] for t in info['ticks']] == sorted(t['pos'] for t in info['ticks'])
    return (not bad and order and len(info['ticks']) >= 2), bad[:5]


def open_help(pg, topic):
    btn = pg.locator(f'[data-testid=help-{topic}]').first
    btn.scroll_into_view_if_needed()
    btn.click()
    try:
        pg.wait_for_selector('[data-testid=help-dialog]', timeout=4000)
    except Exception:
        return None
    pg.wait_for_timeout(150)
    d = pg.evaluate(DIALOG)
    pg.keyboard.press('Escape')
    pg.wait_for_timeout(150)
    return d


def axe(pg):
    pg.evaluate(AXE)
    return pg.evaluate(
        "async () => (await axe.run(document, {runOnly: {type: 'tag', values: ['wcag2a','wcag2aa','wcag21a','wcag21aa']}}))"
        ".violations.map(v => v.id + ':' + v.nodes.length + ':' + v.nodes[0].target.join(' '))")


def no_hscroll(pg):
    return pg.evaluate('() => document.documentElement.scrollWidth <= window.innerWidth + 1')


def heat_panel(pg):
    return pg.locator('[data-testid=heatmap-axis-alpha]').locator('xpath=ancestor::div[contains(@class,"rounded-md")][1]')


def zoom_heatmap(pg, steps):
    plot = pg.evaluate("""() => { const g = document.querySelector('[data-testid=heatmap-axis-alpha]'); const svg = g.ownerSVGElement;
      const r = svg.querySelector('rect[stroke]').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }""")
    pg.mouse.move(plot[0], plot[1])
    for _ in range(steps):
        pg.mouse.wheel(0, -300)
        pg.wait_for_timeout(120)
    pg.wait_for_timeout(400)


def main():
    gg = json.load(open(os.path.join(ROOT, 'public', 'examples', 'greek_gospels.json'), encoding='utf-8'))
    PA, PB = places_of(gg['a']), places_of(gg['b'])
    check('tokenizer_mirror', PA['total'] == 11277 and PB['total'] == 18299 and len(PA['chapter']) == 16 and len(PB['chapter']) == 28,
          [PA['total'], PB['total'], len(PA['chapter']), len(PB['chapter'])])
    SA, SB, SB1 = places_of(ALPHA), places_of(BETA), places_of(BETA_ONE_LINE)

    with sync_playwright() as p:
        b = launch(p)

        # ---- A. the complete Greek Gospels (Mark / Matthew), English, 1440 px ----------------------
        ctx, pg = page(b)
        pick_example(pg, 'Greek Gospels')
        pg.wait_for_timeout(2500)
        run(pg)
        charts(pg)
        heat_panel(pg).scroll_into_view_if_needed()
        pg.wait_for_timeout(500)
        ha, hb = pg.evaluate(HEAT, 'alpha'), pg.evaluate(HEAT, 'beta')
        ok, bad = marks_true(ha, {'chapter': PA['chapter']})
        check('heat_alpha_chapters', ok and len(ha['ticks']) >= 8 and ha['ticks'][0]['text'] == '1', [ha and ha['level'], ha and [t['text'] for t in ha['ticks']], bad])
        ok, bad = marks_true(hb, {'chapter': PB['chapter']})
        check('heat_beta_chapters', ok and len(hb['ticks']) >= 5 and hb['ticks'][0]['text'] == '1', [hb and hb['level'], hb and [t['text'] for t in hb['ticks']], bad])
        check('heat_titles', ha['title'].startswith('Mark (Nestle 1904)') and ha['title'].endswith('chapters →')
              and hb['title'].startswith('Matthew (Nestle 1904)') and hb['title'].endswith('chapters →') and 'rotate(90)' in (hb['titleTransform'] or ''),
              [ha['title'], hb['title'], hb['titleTransform']])
        # β's name reads downwards beside the marks, not over them; marks clear of each other, inside the figure
        check('heat_beta_title_clear', hb['titleBox'] and all(not overlap(hb['titleBox'], t['box'], 0) for t in hb['ticks'])
              and hb['titleBox'][2] < min(t['box'][0] for t in hb['ticks']) and hb['titleBox'][3] - hb['titleBox'][1] > hb['titleBox'][2] - hb['titleBox'][0],
              [hb['titleBox'], [t['box'] for t in hb['ticks'][:3]]])
        check('heat_marks_clear', no_overlaps(ha['ticks']) and no_overlaps(hb['ticks'])
              and all(inside(t['box'], ha['cont']) for t in ha['ticks'] + hb['ticks']) and inside(hb['titleBox'], ha['cont']) and inside(ha['titleBox'], ha['cont'])
              and not overlap(ha['titleBox'], ha['legBox'], 0) and all(not overlap(ha['titleBox'], t['box'], 0) for t in ha['ticks']), [ha['titleBox'], ha['legBox']])
        heat_panel(pg).screenshot(path=f'{OUT}/r35_heatmap_gospels_1440.png')

        # zoomed in: fewer than three chapters of Mark in view → its verses; the title follows
        zoom_heatmap(pg, 14)
        za, zb = pg.evaluate(HEAT, 'alpha'), pg.evaluate(HEAT, 'beta')
        ok, bad = marks_true(za, {'label': PA['label']})
        check('heat_zoom_verses', ok and all(re.match(r'^\d+:\d+$', t['text']) for t in za['ticks']) and za['title'].endswith('places →'),
              [za['level'], [t['text'] for t in za['ticks']], bad, za['title']])
        ok, bad = marks_true(zb, {'label': PB['label'], 'chapter': PB['chapter']})
        check('heat_zoom_beta', ok and no_overlaps(za['ticks']) and no_overlaps(zb['ticks']), [zb['level'], [t['text'] for t in zb['ticks']], bad])
        heat_panel(pg).screenshot(path=f'{OUT}/r35_heatmap_zoomed_1440.png')
        reset = heat_panel(pg).locator('button', has_text='Reset zoom')
        if reset.count():
            reset.first.click()
            pg.wait_for_timeout(700)
        check('heat_zoom_reset', pg.evaluate(HEAT, 'alpha')['level'] == 'chapter' and pg.evaluate(HEAT, 'alpha')['title'].endswith('chapters →'))

        # the SVG export keeps the marks and the titles
        try:
            with pg.expect_download(timeout=8000) as dl:
                heat_panel(pg).locator('button', has_text='SVG').first.click()
            svg_text = open(dl.value.path(), encoding='utf-8').read()
        except Exception as e:  # noqa: BLE001
            svg_text = 'ERR ' + str(e)[:200]
        check('heat_svg_export', 'chapters →' in svg_text and '>16<' in svg_text and 'heatmap-axis-beta' in svg_text, svg_text[:200])

        # the alignment flow: each track by its witness's chapters
        pg.locator('[data-testid=flow-ticks-alpha]').scroll_into_view_if_needed()
        fa, fb = pg.evaluate(FLOW, 'alpha'), pg.evaluate(FLOW, 'beta')
        ok, bad = marks_true(fa, {'chapter': PA['chapter']})
        check('flow_alpha_chapters', ok and len(fa['ticks']) >= 12, [fa and fa['level'], fa and [t['text'] for t in fa['ticks']], bad])
        ok, bad = marks_true(fb, {'chapter': PB['chapter']})
        check('flow_beta_chapters', ok and len(fb['ticks']) >= 14, [fb and fb['level'], fb and [t['text'] for t in fb['ticks']], bad])
        check('flow_marks_clear', no_overlaps(fa['ticks']) and no_overlaps(fb['ticks']) and all(inside(t['box'], fa['svg']) for t in fa['ticks'] + fb['ticks']))
        check('flow_keys', fa['key'].endswith('11277 tokens · ticks: chapters') and fb['key'].endswith('18299 tokens · ticks: chapters')
              and not overlap(fa['keyBox'], fa['legBox'], 0), [fa['key'], fb['key']])
        pg.locator('[data-testid=flow-ticks-alpha]').locator('xpath=ancestor::div[contains(@class,"rounded-md")][1]').screenshot(path=f'{OUT}/r35_flow_gospels_1440.png')

        # the help on the two axes and on the flow
        d = open_help(pg, 'heatmapAxisAlpha')
        check('help_axis_alpha', d and d['name'] == 'Horizontal axis: position in α' and all(s in d['text'] for s in ['chapters (1, 2, 3', 'verses or sections (3:16)', 'numbers of its lines', 'from 0', 'corner to corner']), d)
        d = open_help(pg, 'heatmapAxisBeta')
        check('help_axis_beta', d and d['name'] == 'Vertical axis: position in β' and all(s in d['text'] for s in ['top', 'reading downwards', 'below the diagonal']), d)
        d = open_help(pg, 'macroAlignment')
        check('help_flow', d and d['name'] == 'Macro-Level Alignment Flow' and all(s in d['text'] for s in ['α above and β below', 'ticks: chapters', '0 %, 25 %', 'Parallel (under 12 %)', '350 strongest', 'Findings → Transpositions'])
              and not any(o in d['text'] for o in OLD_FLOW), d)
        v = axe(pg)
        check('axe_charts_1440', v == [], v)
        ctx.close()

        # ---- B. a short pair: α by verse (one chapter), β by line ---------------------------------
        ctx, pg = page(b)
        collate(pg)
        charts(pg)
        ha, hb = pg.evaluate(HEAT, 'alpha'), pg.evaluate(HEAT, 'beta')
        ok_a, bad_a = marks_true(ha, {'label': SA['label']})
        ok_b, bad_b = marks_true(hb, {'line': SB['line']})
        check('short_heat_places_lines', ok_a and ok_b and ha['level'] == 'label' and hb['level'] == 'line' and len(ha['ticks']) == 7
              and ha['title'].endswith('places →') and hb['title'].endswith('lines →'),
              [ha['level'], [t['text'] for t in ha['ticks']], bad_a, hb['level'], [t['text'] for t in hb['ticks']], bad_b, ha['title'], hb['title']])
        check('short_heat_clear', no_overlaps(ha['ticks']) and no_overlaps(hb['ticks']) and all(not overlap(hb['titleBox'], t['box'], 0) for t in hb['ticks']))
        fa, fb = pg.evaluate(FLOW, 'alpha'), pg.evaluate(FLOW, 'beta')
        ok_a, bad_a = marks_true(fa, {'label': SA['label']})
        ok_b, bad_b = marks_true(fb, {'line': SB['line']})
        check('short_flow_places_lines', ok_a and ok_b and fa['key'].endswith('ticks: places') and fb['key'].endswith('ticks: lines'),
              [fa['level'], [t['text'] for t in fa['ticks']], bad_a, fb['level'], [t['text'] for t in fb['ticks']], bad_b, fa['key'], fb['key']])
        heat_panel(pg).screenshot(path=f'{OUT}/r35_heatmap_short_1440.png')

        # ---- C. β without line breaks: word positions and shares, as before -----------------------
        collate(pg, ALPHA, BETA_ONE_LINE)
        charts(pg)
        hb, fb = pg.evaluate(HEAT, 'beta'), pg.evaluate(FLOW, 'beta')
        nums = [int(t['text'].replace(',', '')) for t in hb['ticks'] if re.match(r'^[\d,]+$', t['text'])]
        check('no_lines_tokens', hb['level'] == 'tokens' and hb['title'].endswith('token position →') and len(nums) == len(hb['ticks']) >= 2 and max(nums) <= SB1['total']
              and fb['level'] == 'percent' and [t['text'] for t in fb['ticks']] == ['0%', '25%', '50%', '75%', '100%'] and fb['key'].endswith(f"{SB1['total']} tokens")
              and pg.evaluate(HEAT, 'alpha')['level'] == 'label', [hb['level'], hb['title'], [t['text'] for t in hb['ticks']], fb['level'], fb['key']])
        ctx.close()

        # ---- D. the seven interface languages -----------------------------------------------------
        langs = {}
        for lang, exp in LANGS.items():
            ctx, pg = page(b, lang=lang)
            collate(pg)
            charts(pg)
            ha, hb, fa = pg.evaluate(HEAT, 'alpha'), pg.evaluate(HEAT, 'beta'), pg.evaluate(FLOW, 'alpha')
            dax = open_help(pg, 'heatmapAxisAlpha')
            dfl = open_help(pg, 'macroAlignment')
            panel = pg.evaluate("""() => { const g = document.querySelector('[data-testid=flow-ticks-alpha]'); const p = g.closest('.rounded-md');
              const h = p && p.querySelector('h3 span'); return h ? h.textContent.trim() : null; }""")
            ok = (ha['title'].endswith(f"{exp['places']} →") and hb['title'].endswith(f"{exp['lines']} →") and fa['key'].endswith(exp['ticks'])
                  and dax and exp['ax'] in dax['text'] and dfl and dfl['name'] == exp['flow'] == panel and exp['flow_frag'] in dfl['text']
                  and not any(o in dfl['text'] for o in OLD_FLOW))
            langs[lang] = ok if ok else {'ha': ha['title'], 'hb': hb['title'], 'key': fa['key'], 'ax': dax and dax['text'][:160], 'flow': dfl and dfl['name'], 'panel': panel}
            if lang == 'ja':
                heat_panel(pg).screenshot(path=f'{OUT}/r35_heatmap_short_ja.png')
            ctx.close()
        check('seven_languages', all(v is True for v in langs.values()), langs)

        # ---- E. a phone (390 px): the Greek Gospels -----------------------------------------------
        ctx, pg = page(b, viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
        pick_example(pg, 'Greek Gospels')
        pg.wait_for_timeout(2500)
        run(pg)
        charts(pg)
        heat_panel(pg).scroll_into_view_if_needed()
        pg.wait_for_timeout(500)
        ha, hb = pg.evaluate(HEAT, 'alpha'), pg.evaluate(HEAT, 'beta')
        ok_a, bad_a = marks_true(ha, {'chapter': PA['chapter']})
        ok_b, bad_b = marks_true(hb, {'chapter': PB['chapter']})
        vw = 390
        # the name of α and what its marks count clear of the similarity key (they ran together on phones)
        check('phone_heat', ok_a and ok_b and no_overlaps(ha['ticks']) and no_overlaps(hb['ticks']) and all(not overlap(hb['titleBox'], t['box'], 0) for t in hb['ticks'])
              and not overlap(ha['titleBox'], ha['legBox'], 0) and ha['title'].endswith('chapters →') and inside(hb['titleBox'], ha['cont'])
              and all(0 <= t['box'][0] and t['box'][2] <= vw for t in ha['ticks'] + hb['ticks']),
              [[t['text'] for t in ha['ticks']], bad_a, [t['text'] for t in hb['ticks']], bad_b])
        heat_panel(pg).screenshot(path=f'{OUT}/r35_heatmap_gospels_390.png')
        pg.locator('[data-testid=flow-ticks-alpha]').scroll_into_view_if_needed()
        fa, fb = pg.evaluate(FLOW, 'alpha'), pg.evaluate(FLOW, 'beta')
        ok_a, bad_a = marks_true(fa, {'chapter': PA['chapter']})
        ok_b, bad_b = marks_true(fb, {'chapter': PB['chapter']})
        check('phone_flow', ok_a and ok_b and no_overlaps(fa['ticks']) and no_overlaps(fb['ticks']) and not overlap(fa['keyBox'], fa['legBox'], 0)
              and all(0 <= t['box'][0] and t['box'][2] <= vw for t in fa['ticks'] + fb['ticks']),
              [[t['text'] for t in fa['ticks']], bad_a, [t['text'] for t in fb['ticks']], bad_b, fa['key'], fa['keyBox'], fa['legBox']])
        pg.locator('[data-testid=flow-ticks-alpha]').locator('xpath=ancestor::div[contains(@class,"rounded-md")][1]').screenshot(path=f'{OUT}/r35_flow_gospels_390.png')
        check('phone_no_hscroll', no_hscroll(pg))
        v = axe(pg)
        check('axe_charts_390', v == [], v)
        ctx.close()
        b.close()

    fails = [k for k, v in R.items() if not (v if isinstance(v, bool) else v['ok'])]
    print(json.dumps({'R': R, 'FAILS': fails, 'errors': ERRS}, ensure_ascii=False, indent=1))


main()
