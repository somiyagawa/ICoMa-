"""Round 24 test: the old default names in the History and in packages (decided by the author on
2026-12-19), and the help on the AI analysis rewritten from the code (3.13.7).

Old default names
- Sessions saved in the History by ICoMa ≤ 3.13.5 call unnamed witnesses “Source Text” / “Target
  Text”. The list shows them as “Witness α / β” in the interface language (the metadata and the
  label written then, “Source Text ↔ Target Text — date”), and loading such a session leaves the
  name fields empty. A name of the reader's own, on either side, is kept; a label of the reader's
  own is shown as written.
- Nothing stored is rewritten: the session keeps its names and label in the database; renaming a
  label without changing it writes nothing, a new label is written.
- A package made by ICoMa ≤ 3.13.5 (no `unnamed`, the English defaults as names) opens without
  names; a name of its own is kept.

The help on the AI analysis
- The “?” beside the panel's title and subtitle are named by their topics, announce a dialog and
  are visible on the dark header (contrast ≥ 3:1).
- The topic says what is sent (12,000 / 30,000 characters, at most 25 parallels, 14,000 for the
  evidence, no names), when the analysis runs, where the key is kept (the tab's memory, the
  tab's sessionStorage if chosen) and that requests pass through the site's relay, names
  OpenRouter, and warns that the reading is to be checked; the labels it quotes are those of the
  interface, in the seven languages. The wording of earlier versions (“never persisted”, “sent
  only to the respective API provider”) is gone. Italian has the topic.
- The categories: eight in every language (Italian ends with “Altro”, Chinese allusion is 典故).
- The dialog (role, name, Esc, focus back), axe-core with it open at 1440 px and 390 px, inside the
  window on the phone.
"""
import json
import os
import re
import sys
import time
import zipfile

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from playwright.sync_api import sync_playwright  # noqa: E402

from icoma_helpers import axe_source, launch  # noqa: E402

OUT = sys.argv[1]
URL = sys.argv[2] if len(sys.argv) > 2 else 'http://127.0.0.1:3000/'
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
DEFAULTS = {'en': ('Witness α', 'Witness β'), 'ja': ('証拠文本 α', '証拠文本 β'), 'zh': ('证据文本 α', '证据文本 β'), 'ko': ('증거 텍스트 α', '증거 텍스트 β'),
            'de': ('Textzeuge α', 'Textzeuge β'), 'la': ('Testis α', 'Testis β'), 'it': ('Testimone α', 'Testimone β')}

# Sessions as ICoMa 3.13.5 wrote them: unnamed witnesses as “Source Text” / “Target Text”, and the label made of them
SEED = r"""async (recs) => {
  const db = await new Promise((res, rej) => { const r = indexedDB.open('icoma-history', 1);
    r.onupgradeneeded = () => { const s = r.result.createObjectStore('sessions', {keyPath: 'id', autoIncrement: true}); s.createIndex('by-timestamp', 'timestamp'); s.createIndex('by-label', 'label'); };
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  const t0 = Date.now() - 86400000;
  let k = 0;
  for (const d of recs) {
    const rec = {timestamp: t0 + (k++) * 60000, label: d.label, witnessAlphaName: d.an, witnessBetaName: d.bn, sourceText: d.a, targetText: d.b, config: d.config,
      summary: {matches: 3, meanSimilarity: 90, tokensA: 30, tokensB: 22}};
    await new Promise((res, rej) => { const tx = db.transaction('sessions', 'readwrite'); tx.objectStore('sessions').add(rec); tx.oncomplete = res; tx.onerror = () => rej(tx.error); });
  }
  db.close();
  return k;
}"""
DBSTATE = r"""() => new Promise((res, rej) => { const r = indexedDB.open('icoma-history'); r.onerror = () => rej(r.error);
  r.onsuccess = () => { const db = r.result, out = [];
    const c = db.transaction('sessions').objectStore('sessions').openCursor();
    c.onsuccess = () => { const cur = c.result; if (!cur) { db.close(); return res(out); } const v = cur.value;
      out.push({label: v.label, an: v.witnessAlphaName, bn: v.witnessBetaName}); cur.continue(); }; }; })"""
INSIDE = r"""(sel) => { const vw = document.documentElement.clientWidth, p = document.querySelector(sel), bad = [];
  if (!p) return {bad: ['none'], hscroll: 0}; const P = p.getBoundingClientRect();
  for (const el of p.querySelectorAll('*')) { const r = el.getBoundingClientRect(); if (!r.width) continue;
    if (r.left < Math.max(0, P.left) - 1 || r.right > Math.min(vw, P.right) + 1) bad.push(el.tagName + ' ' + Math.round(r.left) + '–' + Math.round(r.right)); }
  const sw = document.documentElement.scrollWidth; return {bad: bad.slice(0, 5), hscroll: sw > vw + 1 ? sw - vw : 0}; }"""
CONTRAST = r"""(sel) => { const el = document.querySelector(sel); if (!el) return 0;
  const rgb = s => s.match(/\d+(\.\d+)?/g).slice(0, 3).map(Number);
  const lum = c => { const v = c.map(x => { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
  const fg = lum(rgb(getComputedStyle(el).color));
  // the header is a gradient from academic-blue (#2c3e50) to lightBlue (#34495e): the lighter end is the worst case
  const bg = lum([0x34, 0x49, 0x5e]);
  return (Math.max(fg, bg) + 0.05) / (Math.min(fg, bg) + 0.05); }"""


def ui_strings(key):
    """The interface's own label for `key` in the seven languages (services/i18nExtra.ts, sections in the order of LANGS)."""
    src = open(os.path.join(ROOT, 'services', 'i18nExtra.ts'), encoding='utf-8').read()
    vals = [json.loads('"' + m.group(2) + '"') if m.group(1) == '"' else m.group(2).replace("\\'", "'")
            for m in re.finditer(r'''["']%s["']:\s*(?:\n\s*)?(["'])((?:\\.|(?!\1).)*)\1''' % re.escape(key), src)]
    assert len(vals) == 7, (key, len(vals))
    return dict(zip(LANGS, vals))


def check(name, cond, info=None):
    R[name] = bool(cond) if info is None else {'ok': bool(cond), 'info': info}


def init(lang='en'):
    return ("if(!sessionStorage.getItem('i')){sessionStorage.setItem('i','1');localStorage.clear();"
            "localStorage.setItem('icoma-onboarding-dismissed','true');localStorage.setItem('icoma-ai-setup-done','skip');"
            f"localStorage.setItem('icoma-auto-collapse','false');localStorage.setItem('icoma-lang','{lang}');"
            f"localStorage.setItem('icoma-config', {json.dumps(json.dumps(LEV))});}}")


def page(b, errs, lang='en', viewport=None, **kw):
    ctx = b.new_context(viewport=viewport or {'width': 1440, 'height': 900}, accept_downloads=True, **kw)
    ctx.add_init_script(init(lang))
    pg = ctx.new_page()
    pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)[:300]))
    pg.on('console', lambda m: errs.append(m.text[:200]) if m.type == 'error' and 'favicon' not in m.text and '404' not in m.text else None)
    pg.goto(URL, wait_until='networkidle')
    return ctx, pg


def set_lang(pg, code):
    pg.locator('select:has(option[value=ja])').first.select_option(code)
    pg.wait_for_timeout(400)


HIST_TITLE = ['Session History', 'セッション履歴', '会话历史', '세션 기록', 'Sitzungsverlauf', 'Historia Sessionum', 'Cronologia Sessioni']


def open_history(pg):
    pg.locator(', '.join(f'button[title="{t}"]' for t in HIST_TITLE)).first.click()
    pg.wait_for_selector('[data-testid=history-entry]', timeout=15000)
    pg.wait_for_timeout(300)


def entries(pg):
    return pg.locator('[data-testid=history-entry]').evaluate_all('els => els.map(e => e.innerText)')


def names(pg):
    if pg.locator('[data-testid=name-a]').count() == 0 or not pg.locator('[data-testid=name-a]').is_visible():
        pg.locator('[data-testid=edit-texts]').click()
        pg.wait_for_timeout(300)
    return [pg.locator('[data-testid=name-a]').input_value(), pg.locator('[data-testid=name-b]').input_value()]


def load_entry(pg, label_part):
    e = pg.locator('[data-testid=history-entry]').filter(has_text=label_part).first
    e.locator('button').filter(has_text=re.compile('^(Load|開く)$')).first.click()
    pg.wait_for_selector('[data-testid=results]', timeout=90000)
    pg.wait_for_timeout(1500)


def package(path, an, bn, version='3.13.5'):
    settings = {'icoma': version, 'witnesses': {'alpha': {'name': an, 'file': 'texts/alpha.txt'}, 'beta': {'name': bn, 'file': 'texts/beta.txt'}}, 'config': LEV}
    with zipfile.ZipFile(path, 'w') as z:
        z.writestr('icoma-package/settings.json', json.dumps(settings))
        z.writestr('icoma-package/texts/alpha.txt', ALPHA)
        z.writestr('icoma-package/texts/beta.txt', BETA)
    return path


with sync_playwright() as p:
    b = launch(p)
    errs = []
    try:
        # ── 1. The History: sessions of ICoMa 3.13.5 ──
        ctx, pg = page(b, errs)
        seeded = pg.evaluate(SEED, [
            {'label': 'Source Text ↔ Target Text — 12/1/2026, 10:00:00 AM', 'an': 'Source Text', 'bn': 'Target Text', 'a': ALPHA, 'b': BETA, 'config': LEV},
            {'label': 'Psalms ↔ Target Text — 12/2/2026, 9:00:00 AM', 'an': 'Psalms', 'bn': 'Target Text', 'a': ALPHA, 'b': BETA, 'config': LEV},
            {'label': 'My own comparison', 'an': 'Vulgata', 'bn': 'Commentarius', 'a': ALPHA, 'b': BETA, 'config': LEV},
        ])
        check('seeded', seeded == 3, seeded)
        open_history(pg)
        es = entries(pg)
        panel = pg.locator('[data-testid=history-panel]').inner_text()
        old = next((e for e in es if '12/1/2026' in e), '')
        half = next((e for e in es if 'Psalms' in e), '')
        own = next((e for e in es if 'My own comparison' in e), '')
        check('history_old_defaults_shown_as_none', 'Witness α ↔ Witness β — 12/1/2026' in old and old.count('Witness α') >= 2 and old.count('Witness β') >= 2, old[:200])
        check('history_old_names_absent', 'Source Text' not in panel and 'Target Text' not in panel, [x for x in ('Source Text', 'Target Text') if x in panel])
        check('history_own_alpha_kept', 'Psalms ↔ Witness β' in half and 'Psalms' in half.split('↔', 1)[1] if '↔' in half else False, half[:200])
        check('history_own_label_kept', own.startswith('My own comparison') and 'Vulgata' in own and 'Commentarius' in own, own[:200])
        lab = pg.locator('[data-testid=history-label]').filter(has_text='12/1/2026').first
        check('history_label_title', lab.get_attribute('title').startswith('Witness α ↔ Witness β'), lab.get_attribute('title'))
        # the interface language changes: so do the names in the list
        pg.keyboard.press('Escape')
        pg.wait_for_timeout(300)
        set_lang(pg, 'ja')
        open_history(pg)
        es = entries(pg)
        old_ja = next((e for e in es if '12/1/2026' in e), '')
        check('history_follows_language', '証拠文本 α ↔ 証拠文本 β' in old_ja and 'Source Text' not in old_ja, old_ja[:200])
        # renaming: unchanged writes nothing, a new label is written; the names stay as stored
        lab = pg.locator('[data-testid=history-label]').filter(has_text='12/1/2026').first
        lab.click()
        field = pg.locator('[data-testid=history-entry] input[type=text]').first
        check('rename_starts_from_shown_label', field.input_value().startswith('証拠文本 α ↔ 証拠文本 β'), field.input_value())
        field.press('Enter')
        pg.wait_for_timeout(400)
        db = pg.evaluate(DBSTATE)
        check('rename_unchanged_writes_nothing', any(r['label'] == 'Source Text ↔ Target Text — 12/1/2026, 10:00:00 AM' for r in db), [r['label'] for r in db])
        pg.locator('[data-testid=history-label]').filter(has_text='Psalms').first.click()
        field = pg.locator('[data-testid=history-entry] input[type=text]').first
        field.fill('Psalter, first test')
        field.press('Enter')
        pg.wait_for_timeout(400)
        db = pg.evaluate(DBSTATE)
        check('rename_new_label_written', any(r['label'] == 'Psalter, first test' and r['an'] == 'Psalms' and r['bn'] == 'Target Text' for r in db), db)
        pg.keyboard.press('Escape')
        pg.wait_for_timeout(300)
        set_lang(pg, 'en')
        # loading: no names for the old defaults, the reader's own names kept
        open_history(pg)
        load_entry(pg, '12/1/2026')
        check('load_old_defaults_no_names', names(pg) == ['', ''], names(pg))
        ph = [pg.locator('[data-testid=name-a]').get_attribute('placeholder'), pg.locator('[data-testid=name-b]').get_attribute('placeholder')]
        check('load_old_defaults_placeholders', ph == ['Witness α', 'Witness β'], ph)
        shown = pg.evaluate(r"""() => document.body.innerText + '\n' + [...document.querySelectorAll('svg text')].map(t => t.textContent).join('\n')""")
        check('load_old_defaults_not_shown', 'Source Text' not in shown and 'Target Text' not in shown and 'Witness α' in shown, [x for x in ('Source Text', 'Target Text') if x in shown])
        pills = [pg.locator('[data-testid=tokens-a]').get_attribute('title') or '', pg.locator('[data-testid=tokens-b]').get_attribute('title') or '']
        check('load_old_defaults_pills', 'Witness α' in pills[0] and 'Witness β' in pills[1], pills)
        db = pg.evaluate(DBSTATE)
        check('stored_names_untouched', any(r['an'] == 'Source Text' and r['bn'] == 'Target Text' for r in db), db)
        open_history(pg)
        load_entry(pg, 'Psalter, first test')
        check('load_half_named', names(pg) == ['Psalms', ''], names(pg))
        open_history(pg)
        load_entry(pg, 'My own comparison')
        check('load_own_names', names(pg) == ['Vulgata', 'Commentarius'], names(pg))
        pg.screenshot(path=os.path.join(OUT, 'r24_history_loaded_1440.png'))
        open_history(pg)
        pg.screenshot(path=os.path.join(OUT, 'r24_history_panel_1440.png'))
        pg.keyboard.press('Escape')
        ctx.close()

        # ── 2. Packages of ICoMa 3.13.5 ──
        for (an, bn, want, tag) in (('Source Text', 'Target Text', ['', ''], 'both'), ('Source Text', 'Evangelium', ['', 'Evangelium'], 'beta_named'),
                                    ('Target Text', 'Source Text', ['Target Text', 'Source Text'], 'swapped_kept')):
            ctx, pg = page(b, errs, 'de')
            pkg = package(os.path.join(OUT, f'old-package-{tag}.zip'), an, bn)
            pg.locator('[data-testid=package-input]').set_input_files(pkg)
            pg.wait_for_selector('[data-testid=results]', timeout=90000)
            pg.wait_for_timeout(1500)
            got = names(pg)
            check(f'package_3135_{tag}', got == want, got)
            if tag == 'both':
                pills = pg.locator('[data-testid=tokens-a]').get_attribute('title') or ''
                check('package_3135_default_in_language', 'Textzeuge α' in pills, pills)
            ctx.close()

        # ── 3. The help on the AI analysis ──
        RUN, REM, GROUNDED, NONE, TEST, FETCH, OUTLANG, TITLE = (ui_strings(k) for k in
            ('aip.run', 'aip.remember', 'aia.grounded', 'aia.grounded.none', 'aip.test', 'aip.fetch', 'aip.outLang', 'ai.dock.title'))
        HELP_OF = ui_strings('help.of')
        METHOD_TITLE = {'en': 'Categories of the AI analysis', 'ja': 'AI 分析の分類', 'zh': 'AI 分析的类别', 'ko': 'AI 분석의 분류',
                        'de': 'Kategorien der KI-Analyse', 'la': 'Genera analysis per AI', 'it': 'Categorie dell’analisi con IA'}
        OLD_WORDING = ['never persisted', 'respective API provider', '永続化されない', 'AI中間性分析', '从不持久化', '지속되지 않음', 'nie persistent', 'nunquam persistite']
        FIGURES = {'en': ('12,000', '30,000', '14,000', '25'), 'ja': ('12,000', '30,000', '14,000', '25'), 'zh': ('12,000', '30,000', '14,000', '25'),
                   'ko': ('12,000', '30,000', '14,000', '25'), 'de': ('12.000', '30.000', '14.000', '25'), 'la': ('12 000', '30 000', '14 000', '25'),
                   'it': ('12.000', '30.000', '14.000', '25')}
        LAST_CAT = {'en': 'Other', 'ja': 'その他', 'zh': '其他', 'ko': '기타', 'de': 'Sonstige', 'la': 'Aliud', 'it': 'Altro'}
        for lang in LANGS:
            ctx, pg = page(b, errs, lang)
            pg.locator('[data-testid=ai-expand]').click()
            pg.wait_for_timeout(400)
            btn = pg.locator('[data-testid=help-aiIntertextuality]')
            nm = btn.get_attribute('aria-label')
            # the panel's own labels are those the help quotes
            run_dom = (pg.locator('[data-testid=aip-run]').text_content() or '').strip()
            rem_dom = (pg.locator('[data-testid=aip-remember]').text_content() or '').strip()
            grd_dom = (pg.locator('[data-testid=aia-grounded] b').text_content() or '').strip()
            check(f'{lang}_panel_labels_are_ui_strings', run_dom == RUN[lang] and rem_dom == REM[lang] and grd_dom == GROUNDED[lang], [run_dom, rem_dom, grd_dom])
            want_name = HELP_OF[lang].replace('{t}', TITLE[lang])
            check(f'{lang}_help_button_named', nm == want_name and btn.get_attribute('aria-haspopup') == 'dialog', [nm, want_name])
            if lang == 'en':
                c = pg.evaluate(CONTRAST, '[data-testid=help-aiIntertextuality]')
                check('help_button_contrast', c >= 3, round(c, 2))
            btn.click()
            pg.wait_for_selector('[role=dialog][aria-modal=true]', timeout=5000)
            dlg = pg.locator('[role=dialog][aria-modal=true]').last
            title = dlg.locator('h2, h3').first.inner_text().strip()
            body = pg.locator('[data-testid=help-body]').inner_text()
            check(f'{lang}_ai_title', title == TITLE[lang], title)
            quoted = [RUN[lang], REM[lang], GROUNDED[lang], TEST[lang], FETCH[lang], OUTLANG[lang]]
            missing = [q for q in quoted if q not in body]
            check(f'{lang}_ai_quotes_ui_labels', not missing, missing)
            figs = [f for f in FIGURES[lang] if f not in body]
            check(f'{lang}_ai_figures', not figs and 'OpenRouter' in body and 'sessionStorage' in body, figs)
            check(f'{lang}_ai_no_old_wording', not [w for w in OLD_WORDING if w in body], [w for w in OLD_WORDING if w in body])
            if lang == 'en':
                check('en_ai_relay_and_check', 'relay' in body and 'not a measurement' in body and 'names of the witnesses are not sent' in body
                      and 'loaded from the History' in body and 'opened from a link' in body, body[:300])
                check('dialog_named', dlg.get_attribute('aria-labelledby') is not None or dlg.get_attribute('aria-label') is not None, None)
                pg.screenshot(path=os.path.join(OUT, 'r24_ai_help_1440.png'))
                pg.evaluate(AXE)
                viol = pg.evaluate(AXE_RUN)
                check('axe_ai_help_1440', not viol, viol)
            pg.keyboard.press('Escape')
            pg.wait_for_timeout(300)
            check(f'{lang}_esc_closes_focus_back', pg.locator('[role=dialog][aria-modal=true]').count() == 0
                  and pg.evaluate("() => document.activeElement && document.activeElement.dataset.testid") == 'help-aiIntertextuality', None)
            # the categories
            mb = pg.locator('[data-testid=help-aiIntertextualityMethod]')
            check(f'{lang}_method_button_named', mb.get_attribute('aria-label') == HELP_OF[lang].replace('{t}', METHOD_TITLE[lang]), mb.get_attribute('aria-label'))
            mb.click()
            pg.wait_for_selector('[role=dialog][aria-modal=true]', timeout=5000)
            mtitle = pg.locator('[role=dialog][aria-modal=true]').last.locator('h2, h3').first.inner_text().strip()
            cats = pg.locator('[data-testid=help-body] .grid > div').evaluate_all('els => els.map(e => e.innerText.split(":")[0].split("：")[0].trim())')
            check(f'{lang}_method_title', mtitle == METHOD_TITLE[lang], mtitle)
            check(f'{lang}_method_eight_categories', len(cats) == 8 and cats[-1] == LAST_CAT[lang], cats)
            if lang == 'zh':
                check('zh_allusion_term', cats[1] == '典故', cats[1])
            pg.keyboard.press('Escape')
            ctx.close()

        # ── 4. The phone ──
        ctx, pg = page(b, errs, 'en', viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True, device_scale_factor=2)
        pg.locator('[data-testid=ai-expand]').click()
        pg.wait_for_timeout(400)
        pg.locator('[data-testid=help-aiIntertextuality]').click()
        pg.wait_for_selector('[role=dialog][aria-modal=true]', timeout=5000)
        pg.wait_for_timeout(300)
        ins = pg.evaluate(INSIDE, '[role=dialog][aria-modal=true]')
        check('phone_help_inside', not ins['bad'] and not ins['hscroll'], ins)
        pg.screenshot(path=os.path.join(OUT, 'r24_ai_help_390.png'))
        pg.evaluate(AXE)
        viol = pg.evaluate(AXE_RUN)
        check('axe_ai_help_390', not viol, viol)
        pg.keyboard.press('Escape')
        pg.wait_for_timeout(300)
        # the History on the phone, with an old session
        pg.evaluate(SEED, [{'label': 'Source Text ↔ Target Text — 12/1/2026, 10:00:00 AM', 'an': 'Source Text', 'bn': 'Target Text', 'a': ALPHA, 'b': BETA, 'config': LEV}])
        open_history(pg)
        ins = pg.evaluate(INSIDE, '[data-testid=history-panel]')
        txt = pg.locator('[data-testid=history-panel]').inner_text()
        check('phone_history_inside', not ins['bad'] and not ins['hscroll'], ins)
        check('phone_history_names', 'Witness α ↔ Witness β' in txt and 'Source Text' not in txt, txt[:200])
        pg.screenshot(path=os.path.join(OUT, 'r24_history_390.png'))
        ctx.close()
    except Exception as e:  # report, do not hide
        errs.append('exception: ' + repr(e)[:400])
    finally:
        b.close()

fails = [k for k, v in R.items() if not (v if isinstance(v, bool) else v['ok'])]
print(json.dumps({'checks': len(R), 'FAILS': fails, 'details': {k: R[k] for k in fails}, 'errors': errs}, ensure_ascii=False, indent=1))
