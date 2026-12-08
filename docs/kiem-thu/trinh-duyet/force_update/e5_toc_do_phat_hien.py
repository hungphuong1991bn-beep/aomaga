# -*- coding: utf-8 -*-
"""ĐO TỐC ĐỘ phát hiện phiên bản mới (từ lúc máy chủ chuyển sang bản mới đến lúc popup khóa hiện ra). Dùng: python e5_toc_do_phat_hien.py [A|B|C|D|E|G ...]
   A polling nhanh (không realtime) · B realtime · C báo sớm khi máy chủ chưa phục vụ · D mất mạng→có mạng · E tab hiện lại/chuyển tab · G chi phí mạng khi nhàn rỗi.
   Kết quả ghi vào $WORK/speed_report.json."""
import sys, os, json, time, random, statistics
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
from playwright.sync_api import sync_playwright
WORK = os.environ.get('WORK', '/tmp/amg-fu-e2e'); REP = WORK + '/speed_report.json'
ID2 = '1.1.2-bbbbbbb'
which = [a.upper() for a in sys.argv[1:]] or list('ABCDEG')
report = json.load(open(REP)) if os.path.exists(REP) else {}
HELD = []
def sse_hold(route): HELD.append(route)
def fire(bid):
    r = HELD.pop(); r.fulfill(status=200, headers={'content-type': 'text/event-stream', 'access-control-allow-origin': '*', 'cache-control': 'no-cache'},
        body='event: put\ndata: ' + json.dumps({'path': '/release', 'data': {'buildId': bid, 'type': 'mandatory', 'ts': int(time.time() * 1000)}}) + '\n\n')
def newctx(b, init, hold=False):
    ctx = b.new_context(bypass_csp=True); ctx.add_init_script("window.__AMG_FORCE_TEST=" + init + ";")
    if hold: ctx.route('**/amg/ota_control.json*', sse_hold)
    return ctx
def closectx(ctx):
    while HELD:
        try: HELD.pop().abort('aborted')
        except Exception: pass
    ctx.close()
def lat(pg, t0, timeout=60000):
    pg.wait_for_selector('#amg-force-update', state='visible', timeout=timeout); return round((time.time() - t0) * 1000)
def stat(name, v, note=''):
    report[name] = {'ms': v, 'min': min(v), 'avg': round(statistics.mean(v)), 'max': max(v), 'note': note}
    print(f'{name}: min {min(v)} ms · TB {round(statistics.mean(v))} ms · max {max(v)} ms  {v}  {note}')
prepare_swap(); srv = start_server()
try:
  with sync_playwright() as p:
    b = p.chromium.launch()
    if 'A' in which:   # polling nhanh mặc định 12 giây, KHÔNG realtime: 2 lần xấu nhất (vừa kiểm tra xong thì phát hành) + 2 lần ngẫu nhiên
        v = []
        for i in range(4):
            swap('site_v1'); ctx = newctx(b, "{noRealtime:true,noLeader:true}"); pg, _ = boot(ctx)
            if i < 2:   # xấu nhất: đợi một lần kiểm tra vừa xong rồi mới phát hành
                c0 = pg.evaluate("AMG_FORCE.stats().checks")
                for _ in range(300):
                    if pg.evaluate("AMG_FORCE.stats().checks") > c0: break
                    time.sleep(.1)
            else: time.sleep(random.uniform(0, 12))
            t0 = swap('site_v2'); v.append(lat(pg, t0)); closectx(ctx)
        stat('A_polling_nhanh_12s', v, 'chu kỳ 12s ±10%, không realtime; 2 mẫu đầu là trường hợp xấu nhất')
    if 'B' in which:   # realtime
        v = []
        for i in range(3):
            swap('site_v1'); HELD.clear(); ctx = newctx(b, "{pollMs:600000,noLeader:true}", True); pg, _ = boot(ctx)
            for _ in range(50):
                if HELD: break
                time.sleep(.1)
            t0 = swap('site_v2'); fire(ID2); v.append(lat(pg, t0)); closectx(ctx)
        stat('B_realtime', v, 'polling 10 phút để loại trừ; chỉ tín hiệu realtime phát hiện')
    if 'C' in which:   # báo sớm: tín hiệu tới khi máy chủ CHƯA phục vụ bản mới (Pages đang triển khai)
        v = []
        for i in range(3):
            swap('site_v1'); HELD.clear(); ctx = newctx(b, "{pollMs:600000,noLeader:true}", True); pg, _ = boot(ctx)
            for _ in range(50):
                if HELD: break
                time.sleep(.1)
            fire(ID2); time.sleep(5); early = pg.locator('#amg-force-update').count() == 0
            t1 = swap('site_v2'); v.append(lat(pg, t1)); ok(f'C{i}: chưa khóa khi máy chủ chưa phục vụ bản mới', early); closectx(ctx)
        stat('C_bao_som_den_khi_may_chu_san_sang', v, 'tính từ lúc máy chủ chuyển bản (tín hiệu đã tới trước 5s); dò dày 3s/lần')
    if 'D' in which:   # mất mạng → có mạng
        v = []
        for i in range(2):
            swap('site_v1'); ctx = newctx(b, "{pollMs:600000,noRealtime:true,noLeader:true}"); pg, _ = boot(ctx)
            ctx.set_offline(True); swap('site_v2'); time.sleep(2); t0 = time.time(); ctx.set_offline(False); v.append(lat(pg, t0)); closectx(ctx)
        stat('D_co_mang_lai', v, 'từ lúc có mạng lại')
    if 'E' in which:   # tab hiện lại / chuyển tab trong ứng dụng
        v = []; w = []
        for i in range(2):
            swap('site_v1'); ctx = newctx(b, "{pollMs:600000,noRealtime:true,noLeader:true}"); pg, _ = boot(ctx); swap('site_v2'); time.sleep(1.5)
            t0 = time.time(); pg.evaluate("Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>'visible'});document.dispatchEvent(new Event('visibilitychange'))"); v.append(lat(pg, t0)); closectx(ctx)
            swap('site_v1'); ctx = newctx(b, "{pollMs:600000,noRealtime:true,noLeader:true}"); pg, _ = boot(ctx); swap('site_v2'); time.sleep(1.5)
            t0 = time.time(); pg.evaluate("AMG_FORCE.touch()"); w.append(lat(pg, t0)); closectx(ctx)
        stat('E_tab_hien_lai', v, 'visibilitychange → kiểm tra ngay'); stat('E_chuyen_tab_ung_dung', w, 'AMG_FORCE.touch() từ appinner khi đổi tab')
    if 'G' in which:   # chi phí mạng + thời gian tải metadata khi nhàn rỗi
        swap('site_v1'); ctx = newctx(b, "{noRealtime:true,noLeader:true}"); pg, _ = boot(ctx); pg.wait_for_function("window.AMG_FORCE"); s0 = pg.evaluate("AMG_FORCE.stats()"); time.sleep(62); s1 = pg.evaluate("AMG_FORCE.stats()")
        n = s1['requests'] - s0['requests']; by = s1['bytes'] - s0['bytes']
        vs = os.path.getsize(WORK + '/site_v1/version.json'); ix = os.path.getsize(WORK + '/site_v1/index.html')
        report['G_chi_phi_mang'] = {'giay': 62, 'so_yeu_cau': n, 'byte': by, 'yeu_cau_moi_phut': round(n * 60 / 62, 1), 'byte_moi_phut': round(by * 60 / 62), 'version_json_byte': vs, 'index_html_byte': ix, 'avgCheckMs': s1['avgCheckMs'], 'lastCheckMs': s1['lastCheckMs'],
            'cu_v78_byte_moi_phut_uoc_tinh': round((vs + ix) * 60 / 45)}
        print('G:', json.dumps(report['G_chi_phi_mang'], ensure_ascii=False)); ok('G: mỗi lần kiểm tra chỉ tải version.json (không tải index.html khi chưa có bản mới)', by / max(n, 1) < vs * 1.3, (by, n, vs))
        closectx(ctx)
    b.close()
finally:
    srv.terminate(); json.dump(report, open(REP, 'w'), ensure_ascii=False, indent=1)
sys.exit(done())
