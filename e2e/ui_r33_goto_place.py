"""Round 33 test: go to a place from the command palette, and the gallery's header on phones.

- A place typed in the command palette (1:4, a chapter, α 1:3, β 3:16, l. 12, β 20 for the words of a
  witness without lines, "go to 1:2") offers two commands before the others, in a group of their own:
  "Go to … in the reader" (on the right: where it will go, α 1:4 · β 1:4) and "Show only the matches at …"
  (on the right: how many matches stand there, the same number as the filter's note gives). Without a
  result the palette offers neither and does not mention places.
- Go to: each column of the reader scrolls to the start of the place in its witness, the verse label and
  the words of the place are marked (at most 600 words) and unmarked after about three seconds; a column
  whose witness lacks the place does not move, and a screen reader hears where the reader went and which
  witness lacks the place (not when the place was asked of one witness); the reader is brought into view,
  and from the Visual analytics view the Reader view is opened. In the complete Greek Gospels a place far
  down β (5:3, the Beatitudes), a place in both (16:8) and a chapter (3).
- A place that neither witness has: a note (role status, described by the input), no commands.
- Show only the matches at …: the place in the filter (focused), its note and the count of the matches.
- Seven interface languages: the placeholder, the hint, the two labels, "Load a file as witness α/β" with
  α and β (it was "A" and "B", and English in four languages), the live text in Japanese; the help on the
  reader quotes both labels (with … for the place).
- The gallery's header on a phone (390 px) in the seven languages: title, count, zoom and full screen
  inside the window ("Vollbild" was cut off in German).
- axe-core with the palette open at 1440 px and 390 px and with the reader's marks; no horizontal
  scrolling on the phone.
"""
import json
import os
import re
import sys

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
# one paragraph: β has no lines, and is cited by its words ("β 20")
BETA = ("Evangelista dicit quod in principio erat verbum et verbum erat apud deum, et addit: omnia per ipsum facta sunt "
        "et sine ipso factum est nihil. De vita: in ipso vita erat et vita erat lux hominum. Verbum igitur lux est, "
        "et lux in tenebris lucet.")

AXE_RUN = ("async () => (await axe.run(document, {runOnly: {type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']}}))"
           ".violations.map(x => x.id + ' ' + x.nodes.length + ' ' + (x.nodes[0].target || []).join(' ').slice(0, 90))")
HSCROLL = "() => Math.max(0, document.documentElement.scrollWidth - document.documentElement.clientWidth)"
# the words marked in a column: their token indices and text, the label marked, and whether the first mark is in view
MARKS = r"""(side) => { const root = document.querySelector(`[data-testid=pv-text-${side}]`).parentElement;
  const els = [...root.querySelectorAll('.pv-goto')];
  const toks = els.filter(e => e.dataset.tokenIndex !== undefined);
  const lab = els.find(e => e.classList.contains('pv-ref'));
  const first = els[0]; let inView = false;
  if (first) { const a = first.getBoundingClientRect(), b = root.getBoundingClientRect(); inView = a.top >= b.top - 1 && a.bottom <= b.bottom + 1; }
  return { n: toks.length, first: toks.length ? +toks[0].dataset.tokenIndex : -1, text: toks.slice(0, 8).map(e => e.textContent).join(' '),
           label: lab ? lab.textContent : null, inView, scrollTop: Math.round(root.scrollTop) }; }"""
SCROLLTOP = "(side) => Math.round(document.querySelector(`[data-testid=pv-text-${side}]`).parentElement.scrollTop)"
GALLERY = r"""() => { const h = document.querySelector('[data-testid=gallery-header]'); if (!h) return null;
  const vw = document.documentElement.clientWidth, box = h.getBoundingClientRect(), bad = [];
  for (const el of h.querySelectorAll('*')) { const r = el.getBoundingClientRect();
    if (r.width && (r.left < box.left - 1 || r.right > box.right + 1 || r.right > vw + 1)) bad.push((el.textContent || el.tagName).trim().slice(0, 20) + ' ' + Math.round(r.left) + '–' + Math.round(r.right)); }
  const fs = [...h.querySelectorAll('button')].find(b => /full|voll|intero|plen|全|전체/i.test(b.textContent + (b.title || '') + (b.getAttribute('aria-label') || '')));
  return { bad: bad.slice(0, 5), fs: fs ? fs.textContent.trim() : null, right: Math.round(box.right), vw }; }"""

# per language: placeholder, hint, the two labels for "1:4", "Load a file as …", the help labels (… for the place)
L10N = {
    'en': ('Type a command, an example, a language or a place (1:3)…', 'go to a place', 'Go to 1:4 in the reader', 'Show only the matches at 1:4',
           'Load a file as Witness α', 'Go to … in the reader', 'Show only the matches at …', 'Going to a place'),
    'ja': ('コマンド・例・言語名・箇所（1:3）を入力…', '箇所へ移動', 'リーダーで 1:4 へ移動', '1:4 にある一致だけを表示',
           'ファイルを証拠文本 α として読み込む', 'リーダーで … へ移動', '… にある一致だけを表示', '箇所へ移動'),
    'zh': ('输入命令、示例、语言名或位置（1:3）…', '前往某一位置', '在阅读器中前往 1:4', '只显示位于 1:4 的匹配',
           '载入文件作为证据文本 α', '在阅读器中前往 …', '只显示位于 … 的匹配', '前往某一位置'),
    'ko': ('명령, 예시, 언어 이름 또는 위치(1:3)를 입력…', '위치로 이동', '리더에서 1:4(으)로 이동', '1:4에 있는 일치 항목만 보기',
           '파일을 증거 텍스트 α로 불러오기', '리더에서 …(으)로 이동', '…에 있는 일치 항목만 보기', '위치로 이동'),
    'de': ('Befehl, Beispiel, Sprache oder Stelle (1:3) eingeben…', 'zu einer Stelle gehen', 'Im Leser zu 1:4 gehen', 'Nur die Treffer bei 1:4 zeigen',
           'Datei als Textzeuge α laden', 'Im Leser zu … gehen', 'Nur die Treffer bei … zeigen', 'Zu einer Stelle gehen'),
    'la': ('Mandatum, exemplum, linguam vel locum (1:3) scribe…', 'ad locum ire', 'In lectore ad 1:4 i', 'Solas congruentias ad 1:4 ostende',
           'Fasciculum ut testem α onera', 'In lectore ad … i', 'Solas congruentias ad … ostende', 'Ad locum ire'),
    'it': ('Scrivi un comando, un esempio, una lingua o un luogo (1:3)…', 'vai a un luogo', 'Vai a 1:4 nel lettore', 'Mostra solo le corrispondenze in 1:4',
           'Carica un file come testimone α', 'Vai a … nel lettore', 'Mostra solo le corrispondenze in …', 'Andare a un luogo'),
}


def axe(pg):
    if not pg.evaluate("() => typeof axe !== 'undefined'"):
        pg.add_script_tag(content=AXE)
    return pg.evaluate(AXE_RUN)


def check(name, cond, info=None):
    R[name] = bool(cond) if info is None else {'ok': bool(cond), 'info': info}


def init(lang='en'):
    cfg = "localStorage.setItem('icoma-config', JSON.stringify({windowSize:4,threshold:60,algorithm:'levenshtein',scriptMode:'auto'}));"
    return ("if(!sessionStorage.getItem('i')){sessionStorage.setItem('i','1');localStorage.clear();"
            "localStorage.setItem('icoma-onboarding-dismissed','true');localStorage.setItem('icoma-ai-setup-done','skip');"
            f"localStorage.setItem('icoma-auto-collapse','false');localStorage.setItem('icoma-lang','{lang}');{cfg}}}")


def page(b, errs, lang='en', **kw):
    ctx = b.new_context(viewport=kw.pop('viewport', {'width': 1440, 'height': 900}), **kw)
    ctx.add_init_script(init(lang))
    pg = ctx.new_page()
    pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)[:300]))
    pg.on('console', lambda m: errs.append(m.text[:200]) if m.type == 'error' and 'favicon' not in m.text and '404' not in m.text else None)
    pg.goto(URL, wait_until='networkidle')
    return ctx, pg


def run(pg):
    pg.locator('body').click(position={'x': 5, 'y': 400})
    pg.keyboard.press('Control+Enter')
    pg.wait_for_selector('[data-testid=results]', timeout=240000)
    pg.wait_for_timeout(1200)


def collate(pg, a=ALPHA, b=BETA):
    if pg.locator('textarea').count() == 0:
        pg.locator('[data-testid=edit-texts]').click()
        pg.wait_for_timeout(300)
    tas = pg.locator('textarea')
    tas.nth(0).fill(a)
    tas.nth(1).fill(b)
    run(pg)


def palette(pg, q):
    """Open the palette (outside a text box) and type `q`; returns the options' [cmd, text, detail]."""
    if pg.locator('[data-testid=command-palette]').count() == 0:
        pg.locator('body').click(position={'x': 5, 'y': 5})
        pg.keyboard.press('Control+k')
        pg.wait_for_selector('[data-testid=command-input]')
    pg.locator('[data-testid=command-input]').fill(q)
    pg.wait_for_timeout(250)
    # [command id, label (with the group before it while typing), detail on the right]
    return pg.evaluate("""() => [...document.querySelectorAll('#command-list [role=option]')].map(o => [o.dataset.cmd,
        (o.querySelector('span.truncate') || o).textContent.trim(), (o.querySelector('[data-testid=command-detail]') || {}).textContent || ''])""")


def close_palette(pg):
    if pg.locator('[data-testid=command-palette]').count():
        pg.keyboard.press('Escape')
        pg.wait_for_timeout(200)


def goto(pg, q, wait=900):
    opts = palette(pg, q)
    pg.locator('[data-cmd=place-goto]').click()
    pg.wait_for_timeout(wait)
    return opts


def live(pg):
    return pg.locator('[data-testid=reader-goto-live]').inner_text().strip()


def main():
    errs = []
    with sync_playwright() as p:
        b = launch(p)

        # ---- A. the short pair (α by verses, β without lines) ---------------------------------------
        ctx, pg = page(b, errs)
        opts = palette(pg, '1:3')
        ph = pg.locator('[data-testid=command-input]').get_attribute('placeholder')
        check('no_result_no_place_commands', not any(o[0].startswith('place-') for o in opts) and ph == 'Type a command, an example or a language…'
              and pg.locator('[data-testid=command-place-hint]').count() == 0, {'opts': opts[:3], 'ph': ph})
        close_palette(pg)
        collate(pg)
        total = int(re.search(r'/\s*(\d+)', pg.locator('[data-testid=match-count]').inner_text()).group(1))

        opts = palette(pg, '1:4')
        ph = pg.locator('[data-testid=command-input]').get_attribute('placeholder')
        hint = pg.locator('[data-testid=command-place-hint]').inner_text()
        check('placeholder_and_hint', ph == L10N['en'][0] and hint == '1:3 · β 3:16 go to a place', {'ph': ph, 'hint': hint})
        check('two_place_commands_first', len(opts) >= 2 and [o[0] for o in opts[:2]] == ['place-goto', 'place-filter']
              and opts[0][1].startswith('Place ›Go to 1:4 in the reader') and opts[0][2] == 'α 1:4'
              and opts[1][1].startswith('Place ›Show only the matches at 1:4') and re.fullmatch(r'\d+ matches?', opts[1][2] or ''), opts[:3])
        sel = pg.evaluate("() => [...document.querySelectorAll('#command-list [role=option]')].findIndex(o => o.getAttribute('aria-selected') === 'true')")
        check('goto_selected_first', sel == 0, sel)
        pg.screenshot(path=f'{OUT}/palette_place_1440.png')
        v = axe(pg)
        check('axe_palette_1440', not v, v)

        b0 = pg.evaluate(SCROLLTOP, 'B')
        pg.keyboard.press('Enter')
        pg.wait_for_timeout(900)
        ma = pg.evaluate(MARKS, 'A')
        mb = pg.evaluate(MARKS, 'B')
        check('goto_marks_alpha', ma['label'] == '1:4' and ma['text'] == 'in ipso vita erat et vita erat lux' and ma['n'] == 9 and ma['inView'], ma)
        check('goto_beta_unmoved', mb['n'] == 0 and mb['scrollTop'] == b0, mb)
        check('goto_live', live(pg) == 'The reader shows α 1:4. β has no such place; its column stays where it was.', live(pg))
        rv = pg.evaluate("() => { const r = document.querySelector('[data-testid=pv-text-A]').parentElement.getBoundingClientRect(); return r.top >= -1 && r.top < innerHeight - 100; }")
        check('reader_in_view', rv)
        pg.screenshot(path=f'{OUT}/goto_marks_1440.png')
        v = axe(pg)
        check('axe_marks_1440', not v, v)
        pg.wait_for_timeout(3000)
        check('marks_cleared', pg.evaluate("() => document.querySelectorAll('.pv-goto').length") == 0)

        # β by its words (a siglum: α is not said to lack it)
        a0 = pg.evaluate(SCROLLTOP, 'A')
        opts = goto(pg, 'β 20')
        mb = pg.evaluate(MARKS, 'B')
        check('beta_word_number', opts[0][2] == 'β 20' and mb['first'] == 19 and mb['n'] == 1 and live(pg) == 'The reader shows β 20.'
              and pg.evaluate(MARKS, 'A')['n'] == 0 and pg.evaluate(SCROLLTOP, 'A') == a0, {'opts': opts[:2], 'mb': mb, 'live': live(pg)})
        # "go to" before the place, and a span
        opts = goto(pg, 'go to 1:2–3')
        ma = pg.evaluate(MARKS, 'A')
        check('go_to_prefix_and_span', opts[0][1].startswith('Place ›Go to 1:2–3') and opts[0][2] == 'α 1:2–3' and ma['label'] == '1:2' and ma['first'] == 13
              and ma['n'] == 6 + 14, {'opts': opts[:2], 'ma': ma})
        # going to the same place again marks it again
        pg.wait_for_timeout(3200)
        goto(pg, '1:2–3')
        check('same_place_again', pg.evaluate(MARKS, 'A')['n'] == 20)

        # a place neither witness has
        opts = palette(pg, '7:1')
        note = pg.locator('[data-testid=command-note]')
        check('no_such_place', opts == [] and note.inner_text() == 'Neither α nor β has the place 7:1.' and note.get_attribute('role') == 'status'
              and pg.locator('[data-testid=command-input]').get_attribute('aria-describedby') == 'command-note'
              and pg.locator('#command-list').inner_text().strip() == '', {'opts': opts, 'note': note.inner_text()})
        # an ordinary command is still found, and no place commands for words
        opts = palette(pg, 'export')
        check('words_no_place_commands', opts and not any(o[0].startswith('place-') for o in opts) and pg.locator('[data-testid=command-note]').inner_text() == '', opts[:3])

        # Show only the matches at … (the count agrees with the filter's note and the toolbar)
        opts = palette(pg, 'α 1:3')
        n = int(re.match(r'(\d+)', opts[1][2]).group(1))
        pg.locator('[data-cmd=place-filter]').click()
        pg.wait_for_timeout(500)
        fv = pg.locator('[data-testid=match-filter]').input_value()
        fnote = pg.locator('[data-testid=match-filter-note]').inner_text()
        cnt = pg.locator('[data-testid=match-count] [aria-hidden=true]').inner_text()
        focus = pg.evaluate("() => document.activeElement && document.activeElement.dataset.testid")
        check('filter_by_place', fv == 'α 1:3' and fnote == f'Matches at α 1:3: {n} of {total}' and cnt.replace(' ', '') == f'{n}/{total}' and focus == 'match-filter',
              {'n': n, 'fv': fv, 'note': fnote, 'count': cnt, 'focus': focus})
        pg.locator('[data-testid=match-filter-clear]').click()

        # from Visual analytics: the reader's view is opened
        pg.locator('[data-tab=charts]').click()
        pg.wait_for_timeout(800)
        goto(pg, '1:5', wait=1300)
        sel = pg.locator('[data-tab=reader]').get_attribute('aria-selected')
        ma = pg.evaluate(MARKS, 'A')
        check('opens_reader_view', sel == 'true' and ma['label'] == '1:5' and ma['n'] >= 9 and ma['inView'], {'sel': sel, 'ma': ma})
        ctx.close()

        # ---- B. the complete Greek Gospels: far places, both witnesses, a chapter ------------------------
        ctx, pg = page(b, errs)
        pick_example(pg, 'Greek Gospels')
        pg.wait_for_timeout(1500)
        run(pg)
        a0 = pg.evaluate(SCROLLTOP, 'A')
        opts = goto(pg, 'β 5:3', wait=2600)
        mb = pg.evaluate(MARKS, 'B')
        check('greek_beta_5_3', opts[0][2] == 'β 5:3' and mb['label'] == '5:3' and mb['text'].startswith('Μακάριοι οἱ πτωχοὶ') and mb['inView']
              and mb['scrollTop'] > 2000 and pg.evaluate(SCROLLTOP, 'A') == a0, {'opts': opts[:2], 'mb': mb})
        pg.screenshot(path=f'{OUT}/greek_beta_5_3_1440.png')
        pg.wait_for_timeout(3200)
        opts = goto(pg, '16:8', wait=2600)
        ma = pg.evaluate(MARKS, 'A')
        mb = pg.evaluate(MARKS, 'B')
        check('greek_16_8_both', opts[0][2] == 'α 16:8 · β 16:8' and ma['label'] == '16:8' and ma['text'].startswith('καὶ ἐξελθοῦσαι') and ma['inView']
              and mb['label'] == '16:8' and mb['text'].startswith('γνοὺς δὲ') and mb['inView'] and live(pg) == 'The reader shows α 16:8 · β 16:8.',
              {'opts': opts[:2], 'ma': ma, 'mb': mb, 'live': live(pg)})
        pg.wait_for_timeout(3200)
        opts = goto(pg, '3', wait=2600)
        ma = pg.evaluate(MARKS, 'A')
        mb = pg.evaluate(MARKS, 'B')
        check('greek_chapter_capped', ma['label'] == '3:1' and mb['label'] == '3:1' and 300 <= ma['n'] <= 600 and 300 <= mb['n'] <= 600
              and opts[0][2].startswith('α 3:1–') and ' · β 3:1–' in opts[0][2], {'opts': opts[:2], 'a': ma['n'], 'b': mb['n']})
        # the count of "Show only the matches at" agrees with the filter's note
        opts = palette(pg, '16:8')
        n = int(re.match(r'(\d+)', opts[1][2]).group(1))
        pg.locator('[data-cmd=place-filter]').click()
        pg.wait_for_timeout(500)
        fnote = pg.locator('[data-testid=match-filter-note]').inner_text()
        check('greek_filter_count', re.search(rf'α 16:8 · β 16:8: {n} of ', fnote) is not None, {'n': n, 'note': fnote})
        ctx.close()

        # ---- C. seven languages: labels, file commands, help; the gallery header on a phone ------------------
        for lang, (ph_x, hint_x, goto_x, filt_x, file_x, help_goto, help_filt, help_label) in L10N.items():
            ctx, pg = page(b, errs, lang=lang)
            collate(pg)
            opts = palette(pg, '1:4')
            ph = pg.locator('[data-testid=command-input]').get_attribute('placeholder')
            hint = pg.locator('[data-testid=command-place-hint]').inner_text()
            ok = (ph == ph_x and hint.endswith(hint_x) and len(opts) >= 2 and opts[0][1].endswith(goto_x) and opts[1][1].endswith(filt_x))
            check(f'{lang}_labels', ok, {'ph': ph, 'hint': hint, 'opts': opts[:2]} if not ok else None)
            fa = [o[1] for o in palette(pg, '') if o[0] in ('fileA', 'fileB')]
            check(f'{lang}_file_commands_alpha_beta', len(fa) == 2 and fa[0].endswith(file_x) and fa[1].endswith(file_x.replace('α', 'β'))
                  and not re.search(r'\b[AB]\b', ' '.join(fa)), fa)
            close_palette(pg)
            if lang == 'ja':
                goto(pg, '1:4')
                check('ja_live', live(pg) == 'リーダーは α 1:4 を表示しています。β にはこの箇所がないため、その欄は動かしていません。', live(pg))
            # the reader's help quotes both labels
            hb = pg.locator('[data-testid=help-reader]').first
            hb.scroll_into_view_if_needed()
            hb.click()
            pg.wait_for_selector('[data-testid=help-dialog]', timeout=5000)
            pg.wait_for_timeout(200)
            t = pg.locator('[data-testid=help-dialog]').inner_text()
            check(f'{lang}_help_quotes_labels', help_label in t and help_goto in t and help_filt in t, {'has_label': help_label in t, 'goto': help_goto in t, 'filt': help_filt in t, 'head': t[:60]})
            pg.keyboard.press('Escape')
            ctx.close()

            ctx, pg = page(b, errs, lang=lang, viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True)
            collate(pg)
            pg.locator('[data-testid=gallery-header]').scroll_into_view_if_needed()
            gh = pg.evaluate(GALLERY)
            check(f'{lang}_gallery_header_phone', gh and not gh['bad'] and gh['right'] <= gh['vw'], gh)
            if lang == 'de':
                pg.locator('[data-testid=gallery-header]').screenshot(path=f'{OUT}/gallery_header_de_390.png')
            ctx.close()

        # ---- D. the phone ---------------------------------------------------------------------------
        ctx, pg = page(b, errs, viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True)
        collate(pg)
        pg.evaluate('window.scrollTo(0, 0)')
        pg.locator('[data-testid=palette-button]').tap()
        pg.wait_for_selector('[data-testid=command-input]')
        opts = palette(pg, '1:4')
        box = pg.locator('[data-testid=command-palette] [role=dialog]').bounding_box()
        check('phone_palette_inside', box and box['x'] >= 0 and box['x'] + box['width'] <= 390 and opts[0][0] == 'place-goto', box)
        pg.screenshot(path=f'{OUT}/palette_place_390.png')
        v = axe(pg)
        check('axe_palette_390', not v, v)
        pg.locator('[data-cmd=place-goto]').click()
        pg.wait_for_timeout(1300)
        ma = pg.evaluate(MARKS, 'A')
        check('phone_goto', ma['label'] == '1:4' and ma['n'] == 9 and ma['inView'], ma)
        pg.screenshot(path=f'{OUT}/goto_marks_390.png')
        check('phone_no_hscroll', pg.evaluate(HSCROLL) == 0, pg.evaluate(HSCROLL))
        ctx.close()
        b.close()

    fails = [k for k, v in R.items() if not (v is True or (isinstance(v, dict) and v.get('ok')))]
    print(json.dumps({'R': R, 'FAILS': fails, 'errors': errs[:10]}, ensure_ascii=False, indent=1))


main()
