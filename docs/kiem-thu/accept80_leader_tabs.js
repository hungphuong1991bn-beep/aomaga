/* v80 — Nghiệm thu: TỔ TRƯỞNG thấy đúng các tab theo MA TRẬN QUYỀN (không còn bị giới hạn 3 tab). */
const {load}=require('./harness');
const t=load();t.w.db=undefined;
const R=c=>t.run(c);
let pass=0,fail=0;const out=[];
const T=(n,f)=>{try{f();pass++;out.push('PASS '+n)}catch(e){fail++;out.push('FAIL '+n+' :: '+(e.message||e))}};
const ok=(c,m)=>{if(!c)throw new Error(m||'assert')};
const eq=(a,b,m)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' expected '+JSON.stringify(b)+' got '+JSON.stringify(a))};
const U=r=>({username:r,role:r==='leader'?'leader':r==='admin'?'admin':r==='manager'?'manager':'employee',fullName:r});
const nav=u=>R(`amgNavVisible(${JSON.stringify(u)},${JSON.stringify(u.role)}).map(n=>n.key)`);
const allKeys=R('NAV_ITEMS.map(n=>n.key)');
const LD=U('leader'),NV=U('employee'),QD=U('manager'),AD=U('admin');
T('Tổ trưởng thấy mọi tab trừ Phân quyền & Quản trị hệ thống',()=>{
  const v=nav(LD); eq(allKeys.filter(k=>!v.includes(k)).sort(),['admin','perms']);
});
T('Tổ trưởng thấy ÍT NHẤT bằng Nhân viên (không thua quyền nhân viên)',()=>{
  const l=nav(LD); nav(NV).forEach(k=>ok(l.includes(k),'thiếu tab '+k));
});
T('Tổ trưởng có đủ 3 tab cũ + Tổng quan, Đơn hàng, Điều hành, Kho, Báo cáo, Bảo trì, Truy xuất',()=>{
  const l=nav(LD); ['machines','qc','staff','dashboard','orders','completed','ops','warehouse','reports','reports2','maintenance','training','trace','downtime'].forEach(k=>ok(l.includes(k),k));
});
T('Menu mỗi vai trò khớp Ma trận quyền: tab hiện ⇔ có quyền Xem ở phân hệ tương ứng',()=>{
  const mods=R('AMG_TAB_MODULE');
  for(const u of [LD,NV,QD,AD]){ const v=nav(u); for(const k of allKeys){ const m=mods[k]; const can=R(`amgCan(${JSON.stringify(u)},"v","${m}")`)||u.role==='admin'||u.role==='manager'&&m!=='quantri'; if(u.role==='leader'||u.role==='employee') ok(v.includes(k)===(can&&!['perms','admin'].includes(k)),u.role+':'+k); } }
});
T('amgTabAllowed: Tổ trưởng vào được các tab có quyền xem, bị chặn perms/admin/tab lạ',()=>{
  const a=k=>R(`amgTabAllowed(${JSON.stringify(LD)},"${k}")`);
  ['dashboard','orders','machines','completed','downtime','qc','staff','reports','ops','warehouse','maintenance','training','reports2','trace'].forEach(k=>ok(a(k),k));
  ['perms','admin','khong_co'].forEach(k=>ok(!a(k),k));
});
T('Quản đốc/Admin/Nhân viên không bị đổi hành vi',()=>{
  eq(allKeys.filter(k=>!nav(QD).includes(k)).sort(),['admin','perms']);
  eq(allKeys.filter(k=>!nav(NV).includes(k)).sort(),['admin','perms']);
  eq(nav(AD).length,allKeys.length);
});
T('Ma trận: Tổ trưởng không có quyền Quản trị, không có Xóa/Phê duyệt ở Tổng quan/Đơn hàng/Báo cáo',()=>{
  const c=(a,m)=>R(`amgCan(${JSON.stringify(LD)},"${a}","${m}")`);
  ok(!c('v','quantri'));['tong','don','baocao'].forEach(m=>{ok(c('v',m));['t','s','x','c','p'].forEach(a=>ok(!c(a,m),a+m))});
});
console.log(out.join('\n')+`\n${pass} pass, ${fail} fail`);process.exit(fail?1:0);
