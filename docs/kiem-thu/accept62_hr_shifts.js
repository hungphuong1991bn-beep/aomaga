/* v62 — Nghiệm thu Nhân sự GĐ4: danh mục ca, giờ 24h, ca qua ngày, kiểm tra xung đột, xem trước, không ghi đè, đồng bộ hai thiết bị.
   Giao diện thật (React+jsdom) + RTDB giả lập. Chạy: NM=<node_modules> APP_DIR=../.. node accept62_hr_shifts.js */
const fs=require('fs'),path=require('path');
const {load}=require('./harness'); const rt=require('./fakertdb');
const server=rt.makeServer(); const t=load({server}); const w=t.w;
const R=c=>t.run(c); const A=async c=>await t.run('(async()=>{'+c+'})()');
const J=async c=>JSON.parse(await A('return JSON.stringify(await (async()=>{'+c+'})())'));
let pass=0,fail=0;const out=[];
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn,ms=4000,msg='timeout'){const t0=Date.now();for(;;){try{if(await fn())return;}catch(e){}if(Date.now()-t0>ms)throw new Error(msg);await sleep(25);}}
const ok=(c,m)=>{if(!c)throw new Error(m||'assert');};
const $=(s,r)=>(r||w.document).querySelector(s), $$=(s,r)=>[...(r||w.document).querySelectorAll(s)];
const click=el=>{ if(!el) throw new Error('không tìm thấy phần tử để bấm'); el.dispatchEvent(new w.MouseEvent('click',{bubbles:true,cancelable:true})); };
const byText=(sel,txt)=>$$(sel).find(e=>(e.textContent||'').trim()===txt||(e.textContent||'').includes(txt));
const setSel=(el,v)=>{ if(!el) throw new Error('không tìm thấy ô chọn'); Object.getOwnPropertyDescriptor(w.HTMLSelectElement.prototype,'value').set.call(el,v); el.dispatchEvent(new w.Event('change',{bubbles:true})); };
const setIn=(el,v)=>{ if(!el) throw new Error('không tìm thấy ô nhập'); Object.getOwnPropertyDescriptor(w.HTMLInputElement.prototype,'value').set.call(el,v); el.dispatchEvent(new w.Event('input',{bubbles:true})); };
const cleanup=()=>{ try{ R('if(window.__root){try{window.__root.unmount()}catch(e){} window.__rootEl.remove();window.__root=null}'); }catch(e){} };
async function T(n,f){try{await f();pass++;out.push('PASS '+n);}catch(e){fail++;out.push('FAIL '+n+' :: '+(e&&e.message||e));} cleanup(); }
const errs=[]; w.console.error=(...a)=>errs.push(a.map(String).join(' ').slice(0,300));
async function mountStaff(n){
  await A(`window.__att={};const sn=await db.collection('attendance').get();sn.docs.forEach(d=>{window.__att[d.id]=d.data();});`);
  R(`(()=>{const staff=SEED_STAFF.slice(0,${n||12});window.__staff=staff;const root=document.createElement('div');document.body.appendChild(root);window.__root=ReactDOM.createRoot(root);window.__rootEl=root;
    const mut=col=>(d,fn,s)=>db.casDoc(col,d,cur=>fn(Object.assign({},cur||{})));
    window.__root.render(React.createElement(DialogProvider,null,React.createElement(StaffPage,{staff,isAdmin:true,canEdit:true,onAdd(){},onUpdate(){},onDelete(){},onImport(){},attendance:window.__att,onAttendanceMutate:mut('attendance'),onScheduleMutate:mut('schedule'),extra:{overtime:[]},auditLog:[],currentUser:window.__AMG_USER})));})()`);
}
const tab=txt=>click($$('[role=tab]').find(b=>b.textContent.includes(txt)));
const today=()=>R('amgTodayKey()');
const addDays=(k,n)=>R(`amgHrAddDays("${k}",${n})`);
const resetSchedule=async()=>{ await A(`const sn=await db.collection('schedule').get();for(const d of sn.docs){ if(d.id!=='_settings') await db.collection('schedule').doc(d.id).delete(); }`); };
const readDay=d=>J(`const x=await db.collection("schedule").doc("${d}").get();return x.exists?x.data():{}`);
const readSettings=()=>J(`const x=await db.collection("schedule").doc("_settings").get();return x.exists?x.data():null`);
const goSchedule=async()=>{ await mountStaff(); await until(()=>$$('[role=tab]').length>=5); tab('Lịch làm việc'); await until(()=>byText('button','Phân công ca')); };
(async()=>{
  R('window.__AMG_USER={username:"admin",role:"admin",fullName:"Quản trị"};');

  /* ---------- Logic thuần ---------- */
  await T('A1. Giờ 24h: 06:00 = 6 giờ sáng, 18:00 = 6 giờ chiều; AM/PM và 24:00 bị từ chối', async()=>{
    const r=JSON.parse(R(`JSON.stringify({a:amgShfIsTime("06:00"),b:amgShfIsTime("18:00"),h:amgShfIsTime("00:00"),i:amgShfIsTime("23:59"),c:amgShfIsTime("6:00 AM"),d:amgShfIsTime("24:00"),e:amgShfIsTime("12:60"),f:amgShfNormTime("6:05"),g:amgShfNormTime("7:00 PM"),m6:amgShfMin("06:00"),m18:amgShfMin("18:00")})`));
    ok(r.a&&r.b&&r.h&&r.i&&!r.c&&!r.d&&!r.e,'định dạng: '+JSON.stringify(r)); ok(r.f==='06:05'&&r.g==='','chuẩn hóa: '+JSON.stringify(r)); ok(r.m6===360&&r.m18===1080,'06:00 phải là 360 phút, 18:00 là 1080: '+JSON.stringify(r));
  });
  await T('A2. Ca qua ngày 22:00–06:00: kết thúc ngày hôm sau, 8 giờ (không âm, không 0); 18:00–00:00 = 6 giờ; bắt đầu = kết thúc bị từ chối', async()=>{
    const r=JSON.parse(R(`JSON.stringify([amgShfSpan("2026-11-29","22:00","06:00",30),amgShfSpan("2026-11-29","06:00","14:00",0),amgShfSpan("2026-11-29","22:00","22:00",0),amgShfSpan("2026-11-29","18:00","00:00",0),amgShfRangeText("22:00","06:00"),amgShfRangeText("06:00","14:00")])`));
    ok(r[0].crosses&&r[0].endDate==='2026-11-30'&&r[0].gross===480&&r[0].net===450&&r[0].endAbs-r[0].startAbs===480,'ca đêm: '+JSON.stringify(r[0]));
    ok(!r[1].crosses&&r[1].endDate==='2026-11-29'&&r[1].gross===480,'ca ngày: '+JSON.stringify(r[1])); ok(r[2]===null,'bắt đầu = kết thúc phải bị từ chối');
    ok(r[3].crosses&&r[3].gross===360&&r[3].endDate==='2026-11-30','18:00–00:00: '+JSON.stringify(r[3])); ok(r[4]==='22:00–06:00 (+1)'&&r[5]==='06:00–14:00',JSON.stringify([r[4],r[5]]));
  });
  await T('A3. Chấm công ca qua ngày: 22:00→06:00 = 8 giờ tính cho ngày bắt đầu (không lấy giờ kết thúc làm ngày bắt đầu)', async()=>{
    const r=JSON.parse(R(`JSON.stringify([amgAtMinutes({timeIn:"22:00",timeOut:"06:00"}),amgAtMinutes({timeIn:"06:00",timeOut:"14:00"}),amgAtMinutes({timeIn:"18:00",timeOut:"00:00"})])`));
    ok(r[0]===480&&r[1]===480&&r[2]===360,JSON.stringify(r));
  });
  await T('A4. Danh mục ca: giữ giờ cũ (ngày 06:00–18:00, đêm 18:00–06:00), ca chiều có sẵn nhưng chưa dùng; mẫu 3 ca không tự áp dụng', async()=>{
    const r=JSON.parse(R(`JSON.stringify([amgShfCatalog({}).map(c=>[c.code,c.from,c.to,c.active]),amgShfPickable({},null),amgShfCatalog({ngay:{from:"07:00",to:"15:00"}}).find(c=>c.code==="ngay")])`));
    ok(JSON.stringify(r[0])===JSON.stringify([['ngay','06:00','18:00',true],['chieu','14:00','22:00',false],['dem','18:00','06:00',true]]),JSON.stringify(r[0]));
    ok(!r[1].includes('chieu')&&r[1].includes('nghi_phep'),'ca chiều chưa dùng không được chọn: '+r[1]); ok(r[2].from==='07:00'&&r[2].to==='15:00','cài đặt cũ (ngay) phải còn hiệu lực: '+JSON.stringify(r[2]));
  });
  await T('A5. Kiểm tra xung đột: trùng giờ liền kề, đã có lịch, nghỉ phép, giới hạn giờ, ngày nghỉ hằng tuần, giờ sai', async()=>{
    const r=JSON.parse(R(`(()=>{ const s={id:"S1",team:"KÉO"}; const d="2026-11-30";
      const days={"2026-11-29":{S1:{shift:"dem",start:"22:00",end:"06:00",brk:0}}, "2026-11-30":{S2:{shift:"ngay"}}};
      const k=(patch,extra)=>amgShfCheck(Object.assign({s,date:d,patch,days,attendance:{},settings:{}},extra||{})).map(x=>x.key);
      return JSON.stringify({
        overlap:k({shift:"ngay",start:"04:00",end:"12:00",brk:0}),
        touch:k({shift:"ngay",start:"06:00",end:"14:00",brk:0}),
        exists:amgShfCheck({s:{id:"S2",team:"KÉO"},date:d,patch:{shift:"dem",start:"22:00",end:"06:00",brk:0},days,attendance:{},settings:{}}).map(x=>x.key),
        leave:k({shift:"ngay",start:"06:00",end:"14:00",brk:0},{attendance:{[d]:{S1:{nghiPhep:true}}}}),
        maxh:k({shift:"ngay",start:"06:00",end:"18:00",brk:0},{settings:{maxHours:8}}),
        maxOk:k({shift:"ngay",start:"06:00",end:"18:00",brk:60},{settings:{maxHours:11}}),
        off:k({shift:"ngay",start:"06:00",end:"14:00",brk:0},{settings:{weeklyOff:[1]}}),
        bad:k({shift:"ngay",start:"6:00 AM",end:"14:00"}), same:k({shift:"ngay",start:"08:00",end:"08:00"}),
        noteam:amgShfCheck({s:{id:"S9"},date:d,patch:{shift:"ngay",start:"06:00",end:"14:00",brk:0},days:{},attendance:{},settings:{}}).map(x=>x.key),
        rest:k({shift:"ngay",start:"07:00",end:"15:00",brk:0},{settings:{minRestHours:2}})
      }); })()`));
    ok(r.overlap.includes('overlap'),'04:00–12:00 ngày 30 phải trùng ca đêm 22:00–06:00 ngày 29: '+JSON.stringify(r.overlap)); ok(!r.touch.includes('overlap'),'06:00 nối tiếp 06:00 không phải trùng');
    ok(r.exists.includes('exists'),'ngày đã có lịch phải báo exists'); ok(r.leave.includes('leave'),'đã ghi nghỉ phép phải báo'); ok(r.maxh.includes('maxhours')&&!r.maxOk.includes('maxhours'),'giới hạn giờ: '+JSON.stringify([r.maxh,r.maxOk]));
    ok(r.off.includes('dayoff'),'ngày nghỉ hằng tuần (30/11/2026 là Thứ 2)'); ok(r.bad.includes('invalid')&&r.same.includes('invalid'),'giờ sai: '+JSON.stringify([r.bad,r.same])); ok(r.noteam.includes('noteam'),'chưa thuộc tổ'); ok(r.rest.includes('rest'),'nghỉ giữa hai ca quá ngắn: '+JSON.stringify(r.rest));
  });
  await T('A6. Kế hoạch ghi: mặc định KHÔNG ghi đè lịch cũ; chỉ thay khi chọn; xung đột bị bỏ qua trừ khi xác nhận ngoại lệ', async()=>{
    const r=JSON.parse(R(`(()=>{ const targets=[{id:"A",team:"X"},{id:"B",team:"X"},{id:"C",team:"X"}]; const dates=["2026-11-30"];
      const days={"2026-11-30":{A:{shift:"dem"}},"2026-11-29":{B:{shift:"dem",start:"22:00",end:"06:00",brk:0}}};
      const patchFor=()=>({shift:"ngay",start:"04:00",end:"12:00",brk:0}); const base={targets,dates,patchFor,days,attendance:{},settings:{}};
      const p1=amgShfPlan(base), p2=amgShfPlan(Object.assign({},base,{replace:true})), p3=amgShfPlan(Object.assign({},base,{replace:true,allowExceptions:true}));
      return JSON.stringify([p1.counts,p2.counts,p3.counts,p1.items.map(i=>i.s.id+":"+i.action)]); })()`));
    ok(r[0].add===1&&r[0].skipExists===1&&r[0].skipConflict===1&&r[0].replace===0,'mặc định: '+JSON.stringify(r[0]));
    ok(r[1].replace===1&&r[1].skipConflict===1,'thay thế: '+JSON.stringify(r[1])); ok(r[2].add===2&&r[2].replace===1&&r[2].skipConflict===0,'ngoại lệ: '+JSON.stringify(r[2]));
  });
  await T('A7. Mẫu luân phiên: 2 ngày ca ngày + 1 ngày nghỉ lặp vòng; chia 2 nhóm lệch pha', async()=>{
    const r=JSON.parse(R(`(()=>{ const rot={steps:[{code:"ngay",days:2},{code:"off",days:1}]}; const rot2={steps:[{code:"ngay",days:7},{code:"dem",days:7}]};
      return JSON.stringify([[0,1,2,3,4,5].map(i=>amgShfRotationCode(rot,i,0,1)),[0,7].map(i=>amgShfRotationCode(rot2,i,0,2)),[0,7].map(i=>amgShfRotationCode(rot2,i,1,2)),amgShfRotationCode({steps:[]},0,0,1)]); })()`));
    ok(JSON.stringify(r[0])===JSON.stringify(['ngay','ngay','off','ngay','ngay','off']),JSON.stringify(r[0])); ok(JSON.stringify(r[1])===JSON.stringify(['ngay','dem'])&&JSON.stringify(r[2])===JSON.stringify(['dem','ngay']),'2 nhóm lệch pha: '+JSON.stringify([r[1],r[2]])); ok(r[3]===null,'mẫu rỗng');
  });
  await T('A8. Mã nguồn nhân sự không còn ô giờ kiểu trình duyệt (type=time, dễ hiện AM/PM) và không có định dạng 12 giờ', async()=>{
    const dir=path.join(process.env.APP_DIR,'modules/hr'); const bad=[];
    fs.readdirSync(dir).filter(f=>f.endsWith('.js')).forEach(f=>{ const s=fs.readFileSync(path.join(dir,f),'utf8').replace(/\/\*[\s\S]*?\*\//g,'').replace(/^\s*\/\/.*$/gm,''); if(/type:\s*"time"|type="time"/.test(s)) bad.push(f+': type=time'); if(/hour12|\bAM\b|\bPM\b/.test(s)) bad.push(f+': 12 giờ'); });
    ok(bad.length===0,bad.join(' | '));
  });

  /* ---------- Giao diện ---------- */
  await T('B1. Lịch: phân ca cả danh sách → XEM TRƯỚC → lưu; mục lịch chụp giờ ca (start/end/brk) tại thời điểm xếp', async()=>{
    await resetSchedule(); await goSchedule();
    click(byText('button','Phân công ca')); await until(()=>byText('button','Xem lại và lưu')); click(byText('button','Xem lại và lưu'));
    await until(()=>w.document.body.textContent.includes('Sẽ thêm mới12'),3000,'xem trước phải nêu 12 lượt thêm mới');
    ok(w.document.body.textContent.includes('Chưa có gì được lưu'),'xem trước phải nói rõ chưa lưu');
    const d=await today(); ok(Object.keys(await readDay(d)).length===0,'chưa bấm lưu thì chưa được ghi');
    click(byText('button','Lưu lịch'));
    await until(async()=>{const s=Object.values(await readDay(d));return s.length===12&&s.every(e=>e.shift==='ngay'&&e.start==='06:00'&&e.end==='18:00'&&e.brk===0&&e.confirmed===false);},5000,'chưa ghi đủ 12 mục có chụp giờ');
  });
  await T('B2. Không ghi đè: ngày đã có 3 người ca đêm → xem trước báo "Bỏ qua: đã có lịch 3", lưu xong 3 người đó VẪN là ca đêm', async()=>{
    const d=await today(); const ids=JSON.parse(R('JSON.stringify(SEED_STAFF.slice(0,12).map(s=>s.id))'));
    await A(`await db.collection("schedule").doc("${d}").delete(); await db.collection("schedule").doc("${d}").set(${JSON.stringify(Object.fromEntries(ids.slice(0,3).map(id=>[id,{shift:'dem',confirmed:true,by:'x',at:'t'}])))});`);
    await goSchedule(); click(byText('button','Phân công ca')); await until(()=>byText('button','Xem lại và lưu')); click(byText('button','Xem lại và lưu'));
    await until(()=>w.document.body.textContent.includes('Bỏ qua: đã có lịch3')&&w.document.body.textContent.includes('Sẽ thêm mới9'),3000,'xem trước: '+w.document.body.textContent.slice(-300));
    click(byText('button','Lưu lịch'));
    await until(async()=>{const s=await readDay(d);return Object.keys(s).length===12;},5000,'chưa ghi 9 người còn trống');
    const s=await readDay(d); ok(ids.slice(0,3).every(id=>s[id].shift==='dem'&&s[id].confirmed===true),'lịch cũ bị ghi đè!'); ok(ids.slice(3).every(id=>s[id].shift==='ngay'),'9 người còn lại phải là ca ngày');
  });
  await T('B3. Giờ 24 giờ trên giao diện: không có ô type=time; ô giờ là hai ô chọn 00–23 và 00–59', async()=>{
    await goSchedule(); await until(()=>$$('.sc-cell').length>0);
    click($$('.sc-cell').find(b=>b.textContent.startsWith('Ngày'))); await until(()=>byText('button','Lưu thay đổi')||byText('button','Xếp ca'));
    ok($$('input[type=time]').length===0,'còn ô type=time');
    const h=$$('select').find(x=>(x.getAttribute('aria-label')||'')==='Giờ bắt đầu — giờ'); ok(h,'thiếu ô giờ 24h'); const vals=[...h.options].map(o=>o.value).filter(Boolean);
    ok(vals.length===24&&vals[0]==='00'&&vals[23]==='23','giờ phải 00..23: '+vals.join(','));
    ok(!/\b(AM|PM)\b/.test(w.document.body.textContent),'không được có AM/PM');
  });
  await T('B4. Chi tiết ca: hiện giờ, nghỉ giữa ca, thực làm; sửa giờ riêng gây trùng ca liền kề → báo xung đột, không cho lưu nếu chưa xác nhận ngoại lệ', async()=>{
    const d=await today(); const y=await addDays(d,-1); const ids=JSON.parse(R('JSON.stringify(SEED_STAFF.slice(0,12).map(s=>s.id))')); const sid=ids[5];
    await A(`await db.collection("schedule").doc("${y}").set({"${sid}":{shift:"dem",start:"22:00",end:"06:00",brk:0,confirmed:true,by:"x",at:"t"}});`);
    await goSchedule(); await until(()=>$$('.sc-cell').length>0);
    const nm=R(`SEED_STAFF.find(s=>s.id==="${sid}").name`); const cell=$$('.sc-cell').find(b=>(b.getAttribute('aria-label')||'').startsWith(nm+', '+R(`amgFmtDate("${d}")`)));
    ok(cell,'không thấy ô của '+nm); click(cell); await until(()=>byText('button','Lưu thay đổi'));
    ok(w.document.body.textContent.includes('Thực làm (đã trừ nghỉ)'),'chi tiết phải có thực làm');
    const sh=$$('select').find(s=>(s.getAttribute('aria-label')||'')==='Giờ bắt đầu — giờ'); setSel(sh,'04'); const eh=$$('select').find(s=>(s.getAttribute('aria-label')||'')==='Giờ kết thúc — giờ'); setSel(eh,'12');
    await until(()=>w.document.body.textContent.includes('Trùng giờ với ca'),3000,'phải báo trùng giờ: '+w.document.body.textContent.slice(-400));
    ok(w.document.body.textContent.includes('xác nhận đây là trường hợp ngoại lệ'),'Admin phải có ô xác nhận ngoại lệ');
    click(byText('button','Lưu thay đổi')); await until(()=>w.document.body.textContent.includes('xác nhận ngoại lệ và nhập lý do'),3000,'chưa xác nhận ngoại lệ thì không được lưu');
    const cur=await readDay(d); ok(cur[sid].start==='06:00','không được lưu khi chưa xác nhận ngoại lệ');
    click($$('input[type=checkbox]').find(c=>(c.parentElement.textContent||'').includes('xác nhận đây là trường hợp ngoại lệ')));
    await until(()=>$('input[aria-label="Lý do ngoại lệ"]')); setIn($('input[aria-label="Lý do ngoại lệ"]'),'Tăng cường gấp');
    click(byText('button','Lưu thay đổi')); await sleep(150); if(w.document.body.textContent.includes('đã được xác nhận')) click($$('button').filter(b=>b.textContent==='Lưu thay đổi').pop());
    await until(async()=>{const s=await readDay(d);return s[sid].start==='04:00'&&s[sid].end==='12:00'&&s[sid].exc==='Tăng cường gấp';},5000,'chưa ghi ngoại lệ có lý do');
  });
  await T('B5. Chọn nhiều người → áp dụng nhanh một ca cho cả tuần: xem trước, ghi đủ 7 ngày × 2 người, không đè lịch đã có', async()=>{
    await resetSchedule(); await goSchedule(); await until(()=>$$('input[aria-label^="Chọn "]').length>=2);
    const bx=$$('input[aria-label^="Chọn "]').filter(x=>x.getAttribute('aria-label')!=='Chọn tất cả trên trang'); click(bx[0]); click(bx[1]);
    await until(()=>w.document.body.textContent.includes('Đã chọn 2 người'),3000,'thanh chọn nhiều người');
    setSel($('select[aria-label="Ca áp dụng nhanh"]'),'dem'); await until(()=>{const b=byText('button','Áp dụng cho cả tuần');return b&&!b.disabled;}); click(byText('button','Áp dụng cho cả tuần'));
    await until(()=>w.document.body.textContent.includes('Sẽ thêm mới14'),3000,'phải 14 lượt: '+w.document.body.textContent.slice(-300)); click(byText('button','Lưu lịch'));
    const [mon]=JSON.parse(R(`JSON.stringify(amgAtWeek(amgTodayKey()))`));
    await until(async()=>{ let n=0, people=new Set(); for(let i=0;i<7;i++){ const s=await readDay(await addDays(mon,i)); Object.keys(s).forEach(id=>{ if(s[id].shift==='dem'){ n++; people.add(id); } }); } return n===14&&people.size===2; },6000,'chưa ghi đủ 14 mục cho đúng 2 người');
  });
  await T('B6. Sao chép ngày hôm trước (xem trước → ghi) và báo khi ngày đó đã có lịch', async()=>{
    await resetSchedule(); const d=await today(); const y=await addDays(d,-1); const ids=JSON.parse(R('JSON.stringify(SEED_STAFF.slice(0,12).map(s=>s.id))'));
    await A(`await db.collection("schedule").doc("${y}").set(${JSON.stringify(Object.fromEntries(ids.slice(0,5).map(id=>[id,{shift:'dem',start:'22:00',end:'06:00',brk:0,confirmed:true,by:'x',at:'t'}])))});`);
    await goSchedule(); click(byText('button','Sao chép ngày hôm trước')); await until(()=>w.document.body.textContent.includes('Sẽ thêm mới5'),3000,'xem trước 5 lượt: '+w.document.body.textContent.slice(-300));
    click($$('button').find(b=>b.textContent.startsWith('Sao chép ('))); await until(async()=>{const s=await readDay(d);return Object.keys(s).length===5&&Object.values(s).every(e=>e.shift==='dem'&&e.start==='22:00'&&e.end==='06:00');},5000,'chưa sao chép đúng giờ ca qua ngày');
    cleanup(); await goSchedule(); click(byText('button','Sao chép ngày hôm trước')); await until(()=>w.document.body.textContent.includes('ngày này đã có lịch'),3000,'phải báo đã có lịch');
  });
  await T('B7. Danh sách "Chưa xếp ca": nêu số ngày chưa xếp của từng người trong tuần', async()=>{
    await resetSchedule(); const d=await today(); const ids=JSON.parse(R('JSON.stringify(SEED_STAFF.slice(0,12).map(s=>s.id))'));
    await A(`await db.collection("schedule").doc("${d}").set(${JSON.stringify(Object.fromEntries(ids.slice(0,2).map(id=>[id,{shift:'ngay',confirmed:true,by:'x',at:'t'}])))});`);
    await goSchedule(); click($$('.at-seg button').find(b=>b.textContent==='Chưa xếp ca'));
    await until(()=>w.document.body.textContent.includes('còn ngày chưa xếp ca')&&w.document.body.textContent.includes('6/7')&&w.document.body.textContent.includes('7/7'),3000,'danh sách chưa xếp ca: '+w.document.body.textContent.slice(-300));
    ok($$('tbody tr').length===12,'12 người đều còn ngày trống, có '+$$('tbody tr').length);
    click($$('.at-seg button').find(b=>b.textContent==='Nghỉ phép')); await until(()=>w.document.body.textContent.includes('Không có nhân viên nghỉ phép'));
    click($$('.at-seg button').find(b=>b.textContent==='Đổi ca')); await until(()=>w.document.body.textContent.includes('Không có đổi ca'));
  });
  await T('B8. Quản lý ca làm: bảng giờ 24h (ca đêm "(+1)"), ca chiều chưa dùng; áp dụng mẫu 3 ca → chỉ áp cho lịch MỚI, lịch cũ giữ giờ đã chụp', async()=>{
    await resetSchedule(); const d=await today(); const ids=JSON.parse(R('JSON.stringify(SEED_STAFF.slice(0,12).map(s=>s.id))'));
    await A(`await db.collection("schedule").doc("${d}").set(${JSON.stringify(Object.fromEntries(ids.slice(0,2).map(id=>[id,{shift:'ngay',start:'06:00',end:'18:00',brk:0,confirmed:true,by:'x',at:'t'}])))});`);
    await mountStaff(); await until(()=>$$('[role=tab]').length>=5); tab('Quản lý ca làm'); await until(()=>w.document.body.textContent.includes('CHIEU'));
    const txt=w.document.body.textContent; ok(txt.includes('18:00–06:00 (+1)')&&txt.includes('06:00–18:00')&&txt.includes('14:00–22:00'),'bảng giờ: '+txt.slice(0,500)); ok(txt.includes('Ngừng sử dụng'),'ca chiều chưa dùng');
    click(byText('button','Áp dụng mẫu 3 ca')); await until(()=>byText('button','Áp dụng mẫu')&&w.document.body.textContent.includes('Chỉ áp dụng cho lịch được xếp MỚI')); click($$('button').filter(b=>b.textContent==='Áp dụng mẫu').pop());
    await until(async()=>{const s=await readSettings();return s&&s.shifts&&s.shifts.dem.from==='22:00'&&s.shifts.dem.to==='06:00'&&s.shifts.chieu.active===true&&s.shifts.ngay.to==='14:00'&&s.ngay.to==='14:00';},5000,'chưa ghi mẫu 3 ca (kể cả trường cũ ngay/dem)');
    await until(()=>w.document.body.textContent.includes('22:00–06:00 (+1)')&&w.document.body.textContent.includes('06:00–14:00'),3000,'bảng phải cập nhật không cần tải lại');
    const old=await readDay(d); ok(ids.slice(0,2).every(id=>old[id].start==='06:00'&&old[id].end==='18:00'),'lịch cũ bị đổi giờ!');
  });
  await T('B9. Sau khi áp mẫu: ca chiều chọn được; xếp ca chiều ghi 14:00–22:00; ca đêm ghi 22:00–06:00; lịch cũ vẫn hiện 06:00–18:00', async()=>{
    const d=await today(); const ids=JSON.parse(R('JSON.stringify(SEED_STAFF.slice(0,12).map(s=>s.id))'));
    await goSchedule(); click(byText('button','Phân công ca')); await until(()=>byText('button','Xem lại và lưu'));
    const shiftSel=$$('select').find(s=>[...s.options].some(o=>o.value==='chieu')&&[...s.options].some(o=>o.value==='nghi_le')); ok(shiftSel,'ca chiều phải chọn được'); setSel(shiftSel,'chieu');
    click(byText('button','Xem lại và lưu')); await until(()=>w.document.body.textContent.includes('Sẽ thêm mới10')&&w.document.body.textContent.includes('Bỏ qua: đã có lịch2'),3000,'xem trước: '+w.document.body.textContent.slice(-300)); click(byText('button','Lưu lịch'));
    await until(async()=>{const s=await readDay(d);return ids.slice(2).every(id=>s[id]&&s[id].shift==='chieu'&&s[id].start==='14:00'&&s[id].end==='22:00');},5000,'chưa ghi ca chiều 14:00–22:00');
    const s=await readDay(d); ok(ids.slice(0,2).every(id=>s[id].shift==='ngay'&&s[id].end==='18:00'),'lịch ngày cũ phải giữ nguyên 06:00–18:00');
    cleanup(); await goSchedule(); await until(()=>$$('.sc-cell').length>0); ok($$('.sc-cell').some(b=>b.textContent.includes('Chiều')&&b.textContent.includes('14:00–22:00')),'ô lịch phải hiện Chiều 14:00–22:00');
    ok($('.sc-leg').textContent.includes('Ca chiều'),'chú giải phải có Ca chiều');
  });
  await T('B10. Thêm ca tùy chỉnh qua giao diện (mã trùng bị từ chối); ngừng sử dụng không xóa lịch sử', async()=>{
    await mountStaff(); await until(()=>$$('[role=tab]').length>=5); tab('Quản lý ca làm'); await until(()=>byText('button','Thêm ca'));
    click(byText('button','Thêm ca')); await until(()=>$$('input[placeholder="VD: CA1"]').length===1);
    setIn($('input[placeholder="VD: CA1"]'),'ngay'); setIn($$('input').find(i=>i.maxLength===40&&!i.placeholder),'Ca thử'); click(byText('button','Thêm ca')===$('button[type=button].mes-btn')?null:$$('button').filter(b=>b.textContent==='Thêm ca').pop());
    await until(()=>w.document.body.textContent.includes('Mã ca đã tồn tại'),3000,'mã trùng phải bị từ chối: '+w.document.body.textContent.slice(-200));
    setIn($('input[placeholder="VD: CA1"]'),'ca-sang 2'); click($$('button').filter(b=>b.textContent==='Thêm ca').pop());
    await until(async()=>{const s=await readSettings();return s&&s.shifts&&s.shifts.ca_sang_2&&s.shifts.ca_sang_2.from==='08:00'&&s.shifts.ca_sang_2.to==='17:00'&&s.shifts.ca_sang_2.brk===60&&s.shifts.ca_sang_2.kind==='khac';},5000,'chưa ghi ca tùy chỉnh');
    await until(()=>w.document.body.textContent.includes('CA_SANG_2'));
    const row=$$('tbody tr').find(r=>r.textContent.includes('CA_SANG_2')); click([...row.querySelectorAll('button')].find(b=>b.textContent==='Ngừng'));
    await until(()=>byText('button','Ngừng sử dụng')); click($$('button').filter(b=>b.textContent==='Ngừng sử dụng').pop());
    await until(async()=>{const s=await readSettings();return s.shifts.ca_sang_2.active===false&&s.shifts.ca_sang_2.v===2;},5000,'chưa ngừng sử dụng (mã ca vẫn còn trong danh mục)');
    const pk=JSON.parse(R(`JSON.stringify(amgShfPickable(${JSON.stringify(await readSettings())},null))`)); ok(!pk.includes('ca_sang_2'),'ca đã ngừng không được chọn cho lịch mới');
    const keep=JSON.parse(R(`JSON.stringify(amgShfPickable(${JSON.stringify(await readSettings())},"ca_sang_2"))`)); ok(keep.includes('ca_sang_2'),'mục lịch cũ đang dùng ca đã ngừng vẫn phải chọn/hiển thị được');
  });
  await T('B11. Hai quản trị viên sửa cùng một ca: người sau KHÔNG ghi đè âm thầm (báo ca vừa được sửa)', async()=>{
    await mountStaff(); await until(()=>$$('[role=tab]').length>=5); tab('Quản lý ca làm'); await until(()=>$$('tbody tr').some(r=>r.textContent.includes('CA_SANG_2')));
    const row=$$('tbody tr').find(r=>r.textContent.includes('CA_SANG_2')); click([...row.querySelectorAll('button')].find(b=>b.textContent==='Sửa')); await until(()=>byText('button','Lưu thay đổi'));
    await A(`await db.casDoc("schedule","_settings",cur=>{const o=Object.assign({},cur||{});o.shifts=Object.assign({},o.shifts);o.shifts.ca_sang_2=Object.assign({},o.shifts.ca_sang_2,{name:"Người khác vừa sửa",v:7});return o;});`);
    setIn($$('input').find(i=>i.value==='Ca thử'||i.maxLength===40&&i.value!==''),'Tên của tôi'); click(byText('button','Lưu thay đổi'));
    await until(()=>w.document.body.textContent.includes('vừa được người khác sửa'),4000,'phải báo xung đột: '+w.document.body.textContent.slice(-300));
    const s=await readSettings(); ok(s.shifts.ca_sang_2.name==='Người khác vừa sửa'&&s.shifts.ca_sang_2.v===7,'bản của người kia bị ghi đè!');
  });
  await T('B12. Hai thiết bị: thiết bị A xếp ca đêm → thiết bị B thấy ngay, không cần tải lại trang', async()=>{
    await resetSchedule(); const t2=load({server}); const w2=t2.w; w2.console.error=()=>{};
    t2.run('window.__AMG_USER={username:"admin",role:"admin",fullName:"Quản trị 2"};');
    await t2.run(`(async()=>{window.__att={};})()`);
    t2.run(`(()=>{const staff=SEED_STAFF.slice(0,12);const root=document.createElement('div');document.body.appendChild(root);window.__root=ReactDOM.createRoot(root);const mut=col=>(d,fn,s)=>db.casDoc(col,d,cur=>fn(Object.assign({},cur||{})));
      window.__root.render(React.createElement(DialogProvider,null,React.createElement(StaffPage,{staff,isAdmin:true,canEdit:true,onAdd(){},onUpdate(){},onDelete(){},onImport(){},attendance:{},onAttendanceMutate:mut('attendance'),onScheduleMutate:mut('schedule'),extra:{overtime:[]},auditLog:[],currentUser:window.__AMG_USER})));})()`);
    await until(()=>[...w2.document.querySelectorAll('[role=tab]')].length>=5); click2(w2,[...w2.document.querySelectorAll('[role=tab]')].find(b=>b.textContent.includes('Lịch làm việc')));
    await until(()=>w2.document.querySelectorAll('.sc-cell').length>0);
    const d=await today(); const sid=JSON.parse(R('JSON.stringify(SEED_STAFF[0].id)')); const nm=R('SEED_STAFF[0].name');
    await A(`await db.casDoc("schedule","${d}",cur=>{const o=Object.assign({},cur||{});o["${sid}"]={shift:"dem",start:"22:00",end:"06:00",brk:0,confirmed:false,by:"A",at:"t"};return o;});`);
    await until(()=>[...w2.document.querySelectorAll('.sc-cell')].some(b=>(b.getAttribute('aria-label')||'').startsWith(nm+', ')&&(b.getAttribute('aria-label')||'').includes('Ca đêm')&&b.textContent.includes('22:00–06:00 (+1)')),5000,'thiết bị B chưa nhận lịch mới');
    try{ t2.run('window.__root.unmount()'); }catch(e){}
  });
  await T('C1. Không có lỗi React nghiêm trọng trong console', async()=>{ const bad=errs.filter(e=>!/act\(|Warning: An update|not wrapped/i.test(e)); ok(bad.length===0,bad.slice(0,3).join(' | ')); });
  console.log(out.join('\n')); console.log(`\n${pass} pass, ${fail} fail`); process.exit(fail?1:0);
  function click2(win,el){ if(!el) throw new Error('không tìm thấy phần tử để bấm (thiết bị B)'); el.dispatchEvent(new win.MouseEvent('click',{bubbles:true,cancelable:true})); }
})();
