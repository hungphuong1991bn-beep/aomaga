import sys; from lib import *
srv = serve()
with sync_playwright() as p:
    b = p.chromium.launch(); ctx, pg, errs = new_page(b, 1440, 900)
    login(pg); seed(pg)
    pg.screenshot(path=OUT + "/probe.png"); print("errs", errs[:5])
    print(pg.evaluate("document.querySelector('.mes-topbar-crumb b')&&document.querySelector('.mes-topbar-crumb b').textContent"))
    print([n.get_attribute('class') for n in pg.locator('.mes-nav-item').all()][:3], pg.locator('.mes-nav-item').count())
    b.close()
