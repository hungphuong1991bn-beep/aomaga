# Chụp/đo mục "Gối đầu & bàn giao". Chạy: python3 pipeline_lib.py <nhãn> 1920x1080,1366x768,390x844
# Dựng dữ liệu gối đầu mẫu (bằng hàm nghiệp vụ thật) + chụp màn hình mục "Gối đầu & bàn giao"
import sys, os
sys.path.insert(0, os.environ.get("AMG_RESP", os.path.dirname(os.path.abspath(__file__))))
from lib import *

PL_SEED = """async()=>{
 const mach=st=>genMachineSeed().filter(m=>m.stage===st).map(m=>m.id);
 const bt=db.batch();genMachineSeed().forEach(m=>bt.set(db.collection(FS.machines).doc(m.id),m));await bt.commit();
 const mk=async(id,extra)=>{const stages={};STAGES.forEach(s=>stages[s.key]={done:0,remain:0});
   const o=normalizeOrderStages(Object.assign({id,customer:'KH-'+id,spec:'0.254BC',materialCode:'B',quantity:500,orderDate:'2026-11-20',deliveryDate:'2026-12-30',priority:'normal',stages,finishedDone:0,finishedShort:0,routing:['keo_trung','keo_tinh','keo_sieu_tinh'],routingConfirmed:true,handoverMode:true},extra||{}));
   await db.collection(FS.orders).doc(o.id).set(o);};
 const asg=(runId,orderId,machineId,stageKey,qty,op,startNow)=>amgFlowAssign({runId,orderId,machineId,stageKey,plannedQuantity:qty,shift:'Ca Ngày',operator:op,startNow});
 const out=(k,runId,orderId,machineId,stageKey,qty)=>amgFlowRecordOutput({clientKey:k,runId,orderId,machineId,stageKey,qty});
 const slip=(o,stage,kg,key,extra)=>amgHoCreate(Object.assign({clientKey:key,orderId:o,fromStage:stage,kgOk:kg,kgNg:0,giver:'Nguyễn Văn A',receiver:'Trần Văn B',release:true},extra||{}));
 const KT=mach('keo_trung'),KI=mach('keo_tinh'),KS=mach('keo_sieu_tinh');
 // P1: 500kg Việt Cáp — chạy song song 3 công đoạn
 await mk('P1',{customer:'Việt Cáp',spec:'16/0.170BC',quantity:500});
 await asg('RP1a','P1',KT[0],'keo_trung',500,'Lê C',true);
 await out('p1a','RP1a','P1',KT[0],'keo_trung',350);
 const s1=await slip('P1','keo_trung',250,'GD-SEED-0001'); await amgHoTransition('P1',s1.slip.id,'da_xn',{});
 await asg('RP1b','P1',KI[0],'keo_tinh',250,'Võ D',true);
 await out('p1b','RP1b','P1',KI[0],'keo_tinh',180);
 const s2=await slip('P1','keo_tinh',120,'GD-SEED-0002'); // chờ xác nhận nhận ở Kéo siêu tinh
 const s3=await slip('P1','keo_trung',60,'GD-SEED-0003',{release:false}); // chờ bàn giao
 // P2: tên khách hàng rất dài, tạm dừng
 await mk('P2',{customer:'Công ty TNHH Điện Cáp Á Châu Việt Nam Chi nhánh Bắc Ninh',spec:'7/0.20TC-Ø1.50mm',quantity:12500,routing:['keo_trung','keo_tinh']});
 await asg('RP2','P2',KT[1],'keo_trung',12500,'Phạm E',true);
 await out('p2','RP2','P2',KT[1],'keo_trung',4200);
 await amgFlowPause('RP2','Hỏng motor kéo');
 // P3: đã chuyển đủ ở công đoạn đầu, NG khi bàn giao
 await mk('P3',{customer:'Hoàng Gia',spec:'0.30BC',quantity:300,routing:['keo_trung','keo_tinh']});
 await asg('RP3','P3',KT[2],'keo_trung',300,'Đặng F',true);
 await out('p3','RP3','P3',KT[2],'keo_trung',300);
 const s4=await slip('P3','keo_trung',290,'GD-SEED-0004',{kgNg:10}); await amgHoTransition('P3',s4.slip.id,'da_xn',{});
 // P4: chưa chạy
 await mk('P4',{customer:'Minh Anh',spec:'0.20BC',quantity:800,routing:['keo_trung','keo_tinh','keo_sieu_tinh']});
 return true;}"""

def open_pipeline(pg, w):
    if w <= 860:
        hb = pg.locator('.mes-hamburger-btn')
        if hb.count() and hb.first.is_visible(): hb.first.click(); pg.wait_for_timeout(300)
    labels = pg.locator(".mes-nav-item").all_inner_texts()
    idx = ([i for i, t in enumerate(labels) if "Kế hoạch" in t] or [3])[0]
    pg.locator(".mes-nav-item").nth(idx).click(); pg.wait_for_timeout(900)
    pg.locator("[data-testid=plan-tab-pipeline]").click(); pg.wait_for_timeout(900)

def shot_set(label, sizes, full=True):
    srv = serve()
    with sync_playwright() as p:
        b = p.chromium.launch()
        for (w, h) in sizes:
            ctx, pg, errs = new_page(b, w, h, 1, w < 800)
            login(pg); pg.evaluate(PL_SEED); pg.wait_for_timeout(1500)
            open_pipeline(pg, w); pg.wait_for_timeout(600)
            path = f"{OUT}/{label}_{w}x{h}.png"
            if full: fullshot(pg, path)
            else: pg.screenshot(path=path)
            print(w, h, "errs:", errs[:3], "->", path); ctx.close()
        b.close()
if __name__ == "__main__":
    label = sys.argv[1]; sizes = [tuple(map(int, s.split('x'))) for s in sys.argv[2].split(',')]
    shot_set(label, sizes)
