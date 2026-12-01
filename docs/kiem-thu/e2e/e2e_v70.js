/* v70 — E2E: bảng Kế hoạch (STT/Quy cách/Nguyên liệu/Ưu tiên), gợi ý & ghi nhớ khách hàng, ghi chú cập nhật, Tổng quan cân đối. */
const {boot}=require('./e2e_lib');
const E=boot(); const {w,doc,errs,sleep,A,db,sha,nativeSet,txt,findBtn,click,clickText}=E;
let pass=0,fail=0; const ok=(n,c,x)=>{ if(c){pass++;console.log('PASS '+n);} else {fail++;console.log('FAIL '+n+(x!==undefined?' :: '+x:''));} };
(async()=>{
  await sleep(300);
  JSON.parse(await A('return JSON.stringify(genMachineSeed())')).forEach(m=>db.__seed('machines',m.id,m));
  db.__seed('users','admin',{username:'admin',fullName:'Quản trị',role:'admin',pwHash:sha('amg:admin:test')});
  const mk=async(id,cust,spec,q,extra={})=>{ const j=await A(`const stages={};STAGES.forEach(s=>stages[s.key]={done:0,remain:0});return JSON.stringify(normalizeOrderStages(Object.assign({id:"${id}",customer:"${cust}",spec:"${spec}",materialCode:"B",quantity:${q},unit:"kg",status:"active",routing:["keo_tinh"],routingConfirmed:true,priority:"normal"},${JSON.stringify(extra)})))`); db.__seed('orders',id,JSON.parse(j)); };
  await mk('P-1','HÒA AN','0.254BC',1000,{priority:'urgent',materialCode:'A'});
  await mk('P-2','Công ty Beta','0.3AB',500);
  await sleep(200);
  const inputs=[...doc.querySelectorAll('input')]; nativeSet(inputs[0],'admin'); nativeSet(inputs[1],'test'); await sleep(50); await clickText(/^Đăng nhập/); await sleep(900);

  // ---- Tab Kế hoạch ----
  await clickText(/^Kế hoạch sản xuất/); await sleep(700);
  const hdr=[...doc.querySelectorAll('.pl-hdr>div')].map(txt);
  ok('K1. Bảng kế hoạch có đủ cột STT, Khách hàng, Quy cách, Nguyên liệu, Mức ưu tiên', ['STT','Khách hàng','Quy cách','Nguyên liệu','Mức ưu tiên'].every(c=>hdr.includes(c)), hdr.join('|'));
  const rows=[...doc.querySelectorAll('.pl-row')];
  ok('K2. STT đánh số 1,2,… theo thứ tự dòng', rows.length>=2 && rows.map(r=>txt(r.querySelector('[data-col=stt]'))).slice(0,2).join()==='1,2', rows.map(r=>txt(r.querySelector('[data-col=stt]'))).join());
  const r1=rows.find(r=>r.getAttribute('data-order')==='P-1');
  ok('K3. Quy cách nằm ở cột riêng, KHÔNG còn nằm dưới tên khách hàng', r1 && txt(r1.querySelector('[data-col=spec]'))==='0.254BC' && !/0\.254BC/.test(txt(r1.querySelector('[data-col=order]'))), r1&&txt(r1.querySelector('[data-col=order]')));
  ok('K4. Cột Nguyên liệu và Mức ưu tiên hiển thị đúng', r1 && txt(r1.querySelector('[data-col=material]'))==='A' && /Khẩn|khẩn/i.test(txt(r1.querySelector('[data-col=prio]'))), r1&&txt(r1.querySelector('[data-col=prio]')));
  const r2=rows.find(r=>r.getAttribute('data-order')==='P-2');
  ok('K5. Đơn ưu tiên bình thường vẫn hiện nhãn mức ưu tiên', r2 && txt(r2.querySelector('[data-col=prio]')).length>0);

  // ---- Thêm đơn: gợi ý khách hàng ----
  await clickText(/^Đơn hàng & BOM/); await sleep(600);
  await clickText(/Thêm đơn/); await sleep(400);
  const cin=()=>doc.querySelector('[data-testid=order-customer]');
  ok('C1. Ô Khách hàng là ô gợi ý (combobox)', !!cin() && cin().getAttribute('role')==='combobox');
  cin().dispatchEvent(new w.FocusEvent('focusin',{bubbles:true})); await sleep(150);
  const names=()=>[...doc.querySelectorAll('.cust-opt .cust-name')].map(txt);
  ok('C2. Bấm vào ô hiện danh sách khách hàng đã dùng', names().includes('HÒA AN') && names().includes('Công ty Beta'), names().join('|'));
  nativeSet(cin(),'hoa a'); await sleep(150);
  ok('C3. Gõ không dấu "hoa a" vẫn gợi ý "HÒA AN" và lọc bỏ khách khác', names().join('|')==='HÒA AN', names().join('|'));
  await E.w.document.querySelector('.cust-opt').dispatchEvent(new w.MouseEvent('mousedown',{bubbles:true,cancelable:true})); await sleep(150);
  ok('C4. Chọn gợi ý điền đúng tên đã lưu', cin().value==='HÒA AN', cin().value);
  nativeSet(cin(),'KH MỚI XYZ'); await sleep(120);
  ok('C5. Tên chưa có hiện thông báo "Khách hàng mới"', /Khách hàng mới/.test(txt(doc.body)));
  // ghi nhớ khi lưu: gọi trực tiếp bộ nhớ như lúc lưu đơn
  const rem=await A(`amgCustMemory.add("KH MỚI XYZ"); return JSON.stringify(amgCustomerOptions([]).map(o=>o.name))`);
  ok('C6. Tên mới được ghi nhớ (còn khi không có đơn nào)', JSON.parse(rem).includes('KH MỚI XYZ'), rem);
  const dedupe=await A(`amgCustMemory.add("kh mới xyz"); return JSON.stringify(amgCustomerOptions([]).filter(o=>amgCustNorm(o.name)==="kh moi xyz").length)`);
  ok('C7. Không sinh trùng tên chỉ khác hoa/thường/dấu', dedupe==='1', dedupe);

  // ---- Ghi chú cập nhật ----
  const n=await A(`const f=window.ucNoteText||(typeof ucNoteText!=="undefined"?ucNoteText:null); return JSON.stringify([f("Add files via upload"),f("Thêm cột STT")])`);
  const [g1,g2]=JSON.parse(n);
  ok('U1. "Add files via upload" được hiển thị là cập nhật chung, ghi chú rõ nghĩa giữ nguyên', g1.generic===true && /chưa có mô tả/.test(g1.text) && g2.generic===false && g2.text==='Thêm cột STT', n);

  ok('Z. Không có lỗi console', errs.length===0, errs.slice(0,3).join(' || '));
  console.log(`\n${pass} pass, ${fail} fail`); process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL (ngoại lệ) :: '+e.stack); process.exit(1);});
