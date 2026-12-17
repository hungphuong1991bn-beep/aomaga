/* v88 — Tổ trưởng sửa/hủy lượt sản lượng ghi nhầm hoặc quá sản lượng (tab Kế hoạch SX) */
/* Chạy: NM=<node_modules> APP_DIR=../.. node accept88_leader_correct.js */
const {load}=require('./harness'); const rt=require('./fakertdb');
// Luôn in dòng tổng kết kể cả khi sập giữa chừng, để chay_tat_ca.sh hiện đúng nguyên nhân
const die=e=>{console.log('FAIL uncaught :: '+(e&&e.stack||e));console.log('0 pass, 1 fail');process.exit(1)};
process.on('uncaughtException',die);process.on('unhandledRejection',die);
const server=rt.makeServer(); const t=load({server});
const R=c=>t.run(c);
let pass=0,fail=0;const out=[];
const T=async(n,f)=>{try{await f();pass++;out.push('PASS '+n)}catch(e){fail++;out.push('FAIL '+n+' :: '+(e.message||e))}};
const eq=(a,b,m)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' expected '+JSON.stringify(b)+' got '+JSON.stringify(a))};
const ok=(c,m)=>{if(!c)throw new Error(m||'assert')};
const as=u=>R('window.__AMG_USER='+JSON.stringify(u));
const LEAD={username:'tt',role:'leader',fullName:'Tổ trưởng',scopeStages:[]},NV={username:'nv',role:'employee',fullName:'NV'},QD={username:'qd',role:'manager',fullName:'QĐ'};
const chk=(u,col,op,id,data)=>R(`amgCheckWrite(${JSON.stringify(u)},${JSON.stringify(col)},${JSON.stringify(op)},${JSON.stringify(id)},${JSON.stringify(data)})`);
(async()=>{ try {
 R('window.__AMG_ENTRIES_LIVE=[{id:"ENT-1",qty:50,stageKey:"keo_trung",voided:false},{id:"ENT-2",qty:5,stageKey:"keo_trung",voided:true}]');
 await T('K1. Quyền "correct_output": Admin/Quản đốc/Tổ trưởng có; Nhân viên không',()=>{
   const c=u=>R(`amgFlowCan(${JSON.stringify(u)},"correct_output")`);
   eq([c({username:'a',role:'admin'}),c(QD),c(LEAD),c(NV)],[true,true,true,false]);
 });
 await T('K2. Tổ trưởng SỬA số lượng lượt đã ghi (qty + edits) → cho phép',()=>{
   eq(chk(LEAD,'productionEntries','set','ENT-1',{qty:40,edits:[{from:50,to:40}]}).ok,true);
 });
 await T('K3. Tổ trưởng HỦY lượt (voided + lý do) → cho phép',()=>{
   eq(chk(LEAD,'productionEntries','set','ENT-1',{voided:true,voidedAt:'x',voidedBy:'tt',voidReason:'ghi nhầm',edits:[]}).ok,true);
 });
 await T('K4. Tổ trưởng KHÔNG được đổi đơn/máy/công đoạn/người ghi của lượt cũ',()=>{
   for(const k of ['orderId','machineId','stageKey','enteredBy','runId','enteredAt']) eq(chk(LEAD,'productionEntries','set','ENT-1',{qty:40,[k]:'x'}).ok,false,k);
 });
 await T('K5. Lượt đã hủy thì khóa; không được xóa hẳn lượt',()=>{
   eq(chk(LEAD,'productionEntries','set','ENT-2',{qty:9}).ok,false);
   eq(chk(LEAD,'productionEntries','delete','ENT-1',null).ok,false);
 });
 await T('K6. Hủy lượt gỡ dòng nhật ký ENT-…; xóa dòng nhật ký khác vẫn bị cấm',()=>{
   eq(chk(LEAD,'auditLog','delete','ENT-1',null).ok,true);
   eq(chk(LEAD,'auditLog','delete','AUD-123',null).ok,false);
 });
 await T('K7. Nhân viên gọi sửa lượt → bị từ chối ngay (không vào giao dịch); Tổ trưởng thiếu lý do → bị từ chối',async()=>{
   as(NV); let e1=''; try{ await t.run('amgFlowCorrectEntry({entryId:"ENT-1",newQty:40,mode:"edit",reason:"x"})'); }catch(e){ e1=e.message; }
   ok(/không có quyền/.test(e1),'NV: '+e1);
   as(LEAD); let e2=''; try{ await t.run('amgFlowCorrectEntry({entryId:"ENT-1",newQty:40,mode:"edit",reason:""})'); }catch(e){ e2=e.message; }
   ok(/lý do/.test(e2),'TT: '+e2);
 });
 await T('K8. Tổ trưởng vẫn ghi mới được lượt sản lượng (không đổi hành vi cũ)',()=>{
   eq(chk(LEAD,'productionEntries','set','ENT-NEW',{stageKey:'keo_trung',qty:10,voided:false}).ok,true);
 });
 } catch(e){ die(e); }
 console.log(out.join('\n'));console.log(pass+' pass, '+fail+' fail');process.exit(fail?1:0);
})();
