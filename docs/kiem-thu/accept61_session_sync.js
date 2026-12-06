/* v61 — ĐĂNG NHẬP MỘT LẦN / ĐỒNG BỘ DỰ PHÒNG 30s-60s / KHÔNG RESET / CACHE THÔNG MINH / BIỂU MẫU KHÔNG BỊ GHI ĐÈ.
   Chạy: NM=<node_modules> APP_DIR=../.. node accept61_session_sync.js */
const fs=require('fs'),path=require('path'); const {load}=require('./harness'); const rt=require('./fakertdb');
process.on('unhandledRejection',()=>{});
let pass=0,fail=0;const out=[];
async function T(n,f){try{await f();pass++;out.push('PASS '+n);}catch(e){fail++;out.push('FAIL '+n+' :: '+(e&&e.message||e));}}
const eq=(a,b,m)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' expected '+JSON.stringify(b)+' got '+JSON.stringify(a));};
const ok=(c,m)=>{if(!c)throw new Error(m||'assert');};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn,ms=4000,msg='timeout'){const t0=Date.now();for(;;){try{if(await fn())return;}catch(e){}if(Date.now()-t0>ms)throw new Error(msg);await sleep(25);}}
const FAST='window.AMG_SYNC_CFG={healthMs:150,reconcileMs:200,staleMs:500};';
const dev=(server,name,o={})=>{ const t=load({server,storage:o.storage,pre:o.pre}); const R=c=>t.run(c); const A=async c=>await t.run('(async()=>{'+c+'})()');
  const J=async c=>JSON.parse(await A('return JSON.stringify(await (async()=>{'+c+'})())'));
  const get=async(col,id)=>J(`const s=await db.collection("${col}").doc("${id}").get();return (typeof s.exists==="function"?s.exists():s.exists)?s.data():null`);
  const offline=()=>{ t.w.__net.online=false; t.w.dispatchEvent(new t.w.Event('offline')); };
  const online=()=>{ t.w.__net.online=true; t.w.dispatchEvent(new t.w.Event('online')); R('window.__rtdbResync&&window.__rtdbResync()'); };
  const storage=()=>{ const x={}; for(let i=0;i<t.w.localStorage.length;i++){ const k=t.w.localStorage.key(i); x[k]=t.w.localStorage.getItem(k); } return x; };
  const loginShell=()=>!!t.w.document.querySelector('.mes-login-shell'); const appShell=()=>!!t.w.document.querySelector('.mes-app-shell');
  const asAdmin=()=>R('window.__AMG_USER={username:"admin",role:"admin",fullName:"Admin"}');
  return {name,t,w:t.w,R,A,J,get,offline,online,storage,loginShell,appShell,asAdmin}; };
const put=(s,col,id,obj)=>s.patch({[col+'/'+id]:{d:JSON.stringify(obj),t:Date.now()}});
const srvDoc=(s,col,id)=>{ const v=s.getPath('/'+col+'/'+id); return v&&v.d?JSON.parse(v.d):null; };
const baseServer=()=>{ const s=rt.makeServer(); put(s,'users','admin',{username:'admin',role:'admin',fullName:'Admin',pwHash:'h1'}); put(s,'users','quan.ly',{username:'quan.ly',role:'manager',fullName:'Quản lý',pwHash:'h2'}); put(s,'machines','M1',{id:'M1'}); return s; };
const loginScreenUp=d=>until(async()=>d.loginShell(),6000,d.name+': không hiện màn đăng nhập');
const sessionDocs=s=>Object.keys(s.getPath('/sessions')||{});
(async()=>{
  // ───────── 1. Đăng nhập một lần ─────────
  let S=baseServer(), A1, st;
  await T('1. Đăng nhập một lần → đóng/mở lại tự vào đúng tài khoản; KHÔNG lưu mật khẩu/băm mật khẩu; máy chủ chỉ giữ BĂM của mã phiên',async()=>{
    A1=dev(S,'A1'); await loginScreenUp(A1);
    await A1.A(`await amgSessionCreate("quan.ly")`);
    const loc=JSON.parse(A1.w.localStorage.getItem('amg_mes_session_v1')); eq(Object.keys(loc).sort(),['c','t','u','v']); eq(loc.u,'quan.ly');
    const all=JSON.stringify(A1.storage()); ok(!/pwHash|"h2"|password|matkhau/i.test(JSON.stringify({s:A1.w.localStorage.getItem('amg_mes_session_v1')})),'phiên chứa mật khẩu/băm');
    await until(()=>sessionDocs(S).length===1,3000,'máy chủ chưa có bản ghi phiên');
    const sd=srvDoc(S,'sessions',sessionDocs(S)[0]); ok(!JSON.stringify(sd).includes(loc.t),'máy chủ chứa mã phiên gốc'); eq(sd.username,'quan.ly');
    st=A1.storage();
    const A2=dev(S,'A2',{storage:st});
    await until(async()=>A2.appShell(),8000,'mở lại không tự vào ứng dụng'); ok(!A2.loginShell(),'vẫn hiện màn đăng nhập');
    eq(A2.R('window.__AMG_USER&&window.__AMG_USER.username'),'quan.ly'); ok(!('pwHash' in A2.R('window.__AMG_USER')),'hồ sơ phiên chứa pwHash'); eq(A2.R('window.__AMG_USER.role'),'manager');
  });
  await T('2. Mở lại KHI MẤT MẠNG (có bộ nhớ đệm): vẫn tự vào; có mạng lại không bị thoát',async()=>{
    const S2=baseServer(); const a=dev(S2,'A'); await loginScreenUp(a); await a.A(`await amgSessionCreate("quan.ly")`); await until(()=>sessionDocs(S2).length===1);
    await sleep(700); const stg=a.storage(); ok(stg.amg_mes_rtdb_cache_v1,'chưa có bộ nhớ đệm dữ liệu');
    S2.online=false; const b=dev(S2,'B',{storage:stg}); b.offline();
    await until(async()=>b.appShell(),8000,'offline: không tự vào'); S2.online=true; b.online(); await sleep(800); ok(b.appShell()&&!b.loginShell(),'bị thoát khi có mạng lại');
  });
  await T('3. Đăng xuất chủ động: xóa mã trên máy + bản ghi phiên trên máy chủ; mở lại phải đăng nhập',async()=>{
    const S3=baseServer(); const a=dev(S3,'A'); await loginScreenUp(a); await a.A(`await amgSessionCreate("quan.ly")`); await until(()=>sessionDocs(S3).length===1);
    await a.A(`await amgSessionEnd()`); ok(!a.w.localStorage.getItem('amg_mes_session_v1'),'còn mã phiên trên máy'); await until(()=>sessionDocs(S3).length===0,3000,'phiên còn trên máy chủ');
    const b=dev(S3,'B',{storage:a.storage()}); await loginScreenUp(b);
  });
  await T('4. Admin khóa tài khoản / thu hồi phiên: thiết bị đang mở bị thoát CÓ thông báo (không thoát vì lỗi mạng)',async()=>{
    const S4=baseServer(); const a=dev(S4,'A'); await loginScreenUp(a); await a.A(`await amgSessionCreate("quan.ly")`); await until(()=>sessionDocs(S4).length===1);
    const b=dev(S4,'B',{storage:a.storage()}); await until(async()=>b.appShell(),8000);
    // mất mạng/lỗi đồng bộ KHÔNG được làm thoát
    b.offline(); await sleep(600); ok(b.appShell(),'mất mạng làm thoát phiên'); b.online(); await sleep(600); ok(b.appShell(),'có mạng lại làm thoát phiên');
    // Admin khóa tài khoản
    const adm=dev(S4,'ADM'); await loginScreenUp(adm); adm.asAdmin();
    await adm.A(`await amgSessionsRevokeUser("quan.ly")`);
    await loginScreenUp(b); ok(!b.w.localStorage.getItem('amg_mes_session_v1'),'mã phiên còn trên máy sau thu hồi');
    ok(/thu hồi|đăng xuất/i.test(b.w.document.body.textContent),'thiếu thông báo lý do thoát');
    // khóa tài khoản (disabled) cũng thoát
    const S5=baseServer(); const c=dev(S5,'C'); await loginScreenUp(c); await c.A(`await amgSessionCreate("quan.ly")`); await until(()=>sessionDocs(S5).length===1); const d=dev(S5,'D',{storage:c.storage()}); await until(async()=>d.appShell(),8000);
    put(S5,'users','quan.ly',{username:'quan.ly',role:'manager',fullName:'Quản lý',pwHash:'h2',disabled:true}); await loginScreenUp(d);
  });
  await T('5. Đổi vai trò khi đang dùng: quyền cập nhật ngay, KHÔNG bắt đăng nhập lại',async()=>{
    const S6=baseServer(); const a=dev(S6,'A'); await loginScreenUp(a); await a.A(`await amgSessionCreate("quan.ly")`); await until(()=>sessionDocs(S6).length===1);
    const b=dev(S6,'B',{storage:a.storage()}); await until(async()=>b.appShell(),8000);
    put(S6,'users','quan.ly',{username:'quan.ly',role:'employee',fullName:'Quản lý',team:'T1',pwHash:'h2'}); await until(()=>b.R('window.__AMG_USER.role')==='employee',4000,'vai trò không cập nhật'); ok(b.appShell()&&!b.loginShell());
  });
  await T('5b. Qua MÀN HÌNH ĐĂNG NHẬP thật: mật khẩu sai không tạo phiên; đúng → vào app + tạo phiên; mở lại không hỏi mật khẩu; mật khẩu không nằm ở bất kỳ nơi lưu trữ nào',async()=>{
    const crypto=require('crypto'); const h=crypto.createHash('sha256').update('amg:quan.ly:Matkhau!2026').digest('hex');
    const s=baseServer(); put(s,'users','quan.ly',{username:'quan.ly',role:'manager',fullName:'Quản lý',pwHash:h});
    const a=dev(s,'A'); await loginScreenUp(a);
    const fill=async(u,p)=>{ const ins=[...a.w.document.querySelectorAll('input')]; const set=(el,v)=>{ Object.getOwnPropertyDescriptor(a.w.HTMLInputElement.prototype,'value').set.call(el,v); el.dispatchEvent(new a.w.Event('input',{bubbles:true})); }; set(ins[0],u); set(ins[1],p); await sleep(60); [...a.w.document.querySelectorAll('button')].find(b=>/Đăng nhập$/.test(b.textContent.trim())&&!/nhanh/i.test(b.textContent)).click(); await sleep(500); };
    await fill('quan.ly','sai-mat-khau'); ok(a.loginShell()&&!a.w.localStorage.getItem('amg_mes_session_v1'),'mật khẩu sai vẫn tạo phiên');
    await fill('quan.ly','Matkhau!2026'); await until(async()=>a.appShell(),4000,'đăng nhập đúng nhưng không vào được'); ok(a.w.localStorage.getItem('amg_mes_session_v1'),'không lưu phiên');
    await until(()=>sessionDocs(s).length===1,3000);
    const dump=JSON.stringify(a.storage())+JSON.stringify(s.root); ok(!dump.includes('Matkhau!2026'),'mật khẩu dạng văn bản bị lưu'); ok(!a.w.localStorage.getItem('amg_mes_session_v1').includes(h),'khóa phiên chứa băm mật khẩu'); // (băm nằm trong danh sách users của hệ thống từ trước — không do phiên)
    const b=dev(s,'B',{storage:a.storage()}); await until(async()=>b.appShell(),8000,'mở lại vẫn hỏi đăng nhập'); eq(b.R('window.__AMG_USER.username'),'quan.ly');
  });
  // ───────── Đồng bộ dự phòng ─────────
  await T('6. Luồng SSE im lặng (mất sự kiện): sau ~staleMs tự nối lại và nhận đủ dữ liệu; luôn đúng MỘT luồng/thiết bị; không reload',async()=>{
    const s=baseServer(); const a=dev(s,'A',{pre:FAST}),b=dev(s,'B',{pre:FAST}); a.asAdmin(); b.asAdmin(); await until(()=>b.R('window.__rtdbStatus.state')==='online'); b.R('window.__marker=42');
    s.mute=true; put(s,'orders','X1',{id:'X1',customer:'bị lỡ sự kiện'}); s.mute=false; // B không nhận sự kiện
    await until(async()=>(await b.get('orders','X1'))?.customer==='bị lỡ sự kiện',4000,'B không bắt kịp sau khi mất sự kiện');
    await sleep(900); eq(s.streams.size,2,'có luồng SSE trùng lặp: '+s.streams.size); eq(b.R('window.__marker'),42,'cửa sổ bị làm mới');
  });
  await T('7. Đối chiếu 60s (shallow): bản ghi thêm/xóa bị lỡ được bù, KHÔNG nối lại luồng, không tải cả cơ sở dữ liệu',async()=>{
    const s=baseServer(); put(s,'orders','O-OLD',{id:'O-OLD',customer:'sẽ bị xóa'});
    const cfg='window.AMG_SYNC_CFG={healthMs:60000,reconcileMs:200,staleMs:600000};'; const b=dev(s,'B',{pre:cfg}); b.asAdmin(); await until(async()=>!!(await b.get('orders','O-OLD')),3000);
    const opened=s.esOpened; s.mute=true; put(s,'orders','O-NEW',{id:'O-NEW',customer:'mới'}); s.patch({'orders/O-OLD':null}); s.mute=false;
    await until(async()=>(await b.get('orders','O-NEW'))&&!(await b.get('orders','O-OLD')),4000,'đối chiếu không bù được'); eq(s.esOpened,opened,'đối chiếu lại nối luồng mới');
    await until(()=>b.R('window.__rtdbStatus.lastReconcile')>0,3000,'thiếu mốc đối chiếu'); // mốc chỉ được ghi sau khi duyệt xong mọi bộ sưu tập → phải chờ, không đọc tức thì
  });
  await T('8. Quay lại từ nền / focus / sự kiện online bị lỡ: hàng đợi gửi NGAY (không chờ chu kỳ thử lại)',async()=>{
    const s=baseServer(); const b=dev(s,'B',{pre:'window.AMG_SYNC_CFG={healthMs:600000,reconcileMs:600000,staleMs:600000};'}); b.asAdmin(); await until(()=>b.R('window.__rtdbStatus.state')==='online');
    b.offline(); await b.A(`await db.collection("orders").doc("Q1").set({id:"Q1",customer:"chờ gửi"})`); await sleep(100); ok(!srvDoc(s,'orders','Q1'));
    b.w.__net.online=true; // mạng về nhưng sự kiện 'online' bị lỡ
    b.w.dispatchEvent(new b.w.Event('focus')); await until(()=>!!srvDoc(s,'orders','Q1'),1500,'focus không kích hoạt đồng bộ');
  });
  await T('9. Chu kỳ 30s/60s KHÔNG xóa phiên, hàng đợi, bộ nhớ đệm, nháp biểu mẫu; không reload/đăng xuất',async()=>{
    const s=baseServer(); const a=dev(s,'A',{pre:FAST}); await loginScreenUp(a); await a.A(`await amgSessionCreate("quan.ly")`); await until(()=>sessionDocs(s).length===1);
    const b=dev(s,'B',{storage:a.storage(),pre:FAST}); await until(async()=>b.appShell(),8000); b.R('window.__marker=7'); b.w.localStorage.setItem('amg_form_draft_test','đang nhập dở');
    b.offline(); await b.A(`await db.collection("orders").doc("DR1").set({id:"DR1",customer:"chờ"})`); const q0=b.w.localStorage.getItem('amg_mes_rtdb_queue_v1'); ok(q0&&q0.includes('DR1'));
    await sleep(1500); // nhiều chu kỳ health/reconcile khi offline
    ok(b.w.localStorage.getItem('amg_mes_session_v1'),'mất phiên'); ok(b.w.localStorage.getItem('amg_mes_rtdb_queue_v1').includes('DR1'),'mất hàng đợi'); ok(b.w.localStorage.getItem('amg_mes_rtdb_cache_v1'),'mất bộ nhớ đệm'); eq(b.w.localStorage.getItem('amg_form_draft_test'),'đang nhập dở'); ok(b.appShell()&&!b.loginShell()); eq(b.R('window.__marker'),7);
    b.online(); await until(()=>!!srvDoc(s,'orders','DR1'),4000,'hàng đợi không tự gửi'); ok(b.appShell()&&b.w.localStorage.getItem('amg_mes_session_v1'));
  });
  // ───────── Biểu mẫu ─────────
  await T('10. B đang nhập biểu mẫu, A đổi đơn: nội dung đang nhập của B KHÔNG đổi; B được báo có thay đổi; xóa từ nơi khác cũng báo',async()=>{
    const s=baseServer(); put(s,'orders','F1',{id:'F1',customer:'KH',quantity:10,version:1}); const b=dev(s,'B'); b.asAdmin(); await until(async()=>!!(await b.get('orders','F1')),3000);
    b.R(`(()=>{ window.__notice=null; const C=()=>{ const [v,setV]=React.useState("B đang gõ dở"); const n=useRemoteDocNotice("orders","F1",true); window.__notice=n; return React.createElement("input",{id:"frm",value:v,onChange:e=>setV(e.target.value)}); };
      const r=document.createElement("div"); r.id="tst"; document.body.appendChild(r); ReactDOM.createRoot(r).render(React.createElement(C)); })()`);
    await sleep(300); const inp=()=>b.w.document.querySelector('#frm'); eq(inp().value,'B đang gõ dở'); eq(b.R('window.__notice'),null);
    const a=dev(s,'A'); a.asAdmin(); await until(async()=>!!(await a.get('orders','F1')),3000); await a.A(`await db.collection("orders").doc("F1").set({quantity:99,updatedBy:"A"},{merge:true})`);
    await until(()=>b.R('!!window.__notice'),3000,'B không được báo'); eq(inp().value,'B đang gõ dở','nội dung đang nhập bị ghi đè'); eq(b.R('window.__notice.deleted'),false);
    await a.A(`await db.collection("orders").doc("F1").delete({reason:"x"}); await db.confirmDeleted("orders",["F1"])`); await until(()=>b.R('window.__notice.deleted')===true,3000,'không báo xóa'); eq(inp().value,'B đang gõ dở');
  });
  // ───────── Quy tắc cấm (kiểm tra mã nguồn) ─────────
  await T('11. Mã nguồn: không có reload/xóa hàng loạt LocalStorage/IndexedDB/cache dữ liệu ngoài các chỗ được phép; SW chỉ xóa cache MÃ cũ; nạp lại chỉ khi an toàn',async()=>{
    const root=process.env.APP_DIR; const bad=[]; const walk=d=>fs.readdirSync(d,{withFileTypes:true}).forEach(e=>{ const p=path.join(d,e.name); if(e.isDirectory()){ if(!/^(docs|node_modules|assets|android|\.git|build|icons)$/.test(e.name)) walk(p); } else if(/\.(js|html)$/.test(e.name)){ const s=fs.readFileSync(p,'utf8'); (s.match(/localStorage\.clear|sessionStorage\.clear|indexedDB\.deleteDatabase|caches\.delete\(/g)||[]).forEach(m=>bad.push(path.relative(root,p)+': '+m)); } }); walk(root);
    // v78: core/forceupdate.js được phép xóa cache — nhưng CHỈ cache MÃ (tên bắt đầu "mes-"), không bao giờ cache/dữ liệu khác
    eq(bad.slice().sort(),['core/forceupdate.js: caches.delete(','sw.js: caches.delete('],'có chỗ xóa hàng loạt: '+bad.join(', '));
    const fuSrc=fs.readFileSync(path.join(root,'core','forceupdate.js'),'utf8'); ok(/ks\.filter\(function \(k\) \{ return \/\^mes-\/\.test\(k\); \}\)\.map\(function \(k\) \{ return caches\.delete\(k\); \}\)/.test(fuSrc),'forceupdate.js phải chỉ xóa cache mes-*'); ok(!/localStorage\.(clear|removeItem\(\s*['"]amg_mes)/.test(fuSrc),'forceupdate.js không được xóa dữ liệu nghiệp vụ');
    const sw=fs.readFileSync(path.join(root,'sw.js'),'utf8'); ok(/ks\.filter\(k => k !== V\)/.test(sw),'SW phải chỉ xóa cache phiên bản cũ'); ok(!/skipWaiting\(\)/.test(sw.replace(/SKIP_WAITING[\s\S]*?\n/,'')),'SW tự skipWaiting');
    const html=fs.readFileSync(path.join(root,'index.html'),'utf8'); ok(/isSafe\(\)\.safe/.test(html),'controllerchange phải kiểm tra an toàn trước khi nạp lại');
  });
  console.log(out.join('\n')); console.log('\n'+pass+' pass, '+fail+' fail'); process.exit(fail?1:0);
})();
