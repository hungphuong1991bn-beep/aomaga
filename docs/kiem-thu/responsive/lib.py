# Bộ kiểm thử responsive bằng trình duyệt thật (Playwright + Chromium) chạy trên CHÍNH mã nguồn ứng dụng (index.html + vendor/ cục bộ).
# Dữ liệu: máy chủ RTDB giả lập (../fakertdb.js) + dữ liệu mẫu dựng bằng hàm nghiệp vụ thật (giống accept57.js). Không cần mạng.
import hashlib, json, os, subprocess, time, threading, http.server, socketserver, functools
from playwright.sync_api import sync_playwright
HERE = os.path.dirname(os.path.abspath(__file__))
APP = os.path.abspath(os.path.join(HERE, '..', '..', '..'))
FAKE = open(os.path.join(HERE, '..', 'fakertdb.js'), encoding='utf8').read()
PORT = int(os.environ.get('AMG_PORT', '8765'))
BASE = f"http://127.0.0.1:{PORT}/index.html"
OUT = os.environ.get('AMG_SHOTS', '/tmp/amg-shots')
os.makedirs(OUT, exist_ok=True)
def sha(u, p): return hashlib.sha256(f"amg:{u}:{p}".encode()).hexdigest()
USERS = {"admin": {"username": "admin", "role": "admin", "fullName": "Vũ Thái Hùng", "pwHash": sha("admin", "admin123")},
         "nv1": {"username": "nv1", "role": "employee", "fullName": "Nhân viên 1", "pwHash": sha("nv1", "nv123")}}
INIT = ("(function(){const module={exports:{}};" + FAKE +
        "\nconst s=module.exports.makeServer();window.__server=s;module.exports.attach(window,s,{});const U=" + json.dumps(USERS) +
        ";Object.keys(U).forEach(k=>s.patch({['users/'+k]:{d:JSON.stringify(U[k]),t:Date.now()}}));})();")
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
def serve():
    h = functools.partial(Quiet, directory=APP)
    socketserver.TCPServer.allow_reuse_address = True
    srv = socketserver.ThreadingTCPServer(("127.0.0.1", PORT), h)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv
def new_page(browser, w, h, dpr=1, mobile=False):
    ctx = browser.new_context(viewport={"width": w, "height": h}, device_scale_factor=dpr, has_touch=mobile, is_mobile=mobile, locale="vi-VN", timezone_id="Asia/Ho_Chi_Minh")
    pg = ctx.new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append("PAGEERROR " + str(e)[:300]))
    pg.on("console", lambda m: errs.append("CONSOLE " + m.text[:300]) if m.type == "error" and "fonts.g" not in m.text and "ERR_" not in m.text else None)
    def route(r):
        u = r.request.url
        if u.startswith("http://127.0.0.1"): r.continue_()
        else: r.abort()
    ctx.route("**/*", route)
    pg.add_init_script(INIT)
    return ctx, pg, errs
SEED_JS = """async()=>{
 const ymd=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
 const YDAY=ymd(new Date(Date.now()-86400000)), SOON=ymd(new Date(Date.now()+2*86400000)), FAR=ymd(new Date(Date.now()+25*86400000));
 const bt=db.batch();genMachineSeed().forEach(m=>bt.set(db.collection(FS.machines).doc(m.id),m));await bt.commit();
 const mk=async(id,extra)=>{const stages={};STAGES.forEach(s=>stages[s.key]={done:0,remain:0});
   const o=normalizeOrderStages(Object.assign({id,customer:'KH-'+id,spec:'0.254BC',materialCode:'B',quantity:1000,orderDate:'2026-11-01',deliveryDate:FAR,priority:'normal',stages,finishedDone:0,finishedShort:0,routing:['keo_tinh'],routingConfirmed:true},extra||{}));
   await db.collection(FS.orders).doc(o.id).set(o);};
 await mk('O1',{customer:'Công ty Điện Cáp Á Châu Việt Nam',spec:'0.254BC',quantity:1000,routing:['keo_tinh','keo_sieu_tinh','u_nhiet'],deliveryDate:SOON});
 await mk('O2',{customer:'Hoàng Gia',spec:'7/0.2TC',quantity:500,deliveryDate:YDAY,routing:['keo_tinh','keo_sieu_tinh','ma_thiec','ben']});
 await mk('O3',{customer:'Phú Thịnh',spec:'0.3BC',quantity:300,routing:['keo_tinh']});
 await mk('O4',{customer:'Minh Anh',spec:'0.2BC',quantity:400,routing:['keo_tinh','keo_sieu_tinh'],stageComplete:{keo_tinh:true},stages:{keo_tinh:{done:400,remain:0}}});
 await mk('O5',{customer:'Bảo Long',spec:'0.18BC',quantity:100,routing:['keo_tinh']});
 await mk('O7',{customer:'Đại Dương',spec:'7/0.2BC',quantity:200,routing:['ben']});
 await mk('O6',{customer:'Chưa Xác Nhận',spec:'0.5',quantity:50,routing:undefined,routingConfirmed:false});
 await db.collection(FS.machines).doc('KTI-05').set({status:'broken',note:'Hỏng motor kéo'},{merge:true});
 await db.collection(FS.machines).doc('KTI-06').set({status:'maintenance',note:'Bảo dưỡng định kỳ'},{merge:true});
 const asg=(runId,orderId,machineId,stageKey,qty,op,startNow)=>amgFlowAssign({runId,orderId,machineId,stageKey,plannedQuantity:qty,shift:'Ca Ngày',operator:op,startNow});
 await asg('R1','O1','KTI-01','keo_tinh',600,'Nguyễn A',true);
 await amgFlowRecordOutput({clientKey:'k1',runId:'R1',orderId:'O1',machineId:'KTI-01',stageKey:'keo_tinh',qty:250});
 await asg('R2','O1','KST-01','keo_sieu_tinh',200,'Trần B',false);
 await asg('R3','O2','KTI-02','keo_tinh',500,'Lê C',true);
 await amgFlowPause('R3','Hỏng motor kéo');
 await asg('R7','O7','B400-01','ben',200,'Võ E',true);
 await amgFlowRecordOutput({clientKey:'k7',runId:'R7',orderId:'O7',machineId:'B400-01',stageKey:'ben',qty:80});
 return true;}"""
def login(pg, user="admin", pw="admin123"):
    pg.goto(BASE); pg.wait_for_selector("input", timeout=20000)
    pg.locator("input").nth(0).fill(user); pg.locator("input[type=password]").fill(pw); pg.keyboard.press("Enter")
    pg.wait_for_selector(".mes-app-shell", timeout=20000); pg.wait_for_timeout(1200)
def seed(pg):
    pg.evaluate(SEED_JS); pg.wait_for_timeout(1200)
def fullshot(pg, path):
    """Chụp TOÀN BỘ nội dung của tab (vùng nội dung cuộn trong khung ứng dụng nên cần bung khung ra tạm thời)."""
    pg.add_style_tag(content="html,body,#root,.mes-app-shell,.mes-main,.mes-content-scroll{height:auto !important;max-height:none !important;overflow:visible !important}.mes-sidebar{height:auto !important;position:relative}")
    pg.wait_for_timeout(250); pg.screenshot(path=path, full_page=True)
