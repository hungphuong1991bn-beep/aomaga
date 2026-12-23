/* v63 — E2E giao diện Quản trị: các tab, Đơn đã xóa (khôi phục/dọn tất cả có lý do), bảng Đơn hàng kiểu chữ mới. */
const {boot}=require('./e2e_lib');
let pass=0,fail=0; const ok=(n,c,x)=>{ if(c){pass++;console.log('PASS '+n);} else {fail++;console.log('FAIL '+n+(x!==undefined?' :: '+x:''));} };
const server=require('../fakertdb').makeServer();
(async()=>{
  const E=boot({server}); const {w,doc,sleep,nativeSet,clickText,findBtn,click,txt}=E;
  await sleep(400);
  E.db.__seed('users','ad',{username:'ad',fullName:'Admin A',role:'admin',pwHash:E.sha('amg:ad:test')});
  const ins=[...doc.querySelectorAll('input')]; nativeSet(ins[0],'ad'); nativeSet(ins[1],'test'); await sleep(50); await clickText(/^Đăng nhập/); await sleep(900);
  for(const id of ['D-1','D-2']) server.patch({['orders/'+id]:{d:JSON.stringify({id,customer:'KH '+id,spec:'10x50',quantity:10,unit:'kg',orderDate:'2026-11-28',deliveryDate:'2026-12-02',createdAt:'2026-11-28T03:15:00Z',version:1}),t:Date.now()}});
  await sleep(500);
  await clickText(/^Đơn hàng/); await sleep(900);
  const row=doc.querySelector('.od-row[data-order="D-1"]');
  ok('O1. Dòng đơn dùng kiểu chữ mới (od-row, ô quy cách, chip hạn giao)', !!row && !!row.querySelector('.od-spec') && !!row.querySelector('.od-cust') && !!row.querySelector('.od-prio'));
  ok('O2. Đủ 8 cột tiêu đề (v95.1: gộp cột, quy trình thành dải ngang)', doc.querySelectorAll('.od-hdr>div').length===8 && !!row.querySelector('.od-steps'), doc.querySelectorAll('.od-hdr>div').length);
  await clickText(/^Quản trị hệ thống|^Quản trị/); await sleep(900);
  ok('A1. Trang quản trị có thẻ trạng thái + 5 tab', doc.querySelectorAll('.ad-stat').length===4 && doc.querySelectorAll('.ad-tab[data-tab]').length===5, doc.querySelectorAll('.ad-tab').length);
  for(const k of ['data','update','audit','accounts']){ const b=doc.querySelector(`.ad-tab[data-tab="${k}"]`); click(b); await sleep(250); ok('A2. Mở tab '+k+' không lỗi', doc.querySelector('.ad-tab.is-on')===b && txt(doc.querySelector('.ad-root')).length>80); }
  // xóa 2 đơn qua db rồi dọn tất cả trên giao diện
  await E.A(`window.__AMG_USER={username:"ad",role:"admin",fullName:"Admin A"}; for(const i of ["D-1","D-2"]){ await db.collection("orders").doc(i).delete({reason:"test"}); } await db.confirmDeleted("orders",["D-1","D-2"])`);
  await sleep(400);
  click(doc.querySelector('.ad-tab[data-tab="deleted"]')); await sleep(400);
  ok('D1. Liệt kê 2 đơn đã xóa có nút Khôi phục', doc.querySelectorAll('[data-tomb]').length===2 && !!doc.querySelector('[data-testid="restore-D-1"]'));
  click(doc.querySelector('[data-testid="purge-all"]')); await sleep(300);
  const go=()=>doc.querySelector('[data-testid="ad-confirm"]');
  ok('D2. Hộp dọn bắt buộc lý do + gõ XOA (nút khóa)', !!go() && go().disabled===true);
  nativeSet(doc.querySelector('[data-testid="ad-reason"]'),'Dọn cuối năm'); nativeSet(doc.querySelector('[data-testid="ad-typed"]'),'XOA'); await sleep(150);
  ok('D3. Đủ lý do + XOA thì nút mở', go().disabled===false);
  click(go()); await sleep(900);
  const t1=server.getPath('/tombstones/orders:D-1'); const tv=t1&&JSON.parse(t1.d);
  ok('D4. Máy chủ: dấu chặn còn, đã purged, không còn bản chụp', tv&&tv.status==='deleted'&&tv.purged===true&&tv.snapshot===null);
  ok('D5. Danh sách "Có thể khôi phục" trống, "Đã dọn" có 2', doc.querySelectorAll('[data-tomb]').length===0 && /Đã dọn\s*2/.test(txt(doc.querySelector('.ad-tabs--inner'))), txt(doc.querySelector('.ad-tabs--inner')));
  console.log('\n'+pass+' pass, '+fail+' fail'); process.exit(fail?1:0);
})();
