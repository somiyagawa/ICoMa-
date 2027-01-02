"""Round 37 test: the paragraph mark ○ at the edges of lines is punctuation in Chinese and Japanese texts
(3.14.12, the author's answer of 2027-01-01), and reviews made while it was a word are carried over.

- The Chinese example (Wenli / Mandarin Union, Mark): α counts 11,512 characters (85 marks ○ at verse ends
  left out; before 11,597), β 17,707 as before; the Example menu says so.
- A note above the results names the marks left out (85 in α, 0 in β), in the seven languages; none for a
  text of letters (the Latin example). The text keeps its marks (the box); the reader, which shows the words
  and not the punctuation, no longer shows the marks at verse ends, as it does not show 、.
- The apparatus of the synopsis has no entry for ○ (before, each mark inside a parallel was a word of α
  without counterpart).
- Reviews: verdicts given now are stored under the key of the new count (…~L~O); verdicts stored under the
  key of ICoMa ≤ 3.14.11 (…~L, α positions counting the marks) are carried over to the same matches when the
  example is collated again, and saved under the new key.
- axe-core on the results with the note at 1440 px and 390 px; no horizontal scrolling on a phone.

Usage: python3 e2e/ui_r37_paragraph_marks.py OUT_DIR [URL]
"""
import json
import os
import re
import sys
import unicodedata

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from playwright.sync_api import sync_playwright  # noqa: E402

from icoma_helpers import axe_source, launch  # noqa: E402

OUT = sys.argv[1]
URL = sys.argv[2] if len(sys.argv) > 2 else 'http://127.0.0.1:3000/'
os.makedirs(OUT, exist_ok=True)
R = {}
ERRS = []
AXE = axe_source()
AXE_RUN = ("async () => (await axe.run(document, {runOnly: {type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']}}))"
           ".violations.map(x => x.id + ' ' + x.nodes.length + ' ' + (x.nodes[0].target || []).join(' ').slice(0, 90))")
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
EXAMPLE = json.load(open(os.path.join(ROOT, 'public', 'examples', 'chinese_union.json'), encoding='utf-8'))
NOTE = {  # a piece of the note in each language, with the counts
    'en': 'Paragraph marks ○ at the start or end of lines (85 in α, 0 in β)',
    'ja': '行頭・行末の段落記号 ○（α 85 個・β 0 個）',
    'zh': '行首、行末的段落符号 ○（α 85 个，β 0 个）',
    'ko': '행 첫머리와 끝의 단락 기호 ○(α 85개, β 0개)',
    'de': 'Absatzzeichen ○ am Anfang oder Ende einer Zeile (85 in α, 0 in β)',
    'la': 'Notae paragraphi ○ in initio vel fine versuum (85 in α, 0 in β)',
    'it': 'I segni di paragrafo ○ all\'inizio o alla fine delle righe (85 in α, 0 in β)',
}
MARK = '\u25cb'


def check(name, cond, info=None):
    R[name] = bool(cond) if info is None else {'ok': bool(cond), 'info': info}


def init(lang='en', cfg=None):
    extra = f"localStorage.setItem('icoma-config', {json.dumps(json.dumps(cfg))});" if cfg else ''
    return ("if(!sessionStorage.getItem('i')){sessionStorage.setItem('i','1');localStorage.clear();"
            "localStorage.setItem('icoma-onboarding-dismissed','true');localStorage.setItem('icoma-ai-setup-done','skip');"
            f"localStorage.setItem('icoma-auto-collapse','false');localStorage.setItem('icoma-lang','{lang}');{extra}}}")


def page(b, lang='en', viewport=None, **kw):
    ctx = b.new_context(viewport=viewport or {'width': 1440, 'height': 900}, **kw)
    ctx.add_init_script(init(lang))
    pg = ctx.new_page()
    pg.on('pageerror', lambda e: ERRS.append('pageerror: ' + str(e)[:300]))
    pg.on('console', lambda m: ERRS.append(m.text[:200]) if m.type == 'error' and 'favicon' not in m.text and '404' not in m.text else None)
    pg.goto(URL, wait_until='networkidle')
    return ctx, pg


def pick(pg, ex):
    if pg.locator('[data-testid=examples-menu]').count() == 0:
        pg.locator('[data-testid=edit-texts]').click()
    pg.locator('[data-testid=examples-menu]').click()
    pg.wait_for_timeout(250)
    pg.locator(f'[data-long={ex}]').click()
    pg.wait_for_selector('[data-testid=example-source]', timeout=30000)
    pg.wait_for_timeout(400)


def collate(pg):
    pg.locator('body').click(position={'x': 5, 'y': 400})
    pg.keyboard.press('Control+Enter')
    pg.wait_for_selector('[data-testid=results]', timeout=180000)
    pg.wait_for_timeout(2000)


def store(pg):
    return pg.evaluate("() => JSON.parse(localStorage.getItem('icoma-reviews') || '{}')")


def old_alpha_index():
    """α's tokens as ICoMa ≤ 3.14.11 counted them (labels left out, marks counted): for each present
    token, its position in the old count."""
    quiet = lambda ch: ch == MARK or ch.isspace() or unicodedata.category(ch).startswith('P')
    new_to_old = []
    old = 0
    for line in EXAMPLE['a'].split('\n'):
        m = re.match(r'^\s*\d+:\d+', line)
        body = line[m.end():] if m else line
        # marks at the edges of the verse (this text has no numeral beside them)
        n = len(body)
        i = 0
        while i < n and quiet(body[i]):
            i += 1
        j = n - 1
        while j > i and quiet(body[j]):
            j -= 1
        for k, ch in enumerate(body):
            if ch.isspace() or unicodedata.category(ch).startswith('P'):
                continue
            edge = ch == MARK and (k < i or k > j)
            if not edge:
                new_to_old.append(old)
            old += 1
    return new_to_old


def to_old(key, n2o):
    a, la, b, lb = map(int, re.match(r'^(\d+)\+(\d+):(\d+)\+(\d+)$', key).groups())
    s, e = n2o[a], n2o[a + la - 1]
    return f'{s}+{e - s + 1}:{b}+{lb}'


with sync_playwright() as p:
    b = launch(p)
    try:
        # ── 1. The Chinese example in English: counts, note, reader, apparatus, axe ──
        ctx, pg = page(b)
        pg.locator('[data-testid=examples-menu]').click()
        pg.wait_for_timeout(300)
        check('menu_count', '11,512 + 17,707 characters' in pg.locator('[data-long=chinese_union]').inner_text(),
              pg.locator('[data-long=chinese_union]').inner_text()[:160])
        pg.keyboard.press('Escape')
        pick(pg, 'chinese_union')
        # the text itself keeps its marks (in the box and in what is collated, exported or saved)
        box_text = pg.locator('textarea').first.input_value()
        check('text_keeps_marks', MARK in box_text and box_text.startswith('1:1 上帝子'), box_text[:60])
        collate(pg)
        pills = [pg.locator('[data-testid=tokens-a]').inner_text(), pg.locator('[data-testid=tokens-b]').inner_text()]
        check('token_counts', pills == ['α 11,512', 'β 17,707'], pills)
        note = pg.locator('[data-testid=marks-note]')
        check('note_shown', note.count() == 1 and NOTE['en'] in note.inner_text() and '二○○八' in note.inner_text(),
              note.inner_text() if note.count() else None)
        check('note_is_note', note.count() == 1 and note.get_attribute('role') == 'note', None)
        check('labels_note_kept', pg.locator('[data-testid=labels-note]').count() == 1, None)
        # the reader shows the words, not the punctuation: the marks at verse ends are gone from it like 、
        pv_text = pg.evaluate("() => document.querySelector('[data-testid=pv-text-A]')?.textContent || ''")
        check('reader_marks_as_punctuation', '彼將洗爾以聖神焉 1:9' in pv_text and MARK not in pv_text and '、' not in pv_text, pv_text[:300])
        pg.evaluate(AXE)
        v = pg.evaluate(AXE_RUN)
        check('axe_results_1440', not v, v)
        note.scroll_into_view_if_needed()
        pg.screenshot(path=os.path.join(OUT, 'r37_note_1440.png'))

        # the apparatus: no entry for a mark
        radio = pg.locator('[data-testid=synopsis-panel] [role=radio]').nth(1)
        radio.scroll_into_view_if_needed()
        radio.click()
        pg.wait_for_selector('[data-testid=app-ref]', timeout=60000)
        pg.wait_for_function("() => !document.querySelector('[data-testid=syn-progress]')", timeout=120000)
        pg.wait_for_timeout(300)
        ents = pg.evaluate("() => [...document.querySelectorAll('[data-testid=apparatus-list] li[data-kind]')].map(li => li.textContent)")
        check('apparatus_no_marks', len(ents) > 20 and not any(MARK in e for e in ents), [len(ents), [e for e in ents if MARK in e][:3]])

        # ── 2. Reviews: given now → new key; stored the old way → carried over ──
        pg.locator('body').click(position={'x': 5, 'y': 5})
        for _ in range(6):
            pg.keyboard.press('ArrowRight')
            pg.wait_for_timeout(120)
        given = []
        for v_ in ('y', 'n', 'u'):
            pg.keyboard.press(v_)  # the verdict moves on to the next match
            pg.wait_for_timeout(350)
        pg.wait_for_timeout(1200)
        st = store(pg)
        keys = list(st)
        new_keys = [k for k in keys if k.endswith('~L~O')]
        check('review_new_key', len(new_keys) == 1 and len(keys) == 1 and len(st[new_keys[0]]['r']) == 3, keys)
        reviewed = st[new_keys[0]]['r'] if new_keys else {}
        n2o = old_alpha_index()
        check('old_index_size', len(n2o) == 11512, len(n2o))
        old_reviews = {to_old(k, n2o): r for k, r in reviewed.items()}
        shifted = [k for k in reviewed if to_old(k, n2o).split(':')[0] != k.split(':')[0]]
        check('old_positions_differ', len(shifted) == len(reviewed) and len(reviewed) == 3, [list(reviewed), list(old_reviews)])
        base = new_keys[0][:-2] if new_keys else ''
        # the store as ICoMa 3.14.11 left it: the same verdicts under the old key, at the old positions
        pg.evaluate("([k, r]) => localStorage.setItem('icoma-reviews', JSON.stringify({[k]: {r, t: Date.now()}}))", [base, old_reviews])
        ctx.pages[0].reload(wait_until='networkidle')
        pg = ctx.pages[0]
        pick(pg, 'chinese_union')
        collate(pg)
        pg.wait_for_timeout(1500)
        st2 = store(pg)
        carried = st2.get(new_keys[0], {}).get('r', {}) if new_keys else {}
        check('review_carried_over', carried == reviewed, {'want': reviewed, 'got': carried, 'keys': list(st2)})
        check('review_old_key_kept', base in st2 and st2[base]['r'] == old_reviews, list(st2))
        prog = pg.locator('[data-testid=review-progress]')
        check('review_progress', prog.count() == 1 and prog.inner_text().startswith('3 /'), prog.inner_text() if prog.count() else None)
        ctx.close()

        # ── 3. The note in the seven languages ──
        for lang in ('ja', 'zh', 'ko', 'de', 'la', 'it'):
            ctx, pg = page(b, lang)
            pick(pg, 'chinese_union')
            collate(pg)
            n = pg.locator('[data-testid=marks-note]')
            t = n.inner_text() if n.count() else ''
            check(f'note_{lang}', NOTE[lang] in t and '二○○八' in t, t[:160])
            ctx.close()

        # ── 4. No note for a text of letters ──
        ctx, pg = page(b)
        pick(pg, 'latin_vulgates')
        collate(pg)
        check('no_note_latin', pg.locator('[data-testid=marks-note]').count() == 0 and pg.locator('[data-testid=results]').count() == 1, None)
        ctx.close()

        # ── 5. On a phone ──
        ctx, pg = page(b, 'ja', viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True)
        pick(pg, 'chinese_union')
        collate(pg)
        n = pg.locator('[data-testid=marks-note]')
        n.scroll_into_view_if_needed()
        box = n.bounding_box()
        sw = pg.evaluate('document.documentElement.scrollWidth - document.documentElement.clientWidth')
        check('phone_note_inside', box is not None and box['x'] >= 0 and box['x'] + box['width'] <= 391 and sw <= 1, [box, sw])
        pg.evaluate(AXE)
        v = pg.evaluate(AXE_RUN)
        check('axe_results_390', not v, v)
        pg.screenshot(path=os.path.join(OUT, 'r37_note_390.png'))
        ctx.close()
    except Exception as e:  # report, do not hide
        ERRS.append('exception: ' + repr(e)[:400])
    finally:
        b.close()

fails = [k for k, v in R.items() if not (v if isinstance(v, bool) else v['ok'])]
print(json.dumps({'checks': len(R), 'FAILS': fails, 'details': {k: R[k] for k in fails}, 'errors': ERRS}, ensure_ascii=False, indent=1))
