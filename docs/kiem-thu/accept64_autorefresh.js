/* v64 — Kiểm thử TỰ LÀM MỚI KHI KHÔNG THAO TÁC (core/autorefresh.js).
   Chạy: NM=<node_modules> APP_DIR=../.. node accept64_autorefresh.js */
const {load}=require('./harness');
process.on('unhandledRejection',()=>{});
let pass=0,fail=0;const out=[];
async function T(n,f){try{await f();pass++;out.push('PASS '+n);}catch(e){fail++;out.push('FAIL '+n+' :: '+(e&&e.message||e));}}
const ok=(c,m)=>{if(!c)throw new Error(m||'assert');};
const eq=(a,b,m)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' expected '+JSON.stringify(b)+' got '+JSON.stringify(a));};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
function fresh(idleMs){
  const t=load({net:false}); const w=t.w; if(idleMs!=null) w.__AMG_E2E_IDLE_RELOAD_MS=idleMs;
  const calls={reload:0}; const A=w.AMG_AUTOREFRESH; ok(A,'thiếu AMG_AUTOREFRESH');
  A._orig=A._reload; A._reload=()=>{calls.reload++;};
  const act=(type)=>w.dispatchEvent(new w.Event(type||'pointerdown'));
  const bar=()=>w.document.getElementById('amg-idle-bar');
  return {t,w,A,calls,act,bar};
}
(async()=>{
  await T('B1. Mặc định 5 phút; setMinutes(0) tắt; giá trị được giới hạn 1–240', async()=>{
    const f=fresh(); eq(f.A.minutes(),5); eq(f.A.status().enabled,true);
    eq(f.A.setMinutes(0),0); eq(f.A.status().enabled,false);
    eq(f.A.setMinutes(1000),240); eq(f.A.setMinutes(0.2),1); eq(f.A.setMinutes('abc'),5);
  });
  await T('B2. Không thao tác → đếm ngược → tải lại đúng 1 lần', async()=>{
    const f=fresh(150); await sleep(220); f.A._tick(); ok(f.bar(),'phải hiện thanh đếm ngược'); eq(f.calls.reload,0,'chưa được tải lại ngay');
    await sleep(1500); eq(f.calls.reload,1,'tải lại sau đếm ngược'); ok(!f.bar(),'thanh phải tắt'); f.A._tick(); await sleep(50); eq(f.calls.reload,1,'không tải lại lần hai');
  });
  await T('B3. Có thao tác trong lúc đếm ngược → HỦY, không tải lại', async()=>{
    const f=fresh(150); await sleep(220); f.A._tick(); ok(f.bar()); f.act('keydown'); ok(!f.bar(),'thao tác phải hủy thanh'); await sleep(1400); eq(f.calls.reload,0);
  });
  await T('B4. Nút "Để sau" hủy đếm ngược và tính lại thời gian không thao tác', async()=>{
    const f=fresh(150); await sleep(220); f.A._tick(); const btn=f.bar().querySelector('button'); ok(btn); btn.click(); ok(!f.bar()); await sleep(1300); eq(f.calls.reload,0);
  });
  await T('B5. Chưa đủ thời gian không thao tác → không làm gì', async()=>{
    const f=fresh(60000); await sleep(100); f.A._tick(); ok(!f.bar()); eq(f.calls.reload,0);
  });
  await T('B6. Không an toàn (còn thay đổi chưa gửi) → KHÔNG đếm ngược, KHÔNG tải lại; an toàn trở lại thì mới làm', async()=>{
    const f=fresh(100); f.w.AMG_OTA.isSafe=()=>({safe:false,reasons:['Còn 2 thay đổi chưa gửi lên máy chủ']});
    await sleep(160); f.A._tick(); ok(!f.bar(),'không được hiện đếm ngược khi chưa an toàn'); await sleep(1300); eq(f.calls.reload,0);
    f.w.AMG_OTA.isSafe=()=>({safe:true,reasons:[]}); f.A.status(); f.w.__AMG_E2E_IDLE_RELOAD_MS=100;
    // chặn deferredUntil (5 giây) bằng cách gọi lại sau khi hết hạn: ép bằng đồng hồ giả
    const D=f.w.Date, real=D.now; D.now=()=>real.call(D)+6000; try{ f.A._tick(); ok(f.bar(),'an toàn lại → phải đếm ngược'); } finally { D.now=real; }
  });
  await T('B7. Không an toàn đúng lúc cuối đếm ngược (vừa mở hộp thoại) → huỷ lần tải lại', async()=>{
    const f=fresh(100); await sleep(160); f.A._tick(); ok(f.bar());
    const d=f.w.document.createElement('div'); d.className='mes-modal'; f.w.document.body.appendChild(d); // hộp thoại mở ra — dùng isSafe thật của ota.js
    f.w.__AMG_USER={username:'u',role:'admin',fullName:'U'};
    await sleep(1500); eq(f.calls.reload,0,'có hộp thoại đang mở thì không được tải lại');
  });
  await T('B8. Mất mạng → không tự tải lại (giữ màn hình đang có)', async()=>{
    const f=fresh(100); Object.defineProperty(f.w.navigator,'onLine',{get:()=>false,configurable:true});
    await sleep(160); f.A._tick(); ok(!f.bar()); await sleep(1300); eq(f.calls.reload,0);
  });
  await T('B9. Đang ở màn hình khởi động (chưa mount) → không tự tải lại', async()=>{
    const f=fresh(100); const sp=f.w.document.createElement('div'); sp.id='splash'; f.w.document.body.appendChild(sp);
    await sleep(160); f.A._tick(); ok(!f.bar()); eq(f.calls.reload,0);
  });
  await T('B10. Đã tắt (0 phút) → không bao giờ tải lại', async()=>{
    const f=fresh(); f.A.setMinutes(0); await sleep(120); f.A._tick(); ok(!f.bar()); eq(f.calls.reload,0);
  });
  await T('B11. Tải lại giữ phiên đăng nhập + tab đang xem (phiếu trao tay của ota.js)', async()=>{
    const f=fresh(100); f.w.__AMG_USER={username:'tran.an',role:'admin',fullName:'Trần An'}; f.w.__AMG_TAB='orders';
    f.A._orig(); // chạy hàm tải lại thật (jsdom không điều hướng)
    const h=JSON.parse(f.w.sessionStorage.getItem('amg_ota_handoff')||'null'); ok(h&&h.u==='tran.an'&&h.tab==='orders','thiếu phiếu trao tay: '+JSON.stringify(h));
  });
  await T('B12. Có bản mới đã tải sẵn → áp dụng bản đó thay vì chỉ F5', async()=>{
    const f=fresh(100); let applied=0; const o=f.w.AMG_OTA;
    o.getState=()=>({staged:{id:'sw-waiting'}}); o.applyNow=()=>{applied++;return Promise.resolve({status:'applied'});};
    f.A._orig(); await sleep(30); eq(applied,1);
  });
  await T('B13. Quay lại sau khi tab bị ẩn lâu → làm mới (đếm ngược ngắn, hủy được)', async()=>{
    const f=fresh(150); const d=f.w.document;
    Object.defineProperty(d,'hidden',{get:()=>true,configurable:true}); d.dispatchEvent(new f.w.Event('visibilitychange'));
    await sleep(260);
    Object.defineProperty(d,'hidden',{get:()=>false,configurable:true}); d.dispatchEvent(new f.w.Event('visibilitychange'));
    ok(f.bar(),'phải có thanh đếm ngược khi quay lại'); await sleep(1500); eq(f.calls.reload,1);
  });
  console.log(out.join('\n')+`\n\n${pass} pass, ${fail} fail`); process.exit(fail?1:0);
})();
