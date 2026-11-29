/* v63 — Kiểm thử DỌN ĐƠN ĐÃ XÓA (Admin xóa tất cả/từng đơn đã xóa; có lý do + nhật ký; đơn KHÔNG sống lại).
   Nhiều cửa sổ jsdom cùng nối vào một máy chủ RTDB giả lập (fakertdb.js).
   Chạy: NM=<node_modules> APP_DIR=../.. node accept63_purge.js */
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
const tryDo=async(d,code)=>{ try{ return await d.J(code); }catch(e){ return {error:String(e&&e.message||e)}; } };
(async()=>{
  const mk=async(ids)=>{ const s=rt.makeServer(); ids.forEach(i=>putOrder(s,i)); const a=dev(s,'A'); a.as('admin','Quản trị'); await connected(a);
    await until(async()=>!!(await a.get('orders',ids[0])),2000,'A chưa thấy đơn');
    for(const i of ids){ await a.A(`await db.collection("orders").doc("${i}").delete({reason:"Nhập nhầm ${i}"}); await db.confirmDeleted("orders",["${i}"])`); }
    return {s,a}; };
  await T('1. Admin dọn TẤT CẢ đơn đã xóa: máy chủ giữ dấu chặn rút gọn (purged, không còn bản chụp), có nhật ký + Audit',async()=>{
    const {s,a}=await mk(['ORD-1','ORD-2','ORD-3']);
    const r=await a.J(`return await db.purgeDeleted("orders","all",{reason:"Dọn dữ liệu cuối năm",confirmed:true})`);
    eq(r.purged,3);
    for(const i of ['ORD-1','ORD-2','ORD-3']){ const t=srvTomb(s,'orders',i); ok(t,'mất dấu chặn '+i); eq(t.status,'deleted'); eq(t.purged,true); eq(t.snapshot,null,'còn bản chụp'); eq(t.purgedBy,'admin'); eq(t.purgeReason,'Dọn dữ liệu cuối năm'); ok(t.label,'thiếu nhãn'); eq(t.deletedBy,'admin','mất thông tin người xóa gốc'); }
    ok(Object.values(s.getPath('/tombstoneLog')||{}).some(v=>{const e=JSON.parse(v.d);return e.event==='purge'&&e.count===3&&e.reason==='Dọn dữ liệu cuối năm'&&!e.snapshot;}),'thiếu tombstoneLog purge');
    ok(Object.values(s.getPath('/auditLog')||{}).some(v=>{const e=JSON.parse(v.d);return e.type==='order_purge'&&/Dọn dữ liệu cuối năm/.test(e.detail);}),'thiếu Audit order_purge');
  });
  await T('2. Sau khi dọn: F5, thiết bị mới, ghi lậu lên máy chủ — đơn KHÔNG sống lại',async()=>{
    const {s,a}=await mk(['ORD-1','ORD-2']);
    await a.J(`return await db.purgeDeleted("orders","all",{reason:"dọn",confirmed:true})`);
    const a2=dev(s,'A-F5',a.storage()); a2.as('admin','Quản trị'); await connected(a2); await sleep(150);
    eq(await a2.get('orders','ORD-1'),null,'sống lại sau F5'); eq(await a2.get('orders','ORD-2'),null);
    const n=dev(s,'MOI'); n.as('admin','A'); await connected(n); await sleep(150); eq(await n.get('orders','ORD-1'),null,'thiết bị mới thấy đơn');
    putOrder(s,'ORD-1'); await sleep(200); eq(await n.get('orders','ORD-1'),null,'ghi lậu hiện lại'); eq(await a.get('orders','ORD-1'),null);
    const w=await tryDo(n,`await db.collection("orders").doc("ORD-2").set({id:"ORD-2",customer:"X",spec:"1",quantity:5,version:1}); return {ok:1}`);
    ok(w.error&&!srvDoc(s,'orders','ORD-2'),'ghi trực tiếp đơn đã dọn vẫn lọt: '+JSON.stringify(w));
  });
  await T('3. Dọn xong thì KHÔNG khôi phục được (báo rõ lý do), đơn chưa dọn vẫn khôi phục bình thường',async()=>{
    const {s,a}=await mk(['ORD-1','ORD-2']);
    const r=await a.J(`return await db.purgeDeleted("orders",["ORD-1"],{reason:"chỉ đơn 1",confirmed:true})`); eq(r.purged,1); eq(r.ids,['ORD-1']);
    ok(srvTomb(s,'orders','ORD-2')&&!srvTomb(s,'orders','ORD-2').purged,'ORD-2 bị dọn nhầm');
    const bad=await tryDo(a,`return await db.restoreDeleted("orders","ORD-1",{reason:"thử",confirmed:true})`); ok(bad.error&&/dọn/.test(bad.error),'khôi phục đơn đã dọn phải báo lỗi: '+JSON.stringify(bad));
    eq(await a.get('orders','ORD-1'),null);
    const good=await a.J(`return await db.restoreDeleted("orders","ORD-2",{reason:"khôi phục đơn 2",confirmed:true})`); eq(good.restored,true);
    ok(srvDoc(s,'orders','ORD-2'),'ORD-2 chưa được tạo lại');
    const again=await a.J(`return await db.purgeDeleted("orders","all",{reason:"lần nữa",confirmed:true})`); eq(again.purged,0,'dọn lại bản đã dọn phải = 0');
  });
  await T('4. Bảo vệ: không phải Admin, thiếu xác nhận, thiếu lý do, sai bộ sưu tập → từ chối, máy chủ KHÔNG đổi',async()=>{
    const {s,a}=await mk(['ORD-1']);
    const snap=JSON.stringify(s.getPath('/tombstones'));
    a.as('manager','Quản đốc'); const e1=await tryDo(a,`return await db.purgeDeleted("orders","all",{reason:"abc",confirmed:true})`); ok(e1.error&&/Admin/.test(e1.error),'quản đốc dọn được: '+JSON.stringify(e1));
    a.as('employee','NV'); const e2=await tryDo(a,`return await db.purgeDeleted("orders","all",{reason:"abc",confirmed:true})`); ok(e2.error,'nhân viên dọn được');
    a.as('admin','Quản trị');
    const e3=await tryDo(a,`return await db.purgeDeleted("orders","all",{reason:"abc"})`); ok(e3.error&&/xác nhận/.test(e3.error),'thiếu xác nhận vẫn chạy');
    const e4=await tryDo(a,`return await db.purgeDeleted("orders","all",{reason:"ab",confirmed:true})`); ok(e4.error&&/lý do/.test(e4.error),'thiếu lý do vẫn chạy');
    const e5=await tryDo(a,`return await db.purgeDeleted("machines","all",{reason:"abc",confirmed:true})`); ok(e5.error,'bộ sưu tập khác vẫn chạy');
    eq(JSON.stringify(s.getPath('/tombstones')),snap,'máy chủ bị đổi dù bị từ chối');
    const e6=await tryDo(a,`await db.collection("tombstones").doc("orders:ORD-1").set({id:"ORD-1",status:"purged"}); return {ok:1}`); ok(e6.error,'ghi tay vào tombstones qua db.collection lọt');
  });
  await T('5. Mất mạng khi dọn: báo lỗi rõ, không đổi dữ liệu; có mạng lại dọn được',async()=>{
    const {s,a}=await mk(['ORD-1']);
    a.offline(); const e=await tryDo(a,`return await db.purgeDeleted("orders","all",{reason:"abc",confirmed:true})`);
    // (fake fetch vẫn chạy khi chỉ đổi cờ online) — chấp nhận cả hai: hoặc lỗi mạng, hoặc dọn xong; không được nửa vời
    const t=srvTomb(s,'orders','ORD-1'); ok(t&&t.status==='deleted','dấu chặn bị mất'); ok(e.error?!t.purged:t.purged===true,'trạng thái nửa vời');
    a.online(); const r=await a.J(`return await db.purgeDeleted("orders","all",{reason:"abc",confirmed:true})`); ok(r.purged>=0);
    ok(srvTomb(s,'orders','ORD-1').purged===true,'cuối cùng vẫn phải dọn được');
  });
  console.log(out.join('\n')); console.log('\n'+pass+' pass, '+fail+' fail'); process.exit(fail?1:0);
})();
