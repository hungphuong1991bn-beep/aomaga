/* Kiểm thử trong ỨNG DỤNG THẬT (App + lớp dữ liệu giả lập): phiên đăng nhập và tab đang xem được giữ qua lần đổi phiên bản,
   nhưng chỉ khi có phiếu trao tay hợp lệ; tài khoản bị khoá/không tồn tại không được khôi phục; không phiếu thì vẫn bắt đăng nhập. */
const {load}=require('./harness');
let pass=0,fail=0; const ok=(n,c,x)=>{ if(c){pass++;console.log('PASS '+n);}else{fail++;console.log('FAIL '+n+(x?' :: '+x:''));} };
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function boot(handoff){
  const t=load(); const w=t.w;
  w.__db.__seed('users','u_admin',{username:'admin',role:'admin',fullName:'Quản trị',pwHash:'x'});
  w.__db.__seed('users','u_nv',{username:'nv1',role:'employee',fullName:'Nhân viên 1',pwHash:'x'});
  w.__db.__seed('users','u_off',{username:'khoa',role:'employee',fullName:'Bị khoá',pwHash:'x',disabled:true});
  if(handoff) w.sessionStorage.setItem('amg_ota_handoff',JSON.stringify(handoff));
  w.__rootEl=w.document.getElementById('root'); // core/boot.js đã tự dựng ứng dụng thật vào #root khi nạp trang
  for(let i=0;i<40&&!(w.__rootEl.querySelector('input[type=password]')||w.__AMG_USER);i++) await sleep(100);
  await sleep(300);
  return {t,w,html:w.__rootEl.innerHTML};
}
(async()=>{
  let r=await boot(null);
  ok('H1. Không có phiếu trao tay → vẫn hiện màn hình đăng nhập (hành vi cũ giữ nguyên)', !!r.w.__rootEl.querySelector('input[type=password]') && !r.w.__AMG_USER);
  r=await boot({u:'nv1',tab:'machines',t:Date.now(),from:'a'});
  ok('H2. Có phiếu hợp lệ → vào thẳng, không hiện đăng nhập, đúng người dùng', !r.w.__rootEl.querySelector('input[type=password]') && r.w.__AMG_USER && r.w.__AMG_USER.username==='nv1', JSON.stringify(r.w.__AMG_USER));
  ok('H3. Không để lại mật khẩu/băm trong phiên khôi phục', r.w.__AMG_USER && !('pwHash' in r.w.__AMG_USER) && !('password' in r.w.__AMG_USER));
  ok('H4. Phiếu bị xoá sau khi dùng (không dùng lại được)', r.w.sessionStorage.getItem('amg_ota_handoff')===null);
  ok('H5. Sau khi đổi phiên bản luôn về tab Tổng quan (không giữ tab cũ)', r.w.__AMG_TAB==='dashboard', r.w.__AMG_TAB);
  r=await boot({u:'khoa',tab:'',t:Date.now(),from:'a'});
  ok('H6. Tài khoản đã bị khoá → KHÔNG khôi phục, hiện đăng nhập', !!r.w.__rootEl.querySelector('input[type=password]') && !r.w.__AMG_USER);
  r=await boot({u:'khong-co',tab:'',t:Date.now(),from:'a'});
  ok('H7. Tài khoản không tồn tại → không khôi phục', !!r.w.__rootEl.querySelector('input[type=password]') && !r.w.__AMG_USER);
  r=await boot({u:'admin',tab:'',t:Date.now()-10*60*1000,from:'a'});
  ok('H8. Phiếu quá hạn → không khôi phục', !!r.w.__rootEl.querySelector('input[type=password]') && !r.w.__AMG_USER);
  console.log(`\n${pass} pass, ${fail} fail`); process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL (ngoại lệ) :: '+(e.stack||e));process.exit(1);});
