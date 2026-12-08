/* ===================== PHÂN QUYỀN (v45) =====================
   Hai lớp, cùng một nguồn sự thật:
   1) amgCheckWrite  : quy tắc GHI DỮ LIỆU hiện hành (tương đương hành vi v44) — được cổng ghi (guard.js) áp dụng ở tầng dữ liệu.
   2) amgCan         : ma trận 3 vai trò × 10 phân hệ × 6 hành động cho các phân hệ mới (Giai đoạn 4 trở đi).
   v46: 3 vai trò (Admin / Quản đốc / Nhân viên) suy trực tiếp từ trường role của tài khoản. */
const AMG_ROLES = {
  qt: "Admin",
  qd: "Quản đốc",
  tt: "Tổ trưởng",
  nv: "Nhân viên"
};
// v=xem t=thêm s=sửa x=xóa c=xác nhận p=phê duyệt
const AMG_MODULES = ["tong", "don", "dieuhanh", "may", "kho", "qc", "nhansu", "dung", "baocao", "quantri"];
/* v46 — 3 vai trò:
   Admin    : toàn quyền, kể cả lập tài khoản và phân quyền (phân hệ "quantri").
   Quản đốc : toàn quyền sử dụng mọi phân hệ, TRỪ phân quyền và lập tài khoản.
   Nhân viên: XEM tất cả các tab; ĐIỀU KHIỂN Kế hoạch sản xuất (phân đơn vào máy, bắt đầu/tạm dừng/kết thúc lệnh)
              và NHẬP số liệu sản xuất. Không tạo/sửa/xóa đơn, không sửa nhân sự, không vào quản trị. */
/* v75 — thêm vai trò TỔ TRƯỞNG (role "leader"): CHỈ vào 3 tab Kế hoạch sản xuất · Chất lượng & phế liệu · Nhân sự (mục Điểm danh – Chấm công).
   Thứ tự cột = AMG_MODULES. Ma trận chỉ là TRẦN quyền; phạm vi tổ (scopeStages / team) được kiểm tra thêm ở amgCheckWrite và lớp ghi luồng sản xuất.
   Tổ trưởng không có quyền Xóa (x) / Phê duyệt (p) ở bất kỳ phân hệ nào và không có phân hệ Tổng quan, Đơn hàng, Kho, Báo cáo, Quản trị. */
const AMG_MATRIX = {
  qt: ["vtsxcp", "vtsxcp", "vtsxcp", "vtsxcp", "vtsxcp", "vtsxcp", "vtsxcp", "vtsxcp", "vtsxcp", "vtsxcp"],
  qd: ["vtsxcp", "vtsxcp", "vtsxcp", "vtsxcp", "vtsxcp", "vtsxcp", "vtsxcp", "vtsxcp", "vtsxcp", ""],
  tt: ["v", "v", "vtsc", "vtsc", "vtsc", "vts", "vtcp", "vtcp", "v", ""],
  nv: ["vt", "v", "vtsc", "vts", "v", "v", "v", "v", "v", ""]
};
// Giá trị role lưu trong tài khoản: "admin" | "manager" (Quản đốc) | "employee" (Nhân viên). Mọi giá trị cũ/lạ → Nhân viên (quyền thấp nhất).
const AMG_ROLE_LABEL_BY_VALUE = { admin: "Admin", manager: "Quản đốc", leader: "Tổ trưởng", employee: "Nhân viên" };
function amgRoleOf(user) {
  if (!user) return null;
  if (user.role === "admin") return "qt";
  if (user.role === "manager") return "qd";
  if (user.role === "leader") return "tt";
  return "nv";
}

/* ---------- v75: TỔ TRƯỞNG — phạm vi tab, phạm vi công đoạn/tổ ---------- */
// v75.2: Tổ trưởng KHÔNG còn bị giới hạn 3 tab — quyền xem từng tab lấy đúng từ MA TRẬN QUYỀN (AMG_MATRIX, cột "v" của vai trò Tổ trưởng).
// AMG_TAB_MODULE: tab trên menu → phân hệ trong ma trận. Tab quản trị (perms/admin) → "quantri" (Tổ trưởng không có quyền).
const AMG_TAB_MODULE = { dashboard: "tong", orders: "don", completed: "don", machines: "dieuhanh", ops: "dieuhanh", downtime: "dung", maintenance: "dung", qc: "qc", trace: "qc", warehouse: "kho", staff: "nhansu", training: "nhansu", reports: "baocao", reports2: "baocao", perms: "quantri", admin: "quantri" };
function amgIsLeader(user) { return !!user && user.role === "leader"; }
// Các công đoạn (STAGES.key) mà Tổ trưởng được thao tác. Mảng rỗng = chưa được giao phạm vi → chỉ xem.
function amgLeaderStages(user) {
  if (!amgIsLeader(user)) return null;
  return Array.isArray(user.scopeStages) ? user.scopeStages.filter(k => typeof k === "string") : [];
}
// Công đoạn này có nằm trong phạm vi thao tác của người dùng không? Admin/Quản đốc/Nhân viên: không giới hạn (giữ nguyên hành vi cũ).
function amgInStageScope(user, stageKey) {
  if (!user) return false;
  return true; // v75.1: Tổ trưởng thao tác được MỌI công đoạn (không còn giới hạn phạm vi tổ)
}
// Tổ (TEAMS) của Tổ trưởng cho Nhân sự. Vai trò khác: null = không giới hạn.
function amgLeaderTeam(user) { return null; } // v75.1: không giới hạn theo tổ
function amgTabAllowed(user, tab) {
  if (!user) return false;
  if (amgIsLeader(user)) { const m = AMG_TAB_MODULE[tab]; return !!m && amgCan(user, "v", m); } // v75.2: theo ma trận quyền (Tổ trưởng: mọi tab trừ Quản trị)
  return true;
}
function amgDefaultTab(user) { return "dashboard"; }
/* Hồ sơ TIN CẬY của người đang thao tác: vai trò/tổ/phạm vi luôn lấy lại từ danh sách tài khoản thật trên máy chủ (window.__AMG_USERS_LIVE, do ứng dụng cập nhật
   mỗi khi dữ liệu tài khoản đổi) chứ không tin đối tượng window.__AMG_USER mà người dùng có thể sửa trong trình duyệt (vd. đổi role thành "admin").
   Không có danh sách tài khoản (chạy cục bộ/chưa nạp) → dùng đúng đối tượng truyền vào (hành vi cũ). Có danh sách mà không tìm thấy tài khoản → dùng đối tượng truyền vào (tương thích đăng nhập dự phòng). */
function amgTrustedUser(user) {
  if (!user) return user;
  const live = window.__AMG_USERS_LIVE;
  if (!Array.isArray(live) || live.length === 0) return user;
  const me = live.find(x => String(x.username || "").toLowerCase() === String(user.username || "").toLowerCase());
  if (!me) return user; // tài khoản không có trong danh sách (đăng nhập dự phòng/cục bộ): giữ hành vi cũ — xem ghi chú giới hạn bảo mật trong báo cáo
  if (me.disabled) return { username: me.username, fullName: me.fullName, role: "none", __disabled: true };
  return Object.assign({}, user, { role: me.role, team: me.team || "", scopeStages: me.scopeStages || [], fullName: me.fullName || user.fullName });
}
// Admin hoặc Quản đốc: toàn quyền sử dụng (trừ tài khoản/phân quyền)
function amgIsPower(user) {
  return !!user && (user.role === "admin" || user.role === "manager");
}
// Chỉ Admin: lập tài khoản, phân quyền
function amgIsRoot(user) {
  return !!user && user.role === "admin";
}
// Quyền theo ma trận. action: v|t|s|x|c|p
function amgCan(user, action, moduleKey) {
  const r = amgRoleOf(user);
  const i = AMG_MODULES.indexOf(moduleKey);
  if (!r || i < 0) return false;
  return AMG_MATRIX[r][i].indexOf(action) > -1;
}
/* Quy tắc ghi dữ liệu hiện hành.
   op: "set" | "update" | "delete" | "add" ; trả về { ok, reason }.
   Giữ đúng hành vi v44: quản trị toàn quyền; nhân viên nhập số liệu như cũ,
   nhưng KHÔNG được xóa dữ liệu gốc, không sửa tài khoản. */
/* v75 — Quy tắc GHI của Tổ trưởng: danh sách cho phép (mặc định TỪ CHỐI). Chỉ ghi được dữ liệu thuộc phạm vi tổ/công đoạn được giao.
   Dùng dữ liệu "sống" do ứng dụng cập nhật (window.__AMG_*_LIVE) để so sánh bản ghi trước/sau — không tin nội dung người dùng gửi lên. */
const AMG_LEADER_ORDER_KEYS = ["stages", "finishedDone", "finishedShort", "openRunIds", "annealBatchIds", "productionStartedAt", "stageComplete", "version", "updatedAt", "updatedBy"];
const AMG_LEADER_MACHINE_KEYS = ["activeRunId", "lastRunId", "activeBatchId", "lastBatchId", "version", "updatedAt", "updatedBy"];
function amgLiveFind(listName, id) {
  const l = window[listName];
  if (!Array.isArray(l)) return null;
  return l.find(x => x && (x.id === id)) || null;
}
function amgCheckLeaderWrite(user, col, op, docId, data, prev) {
  const deny = reason => ({ ok: false, reason: "Tổ trưởng: " + reason });
  const scopeMsg = k => `công đoạn "${(typeof STAGE_MAP !== "undefined" && STAGE_MAP[k] && STAGE_MAP[k].label) || k}" nằm ngoài tổ được giao`;
  const keys = data && typeof data === "object" ? Object.keys(data) : [];
  switch (col) {
    case "auditLog":
      return op === "set" || op === "add" ? { ok: true } : deny("không được sửa/xóa nhật ký");
    case "sessions":
    case "meta":
      return { ok: true };
    case "downtimeEvents":
      return op === "delete" ? deny("không được xóa sổ lịch sử dừng máy") : { ok: true };
    case "orders": {
      if (op === "delete" || op === "add") return deny("không được tạo/xóa đơn hàng");
      const bad = keys.filter(k => AMG_LEADER_ORDER_KEYS.indexOf(k) < 0);
      if (bad.length) return deny("không được sửa thông tin/quy trình đơn hàng (" + bad.join(", ") + ")");
      const cur = amgLiveFind("__AMG_ORDERS_LIVE", docId);
      if (cur && data) {
        const same = (a, b) => JSON.stringify(a || {}) === JSON.stringify(b || {});
        const diffKeys = (a, b) => { const o = {}; Object.keys(Object.assign({}, a, b)).forEach(k => { if (JSON.stringify((a || {})[k]) !== JSON.stringify((b || {})[k])) o[k] = 1; }); return Object.keys(o); };
        if (data.stages && !same(data.stages, cur.stages)) { const out = diffKeys(data.stages, cur.stages).find(k => !amgInStageScope(user, k)); if (out) return deny(scopeMsg(out)); }
        if (data.stageComplete && !same(data.stageComplete, cur.stageComplete)) { const out = diffKeys(data.stageComplete, cur.stageComplete).find(k => !amgInStageScope(user, k)); if (out) return deny(scopeMsg(out)); }
      }
      return { ok: true };
    }
    case "machines": {
      if (op === "delete" || op === "add") return deny("không được thêm/xóa máy");
      const bad = keys.filter(k => AMG_LEADER_MACHINE_KEYS.indexOf(k) < 0);
      return bad.length ? deny("không được sửa thông tin/trạng thái máy (" + bad.join(", ") + ")") : { ok: true };
    }
    case "productionRuns": {
      if (op === "delete") return deny("không được xóa lệnh sản xuất");
      const cur = amgLiveFind("__AMG_RUNS_LIVE", docId);
      const sk = (data && data.stageKey) || (cur && cur.stageKey);
      if (data && data.stageKey && cur && cur.stageKey && data.stageKey !== cur.stageKey) return deny("không được đổi công đoạn của lệnh");
      return { ok: true };
    }
    case "annealBatches": // v81: mẻ ủ nhiệt — Tổ trưởng lập/sửa/kết thúc được, không được xóa (mẻ hủy vẫn nằm trong lịch sử)
      return op === "delete" ? deny("không được xóa mẻ ủ") : { ok: true };
    case "productionEntries": {
      if (op === "delete") return deny("không được xóa lượt sản lượng");
      const cur = amgLiveFind("__AMG_ENTRIES_LIVE", docId);
      if (cur) return deny("không được sửa lượt sản lượng đã ghi (chỉ Admin/Quản đốc)");
      const sk = data && data.stageKey;
      return sk && !(data && data.voided) ? { ok: true } : deny(sk ? "không được ghi lượt đã hủy" : "thiếu công đoạn");
    }
    case "stageHandovers": {
      if (op === "delete") return deny("không được xóa phiếu bàn giao");
      // So sánh phiếu trước/sau: mọi phiếu bị thay đổi phải thuộc công đoạn giao hoặc nhận trong phạm vi tổ
      const before = {}; ((prev && prev.slips) || []).forEach(sl => { before[sl.id] = JSON.stringify(sl); });
      const slips = (data && data.slips) || [];
      const changed = slips.filter(sl => before[sl.id] !== JSON.stringify(sl));
      if (changed.some(sl => !amgInStageScope(user, sl.fromStage) && !amgInStageScope(user, sl.toStage))) return deny("phiếu bàn giao nằm ngoài tổ được giao");
      if (prev && slips.length < ((prev.slips) || []).length) return deny("không được xóa phiếu bàn giao");
      if (data && prev && (data.mode !== prev.mode || JSON.stringify(data.base || {}) !== JSON.stringify(prev.base || {}))) return deny("không được bật/tắt kiểm soát bàn giao của đơn");
      return { ok: true };
    }
    case "scrap": {
      if (op === "delete") return deny("không được xóa ghi nhận phế liệu");
      const cur = amgLiveFind("__AMG_SCRAP_LIVE", docId);
      const sk = (data && data.stage) || (cur && cur.stage);
      return sk || cur ? { ok: true } : deny("thiếu công đoạn");
    }
    case "attendance": {
      // Chỉ điểm danh nhân viên thuộc tổ của mình: mọi mục nhân viên bị thay đổi phải có staff.team trùng tổ của Tổ trưởng
      const team = amgLeaderTeam(user);
      if (op === "delete") return deny("không được xóa bảng điểm danh");
      const before = prev || (window.__AMG_ATT_LIVE && window.__AMG_ATT_LIVE[docId]) || {};
      const after = data || {};
      const staffList = window.__AMG_STAFF_LIVE || [];
      return { ok: true }; // v75.1: điểm danh mọi nhân viên
    }
    case "staff": {
      // Nhân sự: Tổ trưởng được sửa hồ sơ/điểm danh nhưng KHÔNG thêm, KHÔNG xóa nhân viên (chỉ Admin)
      if (op === "delete") return deny("không được xóa nhân viên (chỉ Admin)");
      const exists = op !== "add" && (window.__AMG_STAFF_LIVE || []).some(x => x.id === docId);
      return exists ? { ok: true } : deny("không được thêm nhân viên (chỉ Admin)");
    }
    default:
      return null; // các bộ dữ liệu còn lại: xét theo ma trận quyền ở amgCheckWrite
  }
}
function amgCheckWrite(user, col, op, docId, data, prev) {
  user = amgTrustedUser(user);
  if (user && (user.__disabled || user.role === "none")) return { ok: false, reason: "Tài khoản đã bị khóa" };
  if (!user) {
    // Chỉ cho phép khi chạy offline (gieo dữ liệu lần đầu trước khi đăng nhập)
    return window.__isOfflineDb ? { ok: true } : { ok: false, reason: "Chưa đăng nhập" };
  }
  // Tài khoản & phân quyền: chỉ Admin. Quản đốc dùng mọi dữ liệu khác như Admin.
  // v60: dấu xóa / lịch sử khôi phục chỉ do lớp đồng bộ ghi (xóa đơn, khôi phục có kiểm soát) — không ai (kể cả Admin) ghi tay qua db.collection()
  if (col === "tombstones" || col === "tombstoneLog") return { ok: false, reason: "Dấu xóa chỉ do hệ thống ghi (xóa đơn / khôi phục có kiểm soát)" };
  if (col === "users") return amgIsRoot(user) ? { ok: true } : { ok: false, reason: "Chỉ Admin được lập/sửa/xóa tài khoản và phân quyền" };
  if (amgIsPower(user)) return { ok: true };
  if (amgIsLeader(user)) { const lr = amgCheckLeaderWrite(user, col, op, docId, data, prev); if (lr) return lr; }
  // v81: mẻ ủ nhiệt — ghi theo quyền Điều hành sản xuất; KHÔNG ai ngoài Admin/Quản đốc được xóa (đã trả về ở trên cho nhóm quyền cao)
  if (col === "annealBatches") {
    if (op === "delete") return { ok: false, reason: "Mẻ ủ không được xóa — hãy Hủy mẻ để giữ lịch sử" };
    return amgCan(user, "s", "dieuhanh") || amgCan(user, "t", "dieuhanh") ? { ok: true } : { ok: false, reason: "Chức vụ của bạn không có quyền ghi mẻ ủ" };
  }
  // Bộ dữ liệu mới: theo ma trận chức vụ × phân hệ
  const meta = typeof AMG_COLLECTIONS !== "undefined" ? AMG_COLLECTIONS[col] : null;
  if (meta) {
    const need = op === "delete" ? ["x"] : op === "add" ? ["t"] : op === "update" ? ["s"] : ["t", "s"];
    if (!need.some(a => amgCan(user, a, meta.mod))) return { ok: false, reason: `Chức vụ ${AMG_ROLES[amgRoleOf(user)]} không có quyền ${op === "delete" ? "xóa" : "ghi"} ${meta.label.toLowerCase()}` };
    // Bước phê duyệt: chỉ người có quyền "phê duyệt" mới chuyển sang trạng thái chốt
    const st = data && data.status;
    const approveNeeds = { ncr: ["dong", "qc"], lots: ["dat", "qc"], overtime: ["da_duyet", "nhansu"] };
    const an = approveNeeds[col];
    if (an && st === an[0] && !amgCan(user, "p", an[1])) return { ok: false, reason: "Bước này cần quyền phê duyệt" };
    return { ok: true };
  }
  switch (col) {
    case "users":
      return { ok: false, reason: "Chỉ quản trị viên được thay đổi tài khoản" };
    case "schedule":
      // Lịch làm việc (v58 GĐ3): chỉ Admin/Quản đốc (đã trả về ở trên) hoặc người có quyền sửa phân hệ Nhân sự
      return amgCan(user, op === "delete" ? "x" : "s", "nhansu") ? { ok: true } : { ok: false, reason: "Chỉ người có quyền sửa Nhân sự được thay đổi lịch làm việc" };
    case "downtimeEvents":
      return op === "delete" ? { ok: false, reason: "Sổ lịch sử dừng máy không được xóa" } : { ok: true };
    case "downtimeSettings":
      return { ok: false, reason: "Chỉ Quản trị viên / Quản đốc được cài đặt ngưỡng cảnh báo dừng máy" };
    case "auditLog":
      return op === "set" || op === "add" ? { ok: true } : { ok: false, reason: "Chỉ quản trị viên được sửa/xóa lượt nhập" };
    case "orders":
    case "machines":
    case "staff":
    case "scrap":
      return op === "delete" ? { ok: false, reason: "Chỉ quản trị viên được xóa" } : { ok: true };
    default:
      return { ok: true };
  }
}
