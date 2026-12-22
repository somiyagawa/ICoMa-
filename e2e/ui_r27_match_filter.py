"""Round 27 test: the filter of the matches finds words as the reader's search does, and places.

- Words: case and diacritics ignored (VERBUM = verbum; θεου finds Θεοῦ in the complete Greek
  Gospels, which the comparison of lower-cased strings of ≤ 3.14.1 did not); white space made
  single; Chinese without spaces.
- Places, written as the cards cite them: a verse (1:3), a chapter (1; 3 → 3:1–35 in Mark,
  3:1–17 in Matthew), a span, a siglum for one witness (α 1:3, β 3:16), word numbers of a
  witness without lines (β 12, as the cards write β's place); the matches shown are exactly
  those of the match table whose place covers it (checked row by row against the unfiltered
  table); a place neither witness has ("7:1") is said.
- The note under the toolbar (what was looked for, n of total, role status), the count's text
  for screen readers, the input's name and description, the clear button (named, focus back),
  Esc, the similarity chips (group, aria-pressed), the empty gallery in the interface language
  with Clear all filters (search, similarity band and review filter reset), the Export dialog's
  “Current filter (n)”.
- The six other interface languages; axe-core at 1440 px and 390 px (note, empty state); the
  phone: no horizontal scrolling, the note inside the window.
"""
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

ALPHA = "\n".join([
    "1:1 In principio erat Verbum et verbum erat apud Deum et deus erat verbum",
    "1:2 hoc erat in principio apud deum",
    "1:3 omnia per ipsum facta sunt et sine ipso factum est nihil quod factum est",
    "1:4 in ipso vita erat et vita erat lux hominum",
    "1:5 et lux in tenebris lucet et tenebrae eam non comprehenderunt",
])
# one paragraph: β has no lines, and is cited by its words ("β 12")
BETA = ("Evangelista dicit quod in principio erat verbum et verbum erat apud deum, et addit: omnia per ipsum facta sunt "
        "et sine ipso factum est nihil. De vita: in ipso vita erat et vita erat lux hominum. Verbum igitur lux est, "
        "et lux in tenebris lucet.")
ZH_A = "1:1 上帝子耶穌基督福音之始\n1:2 如先知以賽亞所載云我遣我使在爾前以修爾路"
ZH_B = "神的兒子耶穌基督福音的起頭\n正如先知以賽亞書上記著說看哪我要差遣我的使者在你前面預備道路"

AXE_RUN = ("async () => (await axe.run(document, {runOnly: {type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']}}))"
           ".violations.map(x => x.id + ' ' + x.nodes.length + ' ' + (x.nodes[0].target || []).join(' ').slice(0, 90))")
INSIDE = r"""() => { const vw = document.documentElement.clientWidth, bad = [];
  for (const el of document.querySelectorAll('[data-testid=result-toolbar], [data-testid=result-toolbar] *')) {
    const r = el.getBoundingClientRect(); if (r.width && (r.left < -1 || r.right > vw + 1)) bad.push(el.tagName + ' ' + Math.round(r.left) + '–' + Math.round(r.right)); }
  const sw = document.documentElement.scrollWidth; return {bad: bad.slice(0, 5), hscroll: sw > vw + 1 ? sw - vw : 0}; }"""
# every row of the (virtualised) match table: [α place, β place, α text, β text]
TABLE = r"""async () => {
  const box = document.querySelector('[role=grid] [role=rowgroup]'); if (!box) return [];
  const rows = new Map(); box.scrollTop = 0;
  for (let k = 0; k < 400; k++) {
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    for (const row of box.querySelectorAll('[role=row]')) {
      const c = [...row.querySelectorAll('[role=gridcell]')].map(x => x.textContent.trim());
      rows.set(row.getAttribute('aria-rowindex'), [c[2], c[3], c[5], c[6]]);
    }
    if (box.scrollTop + box.clientHeight >= box.scrollHeight - 1) break;
    box.scrollTop += box.clientHeight - 30;
  }
  return [...rows.entries()].sort((a, b) => a[0] - b[0]).map(e => e[1]);
}"""

# per language: placeholder start, note of "1:3" (place part), the empty text, the button, "no such place"
L10N = {
    'ja': ('語句・箇所（1:3）で絞り込み', 'α 1:3 にある一致', 'いまの絞り込みに合う一致はありません。', '絞り込みをすべて解除', 'α にも β にもこの箇所はない'),
    'zh': ('按词语或位置（1:3）筛选', '位于 α 1:3 的匹配', '没有符合当前筛选条件的匹配。', '清除全部筛选', 'α 和 β 中都没有这个位置'),
    'ko': ('어구·위치(1:3)로 필터', 'α 1:3에 있는 일치 항목', '지금의 필터에 맞는 일치 항목이 없습니다.', '필터 모두 해제', 'α에도 β에도 이 위치는 없음'),
    'de': ('Filtern: Wörter oder 1:3', 'die bei α 1:3 stehen', 'Kein Treffer entspricht den aktuellen Filtern.', 'Alle Filter aufheben', 'diese Stelle gibt es weder in α noch in β'),
    'la': ('Cola: verba vel 1:3', 'quae ad α 1:3 stant', 'Nulla congruentia colis praesentibus convenit.', 'Omnia cola remove', 'hic locus neque in α neque in β est'),
    'it': ('Filtra: parole o 1:3', 'che si trovano in α 1:3', 'Nessuna corrispondenza soddisfa i filtri attuali.', 'Rimuovi tutti i filtri', 'questo luogo non c’è né in α né in β'),
}


def check(name, cond, info=None):
    R[name] = bool(cond) if info is None else {'ok': bool(cond), 'info': info}


def init(lang='en', config=True):
    cfg = "localStorage.setItem('icoma-config', JSON.stringify({windowSize:4,threshold:60,algorithm:'levenshtein',scriptMode:'auto'}));" if config else ''
    return ("if(!sessionStorage.getItem('i')){sessionStorage.setItem('i','1');localStorage.clear();"
            "localStorage.setItem('icoma-onboarding-dismissed','true');localStorage.setItem('icoma-ai-setup-done','skip');"
            f"localStorage.setItem('icoma-auto-collapse','false');localStorage.setItem('icoma-lang','{lang}');{cfg}}}")


def page(b, errs, lang='en', config=True, **kw):
    ctx = b.new_context(viewport=kw.pop('viewport', {'width': 1440, 'height': 900}), **kw)
    ctx.add_init_script(init(lang, config))
    pg = ctx.new_page()
    pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)[:300]))
    pg.on('console', lambda m: errs.append(m.text[:200]) if m.type == 'error' and 'favicon' not in m.text and '404' not in m.text else None)
    pg.goto(URL, wait_until='networkidle')
    return ctx, pg


def collate(pg, a=ALPHA, b=BETA):
    if pg.locator('textarea').count() == 0:
        pg.locator('[data-testid=edit-texts]').click()
        pg.wait_for_timeout(300)
    tas = pg.locator('textarea')
    tas.nth(0).fill(a)
    tas.nth(1).fill(b)
    pg.locator('body').click(position={'x': 5, 'y': 400})
    pg.keyboard.press('Control+Enter')
    pg.wait_for_selector('[data-testid=results]', timeout=180000)
    pg.wait_for_timeout(1200)


def filt(pg, q):
    f = pg.locator('[data-testid=match-filter]')
    f.fill(q)
    pg.wait_for_timeout(350)


def count(pg):
    """Shown and total matches from the count beside the filter."""
    m = re.match(r'\s*([\d,]+)\s*/\s*([\d,]+)', pg.locator('[data-testid=match-count]').inner_text())
    return int(m.group(1).replace(',', '')), int(m.group(2).replace(',', ''))


def note(pg):
    n = pg.locator('[data-testid=match-filter-note]')
    return n.inner_text().strip() if n.count() else None


def fold(s):
    return ''.join(c for c in unicodedata.normalize('NFD', s) if not unicodedata.combining(c)).lower()


def covers(place, chap, verse):
    """α's place on a table row ("1:2–3", "1:3", "1:2–1:4") covers chap:verse."""
    m = re.match(r'^(\d+):(\d+)(?:–(?:(\d+):)?(\d+))?$', place)
    if not m:
        return False
    c1, v1 = int(m.group(1)), int(m.group(2))
    c2 = int(m.group(3) or c1)
    v2 = int(m.group(4) or v1)
    return (c1, v1) <= (chap, verse) <= (c2, v2)


def words_cover(place, n):
    """β's place where β has no lines ("12–15", "12"), counted from 1."""
    m = re.match(r'^(\d+)(?:–(\d+))?$', place)
    return bool(m) and int(m.group(1)) <= n <= int(m.group(2) or m.group(1))


def main():
    errs = []
    with sync_playwright() as p:
        b = launch(p)
        ctx, pg = page(b, errs)
        collate(pg)
        _, total = count(pg)
        check('collated', total > 10, total)

        # the match table, unfiltered: the reference for every place below
        pg.keyboard.press('4')
        pg.wait_for_timeout(500)
        rows = pg.evaluate(TABLE)
        check('table_all_rows', len(rows) == total, [len(rows), total])

        def shown_rows():
            return pg.evaluate(TABLE)

        # ── 1. words: case and diacritics ignored ──
        filt(pg, 'verbum')
        n_verbum = count(pg)[0]
        want = [r for r in rows if 'verbum' in fold(r[2]) or 'verbum' in fold(r[3])]
        check('words_count', n_verbum == len(want) and n_verbum > 0, [n_verbum, len(want)])
        check('words_rows', shown_rows() == want)
        check('words_note', note(pg) == f'Matches whose wording contains “verbum” (case and diacritics ignored): {n_verbum} of {total}', note(pg))
        filt(pg, 'VERBUM')
        check('words_case', count(pg)[0] == n_verbum)
        filt(pg, '  apud   deum ')
        want = [r for r in rows if 'apud deum' in fold(r[2]) or 'apud deum' in fold(r[3])]
        check('words_spaces', count(pg)[0] == len(want) and len(want) > 0, [count(pg)[0], len(want)])

        # ── 2. places ──
        filt(pg, '1:3')
        want = [r for r in rows if covers(r[0], 1, 3)]
        check('place_verse', count(pg)[0] == len(want) and 0 < len(want) < total, [count(pg)[0], len(want)])
        check('place_verse_rows', shown_rows() == want)
        nt = note(pg)
        check('place_verse_note', nt == f'Matches whose wording contains “1:3” (case and diacritics ignored) or that lie at α 1:3: {len(want)} of {total}', nt)
        filt(pg, 'α 1:3')
        check('place_siglum', count(pg)[0] == len(want) and note(pg) == f'Matches at α 1:3: {len(want)} of {total}', note(pg))
        filt(pg, '1:4–5')
        want = [r for r in rows if covers(r[0], 1, 4) or covers(r[0], 1, 5)]
        check('place_span', count(pg)[0] == len(want) and 'α 1:4–5' in (note(pg) or ''), [count(pg)[0], len(want), note(pg)])
        filt(pg, '1')
        check('place_chapter', count(pg)[0] == total and 'α 1:1–5' in (note(pg) or ''), [count(pg)[0], note(pg)])
        filt(pg, 'β 12')
        want = [r for r in rows if words_cover(r[1], 12)]
        check('place_words', count(pg)[0] == len(want) and len(want) > 0 and note(pg) == f'Matches at β 12: {len(want)} of {total}', [count(pg)[0], len(want), note(pg)])
        check('place_words_rows', shown_rows() == want)
        filt(pg, 'β 12–14')
        want = [r for r in rows if any(words_cover(r[1], k) for k in (12, 13, 14))]
        check('place_words_span', count(pg)[0] == len(want) and 'β 12–14' in (note(pg) or ''), [count(pg)[0], len(want), note(pg)])
        filt(pg, '12')  # without a siglum: no place in α (no verse 12), none in β (word numbers need β)
        check('number_no_siglum', count(pg)[0] == 0 and pg.locator('[data-testid=match-filter-noplace]').count() == 1, note(pg))

        # the export dialog takes the filtered list
        filt(pg, '1:3')
        n13 = count(pg)[0]
        pg.locator('[data-testid=match-filter]').press('Tab')
        pg.keyboard.press('e')
        pg.wait_for_timeout(500)
        dlg = pg.locator('[role=dialog]').last.inner_text() if pg.locator('[role=dialog]').count() else ''
        check('export_scope', f'Current filter ({n13})' in dlg, dlg[:200])
        pg.keyboard.press('Escape')
        pg.wait_for_timeout(300)

        # ── 3. the field, its note, the chips and the count for assistive technology ──
        pg.keyboard.press('1')  # overview
        pg.wait_for_timeout(400)
        f = pg.locator('[data-testid=match-filter]')
        check('input_name', f.get_attribute('aria-label') == 'Filter the matches by their wording or by a place')
        desc = pg.evaluate("() => { const f = document.querySelector('[data-testid=match-filter]'); return document.getElementById(f.getAttribute('aria-describedby'))?.textContent || '' }")
        check('input_description', 'θεος finds θεὸς' in desc and 'β 31' in desc and '1:3–5' in desc, desc[:120])
        check('placeholder', (f.get_attribute('placeholder') or '').startswith('Filter: words or 1:3'))
        check('note_status', pg.locator('[data-testid=match-filter-note]').get_attribute('role') == 'status')
        sr = pg.locator('[data-testid=match-count] .sr-only').inner_text()
        check('count_sr', sr == f'{n13} of {total} matches shown', sr)
        clear = pg.locator('[data-testid=match-filter-clear]')
        check('clear_named', clear.get_attribute('aria-label') == 'Clear the filter')
        clear.click()
        pg.wait_for_timeout(250)
        check('clear_works', f.input_value() == '' and pg.evaluate("document.activeElement?.dataset?.testid") == 'match-filter' and note(pg) is None and count(pg)[0] == total)
        f.fill('lux')
        f.press('Escape')
        pg.wait_for_timeout(250)
        check('esc_clears', f.input_value() == '' and count(pg)[0] == total)
        grp = pg.locator('[data-testid=result-toolbar] [role=group]').filter(has=pg.locator('button', has_text='95%+'))
        check('chips_group', grp.count() == 1 and grp.get_attribute('aria-label') == 'Similarity')
        pressed = lambda: [x.get_attribute('aria-pressed') for x in grp.locator('button').all()]  # noqa: E731
        check('chips_pressed', pressed() == ['true', 'false', 'false', 'false'], pressed())

        # ── 4. nothing passes: said in the interface language, one button clears every filter ──
        grp.locator('button', has_text='95%+').click()
        pg.locator('[data-testid=review-filter]').select_option('open')
        filt(pg, '7:1')
        check('noplace_note', pg.locator('[data-testid=match-filter-noplace]').inner_text().strip() == '· neither α nor β has this place')
        empty = pg.locator('[data-testid=match-filter-clear-all]')
        check('empty_text', empty.count() == 1 and 'No match passes the current filters.' in pg.locator('body').inner_text())
        check('no_english_hint_left', 'Try clearing your active search' not in pg.locator('body').inner_text())
        empty.scroll_into_view_if_needed()
        pg.wait_for_timeout(300)
        pg.screenshot(path=f'{OUT}/r27_empty_1440.png')
        pg.add_script_tag(content=AXE)
        v = pg.evaluate(AXE_RUN)
        check('axe_empty_1440', v == [], v)
        empty.click()
        pg.wait_for_timeout(400)
        check('clear_all', f.input_value() == '' and pressed() == ['true', 'false', 'false', 'false']
              and pg.locator('[data-testid=review-filter]').input_value() == 'all' and count(pg)[0] == total, [pressed(), count(pg)])

        filt(pg, '1:3')
        pg.locator('[data-testid=result-toolbar]').scroll_into_view_if_needed()
        pg.wait_for_timeout(400)
        pg.screenshot(path=f'{OUT}/r27_note_1440.png')
        v = pg.evaluate(AXE_RUN)
        check('axe_note_1440', v == [], v)
        ctx.close()

        # ── 5. Chinese without spaces ──
        ctx, pg = page(b, errs)
        collate(pg, ZH_A, ZH_B)
        _, tz = count(pg)
        filt(pg, '福音')
        nz = count(pg)[0]
        pg.keyboard.press('Tab')
        pg.keyboard.press('4')
        pg.wait_for_timeout(500)
        zrows = pg.evaluate(TABLE)
        check('cjk_words', nz > 0 and len(zrows) == nz and all('福音' in r[2].replace(' ', '') or '福音' in r[3].replace(' ', '') for r in zrows), [nz, tz, zrows[:2]])
        ctx.close()

        # ── 6. the complete Greek Gospels (SIA): accents, chapters, one witness ──
        ctx, pg = page(b, errs, config=False)
        pick_example(pg, 'Greek Gospels')
        pg.wait_for_function("document.querySelectorAll('textarea')[0]?.value.length > 1000", timeout=60000)
        pg.wait_for_timeout(600)
        pg.locator('body').click(position={'x': 5, 'y': 400})
        pg.keyboard.press('Control+Enter')
        pg.wait_for_selector('[data-testid=results]', timeout=240000)
        pg.wait_for_timeout(1500)
        _, gt = count(pg)
        pg.keyboard.press('4')
        pg.wait_for_timeout(600)
        grows = pg.evaluate(TABLE)
        check('greek_table', len(grows) == gt and gt > 100, [len(grows), gt])
        filt(pg, 'θεου')
        want = [r for r in grows if 'θεου' in fold(r[2]) or 'θεου' in fold(r[3])]
        plain = [r for r in grows if 'θεου' in r[2].lower() or 'θεου' in r[3].lower()]  # the comparison of ≤ 3.14.1
        check('greek_accents', count(pg)[0] == len(want) and len(want) > len(plain), [count(pg)[0], len(want), len(plain)])
        filt(pg, 'ΘΕΟΥ')
        check('greek_capitals', count(pg)[0] == len(want))
        filt(pg, '3')
        nt = note(pg) or ''
        want = [r for r in grows if covers(r[0], 3, 1) or any(covers(r[0], 3, k) for k in range(1, 36)) or any(covers(r[1], 3, k) for k in range(1, 18))]
        check('greek_chapter', 'α 3:1–35 · β 3:1–17' in nt and count(pg)[0] >= len(want), [nt, count(pg)[0], len(want)])
        filt(pg, 'β 3:16')
        want = [r for r in grows if covers(r[1], 3, 16)]
        check('greek_one_witness', count(pg)[0] == len(want) and len(want) > 0 and note(pg) == f'Matches at β 3:16: {len(want)} of {gt}', [count(pg)[0], len(want), note(pg)])
        check('greek_one_witness_rows', pg.evaluate(TABLE) == want)
        ctx.close()

        # ── 7. the six other interface languages ──
        for lang, (ph, place, empty_t, btn, nop) in L10N.items():
            ctx, pg = page(b, errs, lang=lang)
            collate(pg)
            f = pg.locator('[data-testid=match-filter]')
            filt(pg, '1:3')
            nt = note(pg) or ''
            filt(pg, '7:1')
            body = pg.locator('body').inner_text()
            ok = ((f.get_attribute('placeholder') or '').startswith(ph) and place in nt and empty_t in body
                  and pg.locator('[data-testid=match-filter-clear-all]').inner_text().strip() == btn
                  and nop in pg.locator('[data-testid=match-filter-noplace]').inner_text())
            check(f'lang_{lang}', ok, [f.get_attribute('placeholder'), nt[:90]])
            ctx.close()

        # ── 8. the phone ──
        ctx, pg = page(b, errs, lang='de', viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True)
        collate(pg)
        filt(pg, '1')  # the longest note: wording and a place
        pg.locator('[data-testid=match-filter-note]').scroll_into_view_if_needed()
        pg.wait_for_timeout(500)
        ins = pg.evaluate(INSIDE)
        check('phone_inside', ins == {'bad': [], 'hscroll': 0}, ins)
        pg.screenshot(path=f'{OUT}/r27_note_390.png')
        pg.add_script_tag(content=AXE)
        v = pg.evaluate(AXE_RUN)
        check('axe_note_390', v == [], v)
        filt(pg, '7:1')
        pg.locator('[data-testid=match-filter-clear-all]').scroll_into_view_if_needed()
        pg.wait_for_timeout(500)
        pg.screenshot(path=f'{OUT}/r27_empty_390.png')
        ins = pg.evaluate(INSIDE)
        v = pg.evaluate(AXE_RUN)
        check('phone_empty', ins == {'bad': [], 'hscroll': 0} and v == [], [ins, v])
        ctx.close()
        b.close()

    fails = [k for k, v in R.items() if v is not True and not (isinstance(v, dict) and v.get('ok'))]
    print(json.dumps({'checks': len(R), 'FAILS': fails, 'details': {k: R[k] for k in fails}, 'errors': errs[:10]}, ensure_ascii=False, indent=1))


if __name__ == '__main__':
    main()
