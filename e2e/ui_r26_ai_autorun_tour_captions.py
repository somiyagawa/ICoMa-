"""Round 26 test: the two answers of the author of 2026-12-21 (3.14.1).

The AI analysis runs again after a collation only if the reader asks for it
- The AI panel has a switch “Run again after each collation”, off unless ticked, with a note that
  says what it means (off: nothing is sent until the button is pressed; on: each collation sends the
  texts again, billed by the provider). The choice is remembered in the browser (`icoma-ai-autorun`).
- Requests to the provider are counted (intercepted, answered with a made-up analysis): with the
  switch off, a collation sends nothing; the button sends one request; collating again sends nothing
  and the panel says that the collation has been run again since the analysis shown (a status with
  “Run again”, which sends one request and goes); with the switch on, each collation sends one
  request and no notice is shown; with the panel collapsed nothing is sent, and the notice is there
  when it is opened again; the switch is remembered after a reload and can be turned off.
- The labels and notes are the interface's strings in the seven languages; the help on the AI
  analysis (“When it runs”) quotes the switch and the button by their labels in each language.
- axe-core with the notice shown (1440 px) and on the phone (390 px); the panel inside the window.

The video tour has captions, chapters and a transcript in the seven interface languages
- /tour.html has seven caption tracks (English first, the default); the six translated WebVTT files
  exist, have the same 61 cues with the same times, and keep the Chinese words quoted.
- The language follows ?lang=, else the interface language chosen in ICoMa (`icoma-lang`), else the
  browser's (a Korean browser gets Korean); the track of that language is shown, the chapters, the
  transcript (18 sections), the page's strings and the captions link are in it, and <html lang> says so.
- The selector changes all of these (and the address keeps ?lang=); English brings the original
  transcript back; a language chosen in the player's own captions menu is followed by the page.
- The chapters still seek the video; no horizontal scrolling; axe-core at 1440 px and 390 px.
- The link to the tour in the footer says, in each interface language, that its captions are in it.
"""
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from playwright.sync_api import sync_playwright  # noqa: E402

from icoma_helpers import axe_source, launch  # noqa: E402

OUT = sys.argv[1]
URL = sys.argv[2] if len(sys.argv) > 2 else 'http://127.0.0.1:3000/'
BASE = URL.rstrip('/')
os.makedirs(OUT, exist_ok=True)
R = {}
AXE = axe_source()
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LANGS = ['en', 'ja', 'zh', 'ko', 'de', 'la', 'it']

ALPHA = ("In principio erat verbum et verbum erat apud deum et deus erat verbum. Hoc erat in principio apud deum. "
         "Omnia per ipsum facta sunt et sine ipso factum est nihil quod factum est.")
BETA = ("Evangelista dicit quod in principio erat verbum et verbum erat apud deum, et addit: omnia per ipsum facta sunt "
        "et sine ipso factum est nihil.")
LEV = {'windowSize': 4, 'threshold': 60, 'algorithm': 'levenshtein', 'scriptMode': 'auto'}
AXE_RUN = ("async () => (await axe.run(document, {runOnly: {type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']}}))"
           ".violations.map(x => x.id + ' ' + x.nodes.length + ' ' + (x.nodes[0].target || []).join(' ').slice(0, 90))")
INSIDE = r"""(sel) => { const vw = document.documentElement.clientWidth, p = document.querySelector(sel), bad = [];
  if (!p) return {bad: ['none'], hscroll: 0}; const P = p.getBoundingClientRect();
  for (const el of p.querySelectorAll('*')) { const r = el.getBoundingClientRect(); if (!r.width || el.closest('.hidden')) continue;
    if (r.left < Math.max(0, P.left) - 1 || r.right > Math.min(vw, P.right) + 1) bad.push(el.tagName + ' ' + Math.round(r.left) + '–' + Math.round(r.right)); }
  const sw = document.documentElement.scrollWidth; return {bad: bad.slice(0, 5), hscroll: sw > vw + 1 ? sw - vw : 0}; }"""
# The provider's answer: a made-up analysis, in the shape of Anthropic's Messages API
ANSWER = json.dumps({'content': [{'type': 'text', 'text': json.dumps({
    'summary': 'TEST SUMMARY: beta quotes John 1:1 and 1:3.',
    'matches': [{'category': 'direct_quotation', 'source_passage': 'in principio erat verbum', 'target_passage': 'in principio erat verbum',
                 'confidence': 95, 'explanation': 'Verbatim.'}],
    'overall_assessment': 'TEST ASSESSMENT'})}], 'stop_reason': 'end_turn'})


def ui_strings(key):
    """The interface's own string for `key` in the seven languages (services/i18nExtra.ts, sections in the order of LANGS)."""
    src = open(os.path.join(ROOT, 'services', 'i18nExtra.ts'), encoding='utf-8').read()
    vals = [json.loads('"' + m.group(2) + '"') if m.group(1) == '"' else m.group(2).replace("\\'", "'")
            for m in re.finditer(r'''["']%s["']:\s*(?:\n\s*)?(["'])((?:\\.|(?!\1).)*)\1''' % re.escape(key), src)]
    assert len(vals) == 7, (key, len(vals))
    return dict(zip(LANGS, vals))


def check(name, cond, info=None):
    R[name] = bool(cond) if info is None else {'ok': bool(cond), 'info': info}


def init(lang='en', key=True, extra=''):
    return ("if(!sessionStorage.getItem('i')){sessionStorage.setItem('i','1');localStorage.clear();"
            "localStorage.setItem('icoma-onboarding-dismissed','true');localStorage.setItem('icoma-ai-setup-done','skip');"
            f"localStorage.setItem('icoma-auto-collapse','false');localStorage.setItem('icoma-lang','{lang}');"
            f"localStorage.setItem('icoma-config', {json.dumps(json.dumps(LEV))});"
            + ("sessionStorage.setItem('icoma-ai-session-keys', JSON.stringify({claude:'sk-ant-test-key',gemini:'',chatgpt:'',openrouter:''}));" if key else '')
            + extra + "}")


def page(b, errs, lang='en', viewport=None, sent=None, **kw):
    ctx = b.new_context(viewport=viewport or {'width': 1440, 'height': 900}, **kw)
    ctx.add_init_script(init(lang))
    if sent is not None:
        def answer(route):
            sent.append(route.request.url)
            route.fulfill(status=200, content_type='application/json', body=ANSWER)
        ctx.route(re.compile(r'.*(/api/anthropic/v1/messages|api\.anthropic\.com/v1/messages|/api/ai$)'), answer)
    pg = ctx.new_page()
    pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)[:300]))
    pg.on('console', lambda m: errs.append(m.text[:200]) if m.type == 'error' and 'favicon' not in m.text and '404' not in m.text else None)
    pg.goto(URL, wait_until='networkidle')
    return ctx, pg


def fill(pg, a, b):
    if pg.locator('textarea').count() == 0:
        pg.locator('[data-testid=edit-texts]').click()
        pg.wait_for_timeout(300)
    tas = pg.locator('textarea')
    tas.nth(0).fill(a)
    tas.nth(1).fill(b)


def collate(pg, wait=2500):
    pg.locator('body').click(position={'x': 5, 'y': 400})
    pg.keyboard.press('Control+Enter')
    pg.wait_for_selector('[data-testid=results]', timeout=120000)
    pg.wait_for_timeout(wait)  # the panel waits 400 ms before an automatic run


def autorun_box(pg):
    return pg.locator('[data-testid=aip-autorun] input[type=checkbox]')


def main():
    errs = []
    AUTO, OFF, ON, STALE, AGAIN, RUN = (ui_strings(k) for k in ('aip.autorun', 'aip.autorun.off', 'aip.autorun.on', 'aip.stale', 'aip.stale.run', 'aip.run'))
    TOUR, TOUR_HINT = ui_strings('ui.videoTour'), ui_strings('ui.videoTour.hint')
    data = json.load(open(os.path.join(ROOT, 'public', 'video', 'icoma-tour.i18n.json'), encoding='utf-8'))
    with sync_playwright() as p:
        b = launch(p)
        try:
            # ── 1. The switch, off by default: nothing is sent without the reader's say ──
            sent = []
            ctx, pg = page(b, errs, sent=sent)
            check('dock_open_with_key', pg.locator('[data-testid=ai-dock]').get_attribute('data-open') == 'true', None)
            box = autorun_box(pg)
            note = pg.locator('[data-testid=aip-autorun-note]')
            check('switch_present_off', box.count() == 1 and not box.is_checked(), box.count())
            check('switch_label_and_note', AUTO['en'] in pg.locator('[data-testid=aip-autorun]').inner_text() and note.inner_text().strip() == OFF['en'],
                  pg.locator('[data-testid=aip-autorun]').inner_text())
            check('switch_described_by_note', box.get_attribute('aria-describedby') == note.get_attribute('id'), None)
            check('pref_unset_at_first', pg.evaluate("localStorage.getItem('icoma-ai-autorun')") is None, None)
            fill(pg, ALPHA, BETA)
            collate(pg)
            check('off_collation_sends_nothing', len(sent) == 0, sent)
            check('off_no_result_no_notice', pg.locator('[data-testid=aip-stale]').count() == 0, None)
            pg.locator('[data-testid=aip-run]').click()
            pg.wait_for_selector('text=TEST SUMMARY', timeout=20000)
            check('button_sends_one', len(sent) == 1, sent)
            collate(pg)
            check('off_second_collation_sends_nothing', len(sent) == 1, sent)
            stale = pg.locator('[data-testid=aip-stale]')
            check('stale_notice_shown', stale.count() == 1 and STALE['en'] in stale.inner_text() and stale.get_attribute('role') == 'status',
                  stale.inner_text() if stale.count() else None)
            check('stale_result_kept', pg.locator('text=TEST SUMMARY').count() >= 1, None)
            stale.scroll_into_view_if_needed()
            pg.screenshot(path=os.path.join(OUT, 'r26_ai_stale_1440.png'))
            pg.evaluate(AXE)
            viol = pg.evaluate(AXE_RUN)
            check('axe_ai_stale_1440', not viol, viol)
            pg.locator('[data-testid=aip-stale-run]').click()
            pg.wait_for_timeout(1500)
            check('stale_run_sends_one', len(sent) == 2, sent)
            check('stale_notice_gone', pg.locator('[data-testid=aip-stale]').count() == 0, None)
            # ── 2. The switch on: each collation sends one request ──
            if pg.locator('[data-testid=aip-autorun]').count() == 0:   # the settings fold away after a run
                pg.locator('[data-testid=aip-toggle-config]').click()
                pg.wait_for_timeout(300)
            autorun_box(pg).check()
            pg.wait_for_timeout(200)
            check('pref_saved_on', pg.evaluate("localStorage.getItem('icoma-ai-autorun')") == 'true', None)
            check('note_on', pg.locator('[data-testid=aip-autorun-note]').inner_text().strip() == ON['en'], pg.locator('[data-testid=aip-autorun-note]').inner_text())
            collate(pg)
            check('on_collation_sends_one', len(sent) == 3, sent)
            check('on_no_notice', pg.locator('[data-testid=aip-stale]').count() == 0, None)
            # collapsed: nothing is sent, and the notice is there when the panel is opened
            pg.locator('[data-testid=ai-collapse]').click()
            pg.wait_for_timeout(300)
            collate(pg)
            check('collapsed_sends_nothing', len(sent) == 3, sent)
            pg.locator('[data-testid=ai-expand]').click()
            pg.wait_for_timeout(300)
            check('collapsed_then_notice', pg.locator('[data-testid=aip-stale]').count() == 1, None)
            # remembered after a reload; turned off again
            pg.reload(wait_until='networkidle')
            pg.wait_for_timeout(500)
            if autorun_box(pg).count() == 0 and pg.locator('[data-testid=ai-expand]').count():
                pg.locator('[data-testid=ai-expand]').click()
                pg.wait_for_timeout(300)
            check('remembered_after_reload', autorun_box(pg).count() == 1 and autorun_box(pg).is_checked(), None)
            autorun_box(pg).uncheck()
            pg.wait_for_timeout(200)
            check('pref_saved_off', pg.evaluate("localStorage.getItem('icoma-ai-autorun')") == 'false', None)
            ctx.close()

            # ── 3. Seven languages: labels, notes, help ──
            for lang in LANGS:
                ctx, pg = page(b, errs, lang)
                lab = pg.locator('[data-testid=aip-autorun] b').inner_text().strip()
                nt = pg.locator('[data-testid=aip-autorun-note]').inner_text().strip()
                check(f'{lang}_switch_strings', lab == AUTO[lang] and nt == OFF[lang], [lab, nt])
                pg.locator('[data-testid=help-aiIntertextuality]').click()
                pg.wait_for_selector('[role=dialog][aria-modal=true]', timeout=5000)
                body = pg.locator('[data-testid=help-body]').inner_text()
                check(f'{lang}_help_quotes_switch', AUTO[lang] in body and RUN[lang] in body, None)
                if lang == 'en':
                    check('en_help_nothing_otherwise', 'Nothing is sent otherwise' in body and 'billed again' in body and 'opened from a link' in body, None)
                pg.keyboard.press('Escape')
                ctx.close()

            # ── 4. The phone ──
            sent = []
            ctx, pg = page(b, errs, 'de', viewport={'width': 390, 'height': 844}, sent=sent, is_mobile=True, has_touch=True)
            fill(pg, ALPHA, BETA)
            collate(pg)
            pg.locator('[data-testid=aip-run]').scroll_into_view_if_needed()
            pg.locator('[data-testid=aip-run]').click()
            pg.wait_for_selector('text=TEST SUMMARY', timeout=20000)
            collate(pg)
            check('phone_sent_once', len(sent) == 1, sent)
            ins = pg.evaluate(INSIDE, '[data-testid=ai-dock]')
            check('phone_panel_inside', not ins['bad'] and not ins['hscroll'], ins)
            st = pg.locator('[data-testid=aip-stale]')
            check('phone_notice_de', st.count() == 1 and STALE['de'] in st.inner_text() and AGAIN['de'] in st.inner_text(), None)
            st.scroll_into_view_if_needed()
            pg.screenshot(path=os.path.join(OUT, 'r26_ai_stale_390.png'))
            pg.evaluate(AXE)
            viol = pg.evaluate(AXE_RUN)
            check('axe_ai_stale_390', not viol, viol)
            ctx.close()

            # ── 5. The video tour in seven languages ──
            vtts = {}
            ctx = b.new_context(viewport={'width': 1440, 'height': 900})
            tp = ctx.new_page()
            for lang in LANGS:
                r = tp.request.get(f'{BASE}/video/icoma-tour.{lang}.vtt')
                vtts[lang] = (r.status, r.text())
            times = {l: re.findall(r'^(\d\d:\d\d:\d\d\.\d\d\d --> \d\d:\d\d:\d\d\.\d\d\d)$', t, re.M) for l, (_, t) in vtts.items()}
            check('vtt_files', all(s == 200 and t.startswith('WEBVTT') for s, t in vtts.values()), {l: s for l, (s, _) in vtts.items()})
            check('vtt_same_cues', all(times[l] == times['ja'] and len(times[l]) == 61 for l in LANGS[1:]), {l: len(times[l]) for l in LANGS})
            check('vtt_chinese_words_kept', all('曰 ~ 說' in vtts[l][1] and '爾 ~ 你' in vtts[l][1] for l in LANGS), None)
            check('vtt_ja_text', 'これは ICoMa' in vtts['ja'][1] and 'Textzeuge α' in vtts['de'][1] and 'testimone β' in vtts['it'][1], None)
            ctx.close()

            TOUR_STATE = """() => { const v = document.querySelector('video');
              return {sel: document.getElementById('cc').value, lang: document.documentElement.lang,
                tracks: [...v.querySelectorAll('track')].map(t => t.srclang), deflt: [...v.querySelectorAll('track')].filter(t => t.default).map(t => t.srclang),
                showing: [...v.textTracks].filter(t => t.mode === 'showing').map(t => t.language),
                chap0: document.querySelectorAll('nav button[data-t]')[0].lastChild.textContent.trim(), chapters: document.querySelector('#chap').textContent,
                h3: document.querySelectorAll('#transcript h3').length, trh: document.querySelector('#transcript h2').textContent,
                p0: document.querySelector('#transcript p').textContent, vtt: document.getElementById('a-vtt').getAttribute('href'),
                note: document.getElementById('note').textContent, title: document.title,
                hscroll: document.documentElement.scrollWidth - document.documentElement.clientWidth}; }"""

            def tour(lang_pref=None, query='', locale='en-US', viewport=None):
                c = b.new_context(viewport=viewport or {'width': 1440, 'height': 900}, locale=locale)
                if lang_pref:
                    c.add_init_script(f"try{{localStorage.setItem('icoma-lang','{lang_pref}')}}catch(e){{}}")
                t = c.new_page()
                t.on('pageerror', lambda e: errs.append('tour: ' + str(e)[:200]))
                t.goto(f'{BASE}/tour.html{query}', wait_until='networkidle')
                t.wait_for_timeout(600)
                return c, t

            c, t = tour()
            en = t.evaluate(TOUR_STATE)
            en_transcript = t.locator('#transcript').inner_text()
            check('tour_seven_tracks', en['tracks'] == LANGS and en['deflt'] == ['en'], en['tracks'])
            check('tour_en_default', en['sel'] == 'en' and en['showing'] == ['en'] and en['lang'] == 'en' and en['chap0'] == 'Introduction'
                  and en['h3'] == 18 and en['vtt'] == '/video/icoma-tour.en.vtt', en)
            check('tour_en_note', 'seven languages' in en['note'], en['note'])
            # the player's own captions menu: the page follows
            t.evaluate("() => { for (const tr of document.querySelector('video').textTracks) tr.mode = tr.language === 'la' ? 'showing' : 'disabled'; }")
            t.wait_for_timeout(400)
            la = t.evaluate(TOUR_STATE)
            check('tour_follows_player_menu', la['sel'] == 'la' and la['chap0'] == data['chapters'][0]['la'] and la['h3'] == 18, [la['sel'], la['chap0']])
            # the selector
            t.select_option('#cc', 'it')
            t.wait_for_timeout(400)
            it = t.evaluate(TOUR_STATE)
            check('tour_select_it', it['sel'] == 'it' and it['showing'] == ['it'] and it['lang'] == 'it' and it['chap0'] == 'Introduzione'
                  and it['chapters'] == 'Capitoli' and it['trh'] == 'Trascrizione' and it['vtt'] == '/video/icoma-tour.it.vtt'
                  and 'lang=it' in t.url, [it['sel'], it['showing'], it['chap0'], t.url])
            t.select_option('#cc', 'en')
            t.wait_for_timeout(400)
            check('tour_back_to_original_english', t.locator('#transcript').inner_text() == en_transcript and t.evaluate(TOUR_STATE)['title'] == en['title'], None)
            t.locator('nav button[data-t]').nth(6).click()
            t.wait_for_timeout(300)
            check('tour_chapter_seeks', t.evaluate("document.querySelector('video').currentTime") > 100, None)
            c.close()
            # the interface language chosen in ICoMa
            for lang in LANGS[1:]:
                c, t = tour(lang_pref=lang)
                s = t.evaluate(TOUR_STATE)
                first_cue = data['cues'][0][lang]
                check(f'tour_{lang}_from_app', s['sel'] == lang and s['showing'] == [lang] and s['lang'] == lang
                      and s['chap0'] == data['chapters'][0][lang] and s['h3'] == 18 and s['trh'] == data['ui']['transcript'][lang]
                      and s['p0'].startswith(first_cue) and s['vtt'] == f'/video/icoma-tour.{lang}.vtt' and s['note'] == data['ui']['note'][lang]
                      and s['title'] == data['ui']['title'][lang], {k: s[k] for k in ('sel', 'showing', 'chap0', 'trh')})
                if lang == 'ja':
                    cues = t.evaluate("() => { const tr = [...document.querySelector('video').textTracks].find(x => x.language === 'ja'); return tr && tr.cues ? tr.cues.length : -1; }")
                    check('tour_ja_cues_loaded', cues == 61, cues)
                    t.screenshot(path=os.path.join(OUT, 'r26_tour_ja_1440.png'), full_page=True)
                    t.evaluate(AXE)
                    v = t.evaluate(AXE_RUN)
                    check('axe_tour_ja_1440', not v, v)
                c.close()
            # ?lang= first, then the browser's language
            c, t = tour(lang_pref='ja', query='?lang=de')
            check('tour_query_first', t.evaluate(TOUR_STATE)['sel'] == 'de', None)
            c.close()
            c, t = tour(locale='ko-KR')
            check('tour_browser_language', t.evaluate(TOUR_STATE)['sel'] == 'ko', None)
            c.close()
            c, t = tour(lang_pref='zh', viewport={'width': 390, 'height': 844})
            s = t.evaluate(TOUR_STATE)
            check('tour_zh_390_no_hscroll', s['sel'] == 'zh' and s['hscroll'] <= 1, s['hscroll'])
            t.screenshot(path=os.path.join(OUT, 'r26_tour_zh_390.png'), full_page=True)
            t.evaluate(AXE)
            v = t.evaluate(AXE_RUN)
            check('axe_tour_zh_390', not v, v)
            c.close()

            # ── 6. The link in the footer says the captions are in the interface language ──
            CAPTION_WORD = {'ja': '日本語字幕', 'zh': '中文字幕', 'ko': '한국어 자막', 'de': 'deutsche Untertitel', 'la': 'subtitulis Latinis', 'it': 'sottotitoli in italiano'}
            for lang in LANGS:
                ctx, pg = page(b, errs, lang)
                link = pg.locator('[data-testid=video-tour-link]')
                txt = (link.text_content() or '').strip()
                check(f'{lang}_footer_link', txt == TOUR[lang] and link.get_attribute('title') == TOUR_HINT[lang] and link.get_attribute('href') == '/tour.html'
                      and (lang == 'en' or CAPTION_WORD[lang] in txt), txt)
                ctx.close()
        except Exception as e:  # report, do not hide
            errs.append('exception: ' + repr(e)[:400])
        finally:
            b.close()

    fails = [k for k, v in R.items() if not (v if isinstance(v, bool) else v['ok'])]
    print(json.dumps({'checks': len(R), 'FAILS': fails, 'details': {k: R[k] for k in fails}, 'errors': errs}, ensure_ascii=False, indent=1))


main()
