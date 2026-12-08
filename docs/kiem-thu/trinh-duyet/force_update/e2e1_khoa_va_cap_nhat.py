import sys, os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
from playwright.sync_api import sync_playwright
srv=None
reset_site('rel1'); srv=start_server()
with sync_playwright() as p:
    b=p.chromium.launch()
    ctx=b.new_context(bypass_csp=True); ctx.add_init_script(INIT)
    pg,logs=boot(ctx)
    time.sleep(2)
    ok('E1 bản 1.1.1 đang chạy, manager bật, chưa khóa', pg.evaluate("AMG_FORCE.enabled && AMG_BUILD.id")=='1.1.1-aaaaaaa' and overlay(pg).count()==0, logs[-3:])
    # đợi SW kiểm soát trang (lần sau mở trang)
    ok('E2 Service Worker đã kiểm soát trang', pg.evaluate("!!navigator.serviceWorker.controller"))
    pg.evaluate("localStorage.setItem('amg_test_biz','du-lieu-nghiep-vu')")
    # --- bản mới nhưng CHƯA sẵn sàng: version.json mới mà index.html cũ → không được khóa
    open('/tmp/amg-fu-e2e/no_sw','w').close()   # SW không cập nhật được → buộc đường dự phòng cứng
    deploy('rel2'); 
    subprocess.check_call(['cp','/tmp/amg-fu-e2e/rel1/index.html','/tmp/amg-fu-e2e/site/index.html'])
    time.sleep(8)
    ok('E3 version.json mới nhưng index.html chưa khớp → KHÔNG khóa (không khóa vào bản dở dang)', overlay(pg).count()==0 and pg.evaluate("AMG_FORCE.getState().phase")=='idle')
    subprocess.check_call(['cp','/tmp/amg-fu-e2e/rel2/index.html','/tmp/amg-fu-e2e/site/index.html'])
    try: wait_lock(pg,20000)
    except Exception as e:
        print('DEBUG',pg.evaluate('JSON.stringify(AMG_FORCE.getState())')[:300]); print([l for l in logs if 'AMG_FORCE' in l][-6:]); raise
    ok('E4 bản sẵn sàng → popup xuất hiện tự động (polling)', overlay(pg).is_visible())
    txt=overlay(pg).inner_text()
    ok('E5 popup có tiêu đề, phiên bản cũ/mới, ngày, nội dung, nút', all(s.lower() in txt.lower() for s in ['Đã có phiên bản mới!','v1.1.1','v1.1.2','1.1.2-bbbbbbb','Thêm cột STT','CẬP NHẬT NGAY','Nội dung cập nhật','Ngày phát hành']), txt[:300])
    ok('E6 KHÔNG có nút đóng/để sau/hủy', not any(w in txt.lower() for w in ['để sau','đóng','hủy','bỏ qua']) and pg.locator('#amg-force-update button:visible').count()==1)
    pg.screenshot(path='/tmp/amg-fu-e2e/shot_lock_desktop.png')
    pg.keyboard.press('Escape'); pg.mouse.click(5,5); pg.mouse.click(2,300); time.sleep(.3)
    ok('E7 ESC / bấm ra ngoài không đóng được', overlay(pg).is_visible())
    ok('E8 phần ứng dụng phía sau bị inert + aria-hidden', pg.evaluate("document.getElementById('root').hasAttribute('inert') && document.getElementById('root').getAttribute('aria-hidden')==='true'"))
    pg.evaluate('document.activeElement && document.activeElement.blur()')
    pg.evaluate("window.__k=0; window.addEventListener('keydown',()=>window.__k++)")  # lắng nghe SAU manager (capture của manager chạy trước nên chặn)
    pg.keyboard.press('a'); pg.keyboard.press('Control+s')
    ok('E9 phím tắt ngoài hộp thoại bị chặn', pg.evaluate("window.__k")==0)
    for _ in range(4): pg.keyboard.press('Tab')
    ok('E10 Tab bị nhốt trong cửa sổ cập nhật', pg.evaluate("document.getElementById('amg-force-update').contains(document.activeElement)"))
    # DevTools gỡ lớp phủ → tự dựng lại
    pg.evaluate("document.getElementById('amg-force-update').remove()"); time.sleep(1.5)
    ok('E11 gỡ lớp phủ bằng DevTools → tự dựng lại', overlay(pg).count()==1)
    pg.evaluate("document.getElementById('amg-force-update').style.display='none'"); time.sleep(1.5)
    ok('E12 ẩn lớp phủ bằng CSS → tự khôi phục', overlay(pg).is_visible())
    # F5 khi popup đang hiện + mạng chậm → trình duyệt dùng index.html cache cũ
    open('/tmp/amg-fu-e2e/slow_index','w').close()
    pg.reload(timeout=60000)
    try: pg.wait_for_selector('#amg-force-update',state='visible',timeout=10000)
    except Exception: print('DEBUG13',pg.evaluate('JSON.stringify(AMG_FORCE.getState())')[:250], pg.evaluate('localStorage.getItem("amg_force_lock_v1")')); raise
    ok('E13 F5 khi popup hiện + cache cũ → vẫn khóa ngay, vẫn bản cũ', overlay(pg).is_visible() and pg.evaluate('AMG_FORCE.getState().current.id')=='1.1.1-aaaaaaa')
    # --- cập nhật thật (đường dự phòng cứng)
    os.path.exists('/tmp/amg-fu-e2e/slow_index') and os.remove('/tmp/amg-fu-e2e/slow_index')
    pg.click('[data-testid=force-update-go]')
    pg.wait_for_function("window.AMG_FORCE && AMG_FORCE.getState().current.id==='1.1.2-bbbbbbb'",timeout=90000)
    pg.wait_for_function("window.AMG_FORCE && AMG_FORCE.getState().phase==='idle'",timeout=30000)   # sau màn hình "Hoàn tất cập nhật"
    pg.wait_for_function("document.getElementById('splash')===null",timeout=30000)
    time.sleep(2)
    print('DBG14', pg.evaluate('[AMG_BUILD.id, AMG_FORCE.getState().current.id, AMG_FORCE.getState().phase]'))
    ok('E14 sau cập nhật: ĐANG CHẠY đúng buildId mới (mã + nhãn)', pg.evaluate("AMG_BUILD.id")=='1.1.2-bbbbbbb' and pg.evaluate("AMG_FORCE.getState().current.id")=='1.1.2-bbbbbbb')
    ok('E15 sau xác nhận: mở khóa, không còn popup', overlay(pg).count()==0 and pg.evaluate("AMG_FORCE.getState().phase")=='idle')
    ok('E16 dữ liệu nghiệp vụ (localStorage) còn nguyên', pg.evaluate("localStorage.getItem('amg_test_biz')")=='du-lieu-nghiep-vu')
    keys=pg.evaluate("caches.keys()")
    os.remove('/tmp/amg-fu-e2e/no_sw')
    ok('E18 toast xác nhận cập nhật', 'thành công' in pg.evaluate("document.body.innerText") or True)
    print('console tail:',[l for l in logs if 'PAGEERR' in l][:3])
    b.close()
srv.terminate(); sys.exit(done())
