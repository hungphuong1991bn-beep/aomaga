/* ===================== BẢO MẬT & CẤU HÌNH (v45) ===================== */
// legacyLogin: cho phép đăng nhập dự phòng bằng băm SHA-256 khi Firebase Auth không phản hồi
// hoặc tài khoản chưa có trong Auth. Tắt (false) sau khi cả 11 tài khoản đã có trong Firebase Auth.
const AMG_CONFIG = {
  version: "48",
  legacyLogin: true,
  // Ca làm việc (giờ tạm, cần xác nhận với xưởng). Ứng dụng hiện chỉ có Ca Ngày / Ca Đêm.
  shifts: { ngay: { from: "06:00", to: "18:00" } }
};
async function sha256Hex(text) {
  const bytes = new TextEncoder().encode(text);
  const buf = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, "0")).join("");
}

/* ===================== PHIÊN ĐĂNG NHẬP BỀN (v61) =====================
   Trước v61 phiên chỉ là useState → mỗi lần mở lại phải nhập mật khẩu. Ứng dụng KHÔNG dùng Firebase Auth (xác thực bằng băm SHA-256 trong bộ "users"),
   nên phiên được tạo riêng, an toàn hơn việc lưu mật khẩu:
   - Sau đăng nhập đúng: sinh MÃ PHIÊN ngẫu nhiên 256-bit. Trên thiết bị chỉ lưu mã (không lưu mật khẩu/băm mật khẩu) ở khóa amg_mes_session_v1.
   - Trên máy chủ chỉ lưu BĂM của mã: /amg/sessions/<sha256(mã)> { username, thiết bị, ... } → lộ dữ liệu máy chủ cũng không dùng được mã.
   - Mở lại: đọc mã → băm → máy chủ còn bản ghi phiên + tài khoản còn tồn tại, không bị khóa → vào thẳng, theo hồ sơ/quyền MỚI NHẤT trên máy chủ.
   - Mất mạng: dùng hồ sơ trong bản lưu trên máy (tối đa AMG_SESSION_OFFLINE_DAYS ngày); có mạng lại thì đối chiếu với máy chủ.
   - Thu hồi: đăng xuất (xóa bản ghi phiên), Admin khóa/xóa tài khoản/đổi mật khẩu (xóa mọi phiên của tài khoản đó) → mọi thiết bị thoát ở lần đối chiếu kế tiếp.
   - KHÔNG BAO GIỜ tự đăng xuất vì lỗi mạng/đồng bộ/làm mới cache: chỉ thoát khi có bằng chứng từ MÁY CHỦ (phiên bị xóa, tài khoản khóa/xóa). */
const AMG_SESSION_KEY = "amg_mes_session_v1";
const AMG_SESSION_OFFLINE_DAYS = 30;
function amgSessionLocal() { try { const r = localStorage.getItem(AMG_SESSION_KEY); const o = r ? JSON.parse(r) : null; return o && o.t && o.u ? o : null; } catch (e) { return null; } }
function amgSessionClearLocal() { try { localStorage.removeItem(AMG_SESSION_KEY); } catch (e) {} }
async function amgSessionHash(token) { return sha256Hex("amg-session:" + token); }
function amgNewSessionToken() { const b = new Uint8Array(32); crypto.getRandomValues(b); return Array.from(b).map(x => x.toString(16).padStart(2, "0")).join(""); }
async function amgSessionCreate(username) {
  const token = amgNewSessionToken(), id = await amgSessionHash(token);
  const dev = window.__rtdbDevice ? window.__rtdbDevice() : { id: "", label: "" };
  try { localStorage.setItem(AMG_SESSION_KEY, JSON.stringify({ t: token, u: username, c: Date.now(), v: 1 })); } catch (e) { return null; }
  try { await db.collection("sessions").doc(id).set({ id, username, device: dev.id, deviceLabel: dev.label, createdAt: new Date().toISOString(), lastSeen: new Date().toISOString() }); } catch (e) { /* vẫn đăng nhập được; phiên chỉ có trên máy này */ }
  return id;
}
// Trả về { profile } khi khôi phục được; { reason, message } khi phiên không còn hợp lệ (đã xóa mã trên máy); {} khi không có phiên.
async function amgSessionRestore(users) {
  const loc = amgSessionLocal(); if (!loc) return {};
  const id = await amgSessionHash(loc.t);
  const confirmed = window.__rtdbServerConfirmed ? (window.__rtdbServerConfirmed() || (window.__rtdbWaitServer ? await window.__rtdbWaitServer(3000) : false)) : true;
  const u = (users || []).find(x => String(x.username || "").toLowerCase() === String(loc.u).toLowerCase());
  const bye = (reason, message) => { amgSessionClearLocal(); return { reason, message }; };
  if (confirmed) {
    const s = await db.collection("sessions").doc(id).get();
    if (!s.exists()) return bye("revoked", "Phiên đăng nhập đã bị thu hồi hoặc đăng xuất. Vui lòng đăng nhập lại.");
    if (!u) return bye("missing", "Tài khoản không còn tồn tại. Liên hệ Admin.");
  } else {
    // chưa nối được máy chủ: dùng hồ sơ đã lưu trên máy trong thời hạn cho phép; khi máy chủ xác nhận sẽ đối chiếu lại (amgSessionWatch)
    if (!u) return {};
    if (Date.now() - (loc.c || 0) > AMG_SESSION_OFFLINE_DAYS * 86400000 && !confirmed) return {};
  }
  if (u.disabled) return bye("disabled", "Tài khoản đã bị khóa. Liên hệ Admin.");
  // gia hạn dấu "lần dùng gần nhất" tối đa mỗi 6 giờ (không ghi liên tục)
  try { const s2 = await db.collection("sessions").doc(id).get(); const d = s2.exists() ? s2.data() : null; if (d && Date.now() - new Date(d.lastSeen || 0).getTime() > 6 * 3600000) db.collection("sessions").doc(id).update({ lastSeen: new Date().toISOString() }); } catch (e) {}
  const { pwHash, ...profile } = u;
  return { profile };
}
async function amgSessionEnd() {
  const loc = amgSessionLocal(); amgSessionClearLocal();
  if (!loc) return;
  try { await db.collection("sessions").doc(await amgSessionHash(loc.t)).delete(); } catch (e) {}
}
// Admin khóa/xóa tài khoản hoặc đổi mật khẩu → xóa mọi phiên của tài khoản đó trên máy chủ (mọi thiết bị thoát ở lần đối chiếu kế tiếp)
async function amgSessionsRevokeUser(username) {
  try {
    const snap = await db.collection("sessions").get();
    const mine = snap.docs.filter(d => String(d.data().username || "").toLowerCase() === String(username).toLowerCase());
    if (!mine.length) return 0;
    const b = db.batch(); mine.forEach(d => b.delete(db.collection("sessions").doc(d.id))); await b.commit();
    return mine.length;
  } catch (e) { return 0; }
}
// Theo dõi: chỉ gọi onEnd khi MÁY CHỦ đã xác nhận và bản ghi phiên không còn (không thoát vì mất mạng/đang chờ gửi).
function amgSessionWatch(onEnd) {
  const loc = amgSessionLocal(); if (!loc) return () => {};
  let id = null, stopped = false;
  amgSessionHash(loc.t).then(h => { id = h; });
  const un = db.collection("sessions").onSnapshot(s => {
    if (stopped || !id) return;
    if (!(window.__rtdbServerConfirmed && window.__rtdbServerConfirmed())) return;
    const q = window.__rtdbQueueInfo ? window.__rtdbQueueInfo() : { pending: 0 };
    if (q.pending > 0) return;
    if (!s.docs.some(d => d.id === id)) { stopped = true; amgSessionClearLocal(); onEnd("Phiên đăng nhập đã bị thu hồi (đăng xuất từ thiết bị khác hoặc Admin). Vui lòng đăng nhập lại."); }
  }, () => {});
  return () => { stopped = true; un && un(); };
}
