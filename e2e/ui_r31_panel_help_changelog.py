"""Round 31 test: help on the synopsis, the Findings and the match table; the newest changelog entry in the
interface language (3.14.6).

The three panels had a `help` prop that was never filled. Each now has a “?” beside its title, named by its
topic, that opens the help dialog (role, name, focus in and back, Esc); the topic says what the panel shows and
how its figures are computed, and quotes the labels of the interface: every label the test reads from the panel
(views, orders, kinds of difference, buttons, tiles, lists, column headings, export buttons) must occur in the
topic, in each of the seven languages. The changelog shows the newest version in the interface language
(services/changelogLatest.ts, the version equal to ICOMA_VERSION), a note that the earlier versions are in
English, and those marked lang="en"; the dialog's title and its close button use the same name; the update
notice opens it at that entry. The gallery's sort menu names the witnesses α and β. axe-core with the dialogs
open at 1440 px and 390 px; no horizontal scrolling on the phone."""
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
ERRS = []
HERE = os.path.dirname(os.path.abspath(__file__))
VERSION = re.search(r"ICOMA_VERSION = '([^']+)'", open(os.path.join(HERE, '..', 'services', 'export', 'reportModel.ts'), encoding='utf-8').read()).group(1)
# the newest entry (services/changelogLatest.ts): its first lead and its number of items in each language, so that the
# test follows each new version; the version before it from CHANGELOG.md
_CL = open(os.path.join(HERE, '..', 'services', 'changelogLatest.ts'), encoding='utf-8').read().split('items: {', 1)[1]


def _latest(lang):
    block = re.search(r"\n    %s: \[(.*?)\n    \]," % lang, _CL, re.S).group(1)
    return re.findall(r"lead: '((?:[^'\\]|\\.)*)'", block)[0], len(re.findall(r"\btext: '", block))


LATEST = {lg: _latest(lg) for lg in ('en', 'ja', 'zh', 'ko', 'de', 'la', 'it')}
# its month in each language ("December 2026", "2027年1月" …), also read from the entry
_DATES = open(os.path.join(HERE, '..', 'services', 'changelogLatest.ts'), encoding='utf-8').read().split('date: {', 1)[1].split('},', 1)[0]
DATES = dict(re.findall(r"\b(en|ja|zh|ko|de|la|it): '([^']*)'", _DATES))
_VERSIONS = re.findall(r'^## \[([\d.]+)\]', open(os.path.join(HERE, '..', 'CHANGELOG.md'), encoding='utf-8').read(), re.M)
PREV = _VERSIONS[1] if _VERSIONS and _VERSIONS[0] == VERSION else None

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
])

# what each language shows (services/helpContent.ts, services/changelogLatest.ts, services/i18n*.ts)
LANGS = {
    'en': dict(syn='Synopsis and critical apparatus', fin='Findings', tab='Match table', title='Changelog', close='Close the changelog',
               latest='Help on the synopsis, the Findings and the match table', date='December 2026', note=None, sort='order in α'),
    'ja': dict(syn='シノプシスと校勘注', fin='所見', tab='マッチ表', title='更新履歴', close='更新履歴を閉じる',
               latest='シノプシス・所見・マッチ表のヘルプ', date='2026年12月', note='これより前の版の説明は英語のみです。', sort='α の順'),
    'zh': dict(syn='对照与校勘记', fin='发现', tab='匹配表', title='更新日志', close='关闭更新日志',
               latest='对照、发现与匹配表的帮助', date='2026年12月', note='更早版本的说明仅有英文。', sort='α 中顺序'),
    'ko': dict(syn='대조표와 교감 주석', fin='발견 사항', tab='일치 표', title='변경 내역', close='변경 내역 닫기',
               latest='대조표·발견 사항·일치 표의 도움말', date='2026년 12월', note='이전 버전의 설명은 영어로만 되어 있습니다.', sort='α의 순서'),
    'de': dict(syn='Synopse und kritischer Apparat', fin='Befunde', tab='Treffertabelle', title='Änderungsprotokoll', close='Änderungsprotokoll schließen',
               latest='Hilfe zur Synopse, zu den Befunden und zur Treffertabelle', date='Dezember 2026', note='Frühere Versionen sind nur auf Englisch beschrieben.', sort='Reihenfolge in α'),
    'la': dict(syn='Synopsis et apparatus criticus', fin='Inventa', tab='Tabula concordantiarum', title='Commentarium Mutationum', close='Commentarium mutationum claude',
               latest='Auxilium de synopsi, inventis et tabula concordantiarum', date='mense Decembri 2026', note='Versiones priores Anglice tantum describuntur.', sort='series in α'),
    'it': dict(syn='Sinossi e apparato critico', fin='Risultati', tab='Tabella delle corrispondenze', title='Registro delle Modifiche', close='Chiudi il registro delle modifiche',
               latest='Aiuto per la sinossi, i risultati e la tabella delle corrispondenze', date='dicembre 2026', note='Le versioni precedenti sono descritte solo in inglese.', sort='sequenza in α'),
}


def check(name, cond, info=None):
    R[name] = bool(cond) if info is None else {'ok': bool(cond), 'info': info}


def init(lang='en', seen=None):
    s = ("if(!sessionStorage.getItem('i')){sessionStorage.setItem('i','1');localStorage.clear();"
         "localStorage.setItem('icoma-onboarding-dismissed','true');localStorage.setItem('icoma-ai-setup-done','skip');"
         f"localStorage.setItem('icoma-auto-collapse','false');localStorage.setItem('icoma-lang','{lang}');"
         "localStorage.setItem('icoma-config', JSON.stringify({windowSize:4,threshold:60,algorithm:'levenshtein',scriptMode:'auto'}));")
    if seen:
        s += f"localStorage.setItem('icoma-seen-version','{seen}');"
    return s + "}"


def page(b, lang='en', seen=None, **kw):
    ctx = b.new_context(viewport=kw.pop('viewport', {'width': 1440, 'height': 900}), **kw)
    ctx.add_init_script(init(lang, seen))
    pg = ctx.new_page()
    pg.on('pageerror', lambda e: ERRS.append('pageerror: ' + str(e)[:300]))
    pg.on('console', lambda m: ERRS.append(m.text[:200]) if m.type == 'error' and 'favicon' not in m.text and '404' not in m.text else None)
    pg.goto(URL, wait_until='networkidle')
    return ctx, pg


def collate(pg):
    if pg.locator('textarea').count() == 0:
        pg.locator('[data-testid=edit-texts]').click()
        pg.wait_for_timeout(300)
    tas = pg.locator('textarea')
    tas.nth(0).fill(ALPHA)
    tas.nth(1).fill(BETA)
    pg.locator('body').click(position={'x': 5, 'y': 400})
    pg.keyboard.press('Control+Enter')
    pg.wait_for_selector('[data-testid=results]', timeout=240000)
    pg.wait_for_timeout(1200)


def tab(pg, name):
    pg.locator(f'[data-tab={name}]').click()
    pg.wait_for_timeout(900)


def axe(pg, ctx_sel=None):
    pg.add_script_tag(content=AXE)
    target = f"document.querySelector('{ctx_sel}')" if ctx_sel else 'document'
    res = pg.evaluate(
        "async () => (await axe.run(" + target + ", {runOnly: {type: 'tag', values: ['wcag2a','wcag2aa','wcag21a','wcag21aa']}}))"
        ".violations.map(v => ({id: v.id, n: v.nodes.length, t: v.nodes.slice(0,3).map(x => x.target.join(' '))}))")
    return res


def no_hscroll(pg):
    return pg.evaluate('() => document.documentElement.scrollWidth <= window.innerWidth + 1')


# labels the panels show (textContent: the tiles are drawn in capitals by CSS), counts and arrows' companions stripped
SYN_LABELS = """() => {
  const p = document.querySelector('[data-testid=synopsis-panel]');
  const out = [];
  p.querySelectorAll('[role=radio]').forEach(b => out.push(b.textContent.trim()));
  p.querySelectorAll('[data-kind]').forEach(k => out.push(k.textContent.replace(/[\\d\\s,.]+$/, '').trim()));
  for (const id of ['syn-copy', 'syn-download']) { const b = p.querySelector(`[data-testid=${id}]`) || document.querySelector(`[data-testid=${id}]`); if (b) out.push(b.textContent.trim()); }
  const loc = p.querySelector('[data-testid=syn-locate]'); if (loc) out.push(loc.textContent.trim());
  const ai = p.querySelector('[data-testid=syn-ai]'); if (ai) out.push(ai.textContent.trim());
  return out.filter(Boolean);
}"""
FIN_LABELS = """() => {
  const out = [];
  document.querySelectorAll('[data-testid=tile-label]').forEach(t => out.push(t.textContent.trim()));
  document.querySelectorAll('[data-testid=findings-views] [role=radio]').forEach(b => out.push(b.textContent.replace(/\\s*·\\s*[\\d\\s,.]+$/, '').trim()));
  document.querySelectorAll('[data-testid=index-locorum] [role=radio]').forEach(b => out.push(b.textContent.trim()));
  const c = document.querySelector('[data-testid=idx-copy]'); if (c) out.push(c.textContent.trim());
  const v = document.querySelector('[data-testid=idx-csv]'); if (v) out.push(v.textContent.trim());
  return out.filter(Boolean);
}"""
TABLE_LABELS = """() => {
  const out = [];
  const panel = document.querySelector('[data-testid=help-matchTable]').closest('header').parentElement;
  const hs = [...panel.querySelectorAll('[role=grid] [role=columnheader]')].map(h => h.textContent.replace(/[▲▼]/g, '').trim());
  // α pos., β pos., Len. (the similarity is described, not quoted)
  out.push(hs[2], hs[3], hs[4]);
  panel.querySelectorAll('header button').forEach(b => { if (!b.getAttribute('data-testid')) out.push(b.textContent.trim()); });
  return out.filter(Boolean);
}"""


def open_help(pg, topic):
    btn = pg.locator(f'[data-testid=help-{topic}]')
    btn.scroll_into_view_if_needed()
    btn.click()
    pg.wait_for_selector('[data-testid=help-dialog]')
    pg.wait_for_timeout(250)
    d = pg.evaluate("""() => { const d = document.querySelector('[data-testid=help-dialog]');
      return {topic: d.getAttribute('data-topic'), role: d.getAttribute('role'), modal: d.getAttribute('aria-modal'),
              title: document.getElementById(d.getAttribute('aria-labelledby')).textContent.trim(),
              text: d.textContent, focusIn: d.contains(document.activeElement)}; }""")
    return d


def close_help(pg, topic):
    pg.keyboard.press('Escape')
    pg.wait_for_timeout(250)
    gone = pg.locator('[data-testid=help-dialog]').count() == 0
    back = pg.evaluate("() => document.activeElement && document.activeElement.getAttribute('data-testid')")
    return gone and back == f'help-{topic}', back


def missing(labels, text):
    low = text.lower()
    return [lab for lab in labels if lab.lower() not in low]


def main():
    with sync_playwright() as p:
        b = launch(p)

        # ---- A. the three topics in English, at 1440 px -------------------------------------------------
        ctx, pg = page(b, 'en')
        collate(pg)
        names = pg.evaluate("""() => ['synopsis','findings','matchTable'].map(t => { const b = document.querySelector(`[data-testid=help-${t}]`);
            return b ? {name: b.getAttribute('aria-label'), pop: b.getAttribute('aria-haspopup'), type: b.getAttribute('type')} : null; })""")
        check('help_buttons_synopsis_findings_overview', names[0] is not None and names[1] is not None, names)
        check('help_buttons_named_by_topic', names[0] and names[0]['name'] == 'Help: Synopsis and critical apparatus' and names[1]['name'] == 'Help: Findings'
              and all(n['pop'] == 'dialog' and n['type'] == 'button' for n in names[:2]), names)

        syn_labels = pg.evaluate(SYN_LABELS)
        d = open_help(pg, 'synopsis')
        check('synopsis_dialog', d['topic'] == 'synopsis' and d['role'] == 'dialog' and d['modal'] == 'true' and d['title'] == 'Synopsis and critical apparatus' and d['focusIn'], {k: d[k] for k in d if k != 'text'})
        check('synopsis_content', all(s in d['text'] for s in ['negative apparatus', 'homoeot.', 'haplogr.', 'E-value', 'bits', 'formulaic?', 'word form', '⁁']), d['text'][:300])
        check('synopsis_quotes_ui_labels', len(syn_labels) >= 10 and not missing(syn_labels, d['text']), {'labels': syn_labels, 'missing': missing(syn_labels, d['text'])})
        pg.screenshot(path=f'{OUT}/help_synopsis_1440.png')
        v = axe(pg, '[data-testid=help-dialog]')
        check('axe_help_synopsis_1440', v == [], v)
        ok, back = close_help(pg, 'synopsis')
        check('synopsis_esc_focus_back', ok, back)

        fin_labels = pg.evaluate(FIN_LABELS)
        d = open_help(pg, 'findings')
        check('findings_dialog', d['topic'] == 'findings' and d['title'] == 'Findings' and d['focusIn'], {k: d[k] for k in d if k != 'text'})
        check('findings_content', all(s in d['text'] for s in ['Kendall’s τ', 'longest chain', 'Drift', 'three words or more', 'stock expressions']), d['text'][:300])
        check('findings_quotes_ui_labels', len(fin_labels) >= 12 and not missing(fin_labels, d['text']), {'labels': fin_labels, 'missing': missing(fin_labels, d['text'])})
        v = axe(pg, '[data-testid=help-dialog]')
        check('axe_help_findings_1440', v == [], v)
        ok, back = close_help(pg, 'findings')
        check('findings_esc_focus_back', ok, back)

        # the match table is on the Findings tab
        tab(pg, 'findings')
        nm = pg.locator('[data-testid=help-matchTable]')
        check('help_button_match_table', nm.count() == 1 and nm.get_attribute('aria-label') == 'Help: Match table', nm.get_attribute('aria-label') if nm.count() else None)
        tab_labels = pg.evaluate(TABLE_LABELS)
        d = open_help(pg, 'matchTable')
        check('match_table_dialog', d['topic'] == 'matchTable' and d['title'] == 'Match table' and d['focusIn'], {k: d[k] for k in d if k != 'text'})
        check('match_table_content', all(s in d['text'] for s in ['▲', '↓ and ↑', 'counted from 1', 'E-value', 'β 3:16']), d['text'][:300])
        check('match_table_quotes_ui_labels', len(tab_labels) >= 7 and not missing(tab_labels, d['text']), {'labels': tab_labels, 'missing': missing(tab_labels, d['text'])})
        pg.screenshot(path=f'{OUT}/help_match_table_1440.png')
        v = axe(pg, '[data-testid=help-dialog]')
        check('axe_help_match_table_1440', v == [], v)
        ok, back = close_help(pg, 'matchTable')
        check('match_table_esc_focus_back', ok, back)
        # the Findings panel on its own tab keeps its “?”
        check('findings_help_on_findings_tab', pg.locator('[data-testid=help-findings]').count() == 1)

        # the gallery's sort menu names α and β
        opts = pg.evaluate("() => [...document.querySelectorAll('[data-testid=sort-select] option')].map(o => o.textContent)")
        check('sort_menu_alpha_beta', any('order in α' in o for o in opts) and any('order in β' in o for o in opts)
              and not any(o.endswith(('in A ↑', 'in B ↑')) for o in opts), opts)

        # ---- B. the changelog in English ------------------------------------------------------------------
        pg.locator('[data-testid=changelog-open]').scroll_into_view_if_needed()
        pg.locator('[data-testid=changelog-open]').click()
        pg.wait_for_selector('[data-testid=changelog-dialog]')
        c = pg.evaluate("""() => { const d = document.querySelector('[data-testid=changelog-dialog]');
          const latest = d.querySelector('[data-testid=changelog-latest]'); const earlier = d.querySelector('[data-testid=changelog-earlier]');
          return {first: d.querySelector('h3').textContent.trim(), items: latest ? latest.querySelectorAll('li').length : 0,
                  latest: latest ? latest.textContent : '', note: !!d.querySelector('[data-testid=changelog-earlier-note]'),
                  earlierLang: earlier && earlier.getAttribute('lang'), earlierFirst: earlier && earlier.querySelector('h3').textContent.trim(),
                  title: document.getElementById(d.getAttribute('aria-labelledby')).textContent.trim()}; }""")
        check('changelog_latest_is_current_version', c['first'] == f"v{VERSION} Enterprise ({DATES['en']})", c['first'])
        check('changelog_latest_english', c['items'] == LATEST['en'][1] and LATEST['en'][0] in c['latest'] and not c['note'] and c['earlierLang'] is None, c)
        check('changelog_earlier_follow', PREV is not None and (c['earlierFirst'] or '').startswith(f'v{PREV} '), {'earlier': c['earlierFirst'], 'prev': PREV})
        pg.keyboard.press('Escape')
        ctx.close()

        # ---- C. seven languages: the three topics quote the interface, the changelog's newest entry ------
        langs = {}
        for lang, exp in LANGS.items():
            ctx, pg = page(b, lang)
            collate(pg)
            res = {}
            syn_labels = pg.evaluate(SYN_LABELS)
            d = open_help(pg, 'synopsis')
            res['syn'] = d['title'] == exp['syn'] and not missing(syn_labels, d['text'])
            if not res['syn']:
                res['syn_info'] = {'title': d['title'], 'missing': missing(syn_labels, d['text'])}
            close_help(pg, 'synopsis')
            fin_labels = pg.evaluate(FIN_LABELS)
            d = open_help(pg, 'findings')
            res['fin'] = d['title'] == exp['fin'] and not missing(fin_labels, d['text'])
            if not res['fin']:
                res['fin_info'] = {'title': d['title'], 'missing': missing(fin_labels, d['text'])}
            close_help(pg, 'findings')
            tab(pg, 'findings')
            tab_labels = pg.evaluate(TABLE_LABELS)
            d = open_help(pg, 'matchTable')
            res['tab'] = d['title'] == exp['tab'] and not missing(tab_labels, d['text']) and len(tab_labels) >= 7
            if not res['tab']:
                res['tab_info'] = {'title': d['title'], 'labels': tab_labels, 'missing': missing(tab_labels, d['text'])}
            close_help(pg, 'matchTable')
            opts = pg.evaluate("() => [...document.querySelectorAll('[data-testid=sort-select] option')].map(o => o.textContent)")
            res['sort'] = any(exp['sort'] in o for o in opts) and not any(re.search(r'(^|[\s：:])[AB]([\s의]|$| ?の| 中)', o) for o in opts)
            if not res['sort']:
                res['sort_info'] = opts
            pg.locator('[data-testid=changelog-open]').scroll_into_view_if_needed()
            pg.locator('[data-testid=changelog-open]').click()
            pg.wait_for_selector('[data-testid=changelog-dialog]')
            c = pg.evaluate("""() => { const d = document.querySelector('[data-testid=changelog-dialog]');
              const latest = d.querySelector('[data-testid=changelog-latest]'); const earlier = d.querySelector('[data-testid=changelog-earlier]');
              const note = d.querySelector('[data-testid=changelog-earlier-note]');
              return {first: d.querySelector('h3').textContent.trim(), latest: latest.textContent, items: latest.querySelectorAll('li').length,
                      note: note && note.textContent.trim(), earlierLang: earlier.getAttribute('lang'),
                      title: document.getElementById(d.getAttribute('aria-labelledby')).textContent.trim(),
                      close: d.querySelector('[data-testid=changelog-close]').getAttribute('aria-label'), footer: document.querySelector('[data-testid=changelog-open]').textContent.trim()}; }""")
            res['changelog'] = (c['first'] == f"v{VERSION} Enterprise ({DATES[lang]})" and LATEST[lang][0] in c['latest'] and c['items'] == LATEST[lang][1]
                                and c['note'] == exp['note'] and c['earlierLang'] == (None if lang == 'en' else 'en')
                                and c['title'] == exp['title'] and c['close'] == exp['close'] and exp['title'] in c['footer'])
            if not res['changelog']:
                res['changelog_info'] = c
            if lang == 'ja':
                pg.screenshot(path=f'{OUT}/changelog_ja_1440.png')
                v = axe(pg, '[data-testid=changelog-dialog]')
                check('axe_changelog_ja_1440', v == [], v)
            pg.keyboard.press('Escape')
            ok = all(res[k] for k in ('syn', 'fin', 'tab', 'sort', 'changelog'))
            langs[lang] = True if ok else res
            ctx.close()
        check('seven_languages', all(v is True for v in langs.values()), langs)

        # the title and the close button agree (Japanese, Korean, Latin were apart)
        check('changelog_title_matches_close', all(LANGS[l]['title'].lower().split()[0][:4] in LANGS[l]['close'].lower() for l in ('ja', 'ko', 'la', 'zh', 'de', 'it')))

        # ---- D. the update notice opens the newest entry in the interface language ---------------------
        ctx, pg = page(b, 'ja', seen='3.14.5')
        pg.wait_for_timeout(800)
        toast = pg.locator('[data-testid=toasts] button', has_text='変更点を見る')
        check('update_notice_shown', toast.count() >= 1, pg.locator('[data-testid=toasts]').inner_text()[:200])
        if toast.count():
            toast.first.click()
            pg.wait_for_selector('[data-testid=changelog-dialog]')
            t = pg.locator('[data-testid=changelog-latest]').inner_text()
            check('update_notice_opens_latest_in_language', LATEST['ja'][0] in t and f'v{VERSION}' in t, t[:200])
        ctx.close()

        # ---- E. the phone ------------------------------------------------------------------------------
        ctx, pg = page(b, 'en', viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True, device_scale_factor=2)
        collate(pg)
        pg.locator('[data-testid=help-findings]').scroll_into_view_if_needed()
        d = open_help(pg, 'findings')
        box = pg.locator('[data-testid=help-dialog]').bounding_box()
        check('phone_help_inside', box and box['x'] >= 0 and box['x'] + box['width'] <= 391, box)
        check('phone_no_hscroll_help', no_hscroll(pg))
        pg.screenshot(path=f'{OUT}/help_findings_390.png')
        v = axe(pg, '[data-testid=help-dialog]')
        check('axe_help_findings_390', v == [], v)
        close_help(pg, 'findings')
        tab(pg, 'findings')
        pg.locator('[data-testid=help-matchTable]').scroll_into_view_if_needed()
        d = open_help(pg, 'matchTable')
        check('phone_help_match_table', d['title'] == 'Match table')
        close_help(pg, 'matchTable')
        pg.locator('[data-testid=changelog-open]').scroll_into_view_if_needed()
        pg.locator('[data-testid=changelog-open]').click()
        pg.wait_for_selector('[data-testid=changelog-dialog]')
        check('phone_no_hscroll_changelog', no_hscroll(pg))
        pg.screenshot(path=f'{OUT}/changelog_390.png')
        v = axe(pg, '[data-testid=changelog-dialog]')
        check('axe_changelog_390', v == [], v)
        pg.keyboard.press('Escape')
        pg.wait_for_timeout(200)
        check('phone_no_hscroll_page', no_hscroll(pg))
        v = axe(pg)
        check('axe_page_390', v == [], v)
        ctx.close()

        b.close()

    fails = [k for k, v in R.items() if not (v if isinstance(v, bool) else v['ok'])]
    print(json.dumps({'version': VERSION, 'R': R, 'FAILS': fails, 'errors': ERRS}, ensure_ascii=False, indent=1))


main()
