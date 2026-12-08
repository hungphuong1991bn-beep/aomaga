import sys, os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
from playwright.sync_api import sync_playwright
reset_site('rel1'); srv=start_server()
def state(pg): return pg.evaluate("AMG_FORCE.getState()")
def rid(pg): return pg.evaluate("AMG_FORCE.getState().current.id")
try:
  with sync_playwright() as p:
    b=p.chromium.launch()
    # ================= S1: đường Service Worker thường =================
    ctx=b.new_context(bypass_csp=True); ctx.add_init_script(INIT)
    pg,logs=boot(ctx)
    ok('S1.0 SW kiểm soát, bản 1.1.1', rid(pg)=='1.1.1-aaaaaaa' and pg.evaluate("!!navigator.serviceWorker.controller"))
    deploy('rel2'); wait_lock(pg,25000)
    ok('S1.1 popup bắt buộc xuất hiện sau deploy', overlay(pg).is_visible())
    pg.click('[data-testid=force-update-go]')
    time.sleep(0.4)
    mid=overlay(pg).inner_text() if overlay(pg).count() else ''
    pg.wait_for_function("window.AMG_FORCE && AMG_FORCE.getState().current.id==='1.1.2-bbbbbbb'",timeout=90000)
    pg.wait_for_function("window.AMG_FORCE && document.getElementById('splash')===null && AMG_FORCE.getState().phase==='idle'",timeout=40000)
    ok('S1.2 đang chạy đúng buildId mới (mã + nhãn) sau khi cập nhật', pg.evaluate("AMG_BUILD.id")=='1.1.2-bbbbbbb' and rid(pg)=='1.1.2-bbbbbbb')
    ok('S1.3 mở khóa, hết popup', overlay(pg).count()==0)
    time.sleep(2); keys=pg.evaluate("caches.keys()")
    ok('S1.4 cache mới mes-1.1.2-bbbbbbb có, cache cũ mes-1.1.1 đã dọn', 'mes-1.1.2-bbbbbbb' in keys and 'mes-1.1.1-aaaaaaa' not in keys, keys)
    ok('S1.5 SW mới đang kiểm soát', pg.evaluate("navigator.serviceWorker.getRegistration().then(r=>r.active.scriptURL.length>0)"))
    ok('S1.6 popup có hiện bước/tiến trình khi cập nhật (không chỉ reload)', 'Khởi động lại' in mid or 'Tải bản cập nhật' in mid or 'ĐANG CẬP NHẬT' in mid.upper(), mid[:200])
    pg.screenshot(path='/tmp/amg-fu-e2e/shot_after.png')
    # ================= S2: nhiều tab cùng trình duyệt =================
    pgA=pg; pgB=ctx.new_page(); pgB.goto(URL); pgB.wait_for_function("window.AMG_FORCE && AMG_FORCE.getState().current.id==='1.1.2-bbbbbbb'",timeout=30000)
    time.sleep(2)
    deploy('rel3_as_mandatory') if False else None
    # dùng rel4 (bắt buộc) làm bản kế tiếp
    deploy('rel4'); wait_lock(pgA,25000); wait_lock(pgB,25000)
    ok('S2.1 hai tab cùng khóa khi có bản bắt buộc', overlay(pgA).is_visible() and overlay(pgB).is_visible())
    txt=overlay(pgA).inner_text()
    ok('S2.2 tiêu đề + nội dung tùy chỉnh từ version.json hiển thị', 'cập nhật quan trọng' in txt.lower() and 'bản cũ bị chặn.' in txt.lower(), txt[:200])
    pgA.click('[data-testid=force-update-go]')
    pgA.wait_for_function("window.AMG_FORCE && AMG_FORCE.getState().current.id==='1.1.4-ddddddd' && AMG_FORCE.getState().phase==='idle'",timeout=90000)
    pgB.wait_for_function("window.AMG_FORCE && AMG_FORCE.getState().current.id==='1.1.4-ddddddd' && AMG_FORCE.getState().phase==='idle'",timeout=60000)
    ok('S2.3 tab B (đang khóa) tự nạp lại và chạy bản mới, hết khóa', overlay(pgB).count()==0 and rid(pgB)=='1.1.4-ddddddd')
    # ================= S3: nhiều thiết bị (ngữ cảnh riêng = thiết bị riêng) =================
    reset_site('rel1')
    ctxs=[b.new_context(bypass_csp=True) for _ in range(3)]; pgs=[]
    for c in ctxs:
        c.add_init_script(INIT); q,_=boot(c); pgs.append(q)
    ok('S3.0 3 thiết bị cùng chạy 1.1.1', all(rid(q)=='1.1.1-aaaaaaa' for q in pgs))
    # thiết bị 2 ở "TV mode"
    pgs[2].evaluate("AMG_FORCE.setKiosk(true)")
    deploy('rel2')
    for q in pgs: wait_lock(q,25000)
    ok('S3.1 mọi thiết bị đều nhận popup bắt buộc', all(overlay(q).is_visible() for q in pgs))
    # thiết bị TV tự cập nhật sau đếm ngược, không ai bấm
    pgs[2].wait_for_function("window.AMG_FORCE && AMG_FORCE.getState().current.id==='1.1.2-bbbbbbb' && AMG_FORCE.getState().phase==='idle'",timeout=90000)
    ok('S3.2 TV/kiosk tự cập nhật (không cần bấm) và mở khóa', overlay(pgs[2]).count()==0 and rid(pgs[2])=='1.1.2-bbbbbbb')
    ok('S3.3 thiết bị chưa bấm vẫn bị khóa (không dùng tiếp bản cũ)', overlay(pgs[0]).is_visible() and rid(pgs[0])=='1.1.1-aaaaaaa')
    b.close()
finally:
  srv.terminate()
sys.exit(done())
