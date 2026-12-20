"""Round 25 test: six more complete texts in other languages and scripts (3.14.0), and Japanese and
Chinese tokenised as ICoMa counts them.

- The Example menu lists ten complete texts; the new six (Hebrew, Syriac, Latin, French, Chinese,
  Japanese) give their sizes (characters for Chinese and Japanese), licences, names, sources and
  the note in the interface language, also in Japanese.
- Each new example is fetched, fills both text boxes with one verse a line (references first), and
  names the witnesses.
- Collated with SIA: the Chinese pair learns 曰 ~ 說 and 之 ~ 的; the Hebrew pair runs from right to
  left in the reader, with verse numbers; the Japanese pair is counted in characters (24,191 + 31,800,
  as the menu says); the Latin pair covers every word and, with Latin u/v · i/j, learns nothing.
- No punctuation mark of a Chinese text is a token (？ ！ 《》 were before 3.14.0).
- axe-core on the menu and on the results of the Hebrew pair; the menu inside the window on a phone.
- The video tour (3.14.0): /tour.html plays /video/icoma-tour.mp4 with English captions, lists 18 chapters
  that seek the video, and has a transcript; it is linked from the footer, the welcome screen of the
  guide and the command palette (in the interface language); axe-core on it at 1440 px and 390 px.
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
AXE = axe_source()
AXE_RUN = ("async () => (await axe.run(document, {runOnly: {type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']}}))"
           ".violations.map(x => x.id + ' ' + x.nodes.length + ' ' + (x.nodes[0].target || []).join(' ').slice(0, 90))")
NEW = {  # id: (first line of α, first line of β, α name, β name, unit)
    'hebrew_kings': ('1:1 וְהַמֶּ֤לֶךְ דָּוִד֙', '1:1 וַיִּתְחַזֵּ֛ק שְׁלֹמֹ֥ה', '1 Kings (Leningrad Codex)', '2 Chronicles (Leningrad Codex)', 'words'),
    'syriac_gospels': ('1:1 ܪܫܐ ܕܐܘܢܓܠܝܘܢ', '1:1 ܟܬܒܐ ܕܝܠܝܕܘܬܗ', 'Mark, Peshitta', 'Matthew, Peshitta', 'words'),
    'latin_vulgates': ('1:1 In principio erat verbum', '1:1 In principio erat Verbum', 'John, Sistine Vulgate (1590)', 'John, Clementine Vulgate (1592)', 'words'),
    'french_bibles': ('1:1 AU commencement eftoit', '1:1 Au commencement était', 'John, Geneva (1669)', 'John, Martin (1744)', 'words'),
    'chinese_union': ('1:1 上帝子耶穌基督福音之始', '1:1 神的兒子', 'Mark, Wenli Union (文理和合)', 'Mark, Mandarin Union (官話和合)', 'characters'),
    'japanese_bibles': ('1:1 神の子イエス', '1:1 神の子イエス', 'Mark, Taishō (文語訳 1917)', 'Mark, Colloquial (口語訳 1954)', 'characters'),
}
NOTE_JA = {'hebrew_kings': '歴代誌の著者', 'syriac_gospels': 'ペシッタ', 'latin_vulgates': 'シクストゥス', 'french_bibles': 'ジュネーヴ聖書',
           'chinese_union': '曰 ~ 說', 'japanese_bibles': '學 ~ 学'}


def check(name, cond, info=None):
    R[name] = bool(cond) if info is None else {'ok': bool(cond), 'info': info}


def init(lang='en', cfg=None):
    extra = f"localStorage.setItem('icoma-config', {json.dumps(json.dumps(cfg))});" if cfg else ''
    return ("if(!sessionStorage.getItem('i')){sessionStorage.setItem('i','1');localStorage.clear();"
            "localStorage.setItem('icoma-onboarding-dismissed','true');localStorage.setItem('icoma-ai-setup-done','skip');"
            f"localStorage.setItem('icoma-auto-collapse','false');localStorage.setItem('icoma-lang','{lang}');{extra}}}")


def page(b, errs, lang='en', viewport=None, cfg=None, **kw):
    ctx = b.new_context(viewport=viewport or {'width': 1440, 'height': 900}, **kw)
    ctx.add_init_script(init(lang, cfg))
    pg = ctx.new_page()
    pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)[:300]))
    pg.on('console', lambda m: errs.append(m.text[:200]) if m.type == 'error' and 'favicon' not in m.text and '404' not in m.text else None)
    pg.goto(URL, wait_until='networkidle')
    return ctx, pg


def pick(pg, ex):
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


with sync_playwright() as p:
    b = launch(p)
    errs = []
    try:
        # ── 1. The menu ──
        ctx, pg = page(b, errs)
        pg.locator('[data-testid=examples-menu]').click()
        pg.wait_for_timeout(300)
        opts = pg.locator('[data-testid=examples-long] [role=option]')
        ids = opts.evaluate_all('els => els.map(e => e.dataset.long)')
        check('menu_ten', len(ids) == 10 and ids[:4] == ['coptic_psalter', 'coptic_gospels', 'greek_gospels', 'english_bibles'] and set(NEW) <= set(ids), ids)
        for ex, (_, _, an, bn, unit) in NEW.items():
            t = pg.locator(f'[data-long={ex}]').inner_text()
            check(f'menu_{ex}', an in t and bn in t and 'Public domain' in t and re.search(r'\d{1,3}(,\d{3})* \+ \d{1,3}(,\d{3})* ' + unit, t), t[:200])
        check('menu_japanese_size', '24,191 + 31,800 characters' in pg.locator('[data-long=japanese_bibles]').inner_text(), None)
        pg.evaluate(AXE)
        v = pg.evaluate(AXE_RUN)
        check('axe_menu', not v, v)
        pg.screenshot(path=os.path.join(OUT, 'r25_menu.png'))
        pg.keyboard.press('Escape')

        # ── 2. Each new example fills the boxes ──
        for ex, (fa, fb, an, bn, _) in NEW.items():
            pick(pg, ex)
            # a long witness is shown as a preview (large-a / large-b), a shorter one in its text box
            a, bb = [unicodedata.normalize('NFC', x) for x in pg.evaluate("""() => [...document.querySelectorAll('textarea, [data-testid=large-a], [data-testid=large-b]')]
              .map(e => (e.tagName === 'TEXTAREA' ? e.value : e.innerText).trim().slice(0, 4000))""")][:2]
            src = pg.locator('[data-testid=example-source]').inner_text()
            names = [pg.locator('[data-testid=name-a]').input_value(), pg.locator('[data-testid=name-b]').input_value()]
            lines_ok = all(re.match(r'^\d+:\d+ \S', l) for l in (a.split('\n')[:5] + bb.split('\n')[:5]))  # the preview ends with a line of its own
            check(f'load_{ex}', a.startswith(fa) and bb.startswith(fb) and names == [an, bn] and lines_ok and 'Public domain' in src and 'CrossWire' in src,
                  {'a': a[:40], 'b': bb[:40], 'names': names, 'bad': [l[:30] for l in (a.split('\n')[:5] + bb.split('\n')[:5]) if not re.match(r'^\d+:\d+ \S', l)][:3]})
        ctx.close()

        # ── 3. Chinese: learned correspondences of the registers, no punctuation tokens ──
        ctx, pg = page(b, errs)
        pick(pg, 'chinese_union')
        collate(pg)
        pills = [pg.locator('[data-testid=tokens-a]').inner_text(), pg.locator('[data-testid=tokens-b]').inner_text()]
        check('chinese_counts', pills == ['α 11,597', 'β 17,707'], pills)
        pg.locator('[data-testid=sia-learned-toggle]').click()
        pg.wait_for_timeout(300)
        learned = pg.locator('[data-testid=sia-learned]').inner_text()
        check('chinese_learned', all(x in learned for x in ('曰', '說', '之', '的')) and '？' not in learned, learned[:200])
        pg.screenshot(path=os.path.join(OUT, 'r25_chinese_results.png'))
        ctx.close()

        # ── 4. Hebrew: right to left, verse numbers, axe-core ──
        ctx, pg = page(b, errs)
        pick(pg, 'hebrew_kings')
        collate(pg)
        pg.keyboard.press('2')
        pg.wait_for_timeout(1500)
        dirs = pg.evaluate("() => [...document.querySelectorAll('[dir=rtl]')].length")
        check('hebrew_rtl', dirs >= 2, dirs)
        n = pg.locator('[data-testid=results]').inner_text()
        check('hebrew_alignments', '610' in n, None)
        pg.evaluate(AXE)
        v = pg.evaluate(AXE_RUN)
        check('axe_hebrew_results', not v, v)
        pg.screenshot(path=os.path.join(OUT, 'r25_hebrew_reader.png'))
        ctx.close()

        # ── 5. Japanese counted in characters ──
        ctx, pg = page(b, errs)
        pick(pg, 'japanese_bibles')
        collate(pg)
        pills = [pg.locator('[data-testid=tokens-a]').inner_text(), pg.locator('[data-testid=tokens-b]').inner_text()]
        check('japanese_counts', pills == ['α 24,191', 'β 31,800'], pills)
        ctx.close()

        # ── 6. Latin with u/v · i/j: every word, nothing to learn ──
        ctx, pg = page(b, errs, cfg={'windowSize': 4, 'threshold': 0, 'algorithm': 'sia', 'scriptMode': 'auto', 'normalize': {'latin': True}})
        pick(pg, 'latin_vulgates')
        collate(pg)
        txt = pg.locator('[data-testid=results]').inner_text()
        check('latin_normalised', '1,043' in txt or '1043' in txt, None)
        check('latin_nothing_learned', pg.locator('[data-testid=sia-learned-toggle]').count() == 0, None)
        ctx.close()

        # ── 7. The notes in Japanese ──
        ctx, pg = page(b, errs, 'ja')
        for ex, word in NOTE_JA.items():
            pick(pg, ex)
            src = pg.locator('[data-testid=example-source]').inner_text()
            check(f'ja_note_{ex}', word in src, src[:120])
        pg.locator('[data-testid=examples-menu]').click()
        pg.wait_for_timeout(300)
        check('ja_menu_chars', '24,191 字 + 31,800 字' in pg.locator('[data-long=japanese_bibles]').inner_text(), None)
        pg.keyboard.press('Escape')
        ctx.close()

        # ── 8. The video tour ──
        ctx, pg = page(b, errs)
        link = pg.locator('[data-testid=video-tour-link]')
        check('tour_footer_link', link.get_attribute('href') == '/tour.html' and link.get_attribute('target') == '_blank' and 'Video tour' in (link.text_content() or ''), link.text_content())
        pg.keyboard.press('Control+k')
        pg.wait_for_timeout(400)
        pg.keyboard.type('video tour')
        pg.wait_for_timeout(400)
        check('tour_in_palette', 'Video tour (5 min, English)' in pg.locator('[role=dialog]').last.inner_text(), None)
        pg.keyboard.press('Escape')
        ctx.close()
        ctx = b.new_context(viewport={'width': 1440, 'height': 900})
        ctx.add_init_script("if(!sessionStorage.getItem('i')){sessionStorage.setItem('i','1');localStorage.clear();localStorage.setItem('icoma-lang','ja');localStorage.setItem('icoma-ai-setup-done','skip');}")
        gp = ctx.new_page()
        gp.goto(URL, wait_until='networkidle')
        gp.wait_for_timeout(1200)
        ov = gp.locator('[data-testid=onboarding-video]')
        check('tour_on_welcome', ov.count() == 1 and ov.get_attribute('href') == '/tour.html' and '動画ツアー' in ov.inner_text(), ov.inner_text() if ov.count() else None)
        ctx.close()
        for w, h, tag in ((1440, 900, '1440'), (390, 844, '390')):
            ctx = b.new_context(viewport={'width': w, 'height': h})
            tp = ctx.new_page()
            tp.on('pageerror', lambda e: errs.append('tour: ' + str(e)[:200]))
            r = tp.goto(URL.rstrip('/') + '/tour.html', wait_until='networkidle')
            info = tp.evaluate("""() => { const v = document.querySelector('video'); const t = v && v.querySelector('track');
              return {src: v && v.querySelector('source').getAttribute('src'), track: t && [t.kind, t.srclang, t.getAttribute('src')], poster: v && v.poster,
                      chapters: document.querySelectorAll('nav button[data-t]').length, transcript: document.querySelectorAll('section h3').length,
                      lang: document.documentElement.lang, hscroll: document.documentElement.scrollWidth - document.documentElement.clientWidth}; }""")
            if tag == '1440':
                check('tour_page', r.status == 200 and info['src'] == '/video/icoma-tour.mp4' and info['track'] == ['captions', 'en', '/video/icoma-tour.en.vtt']
                      and info['chapters'] == 18 and info['transcript'] == 18 and info['lang'] == 'en', info)
                files = [tp.request.get(URL.rstrip('/') + p) for p in ('/video/icoma-tour.mp4', '/video/icoma-tour.en.vtt', '/video/icoma-tour-poster.jpg')]
                vtt = files[1].text()
                check('tour_files', all(f.status == 200 for f in files) and vtt.startswith('WEBVTT') and '曰 ~ 說' in vtt and len(files[0].body()) > 5_000_000,
                      [f.status for f in files])
                tp.locator('nav button[data-t]').nth(6).click()
                tp.wait_for_timeout(300)
                check('tour_chapter_seeks', tp.evaluate("document.querySelector('video').currentTime") > 100, tp.evaluate("document.querySelector('video').currentTime"))
            check(f'tour_no_hscroll_{tag}', info['hscroll'] <= 1, info['hscroll'])
            tp.evaluate(AXE)
            v = tp.evaluate(AXE_RUN)
            check(f'axe_tour_{tag}', not v, v)
            tp.screenshot(path=os.path.join(OUT, f'r25_tour_{tag}.png'))
            ctx.close()

        # ── 9. The phone ──
        ctx, pg = page(b, errs, viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True)
        pg.locator('[data-testid=examples-menu]').click()
        pg.wait_for_timeout(300)
        box = pg.locator('[role=listbox]').bounding_box()
        sw = pg.evaluate('document.documentElement.scrollWidth - document.documentElement.clientWidth')
        check('phone_menu_inside', box['x'] >= 0 and box['x'] + box['width'] <= 391 and sw <= 1, [box, sw])
        pg.screenshot(path=os.path.join(OUT, 'r25_menu_390.png'))
        ctx.close()
    except Exception as e:  # report, do not hide
        errs.append('exception: ' + repr(e)[:400])
    finally:
        b.close()

fails = [k for k, v in R.items() if not (v if isinstance(v, bool) else v['ok'])]
print(json.dumps({'checks': len(R), 'FAILS': fails, 'details': {k: R[k] for k in fails}, 'errors': errs}, ensure_ascii=False, indent=1))
