"""Round 9 UI test: presets, advanced disclosure, examples menu, palette, shortcuts,
auto-collapse + scroll to results, localisation, SIA stat, AI dock, draft restore, mobile."""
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
KANA = re.compile(r'[\u3040-\u30ff]')


def check(name, cond, info=None):
    R[name] = bool(cond) if info is None else {'ok': bool(cond), 'info': info}


with sync_playwright() as p:
    b = launch(p)

    ctx = b.new_context(viewport={'width': 1440, 'height': 900})
    ctx.add_init_script("if(!sessionStorage.getItem('r9init')){sessionStorage.setItem('r9init','1');localStorage.setItem('icoma-onboarding-dismissed','true'); localStorage.setItem('icoma-ai-setup-done','skip');}")
    pg = ctx.new_page()
    errs = []
    pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)[:300]))
    pg.on('console', lambda m: errs.append(m.text[:200]) if m.type == 'error' and 'favicon' not in m.text and '404' not in m.text else None)
    pg.goto(URL, wait_until='networkidle')

    # 1. first view
    check('presets_visible', pg.locator('[data-testid=task-presets]').is_visible())
    check('quotes_active', pg.locator('[data-preset=quotes]').get_attribute('aria-checked') == 'true')
    check('advanced_closed', pg.locator('[data-testid=advanced-body]').count() == 0)
    check('ai_dock_collapsed', pg.locator('[data-testid=ai-expand]').is_visible())
    body = pg.inner_text('body')
    check('no_kana_in_english_ui', not KANA.search(body), KANA.findall(body)[:10])
    pg.screenshot(path=f'{OUT}/first_1440.png')

    # 2. examples menu
    pg.locator('[data-testid=examples-menu]').click()
    # ten short examples and ten complete texts (3.14.0)
    check('examples_count', [pg.locator('[data-testid=examples-short] [role=option]').count(), pg.locator('[data-testid=examples-long] [role=option]').count()] == [10, 10], [pg.locator('[data-testid=examples-short] [role=option]').count(), pg.locator('[data-testid=examples-long] [role=option]').count()])
    pg.keyboard.press('Escape')
    check('examples_esc_closes', pg.locator('[role=option]').count() == 0)
    pick_example(pg, 'Coptic')
    check('example_loaded', len(pg.locator('textarea').first.input_value()) > 50)
    check('example_label', 'Coptic' in pg.locator('[data-testid=examples-menu]').inner_text())

    # 3. presets ↔ advanced
    pg.locator('[data-preset=copies]').click()
    pg.wait_for_timeout(200)
    check('copies_active', pg.locator('[data-preset=copies]').get_attribute('aria-checked') == 'true')
    check('toast_shown', 'Near-identical' in pg.locator('[data-testid=toasts]').inner_text())
    pg.locator('[data-testid=advanced-toggle]').click()
    check('advanced_opens', pg.locator('[data-testid=advanced-body]').is_visible())
    algo = pg.locator('[data-testid=advanced-body] select').first.input_value()
    check('advanced_algo_levenshtein', algo == 'levenshtein', algo)
    pg.locator('[data-preset=quotes]').click()
    pg.wait_for_timeout(200)
    algo = pg.locator('[data-testid=advanced-body] select').first.input_value()
    check('preset_back_to_sia', algo == 'sia', algo)
    pg.locator('[data-testid=advanced-toggle]').click()
    check('advanced_closes', pg.locator('[data-testid=advanced-body]').count() == 0)

    # 4. run with Ctrl+Enter → folded input, scrolled to results
    pg.locator('body').click(position={'x': 5, 'y': 400})
    pg.keyboard.press('Control+Enter')
    pg.wait_for_selector('text=Macro-Level Alignment Flow', timeout=90000)
    pg.wait_for_timeout(1200)
    check('input_folded', pg.locator('[data-testid=edit-texts]').is_visible())
    top = pg.evaluate("document.querySelector('[data-testid=results]').getBoundingClientRect().top")
    check('results_scrolled_into_view', -5 <= top < 200, top)
    check('compact_preset', 'Quotations' in pg.locator('[data-testid=compact-preset]').inner_text())
    body = pg.inner_text('body')
    check('sia_stat_card', ('learned correspondences' in body.lower()) or ('significance level' in body.lower()))
    check('no_unique_ngrams_for_sia', 'Unique N-Grams' not in body)
    check('ai_dock_still_collapsed', pg.locator('[data-testid=ai-expand]').is_visible())
    pg.screenshot(path=f'{OUT}/results_1440.png')

    # 5. sort by E-value
    opts = pg.locator('[data-testid=sort-select] option').all_inner_texts()
    check('sort_has_evalue', any('E-value' in o for o in opts), opts)
    pg.locator('[data-testid=sort-select]').select_option('evalue')
    check('sort_evalue_selected', pg.locator('[data-testid=sort-select]').input_value() == 'evalue')

    # 6. keyboard shortcuts
    pg.locator('body').click(position={'x': 5, 'y': 5})
    pg.keyboard.press('2')
    pg.wait_for_timeout(300)
    check('key_2_reader', 'bg-academic-blue' in (pg.locator('[data-tab=reader]').get_attribute('class') or ''))
    pg.keyboard.press('1')
    pg.wait_for_timeout(300)
    check('key_1_overview', 'bg-academic-blue' in (pg.locator('[data-tab=overview]').get_attribute('class') or ''))
    pg.keyboard.press('/')
    check('slash_focuses_filter', pg.evaluate("document.activeElement?.dataset?.testid") == 'match-filter')
    pg.keyboard.type('ⲡⲛⲟⲩⲧⲉ')
    pg.wait_for_timeout(300)
    filtered = pg.locator('[data-testid=results]').inner_text()
    pg.keyboard.press('Escape')
    check('esc_clears_filter', pg.locator('[data-testid=match-filter]').input_value() == '')
    pg.keyboard.press('e')
    pg.wait_for_timeout(400)
    check('key_e_export', pg.get_by_text('Reports, data, TEI').count() > 0)
    pg.keyboard.press('Escape')
    pg.wait_for_timeout(300)
    check('export_closed', pg.get_by_text('Reports, data, TEI').count() == 0)
    pg.keyboard.press('ArrowRight')
    pg.wait_for_timeout(200)
    step = pg.locator('text=/Match \\d+ of \\d+/').count()
    check('arrow_selects_match', step > 0)

    # 7. command palette
    pg.keyboard.press('Control+k')
    check('palette_open', pg.locator('[data-testid=command-palette]').is_visible())
    groups = pg.locator('[data-testid=command-palette]').inner_text()
    check('palette_groups', all(g.lower() in groups.lower() for g in ('Collation', 'Task presets', 'View', 'Results', 'Application')), groups[:300])
    pg.locator('[data-testid=command-input]').fill('visual')
    pg.keyboard.press('Enter')
    pg.wait_for_timeout(300)
    check('palette_runs_tab', 'bg-academic-blue' in (pg.locator('[data-tab=charts]').get_attribute('class') or ''))
    check('palette_closed', pg.locator('[data-testid=command-palette]').count() == 0)
    pg.keyboard.press('?')
    check('question_opens_palette', pg.locator('[data-testid=command-palette]').is_visible())
    pg.locator('[data-testid=command-input]').fill('日本語')
    pg.keyboard.press('Enter')
    pg.wait_for_timeout(500)
    check('palette_lang_ja', pg.locator('[data-tab=overview]').inner_text().strip().endswith('概要'))
    pg.screenshot(path=f'{OUT}/results_ja.png')
    jbody = pg.inner_text('body')
    check('ja_toolbar', all(s in jbody for s in ('リーダー・差分', '可視化', 'テクストと設定を編集')))
    pg.keyboard.press('Control+k')
    pg.locator('[data-testid=command-input]').fill('English')
    pg.keyboard.press('Enter')
    pg.wait_for_timeout(400)
    check('palette_lang_en', pg.locator('[data-tab=overview]').inner_text().strip().endswith('Overview'))

    # 8. AI dock
    pg.locator('[data-testid=ai-expand]').click()
    check('ai_dock_opens', pg.locator('[data-testid=ai-collapse]').is_visible())
    check('ai_pref_saved', pg.evaluate("localStorage.getItem('icoma-ai-open')") == 'true')
    aibody = pg.locator('[data-testid=ai-dock]').inner_text()
    check('ai_no_kana', not KANA.search(aibody), KANA.findall(aibody)[:10])
    pg.locator('[data-testid=ai-collapse]').click()
    check('ai_dock_recollapses', pg.locator('[data-testid=ai-expand]').is_visible())

    # 9. display menu
    pg.locator('[data-testid=display-menu]').click()
    check('display_panel', pg.locator('[data-testid=display-panel]').is_visible())
    pg.locator('[data-testid=auto-collapse]').uncheck()
    check('auto_collapse_pref', pg.evaluate("localStorage.getItem('icoma-auto-collapse')") == 'false')
    pg.locator('[data-testid=auto-collapse]').check()
    pg.keyboard.press('Escape')

    # 10. draft restore
    pg.wait_for_timeout(1500)
    check('draft_saved', pg.evaluate("!!localStorage.getItem('icoma-draft')"))
    pg.reload(wait_until='networkidle')
    check('draft_bar', pg.locator('[data-testid=draft-restored]').is_visible())
    check('draft_text_back', len(pg.locator('textarea').first.input_value()) > 50)
    pg.locator('[data-testid=draft-restored] button').first.click()
    check('draft_fresh_clears', pg.locator('textarea').first.input_value() == '')
    pg.wait_for_timeout(1500)
    check('draft_removed', pg.evaluate("localStorage.getItem('icoma-draft')") is None)
    ctx.close()

    # 11. mobile
    m = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
    m.add_init_script("localStorage.setItem('icoma-onboarding-dismissed','true'); localStorage.setItem('icoma-ai-setup-done','skip');")
    mp = m.new_page()
    mp.on('pageerror', lambda e: errs.append('m pageerror: ' + str(e)[:300]))
    mp.goto(URL, wait_until='networkidle')
    mp.screenshot(path=f'{OUT}/mobile_first.png')
    pick_example(mp, 'Latin')
    mp.get_by_role('button', name='RUN COLLATION ENGINE').click()
    mp.wait_for_selector('text=Macro-Level Alignment Flow', timeout=90000)
    mp.wait_for_timeout(1200)
    mp.screenshot(path=f'{OUT}/mobile_results.png')
    w = mp.evaluate("({doc: document.documentElement.scrollWidth, vw: innerWidth})")
    check('mobile_no_overflow', w['doc'] <= w['vw'] + 1, w)
    m.close()
    b.close()

R['errors'] = errs
fails = [k for k, v in R.items() if k != 'errors' and not (v if isinstance(v, bool) else v['ok'])]
R['FAILS'] = fails
print(json.dumps(R, indent=1, ensure_ascii=False))
