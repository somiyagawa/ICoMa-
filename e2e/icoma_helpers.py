"""Shared helpers for the ICoMa Playwright tests (v3.7 UI)."""


def pick_example(pg, name):
    """Open the Examples menu and load the example whose label contains `name`: a short example
    if one matches (they are part of the page), else a complete text (fetched when chosen)."""
    if pg.locator('[data-testid=examples-menu]').count() == 0:
        # results view with the input folded: open it first
        pg.locator('[data-testid=edit-texts]').click()
    pg.locator('[data-testid=examples-menu]').click()
    for group in ('[data-testid=examples-short]', '[data-testid=examples-long]'):
        hit = pg.locator(f'{group} [role=option]').filter(has=pg.locator('div.font-semibold', has_text=name))
        if hit.count():
            hit.first.click()
            return
    raise AssertionError(f'no example matches {name!r}')


def launch(p):
    """Chromium for the tests: $CHROME_PATH, else a system Chrome, else Playwright's own build."""
    import os
    exe = os.environ.get('CHROME_PATH') or ('/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None)
    kw = {'args': ['--no-sandbox']}
    if exe:
        kw['executable_path'] = exe
    return p.chromium.launch(**kw)


def axe_source():
    """axe-core for the accessibility checks: $AXE_JS, else node_modules/axe-core/axe.min.js."""
    import os
    path = os.environ.get('AXE_JS') or os.path.join(os.getcwd(), 'node_modules', 'axe-core', 'axe.min.js')
    return open(path, encoding='utf-8').read()
