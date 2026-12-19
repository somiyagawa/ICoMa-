"""Round 21 test: the witnesses are called α and β everywhere, and the help written before SIA.

Until 3.13.3 the input boxes, the token count under the figures, the reader's status bar and the
match cards (witnesses without labels) said S and T, and the help topics written before SIA spoke
of "Source Text / Target Text", n-gram windows, a scatter plot that the dispersion figure is not,
and "warmer tones" in a teal heatmap; in Italian the heatmap's three "?" opened nothing. The
dispersion figure drew β's strips and β's coverage with α's length. This test checks the input
panel (badges, names, placeholders, the tour), the results (token count, cards, status bar), the
eight rewritten topics, the coverage of each witness against Reuse Coverage, the six other
interface languages, axe-core and the phone layout."""
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from playwright.sync_api import sync_playwright  # noqa: E402

from icoma_helpers import axe_source, launch  # noqa: E402

OUT = sys.argv[1]
URL = sys.argv[2] if len(sys.argv) > 2 else 'http://127.0.0.1:3000/'
os.makedirs(OUT, exist_ok=True)
R = {}
AXE = axe_source()

# β inserts words inside the parallels (fewer than four in a row, so SIA does not cut there):
# its stretches are longer than α's, which the dispersion figure has to show.
ALPHA = ("In principio erat verbum et verbum erat apud deum et deus erat verbum. Hoc erat in principio apud deum. "
         "Omnia per ipsum facta sunt et sine ipso factum est nihil quod factum est. In ipso vita erat et vita erat lux hominum. "
         "Et lux in tenebris lucet et tenebrae eam non comprehenderunt. Fuit homo missus a deo cui nomen erat Iohannes.")
BETA = ("Commentarius in Iohannem. Evangelista dicit: in principio inquit erat verbum et verbum sane erat apud deum et deus profecto erat verbum. "
        "Deinde addit: omnia per ipsum facta sunt et sine ipso vero factum est nihil quod factum est. "
        "De vita autem: in ipso vita erat et vita illa erat lux hominum. Haec de verbo dicta sunt.")


def words(s):
    return len(re.findall(r'[^\W_]+', s))


AXE_RUN = ("async () => (await axe.run(document, {runOnly: {type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']}}))"
           ".violations.map(x => x.id + ' ' + x.nodes.length + ' ' + (x.nodes[0].target || []).join(' ').slice(0, 90))")
INSIDE = r"""(sel) => { const vw = document.documentElement.clientWidth, vh = window.innerHeight, p = document.querySelector(sel), bad = [];
  if (!p) return {bad: ['none'], hscroll: 0}; const P = p.getBoundingClientRect();
  if (P.left < -1 || P.right > vw + 1 || P.top < -1 || P.bottom > vh + 1) bad.push('dialog ' + Math.round(P.left) + '–' + Math.round(P.right));
  for (const el of p.querySelectorAll('*')) { const r = el.getBoundingClientRect(); if (!r.width) continue;
    if (r.left < P.left - 1 || r.right > P.right + 1) bad.push(el.tagName + ' ' + Math.round(r.left) + '–' + Math.round(r.right)); }
  const sw = document.documentElement.scrollWidth; return {bad: bad.slice(0, 6), hscroll: sw > vw + 1 ? sw - vw : 0}; }"""
DIALOG = r"""() => { const d = document.querySelector('[data-testid=help-dialog]'); if (!d) return null;
  const h = document.getElementById(d.getAttribute('aria-labelledby') || '');
  return {topic: d.dataset.topic, name: h ? h.textContent.trim() : '', text: d.innerText}; }"""
# badges of the input boxes: the round marks before the names
BADGES = r"""() => ['step-source', 'step-target'].map(k => { const box = document.querySelector('[data-tour=' + k + ']');
  const b = box && box.querySelector('span.rounded-full'); return b ? b.textContent.trim() : null; })"""
# texts that the old labels produced
OLD_ST = r"""() => { const t = document.body.innerText; const m = t.match(/\bS: ?\d+|\bT: ?\d+|S:\d+ ↔ T:\d+/g); return m ? m.slice(0, 5) : []; }"""

# per language: name of α's field, placeholder start, α's and β's topic titles, the heatmap's and its axes' titles,
# the dispersion topic and the label of the coverage in the figure
L10N = {
    'ja': ('証拠文本 α の名前', '証拠文本 α のテクスト', '証拠文本 α', '証拠文本 β', '位置対応（ヒートマップ）', '横軸：α での位置', '縦軸：β での位置', '証拠文本分散', 'を網羅'),
    'zh': ('证据文本 α 的名称', '输入或粘贴证据文本 α', '证据文本 α', '证据文本 β', '位置对应关系（热力图）', '横轴：α 中的位置', '纵轴：β 中的位置', '证人文本分散', '覆盖'),
    'ko': ('증거 텍스트 α의 이름', '증거 텍스트 α를', '증거 텍스트 α', '증거 텍스트 β', '위치 대응(히트맵)', '가로축: α에서의 위치', '세로축: β에서의 위치', '증거 텍스트 분산', '포함'),
    'de': ('Name des Textzeugen α', 'Text des Zeugen α', 'Textzeuge α', 'Textzeuge β', 'Positionsentsprechung (Wärmekarte)', 'Waagrechte Achse: Stelle in α', 'Senkrechte Achse: Stelle in β', 'Zeugentexte-Streuung', 'abgedeckt'),
    'la': ('Nomen testis α', 'Textum testis α', 'Testis α', 'Testis β', 'Positio Correspondentia (Pictura Caloris)', 'Axis transversus: locus in α', 'Axis rectus: locus in β', 'Dispersio Testimoniorum', 'obtectum'),
    'it': ('Nome del testimone α', 'Digitate o incollate il testo del testimone α', 'Testimone α', 'Testimone β', 'Corrispondenza Posizionale (Mappa di Calore)', 'Asse orizzontale: posizione in α', 'Asse verticale: posizione in β', 'Dispersione del Testimone', 'coperto'),
}
OLD_WORDING = ['Source Text (Primary)', 'Source Text Position', 'Target Text Position', 'S or T', 'scatter plot', 'warmer tones', '10 alignments',
               'Source Text位置', 'Source Text（', 'Zeuge S', 'Testimone S', 'Testis S', '증인 S', 'warmer']


def check(name, cond, info=None):
    R[name] = bool(cond) if info is None else {'ok': bool(cond), 'info': info}


def init(lang='en', tour=False):
    dismiss = '' if tour else "localStorage.setItem('icoma-onboarding-dismissed','true');"
    return ("if(!sessionStorage.getItem('i')){sessionStorage.setItem('i','1');localStorage.clear();" + dismiss +
            "localStorage.setItem('icoma-ai-setup-done','skip');"
            f"localStorage.setItem('icoma-auto-collapse','false');localStorage.setItem('icoma-lang','{lang}');}}")


def page(b, errs, lang='en', tour=False, **kw):
    ctx = b.new_context(viewport=kw.pop('viewport', {'width': 1440, 'height': 900}), **kw)
    ctx.add_init_script(init(lang, tour))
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


def open_help(pg, topic):
    btn = pg.locator(f'[data-testid=help-{topic}]').first
    btn.scroll_into_view_if_needed()
    btn.click()
    try:
        pg.wait_for_selector('[data-testid=help-dialog]', timeout=4000)
    except Exception:
        return None
    pg.wait_for_timeout(150)
    return pg.evaluate(DIALOG)


def close_help(pg):
    pg.keyboard.press('Escape')
    pg.wait_for_timeout(150)


def no_old(text):
    return [w for w in OLD_WORDING if w in (text or '')]


def coverage(pg):
    """The '… % covered' figures of the dispersion plot (α, β) and Reuse Coverage."""
    return pg.evaluate(r"""() => {
      const panel = [...document.querySelectorAll('svg')].find(s => /% covered|% を網羅|覆盖 |% 포함|% abgedeckt|% obtectum|% coperto/.test(s.textContent));
      if (!panel) return null;
      const t = [...panel.querySelectorAll('text')].map(x => x.textContent).filter(x => /\d%|\d %/.test(x) && !/^\d+ ?%$/.test(x.trim()));
      const nums = t.map(x => parseFloat(x.replace(/[^\d.]/g, ''))).filter(x => !isNaN(x));
      const tile = [...document.querySelectorAll('[data-testid=results] .text-3xl')].map(x => x.textContent.trim());
      return {texts: t, nums, tile};
    }""")


def main():
    errs = []
    with sync_playwright() as p:
        b = launch(p)

        # ── 1. The input panel (English) ──
        ctx, pg = page(b, errs)
        check('badges_alpha_beta', pg.evaluate(BADGES) == ['α', 'β'], pg.evaluate(BADGES))
        na, nb = pg.locator('[data-testid=name-a]'), pg.locator('[data-testid=name-b]')
        check('name_labels', na.get_attribute('aria-label') == 'Name of witness α' and nb.get_attribute('aria-label') == 'Name of witness β'
              # no name of their own until given one (3.13.6): the field shows “Witness α / β” as its placeholder
              and na.input_value() == '' and nb.input_value() == ''
              and na.get_attribute('placeholder') == 'Witness α' and nb.get_attribute('placeholder') == 'Witness β')
        tas = pg.locator('textarea')
        ph = [tas.nth(i).get_attribute('placeholder') or '' for i in (0, 1)]
        check('placeholders', ph[0].startswith('Type or paste the text of witness α') and ph[1].startswith('Type or paste the text of witness β')
              and 'Source' not in ph[0] and 'Target' not in ph[1], ph)
        check('textarea_names', tas.nth(0).get_attribute('aria-label') == 'Witness α' and tas.nth(1).get_attribute('aria-label') == 'Witness β')

        d = open_help(pg, 'witnessAlpha')
        check('alpha_topic', d and d['topic'] == 'witnessAlpha' and d['name'] == 'Witness α', d and d['name'])
        txt = d['text'] if d else ''
        file_label = pg.locator('[data-testid=file-button-a]').inner_text().strip()
        check('alpha_topic_input', all(w in txt for w in ['Shift_JIS', 'TEI/XML', 'DOCX', 'ODT', '60 %', 'Use diplomatic reading', 'Swap', 'PDF'])
              and file_label in txt, file_label)
        check('alpha_topic_no_old', not no_old(txt), no_old(txt))
        pg.screenshot(path=f'{OUT}/r21_help_alpha_1440.png')
        pg.add_script_tag(content=AXE)
        v = pg.evaluate(f"({AXE_RUN})()")
        check('axe_help_alpha', not v, v)
        close_help(pg)
        d = open_help(pg, 'witnessBeta')
        txt = d['text'] if d else ''
        check('beta_topic', d and d['name'] == 'Witness β' and 'King James' in txt and 'Example' in txt and 'first goes to α' in txt and not no_old(txt), d and d['name'])
        close_help(pg)
        pg.screenshot(path=f'{OUT}/r21_input_1440.png')

        # ── 2. Results (English): token count, cards, reader, the topics, coverage ──
        collate(pg)
        na_, nb_ = words(ALPHA), words(BETA)
        ta, tb = pg.locator('[data-testid=tokens-a]'), pg.locator('[data-testid=tokens-b]')
        check('tokens_pills', ta.inner_text().strip() == f'α {na_}' and tb.inner_text().strip() == f'β {nb_}',
              [ta.inner_text(), tb.inner_text(), na_, nb_])
        check('tokens_titles', ta.get_attribute('title') == f'Witness α: {na_} tokens' and tb.get_attribute('title') == f'Witness β: {nb_} tokens',
              [ta.get_attribute('title'), tb.get_attribute('title')])
        check('no_S_T_labels', pg.evaluate(OLD_ST) == [], pg.evaluate(OLD_ST))
        cards = pg.locator('[data-testid=card-refs]')
        refs = [(cards.nth(i).inner_text().strip(), cards.nth(i).get_attribute('title')) for i in range(cards.count())]
        check('cards_alpha_beta', refs and all(re.fullmatch(r'α \d+ ↔ β \d+', t) and t == ti for t, ti in refs), refs[:4])
        check('cards_one_based', any(t.startswith('α 1 ↔') for t, _ in refs), [t for t, _ in refs][:4])
        # the first card selects its parallel; the reader's bar names the same places
        cards.nth(0).click()
        pg.wait_for_timeout(300)
        pg.locator('[data-tab=reader]').click()
        pg.wait_for_timeout(600)
        place = pg.locator('[data-testid=reader-place]')
        ptxt = place.inner_text().strip() if place.count() else ''
        check('reader_place', ptxt == refs[0][0], [ptxt, refs[0][0]])
        pg.locator('[data-tab=overview]').click()
        pg.wait_for_timeout(400)

        for topic, title, must in [
            ('alignments', 'Alignments', ['four or more words', 'ten steps', 'counted twice', 'up to 17 times', 'does not change it']),
            ('totalTokenCount', 'Total Token Count', ['combining marks', 'Chinese characters', 'Reuse Coverage', 'Unique material', 'semantic method']),
        ]:
            d = open_help(pg, topic)
            txt = d['text'] if d else ''
            check(f'topic_{topic}', d and d['name'] == title and all(m in txt for m in must) and not no_old(txt),
                  [d and d['name'], [m for m in must if m not in txt], no_old(txt)])
            close_help(pg)

        pg.locator('[data-tab=charts]').click()
        pg.wait_for_timeout(1500)
        diag_label = pg.locator('button', has_text='1:1 diagonal')
        for topic, title, must in [
            ('heatmapView', 'Position Correspondence (Heatmap)', ['1:1 diagonal', 'teal', 'top left', 'zoom factor', 'straight down']),
            ('heatmapAxisAlpha', 'Horizontal axis: position in α', ['from 0', 'corner to corner']),
            ('heatmapAxisBeta', 'Vertical axis: position in β', ['top', 'below the diagonal']),
            ('witnessDispersion', 'Witness Dispersion', ['α above, β below', '% covered', '1,500', 'teal']),
        ]:
            d = open_help(pg, topic)
            txt = d['text'] if d else ''
            check(f'topic_{topic}', d and d['name'] == title and all(m in txt for m in must) and not no_old(txt),
                  [d and d['name'], [m for m in must if m not in txt], no_old(txt)])
            close_help(pg)
        check('diag_button_named_as_in_help', diag_label.count() >= 1)

        # the dispersion plot: β's strips have β's length, so the two coverages add up to Reuse Coverage
        cov = coverage(pg)
        pg.locator('[data-tab=overview]').click()
        pg.wait_for_timeout(500)
        reuse = pg.evaluate(r"""() => { const t = [...document.querySelectorAll('[data-testid=results] .text-3xl')].map(x => x.textContent.trim());
          return t.length > 1 ? parseFloat(t[1]) : null; }""")
        ok = False
        info = {'cov': cov, 'reuse': reuse, 'na': na_, 'nb': nb_}
        if cov and len(cov['nums']) >= 2 and reuse is not None:
            ca, cb = cov['nums'][0], cov['nums'][1]
            combined = (ca * na_ + cb * nb_) / (na_ + nb_)
            info.update(combined=round(combined, 2), covered_a=round(ca * na_ / 100, 1), covered_b=round(cb * nb_ / 100, 1))
            # equal to Reuse Coverage (the tile has one decimal) and β covers more words than α (its insertions)
            ok = abs(combined - reuse) < 0.25 and cb * nb_ / 100 - ca * na_ / 100 >= 2
        check('dispersion_coverage_beta', ok, info)
        ctx.close()

        # ── 3. The tour names the witnesses α and β ──
        ctx, pg = page(b, errs, tour=True)
        seen = []
        for label in ('Start Tour', 'Next', 'Next'):
            btn = pg.locator('button', has_text=label)
            if not btn.count():
                break
            btn.first.click()
            pg.wait_for_timeout(600)
            body = pg.evaluate('document.body.innerText')
            seen += [w for w in ['Enter witness α', 'Enter witness β'] if w in body and w not in seen]
            if 'Enter witness α' in body:
                pg.screenshot(path=f'{OUT}/r21_tour_1440.png')
        check('tour_alpha_beta', 'Enter witness α' in seen and 'Enter witness β' in seen and 'Enter the Source Text' not in pg.evaluate('document.body.innerText'), seen)
        ctx.close()

        # ── 4. The six other interface languages ──
        for lang, (name_a, ph_a, t_a, t_b, t_hm, t_ax, t_ay, t_disp, cov_word) in L10N.items():
            ctx, pg = page(b, errs, lang=lang)
            na = pg.locator('[data-testid=name-a]')
            ph = pg.locator('textarea').nth(0).get_attribute('placeholder') or ''
            file_label = pg.locator('[data-testid=file-button-a]').inner_text().strip()
            d = open_help(pg, 'witnessAlpha')
            txt = d['text'] if d else ''
            check(f'{lang}_input', na.get_attribute('aria-label') == name_a and ph.startswith(ph_a) and pg.evaluate(BADGES) == ['α', 'β'],
                  [na.get_attribute('aria-label'), ph[:40]])
            check(f'{lang}_alpha_topic', d and d['name'] == t_a and file_label in txt and not no_old(txt), [d and d['name'], file_label, no_old(txt)])
            close_help(pg)
            d = open_help(pg, 'witnessBeta')
            check(f'{lang}_beta_topic', d and d['name'] == t_b, d and d['name'])
            close_help(pg)
            collate(pg)
            check(f'{lang}_tokens', pg.locator('[data-testid=tokens-a]').inner_text().strip() == f'α {words(ALPHA)}' and pg.evaluate(OLD_ST) == [])
            pg.locator('[data-tab=charts]').click()
            pg.wait_for_timeout(1200)
            got = []
            for topic in ('heatmapView', 'heatmapAxisAlpha', 'heatmapAxisBeta', 'witnessDispersion'):
                d = open_help(pg, topic)
                got.append(d and d['name'])
                close_help(pg)
            check(f'{lang}_chart_topics', got == [t_hm, t_ax, t_ay, t_disp], got)
            cov = coverage(pg)
            check(f'{lang}_coverage_label', cov and any(cov_word in x for x in cov['texts']), cov and cov['texts'])
            if lang == 'ja':
                pg.screenshot(path=f'{OUT}/r21_charts_ja_1440.png')
            ctx.close()

        # ── 5. The phone (390 px) ──
        ctx, pg = page(b, errs, viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
        pg.screenshot(path=f'{OUT}/r21_input_390.png')
        check('phone_badges', pg.evaluate(BADGES) == ['α', 'β'])
        d = open_help(pg, 'witnessAlpha')
        ins = pg.evaluate(INSIDE, '[data-testid=help-dialog]')
        check('phone_help_inside', d and not ins['bad'] and not ins['hscroll'], ins)
        pg.screenshot(path=f'{OUT}/r21_help_alpha_390.png')
        pg.add_script_tag(content=AXE)
        v = pg.evaluate(f"({AXE_RUN})()")
        check('phone_axe_help', not v, v)
        close_help(pg)
        collate(pg)
        pg.locator('[data-testid=tokens-a]').scroll_into_view_if_needed()
        pg.screenshot(path=f'{OUT}/r21_tokens_390.png')
        sw = pg.evaluate('document.documentElement.scrollWidth - document.documentElement.clientWidth')
        check('phone_no_hscroll', sw <= 1, sw)
        pg.add_script_tag(content=AXE)
        v = pg.evaluate(f"({AXE_RUN})()")
        check('phone_axe_results', not v, v)
        ctx.close()
        b.close()

    fails = [k for k, v in R.items() if not (v if isinstance(v, bool) else v['ok'])]
    print(json.dumps({'checks': len(R), 'FAILS': fails, 'details': {k: R[k] for k in fails}, 'errors': errs[:10]}, ensure_ascii=False, indent=1))


if __name__ == '__main__':
    main()
