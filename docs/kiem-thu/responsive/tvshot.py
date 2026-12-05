from lib import *
srv=serve()
with sync_playwright() as p:
    b=p.chromium.launch()
    for (w,h) in [(1920,1080),(3840,2160),(1366,768)]:
        ctx,pg,errs=new_page(b,w,h); login(pg); seed(pg)
        pg.locator('.mes-nav-item', has_text='Điều hành sản xuất').first.click(); pg.wait_for_timeout(700)
        pg.get_by_role('button', name='Chế độ TV').first.click(); pg.wait_for_timeout(1200)
        pg.screenshot(path=f"{OUT}/tv_{w}x{h}.png")
        m=pg.evaluate("(()=>{const t=document.querySelector('.ops--tv');if(!t)return 'no tv';return {sw:t.scrollWidth,cw:t.clientWidth,sh:t.scrollHeight,ch:t.clientHeight}})()"); print(w,h,m,errs[:2]); ctx.close()
    b.close()
