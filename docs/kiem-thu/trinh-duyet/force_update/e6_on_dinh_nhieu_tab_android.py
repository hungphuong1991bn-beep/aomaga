# -*- coding: utf-8 -*-
"""ĐỘ ỔN ĐỊNH: một kênh realtime cho cả trình duyệt (tab chính), nhiều tab không tải trùng, gộp kiểm tra dồn dập, không rò rỉ timer/listener/bộ nhớ,
   mất mạng khi kiểm tra, popup duy nhất mỗi tab, và luồng cập nhật thật trên thiết bị Android giả lập (Pixel 7, Galaxy S8)."""
import sys, os, json, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
from playwright.sync_api import sync_playwright
WORK = os.environ.get('WORK', '/tmp/amg-fu-e2e'); SH = WORK + '/shots'; os.makedirs(SH, exist_ok=True)
REP = WORK + '/stability_report.json'; report = {}
HELD = []
def sse_hold(route): HELD.append(route)
def vreq(ctx):
    n = [0]; ctx.on('request', lambda r: n.__setitem__(0, n[0] + 1) if ('version.json' in r.url and '_fu=' in r.url) else None); return n
def st(pg): return pg.evaluate("AMG_FORCE.stats()")
prepare_swap(); srv = start_server()
try:
  with sync_playwright() as p:
    b = p.chromium.launch()
    # ===== S1: nhiều tab cùng trình duyệt → MỘT kênh realtime; tab chính đóng thì tab khác lên thay =====
    swap('site_v1'); HELD.clear(); ctx = b.new_context(bypass_csp=True); ctx.add_init_script("window.__AMG_FORCE_TEST={pollMs:600000};"); ctx.route('**/amg/ota_control.json*', sse_hold)
    sse_n = [0]; ctx.on('request', lambda r: sse_n.__setitem__(0, sse_n[0] + 1) if 'ota_control.json' in r.url else None)
    pgs = [boot(ctx)[0]]; time.sleep(2); base_n = sse_n[0]
    for _ in range(2):
        q = ctx.new_page(); q.goto(URL); q.wait_for_function("window.AMG_FORCE"); pgs.append(q)
    time.sleep(3)
    leaders = [x.evaluate("AMG_FORCE.stats().leader") for x in pgs]
    ok('S1.1 chỉ MỘT tab là tab chính (giữ kênh realtime)', sum(1 for l in leaders if l) == 1, leaders)
    ok('S1.2 mở thêm 2 tab: KHÔNG phát sinh thêm kết nối realtime nào (chỉ tab chính giữ một kênh)', sse_n[0] == base_n and base_n >= 1, (base_n, sse_n[0]))
    ok('S1.3 tab phụ không có EventSource', [x.evaluate("AMG_FORCE.stats().eventSource") for x in pgs].count(True) <= 1)
    li = leaders.index(True); n0 = sse_n[0]; pgs[li].close(); t_h = time.time()
    other = [x for i, x in enumerate(pgs) if i != li][0]
    for _ in range(100):
        other.wait_for_timeout(100)   # (time.sleep không xử lý sự kiện của Playwright)
        if sse_n[0] > n0: break
    other.wait_for_timeout(1000); handover_ms = round((time.time() - t_h) * 1000)
    ok('S1.4 tab chính đóng → tab khác lên thay và mở lại đúng MỘT kênh realtime', sse_n[0] == n0 + 1, (n0, sse_n[0]))
    report['S1_kenh_realtime'] = {'so_tab': 3, 'ket_noi_realtime_them_khi_mo_2_tab': 0, 'ban_giao_tab_chinh_ms_khong_kem_1s_cho': handover_ms - 1000}
    # ===== S2: gộp kiểm tra dồn dập =====
    rest = [x for i, x in enumerate(pgs) if i != li]; pg = rest[0]; time.sleep(2)
    n = vreq(ctx); pg.evaluate("for(let i=0;i<8;i++) AMG_FORCE.touch()"); time.sleep(3.5)
    ok('S2.1 8 yêu cầu kiểm tra dồn dập chỉ tạo ≤ 3 lần tải version.json', n[0] <= 3, n[0]); report['S2_gop_kiem_tra'] = {'yeu_cau_kiem_tra': 8, 'lan_tai_version_json': n[0]}
    # ===== S3: một popup mỗi tab, không tải cập nhật trùng =====
    swap('site_v2'); [wait_lock(x, 25000) for x in rest]
    ok('S3.1 mỗi tab có đúng MỘT popup', all(x.locator('#amg-force-update').count() == 1 for x in rest))
    rest[0].click('[data-testid=force-update-go]'); time.sleep(1.2)
    t2 = rest[1].inner_text('#amg-force-update'); dis = rest[1].evaluate("document.querySelector('[data-testid=force-update-go]').disabled")
    ok('S3.2 tab còn lại báo "tab khác đang cập nhật" và khóa nút (không tải trùng)', dis and 'tab khác' in t2.lower(), t2[-200:])
    for x in rest: x.wait_for_function("window.AMG_FORCE && AMG_FORCE.getState().current.id==='1.1.2-bbbbbbb' && AMG_FORCE.getState().phase==='idle'", timeout=90000)
    ok('S3.3 cả hai tab cùng chạy bản mới và hết khóa', all(x.locator('#amg-force-update').count() == 0 for x in rest))
    while HELD:
        try: HELD.pop().abort('aborted')
        except Exception: pass
    ctx.close()
    # ===== S4: không rò rỉ timer / listener / bộ nhớ khi kiểm tra liên tục =====
    swap('site_v1'); ctx = b.new_context(bypass_csp=True); ctx.add_init_script("window.__AMG_FORCE_TEST={pollMs:250,noRealtime:true,noLeader:true};"); pg, _ = boot(ctx); time.sleep(3)
    a0 = st(pg); h0 = pg.evaluate("performance.memory?performance.memory.usedJSHeapSize:0"); time.sleep(30); a1 = st(pg); h1 = pg.evaluate("performance.memory?performance.memory.usedJSHeapSize:0")
    ok('S4.1 sau %d lần kiểm tra: số timer và listener KHÔNG tăng' % (a1['checks'] - a0['checks']), a1['timers'] <= a0['timers'] + 1 and a1['listeners'] == a0['listeners'], (a0['timers'], a1['timers'], a0['listeners'], a1['listeners']))
    ok('S4.2 không có EventSource khi tắt realtime', a1['eventSource'] is False)
    report['S4_on_dinh'] = {'so_lan_kiem_tra': a1['checks'] - a0['checks'], 'timers': [a0['timers'], a1['timers']], 'listeners': [a0['listeners'], a1['listeners']], 'heap_MB': [round(h0 / 1048576, 1), round(h1 / 1048576, 1)], 'avgCheckMs': a1['avgCheckMs']}
    ok('S4.3 bộ nhớ JS không tăng đáng kể (<8 MB sau hàng trăm lần kiểm tra)', (h1 - h0) < 8 * 1048576, (h0, h1))
    ctx.close()
    # ===== S5: mất mạng khi kiểm tra =====
    swap('site_v1'); ctx = b.new_context(bypass_csp=True); ctx.add_init_script("window.__AMG_FORCE_TEST={pollMs:600000,noRealtime:true,noLeader:true};"); pg, _ = boot(ctx)
    ctx.set_offline(True); r = pg.evaluate("AMG_FORCE.check()"); s = pg.evaluate("AMG_FORCE.getState()")
    ok('S5.1 mất mạng khi kiểm tra: không khóa nhầm, ghi nhận lỗi, trả kết quả "error"', r == 'error' and s['phase'] == 'idle' and s['lastError'], (r, s['phase'], s['lastError']))
    ctx.set_offline(False); swap('site_v2'); t0 = time.time(); pg.evaluate("window.dispatchEvent(new Event('online'))"); wait_lock(pg, 15000)
    ok('S5.2 có mạng lại: kiểm tra ngay và nhận yêu cầu cập nhật mới nhất (%d ms)' % round((time.time() - t0) * 1000), True); ctx.close()
    # ===== S6: thiết bị Android giả lập (cảm ứng, DPR cao): khóa → bấm cập nhật → bản mới =====
    for dev in ['Pixel 7', 'Galaxy S8']:
        swap('site_v1'); d = dict(p.devices[dev]); ctx = b.new_context(bypass_csp=True, **d); ctx.add_init_script("window.__AMG_FORCE_TEST={pollMs:3000,noRealtime:true,noLeader:true};")
        pg, _ = boot(ctx); swap('site_v2'); wait_lock(pg, 25000); time.sleep(.5); pg.screenshot(path=f"{SH}/android_{dev.replace(' ', '')}_khoa.png")
        vp = pg.viewport_size; box = pg.locator('.amgf-card').bounding_box()
        ok(f'S6/{dev} ({vp["width"]}×{vp["height"]}): popup nằm trọn màn hình, căn giữa', box['x'] >= 0 and box['x'] + box['width'] <= vp['width'] and box['y'] >= 0 and box['y'] + box['height'] <= vp['height'] and abs(box['x'] + box['width'] / 2 - vp['width'] / 2) < 2, box)
        pg.tap('[data-testid=force-update-go]')
        pg.wait_for_function("window.AMG_FORCE && AMG_FORCE.getState().current.id==='1.1.2-bbbbbbb' && AMG_FORCE.getState().phase==='idle'", timeout=90000)
        ok(f'S6/{dev}: chạm CẬP NHẬT NGAY → chạy bản mới đã xác nhận, hết khóa', pg.locator('#amg-force-update').count() == 0)
        ctx.close()
    b.close()
finally:
    srv.terminate(); json.dump(report, open(REP, 'w'), ensure_ascii=False, indent=1)
sys.exit(done())
