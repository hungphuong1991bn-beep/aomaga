/* v60 — Kiểm thử CHỐNG ĐƠN ĐÃ XÓA TỰ SỐNG LẠI (tombstone, gieo dữ liệu, hàng đợi cũ, đa thiết bị, khôi phục có kiểm soát).
   Nhiều cửa sổ jsdom cùng nối vào một máy chủ RTDB giả lập (fakertdb.js).
   Chạy: NM=<node_modules> APP_DIR=../.. node accept60_tombstone.js */
const {load}=require('./harness'); const rt=require('./fakertdb');
process.on('unhandledRejection',()=>{}); // (bản gốc để lọt lỗi từ chối ghi khi gieo dữ liệu bởi người không phải Admin; không để làm sập bộ test)
let pass=0,fail=0;const out=[];
async function T(n,f){try{await f();pass++;out.push('PASS '+n);}catch(e){fail++;out.push('FAIL '+n+' :: '+(e&&e.message||e));}}
const eq=(a,b,m)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' expected '+JSON.stringify(b)+' got '+JSON.stringify(a));};
const ok=(c,m)=>{if(!c)throw new Error(m||'assert');};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn,ms=3000,msg='timeout'){const t0=Date.now();for(;;){try{if(await fn())return;}catch(e){}if(Date.now()-t0>ms)throw new Error(msg);await sleep(20);}}
const dev=(server,name,seedStorage)=>{ const t=load({server,storage:seedStorage}); const R=c=>t.run(c); const A=async c=>await t.run('(async()=>{'+c+'})()');
  const J=async c=>JSON.parse(await A('return JSON.stringify(await (async()=>{'+c+'})())'));
  const get=async(col,id)=>J(`const s=await db.collection("${col}").doc("${id}").get();return (typeof s.exists==="function"?s.exists():s.exists)?s.data():null`);
  const list=async(col)=>J(`const s=await db.collection("${col}").get();return s.docs.map(d=>Object.assign({id:d.id},d.data()))`);
  const as=(role,n)=>R(`window.__AMG_USER={username:"${role}",role:"${role}",fullName:"${n||role}"}`);
  const offline=()=>{ t.w.__net.online=false; t.w.dispatchEvent(new t.w.Event('offline')); };
  const online=()=>{ t.w.__net.online=true; t.w.dispatchEvent(new t.w.Event('online')); R('window.__rtdbResync&&window.__rtdbResync()'); };
  const storage=()=>{ const o={}; for(let i=0;i<t.w.localStorage.length;i++){ const k=t.w.localStorage.key(i); o[k]=t.w.localStorage.getItem(k); } return o; };
  return {name,t,w:t.w,R,A,J,get,list,as,offline,online,storage}; };
const srvDoc=(s,col,id)=>{ const v=s.getPath('/'+col+'/'+id); return v&&v.d?JSON.parse(v.d):null; };
const srvTomb=(s,col,id)=>srvDoc(s,'tombstones',col+':'+id);
const connected=d=>until(async()=>d.R('window.__rtdbStatus.state')==='online',3000,d.name+' chưa kết nối');
const ORDER=(id)=>({id,customer:'KH '+id,spec:'0.254BC',quantity:100,version:1});
const putOrder=(s,id)=>s.patch({['orders/'+id]:{d:JSON.stringify(ORDER(id)),t:Date.now()}});
const failedList=(d)=>d.R('JSON.stringify(window.__rtdbFailed?window.__rtdbFailed():[])');
(async()=>{
  // ───────── 1. Xóa một đơn, F5 ─────────
  await T('1. Xóa một đơn rồi F5 (mở lại cùng bộ nhớ máy): đơn không xuất hiện lại; máy chủ có tombstone đủ thông tin',async()=>{
    const s=rt.makeServer(); putOrder(s,'ORD-1'); putOrder(s,'ORD-2');
    const a=dev(s,'A'); a.as('admin','Quản trị'); await connected(a);
    await until(async()=>!!(await a.get('orders','ORD-1')),2000,'A chưa thấy đơn');
    await a.A(`await db.collection("orders").doc("ORD-1").delete({reason:"Nhập nhầm"}); await db.confirmDeleted("orders",["ORD-1"])`);
    ok(!srvDoc(s,'orders','ORD-1'),'đơn còn trên máy chủ');
    const ts=srvTomb(s,'orders','ORD-1'); ok(ts,'không có tombstone trên máy chủ');
    eq(ts.id,'ORD-1'); eq(ts.col,'orders'); eq(ts.deletedBy,'admin'); eq(ts.reason,'Nhập nhầm'); ok(ts.deletedAt,'thiếu thời gian xóa'); eq(ts.docVersion,1,'thiếu phiên bản lúc xóa'); eq(ts.status,'deleted'); ok(ts.snapshot&&ts.snapshot.customer==='KH ORD-1','thiếu ảnh chụp để khôi phục');
    const a2=dev(s,'A-F5',a.storage()); a2.as('admin','Quản trị'); await connected(a2); await sleep(150);
    eq(await a2.get('orders','ORD-1'),null,'đơn sống lại sau F5'); ok(await a2.get('orders','ORD-2'),'đơn hợp lệ ORD-2 bị mất');
  });
  // ───────── 2. Xóa toàn bộ đơn, F5: không gieo dữ liệu mẫu; trạng thái khởi tạo bền vững ─────────
  await T('2. Xóa toàn bộ đơn + danh mục rồi mở lại (cả thiết bị mới): KHÔNG tự gieo lại dữ liệu mẫu; cờ khởi tạo nằm trên máy chủ',async()=>{
    const s=rt.makeServer(); const a=dev(s,'A'); a.as('admin','Quản trị'); await connected(a);
    await until(()=>srvDoc(s,'meta','system')?.initialized===true,5000,'máy chủ chưa lưu cờ khởi tạo hệ thống');
    putOrder(s,'ORD-1'); await until(async()=>!!(await a.get('orders','ORD-1')),2000);
    await a.A(`await db.collection("orders").doc("ORD-1").delete({reason:"dọn"}); await db.confirmDeleted("orders",["ORD-1"])`);
    // xóa sạch danh mục máy (danh sách trống ≠ chưa khởi tạo)
    const ms=await a.list('machines'); ok(ms.length>0,'lần khởi tạo đầu phải tạo máy');
    await a.A(`const b=db.batch(); ${JSON.stringify(ms.map(m=>m.id))}.forEach(id=>b.delete(db.collection("machines").doc(id))); await b.commit();`);
    await until(()=>Object.keys(s.getPath('/machines')||{}).length===0,3000,'máy chủ chưa xóa danh mục máy');
    const n=dev(s,'THIET-BI-MOI'); n.as('admin','Quản trị'); await connected(n); await sleep(400);
    eq((await n.list('orders')).length,0,'đơn mẫu/đã xóa xuất hiện trên thiết bị mới');
    eq((await n.list('machines')).length,0,'danh mục máy bị gieo lại dù hệ thống đã khởi tạo');
    eq(Object.keys(s.getPath('/machines')||{}).length,0,'máy chủ bị ghi lại danh mục máy');
  });
  // ───────── 3. Xóa trên máy A, mở máy B ─────────
  await T('3. Xóa đơn trên máy A đang mở: máy B đang mở mất đơn ngay; máy B mở mới cũng không thấy',async()=>{
    const s=rt.makeServer(); putOrder(s,'ORD-1');
    const a=dev(s,'A'),b=dev(s,'B'); a.as('admin','A'); b.as('admin','B'); await connected(a); await connected(b);
    await until(async()=>!!(await a.get('orders','ORD-1'))&&!!(await b.get('orders','ORD-1')),2000);
    await a.A(`await db.collection("orders").doc("ORD-1").delete({reason:"x"}); await db.confirmDeleted("orders",["ORD-1"])`);
    await until(async()=>(await b.get('orders','ORD-1'))===null,2000,'B vẫn thấy đơn đã xóa');
    const b2=dev(s,'B-mới'); b2.as('admin','B'); await connected(b2); await sleep(150); eq(await b2.get('orders','ORD-1'),null);
  });
  // ───────── 4. Máy B offline rồi online ─────────
  await T('4. A xóa khi B offline (B còn đơn trong bộ nhớ + sửa dở): B online → đơn không sống lại; thao tác của B được GIỮ để đối chiếu, không bị xóa mù',async()=>{
    const s=rt.makeServer(); putOrder(s,'ORD-1');
    const a=dev(s,'A'),b=dev(s,'B'); a.as('admin','A'); b.as('quanly','B'); await connected(a); await connected(b);
    await until(async()=>!!(await b.get('orders','ORD-1')),2000);
    b.offline();
    await b.A(`await db.collection("orders").doc("ORD-1").set(${JSON.stringify(Object.assign(ORDER('ORD-1'),{quantity:999}))})`); // bản ghi đầy đủ cũ (kiểu nhập/khôi phục/phiên bản cũ)
    await b.A(`await db.collection("orders").doc("ORD-1").set({note:"sửa offline"},{merge:true})`);
    await a.A(`await db.collection("orders").doc("ORD-1").delete({reason:"x"}); await db.confirmDeleted("orders",["ORD-1"])`);
    b.online();
    await until(async()=>b.R('window.__rtdbStatus.pending')===0,6000,'hàng đợi của B không được xử lý');
    await sleep(200);
    ok(!srvDoc(s,'orders','ORD-1'),'hàng đợi cũ của B làm sống lại đơn đã xóa: '+JSON.stringify(srvDoc(s,'orders','ORD-1')));
    eq(await b.get('orders','ORD-1'),null,'B vẫn hiển thị đơn đã xóa');
    ok(srvTomb(s,'orders','ORD-1'),'tombstone mất');
    const fl=failedList(b); ok(/tombstone|đã bị xóa/i.test(fl),'thao tác bị chặn phải được giữ lại kèm lý do: '+fl);
  });
  // ───────── 5. Cài đặt mới ─────────
  await T('5. Thiết bị mới (không có bộ nhớ đệm): chỉ lấy dữ liệu chuẩn từ máy chủ, không thấy đơn đã xóa, không gieo dữ liệu mẫu',async()=>{
    const s=rt.makeServer(); putOrder(s,'ORD-1'); putOrder(s,'ORD-2');
    const a=dev(s,'A'); a.as('admin','A'); await connected(a); await until(async()=>!!(await a.get('orders','ORD-1')),2000);
    await a.A(`await db.collection("orders").doc("ORD-1").delete({reason:"x"}); await db.confirmDeleted("orders",["ORD-1"])`);
    const n=dev(s,'MOI'); n.as('admin','A'); await connected(n); await sleep(200);
    eq((await n.list('orders')).map(o=>o.id),['ORD-2']);
  });
  // ───────── 6. Hàng đợi ghi cũ (đã nằm sẵn trong localStorage) ─────────
  await T('6. Hàng đợi ghi cũ nằm sẵn trong bộ nhớ thiết bị (bản ghi đầy đủ + sửa theo trường): mở app, có mạng → không khôi phục đơn',async()=>{
    const s=rt.makeServer(); putOrder(s,'ORD-1'); putOrder(s,'ORD-2');
    const a=dev(s,'A'); a.as('admin','A'); await connected(a); await until(async()=>!!(await a.get('orders','ORD-1')),2000);
    await a.A(`await db.collection("orders").doc("ORD-1").delete({reason:"x"}); await db.confirmDeleted("orders",["ORD-1"])`);
    const stale=[
      {id:'q_old1',ts:1,user:'cu',dev:'dev_old',kind:'patch',w:{'orders/ORD-1':{d:JSON.stringify(ORDER('ORD-1')),t:1},'orders/ORD-2':{d:JSON.stringify(Object.assign(ORDER('ORD-2'),{customer:'KH sửa hợp lệ'})),t:2}}},
      {id:'q_old2',ts:2,user:'cu',dev:'dev_old',kind:'merge',ops:[{col:'orders',id:'ORD-1',fields:{note:'x'},base:{},existed:false}]}
    ];
    const d=dev(s,'CU',{amg_mes_rtdb_queue_v1:JSON.stringify(stale)}); d.as('admin','cu'); await connected(d);
    await until(async()=>d.R('window.__rtdbStatus.pending')===0,6000,'hàng đợi chưa xử lý xong');
    ok(!srvDoc(s,'orders','ORD-1'),'hàng đợi cũ làm sống lại ORD-1');
    eq(srvDoc(s,'orders','ORD-2')?.customer,'KH sửa hợp lệ','thao tác hợp lệ cùng mục hàng đợi phải vẫn được gửi (không xóa mù cả hàng đợi)');
  });
  // ───────── 7. Hai thiết bị cùng sửa và xóa ─────────
  await T('7. A xóa, B (chưa kịp thấy) sửa số lượng gần như cùng lúc: bản xóa đã xác nhận được bảo vệ; sửa của B không làm sống lại',async()=>{
    const s=rt.makeServer(); putOrder(s,'ORD-1');
    const a=dev(s,'A'),b=dev(s,'B'); a.as('admin','A'); b.as('quanly','B'); await connected(a); await connected(b);
    await until(async()=>!!(await a.get('orders','ORD-1'))&&!!(await b.get('orders','ORD-1')),2000);
    b.offline();
    await b.A(`await db.collection("orders").doc("ORD-1").update({quantity:555})`);
    await a.A(`await db.collection("orders").doc("ORD-1").delete({reason:"trùng"}); await db.confirmDeleted("orders",["ORD-1"])`);
    b.online(); await until(async()=>b.R('window.__rtdbStatus.pending')===0,6000); await sleep(150);
    ok(!srvDoc(s,'orders','ORD-1'),'bản sửa của B làm sống lại đơn');
    // và casDoc (amgSafeUpdate) cũng không tạo lại
    let err=''; try{ await b.A(`await db.casDoc("orders","ORD-1",cur=>({id:"ORD-1",quantity:1}))`);}catch(e){err=String(e&&e.message||e);} ok(!srvDoc(s,'orders','ORD-1'),'casDoc tạo lại đơn đã xóa');
  });
  // ───────── 8. Khôi phục có kiểm soát (Admin) ─────────
  await T('8. Khôi phục đơn: chỉ Admin, bắt buộc xác nhận + lý do; có nhật ký; sau đó không bị xóa nhầm/không sống lại ở nơi khác',async()=>{
    const s=rt.makeServer(); putOrder(s,'ORD-1');
    const a=dev(s,'A'),b=dev(s,'B'); a.as('admin','Quản trị'); b.as('quanly','Quản đốc'); await connected(a); await connected(b);
    await until(async()=>!!(await a.get('orders','ORD-1')),2000);
    await a.A(`await db.collection("orders").doc("ORD-1").delete({reason:"nhầm"}); await db.confirmDeleted("orders",["ORD-1"])`);
    const tryRestore=async(d,opts)=>{ try{ await d.A(`return await db.restoreDeleted("orders","ORD-1",${JSON.stringify(opts)})`); return ''; }catch(e){ return String(e&&e.message||e)||'lỗi'; } };
    ok(await tryRestore(b,{reason:'thử',confirmed:true}),'không phải Admin mà vẫn khôi phục được');
    ok(await tryRestore(a,{reason:'thử'}),'thiếu xác nhận mà vẫn khôi phục');
    ok(await tryRestore(a,{confirmed:true}),'thiếu lý do mà vẫn khôi phục');
    ok(!srvDoc(s,'orders','ORD-1'),'đã khôi phục dù bị từ chối');
    eq(await tryRestore(a,{reason:'xóa nhầm, khách xác nhận lại',confirmed:true}),'','khôi phục hợp lệ bị lỗi');
    const d=srvDoc(s,'orders','ORD-1'); ok(d&&d.customer==='KH ORD-1','đơn chưa trở lại đúng dữ liệu');
    ok(!srvTomb(s,'orders','ORD-1'),'tombstone vẫn còn sau khi khôi phục');
    const log=Object.values(s.getPath('/tombstoneLog')||{}).map(v=>JSON.parse(v.d));
    ok(log.some(e=>e.event==='delete'&&e.docId==='ORD-1'),'thiếu lịch sử xóa'); const rs=log.find(e=>e.event==='restore_done'); ok(rs&&rs.by==='admin'&&rs.reason.includes('xóa nhầm'),'thiếu lịch sử khôi phục: '+JSON.stringify(log.map(e=>e.event)));
    const audits=Object.values(s.getPath('/auditLog')||{}).map(v=>JSON.parse(v.d)); ok(audits.some(e=>e.type==='order_restore'),'thiếu nhật ký Audit order_restore');
    await until(async()=>!!(await b.get('orders','ORD-1')),2000,'B không thấy đơn đã khôi phục');
  });
  // ───────── 9. Không báo "đã xóa" khi máy chủ chưa xác nhận ─────────
  await T('9. Mất mạng: confirmDeleted báo CHƯA xác nhận (không báo thành công); có mạng lại → xác nhận được; thao tác xóa không bị mất',async()=>{
    const s=rt.makeServer(); putOrder(s,'ORD-1');
    const a=dev(s,'A'); a.as('admin','A'); await connected(a); await until(async()=>!!(await a.get('orders','ORD-1')),2000);
    a.offline();
    await a.A(`await db.collection("orders").doc("ORD-1").delete({reason:"x"})`);
    let err=''; try{ await a.A(`await db.confirmDeleted("orders",["ORD-1"],{timeoutMs:400})`);}catch(e){err=String(e&&e.message||e);}
    ok(err,'báo thành công khi máy chủ chưa xác nhận'); ok(srvDoc(s,'orders','ORD-1'),'đơn lẽ ra còn trên máy chủ khi offline');
    a.online(); await until(async()=>!srvDoc(s,'orders','ORD-1'),5000,'thao tác xóa trong hàng đợi không được gửi');
    ok(srvTomb(s,'orders','ORD-1'),'thiếu tombstone');
    await a.A(`await db.confirmDeleted("orders",["ORD-1"],{timeoutMs:3000})`);
  });
  // ───────── 10. Phiên bản cũ của ứng dụng / đường ghi khác ─────────
  await T('10. Lệnh máy/sản lượng mồ côi của đơn đã xóa không được ghi lại; Sao lưu có kèm tombstone và bộ lọc khôi phục bỏ đơn đã xóa',async()=>{
    const s=rt.makeServer(); putOrder(s,'ORD-1');
    const a=dev(s,'A'),b=dev(s,'B'); a.as('admin','A'); b.as('quanly','B'); await connected(a); await connected(b);
    await until(async()=>!!(await a.get('orders','ORD-1')),2000);
    await a.A(`await db.collection("orders").doc("ORD-1").delete({reason:"x"}); await db.confirmDeleted("orders",["ORD-1"])`);
    // (a) B đã biết dấu xóa: ghi vào đơn đã xóa bị TỪ CHỐI ngay (không vào hàng đợi)
    await until(()=>b.R('!!(window.__rtdbStatus)')&&true,100); await sleep(150);
    let rej=''; try{ await b.A(`await db.collection("productionRuns").doc("RUN-X").set({id:"RUN-X",orderId:"ORD-1"})`);}catch(e){rej=String(e&&e.code||e.message);} eq(rej,'tombstoned','ghi vào đơn đã xóa phải bị từ chối ngay');
    // (b) B chưa biết dấu xóa (offline lúc A xóa): lệnh ghi cũ chỉ bị chặn lúc GỬI; lệnh của đơn hợp lệ vẫn đi
    const s2=rt.makeServer(); putOrder(s2,'ORD-1'); putOrder(s2,'ORD-2'); const a2=dev(s2,'A2'),b2=dev(s2,'B2'); a2.as('admin','A'); b2.as('quanly','B'); await connected(a2); await connected(b2);
    await until(async()=>!!(await b2.get('orders','ORD-1')),2000); b2.offline();
    await a2.A(`await db.collection("orders").doc("ORD-1").delete({reason:"x"}); await db.confirmDeleted("orders",["ORD-1"])`);
    await b2.A(`await db.collection("productionRuns").doc("RUN-1").set({id:"RUN-1",orderId:"ORD-1",machineId:"M1"})`);
    await b2.A(`await db.collection("productionRuns").doc("RUN-2").set({id:"RUN-2",orderId:"ORD-2",machineId:"M2"})`);
    b2.online(); await until(async()=>!!srvDoc(s2,'productionRuns','RUN-2'),5000,'lệnh hợp lệ phải được ghi');
    await sleep(150); ok(!srvDoc(s2,'productionRuns','RUN-1'),'lệnh mồ côi của đơn đã xóa bị ghi lại');
    ok(a.R('AMG_BACKUP_COLLECTIONS.includes("tombstones")&&AMG_BACKUP_COLLECTIONS.includes("tombstoneLog")'),'bản sao lưu thiếu tombstone');
    const r=JSON.parse(a.R('JSON.stringify(amgFilterBackupByTombstones({data:{orders:[{id:"ORD-1"},{id:"ORD-9"}],productionRuns:[{id:"R",orderId:"ORD-1"}],tombstones:[{id:"ORD-1",col:"orders",status:"deleted"}]}}))'));
    eq(r.data.orders.map(o=>o.id),['ORD-9']); eq(r.data.productionRuns.length,0); eq(r.skipped.length,2);
  });
  // ───────── 11. Máy chủ đang chạy từ bản cũ (chưa có cờ khởi tạo) ─────────
  await T('11. Máy chủ đang vận hành từ bản cũ (có dữ liệu, chưa có cờ): chỉ GHI CỜ, không gieo thêm gì; Admin xóa sạch đơn rồi mở thiết bị mới → vẫn không gieo',async()=>{
    const s=rt.makeServer(); putOrder(s,'ORD-1'); s.patch({'machines/M1':{d:JSON.stringify({id:'M1'}),t:1},'users/admin':{d:JSON.stringify({username:'admin',role:'admin'}),t:1}});
    const a=dev(s,'A'); a.as('admin','A'); await connected(a);
    await until(()=>srvDoc(s,'meta','system')?.initialized===true,5000,'không ghi cờ cho máy chủ cũ'); eq(srvDoc(s,'meta','system').seeded,false);
    eq(Object.keys(s.root.machines).length,1,'đã gieo thêm máy vào máy chủ đang chạy'); eq(Object.keys(s.root.users).length,1,'đã gieo thêm tài khoản');
    await a.A(`await db.collection("orders").doc("ORD-1").delete({reason:"x"}); await db.confirmDeleted("orders",["ORD-1"])`);
    const n=dev(s,'MOI'); n.as('admin','A'); await connected(n); await sleep(500);
    eq(Object.keys(s.root.orders||{}).length,0,'đơn bị gieo lại'); eq((await n.list('orders')).length,0);
  });
  // ───────── 12. Máy chủ từ chối lệnh xóa ─────────
  await T('12. Máy chủ từ chối lệnh xóa (400/Rules): KHÔNG báo xóa thành công; lệnh bị từ chối được giữ trong danh sách lỗi',async()=>{
    const s=rt.makeServer(); putOrder(s,'ORD-1');
    const a=dev(s,'A'); a.as('admin','A'); await connected(a); await until(async()=>!!(await a.get('orders','ORD-1')),2000);
    const of=a.w.fetch; a.w.fetch=(u,i)=>{ if(i&&i.method==='PATCH') return Promise.resolve({ok:false,status:400,json:async()=>({}),headers:{get:()=>null}}); return of(u,i); };
    await a.A(`await db.collection("orders").doc("ORD-1").delete({reason:"x"})`);
    let err=''; try{ await a.A(`await db.confirmDeleted("orders",["ORD-1"],{timeoutMs:2000})`);}catch(e){err=String(e&&e.code||e.message);}
    ok(err==='not-deleted'||err==='no-tombstone'||err==='unconfirmed','phải báo CHƯA xác nhận, nhận: '+err);
    ok(srvDoc(s,'orders','ORD-1'),'đơn lẽ ra còn trên máy chủ'); ok(JSON.parse(failedList(a)).length>=1,'lệnh bị từ chối phải được giữ lại');
  });
  // ───────── 13. Bản ghi lọt lên máy chủ sau khi đã có dấu xóa ─────────
  await T('13. Bản ghi đơn đã xóa bị ai đó ghi thẳng lên máy chủ (ghi đồng thời/công cụ ngoài): mọi thiết bị KHÔNG hiển thị, và tự dọn kèm lưu bản chụp vào nhật ký',async()=>{
    const s=rt.makeServer(); putOrder(s,'ORD-1');
    const a=dev(s,'A'),b=dev(s,'B'); a.as('admin','A'); b.as('quanly','B'); await connected(a); await connected(b);
    await until(async()=>!!(await b.get('orders','ORD-1')),2000);
    await a.A(`await db.collection("orders").doc("ORD-1").delete({reason:"x"}); await db.confirmDeleted("orders",["ORD-1"])`);
    putOrder(s,'ORD-1'); // sống lại trái phép trên máy chủ
    await sleep(200); eq(await b.get('orders','ORD-1'),null,'B hiển thị đơn sống lại trái phép'); eq(await a.get('orders','ORD-1'),null);
    await until(()=>!srvDoc(s,'orders','ORD-1'),4000,'bản ghi sống lại trái phép không được dọn');
    ok(Object.values(s.getPath('/tombstoneLog')||{}).some(v=>JSON.parse(v.d).event==='reap'),'thiếu nhật ký dọn');
    const n=dev(s,'MOI'); n.as('admin','A'); await connected(n); await sleep(150); eq(await n.get('orders','ORD-1'),null);
  });
  console.log(out.join('\n')); console.log('\n'+pass+' pass, '+fail+' fail'); process.exit(fail?1:0);
})();
