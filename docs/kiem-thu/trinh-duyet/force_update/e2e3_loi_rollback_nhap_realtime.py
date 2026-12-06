import sys, os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
from playwright.sync_api import sync_playwright
reset_site('rel1'); srv=start_server()
def rid(pg):
    pg.wait_for_function("window.AMG_FORCE",timeout=30000); return pg.evaluate("AMG_FORCE.getState().current.id")
def ph(pg):
    pg.wait_for_function("window.AMG_FORCE",timeout=30000); return pg.evaluate("AMG_FORCE.getState().phase")
def settled(pg,id_): pg.wait_for_function("window.AMG_FORCE && AMG_FORCE.getState().current.id==='%s' && AMG_FORCE.getState().phase==='idle' && document.getElementById('splash')===null"%id_,timeout=90000)
def rollback(to):
    import os
    env=dict(os.environ,OTA_SIGNING_KEY_FILE='/tmp/amg-fu-e2e/test-priv.pem',AMG_OTA_PUBLIC_KEY_FILE='/tmp/amg-fu-e2e/test-pub.pem')
    subprocess.check_call(['node','scripts/ota/publish.js','set-pointer','--site','/tmp/amg-fu-e2e/site','--channel','stable','--release',to,'--reason','rollback'],cwd=os.environ.get('REPO'),env=env,stdout=subprocess.DEVNULL)
try:
  with sync_playwright() as p:
    b=p.chromium.launch()
    # ===== T1: bản THƯỜNG không bị khóa; bản dưới mức tối thiểu bị chặn dù là "normal" =====
    ctx=b.new_context(bypass_csp=True); ctx.add_init_script(INIT)
    pg,logs=boot(ctx)
    deploy('rel3'); time.sleep(10)
    ok('T1.1 bản "thường" (normal) KHÔNG khóa ứng dụng', overlay(pg).count()==0 and ph(pg)=='idle' and pg.evaluate("AMG_FORCE.isMandatoryPending()")==False)
    deploy('rel5'); wait_lock(pg,25000)
    ok('T1.2 phiên bản dưới minimumVersion bị chặn dù releaseType=normal', overlay(pg).is_visible() and 'v1.1.5' in overlay(pg).inner_text())
    # ===== T2: mất mạng khi cập nhật → báo lỗi, vẫn khóa, Thử lại / Tải lại =====
    ctx.set_offline(True)
    pg.click('[data-testid=force-update-go]')
    pg.wait_for_selector('[data-testid=force-update-retry]',state='visible',timeout=30000)
    t=overlay(pg).inner_text()
    ok('T2.1 mất mạng: giữ nguyên khóa, báo lỗi dễ hiểu', overlay(pg).is_visible() and ph(pg)=='error' and 'mạng' in t.lower(), t[:260])
    ok('T2.2 có nút THỬ LẠI và TẢI LẠI ỨNG DỤNG, KHÔNG có nút bỏ qua', pg.locator('[data-testid=force-update-reload]').is_visible() and pg.locator('#amg-force-update button:visible').count()==2)
    pg.keyboard.press('Escape'); time.sleep(.3)
    ok('T2.3 ESC không thoát được màn hình lỗi', overlay(pg).is_visible())
    ctx.set_offline(False)
    pg.click('[data-testid=force-update-retry]')
    settled(pg,'1.1.5-eeeeeee')
    ok('T2.4 có mạng lại → Thử lại thành công, chạy bản mới', rid(pg)=='1.1.5-eeeeeee' and overlay(pg).count()==0)
    # ===== T3: rollback → thiết bị đang chạy bản mới bị buộc quay về bản ổn định =====
    open('/tmp/amg-fu-e2e/no_sw','w').close()   # chỉ còn Global Update Manager phát hiện (OTA cũ có thể đã âm thầm đổi bản cho thiết bị rảnh)
    rollback('1.1.1-aaaaaaa'); wait_lock(pg,25000)
    t=overlay(pg).inner_text()
    ok('T3.1 rollback = BẮT BUỘC, thiết bị ở bản mới bị khóa', overlay(pg).is_visible() and 'v1.1.1' in t and 'ổn định' in t.lower(), t[:200])
    pg.click('[data-testid=force-update-go]'); settled(pg,'1.1.1-aaaaaaa')
    ok('T3.2 đã quay về bản ổn định 1.1.1 và xác nhận', rid(pg)=='1.1.1-aaaaaaa')
    os.path.exists('/tmp/amg-fu-e2e/no_sw') and os.remove('/tmp/amg-fu-e2e/no_sw')
    ctx.close()
    # ===== T4: lưu nháp ô đang nhập + khôi phục sau cập nhật =====
    reset_site('rel1')
    ctx=b.new_context(bypass_csp=True); ctx.add_init_script(INIT); pg,logs=boot(ctx)
    DLG="""(()=>{window.__AMG_USER={username:'nv1',fullName:'Nhân viên 1'};window.__AMG_TAB='orders';
      let d=document.createElement('div');d.setAttribute('role','dialog');d.innerHTML='<h2>Nhập đơn hàng</h2><input id="qty" placeholder="SL"><textarea id="note"></textarea>';document.body.appendChild(d);return 1})()"""
    pg.evaluate(DLG); pg.fill('#qty','125'); pg.fill('#note','giao gấp thứ 6')
    deploy('rel2'); wait_lock(pg,25000)
    draft=pg.evaluate("JSON.parse(localStorage.getItem('amg_force_draft_v1')||'null')")
    ok('T4.1 nháp 2 ô đang nhập được lưu TRƯỚC khi khóa', draft and len(draft['items'])==2 and draft['u']=='nv1', draft)
    ok('T4.2 popup cảnh báo dữ liệu nháp đã được giữ', 'nháp' in overlay(pg).inner_text().lower())
    pg.click('[data-testid=force-update-go]'); settled(pg,'1.1.2-bbbbbbb')
    pg.evaluate(DLG.replace("document.body.appendChild(d);return 1","document.body.appendChild(d);AMG_FORCE.onSession(window.__AMG_USER);return 1"))
    pg.wait_for_function("document.getElementById('qty') && document.getElementById('qty').value==='125'",timeout=15000)
    ok('T4.3 sau cập nhật: các ô được khôi phục đúng nội dung', pg.input_value('#qty')=='125' and pg.input_value('#note')=='giao gấp thứ 6')
    ctx.close()
    # ===== T5: tín hiệu REALTIME báo tức thời (chỉ bật polling rất thưa) =====
    reset_site('rel1'); hits=[]
    ctx=b.new_context(bypass_csp=True)
    ctx.add_init_script("window.__AMG_FORCE_TEST={pollMs:900000,debug:true};")
    def sse(route):
        hits.append(1)
        route.fulfill(status=200,headers={'content-type':'text/event-stream','access-control-allow-origin':'*','cache-control':'no-cache'},body='event: put\ndata: {"path":"/","data":null}\n\n')
    ctx.route('**/amg/ota_control.json*',sse)
    pg,logs=boot(ctx); time.sleep(3)
    ok('T5.0 kênh realtime được mở (EventSource)', len(hits)>=1, len(hits))
    open('/tmp/amg-fu-e2e/no_sw','w').close()   # chặn cập nhật SW ngầm của OTA cũ: chỉ còn realtime mới phát hiện được bản mới
    deploy('rel2'); t0=time.time(); wait_lock(pg,45000)
    ok('T5.1 bản mới được phát hiện NHỜ realtime (polling 15 phút không thể kịp)', overlay(pg).is_visible() and time.time()-t0<40, round(time.time()-t0,1))
    ctx.close(); b.close()
finally:
  srv.terminate()
sys.exit(done())
