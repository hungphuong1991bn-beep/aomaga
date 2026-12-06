/* ===================== QUẢN TRỊ HỆ THỐNG (v63) =====================
   Bố cục: thẻ trạng thái nhanh + thanh tab (Tài khoản · Đơn đã xóa · Dữ liệu & đồng bộ · Cập nhật · Nhật ký).
   Chức năng giữ nguyên (tài khoản, kiểm tra kết nối, sao lưu, nhập dữ liệu mẫu, trung tâm cập nhật, nhật ký); thêm quản lý "Đơn đã xóa" đầy đủ. */
function useRtdbStatus() {
  const [st, setSt] = React.useState(() => Object.assign({}, window.__rtdbStatus || {}));
  React.useEffect(() => (window.__rtdbSubscribe ? window.__rtdbSubscribe(s => setSt(Object.assign({}, s))) : undefined), []);
  return st;
}
function useDeletedOrderCount() {
  const [n, setN] = React.useState(0);
  React.useEffect(() => {
    let un = null;
    try { un = amgSnapDedup(window.__db.collection(FS.tombstones), s => setN(s.docs.map(d => d.data()).filter(t => t && t.status === "deleted" && !t.purged && (t.col || "orders") === "orders").length), () => {}); } catch (e) { /* chưa có dữ liệu */ }
    return () => { try { un && un(); } catch (e) { /* bỏ qua */ } };
  }, []);
  return n;
}
function AdStat({ icon: Icon, color, label, value, sub, onClick }) {
  return rkh(onClick ? "button" : "div", { type: onClick ? "button" : undefined, onClick, className: "mes-card ad-stat" + (onClick ? " ad-stat--btn" : "") },
    rkh("div", { className: "ad-ico", style: { background: color + "18", color } }, rkh(Icon, { size: 18 })),
    rkh("div", { className: "ad-stat-t" }, rkh("div", { className: "ad-stat-l" }, label), rkh("div", { className: "ad-stat-v", style: { color } }, value), sub ? rkh("div", { className: "od-sub" }, sub) : null));
}

/* ---------- Kết nối máy chủ ---------- */
function AdminSyncPanel() {
  const st = useRtdbStatus();
  const [res, setRes] = React.useState(null), [testing, setTesting] = React.useState(false);
  async function testConn() {
    setTesting(true); setRes({ tone: "info", text: "Đang kiểm tra kết nối..." });
    try {
      const r = await fetch(`${AMG_RTDB_URL.replace(/\/$/, "")}/amg.json?shallow=true`);
      setRes(r.ok ? { tone: "ok", text: "Kết nối thành công — máy chủ dữ liệu đọc được." } : { tone: "err", text: `Lỗi ${r.status} — kiểm tra Rules của Realtime Database.` });
    } catch (e) { setRes({ tone: "err", text: "Không kết nối được. Kiểm tra kết nối mạng." }); }
    setTesting(false);
  }
  const online = st.state === "online";
  const label = online ? "Đang đồng bộ" : st.state === "offline" ? "Mất kết nối" : st.state === "error" ? "Lỗi" : "Đang kết nối";
  const color = online ? COLORS.green : st.state === "connecting" ? COLORS.orange : COLORS.red;
  return rkh(AdPanel, { icon: ServerIcon, color: COLORS.orange, title: "Đồng bộ đa thiết bị — Firebase Realtime Database", desc: "Mọi thiết bị dùng chung một cơ sở dữ liệu: đơn hàng, sản lượng, điểm danh đồng bộ theo thời gian thực.",
    action: rkh(Button, { variant: "primary", onClick: testConn, disabled: testing }, testing ? rkh(Loader2, { size: 14 }) : rkh(CheckCircle2, { size: 14 }), testing ? " Đang kiểm tra..." : " Kiểm tra kết nối") },
    rkh("div", { className: "ad-kv" },
      rkh("div", null, rkh("span", { className: "amg-kv-l" }, "Trạng thái"), rkh("div", null, rkh("span", { className: "od-st", style: { background: color + "1a", color, borderColor: color + "40" } }, label))),
      rkh("div", { style: { minWidth: 0 } }, rkh("span", { className: "amg-kv-l" }, "Máy chủ dữ liệu"), rkh("div", { className: "mes-mono ad-url" }, AMG_RTDB_URL)),
      rkh("div", null, rkh("span", { className: "amg-kv-l" }, "Chờ gửi"), rkh("div", { className: "amg-kv-v" }, st.pending ? st.pending + " thay đổi" : "Không có"))),
    (st.readError || st.writeError) && rkh("div", { className: "ad-msg ad-msg--err" }, st.readError || st.writeError),
    res && rkh("div", { className: "ad-msg ad-msg--" + res.tone }, res.text));
}

/* ---------- Dữ liệu mẫu ---------- */
function AdminSeedPanel({ onResetSeedData }) {
  const { askConfirm } = useDialog();
  return rkh(AdPanel, { icon: RefreshCw, color: COLORS.red, title: "Nhập dữ liệu mẫu vào mục trống",
    desc: "Chỉ dùng khi một mục (đơn hàng / máy móc / nhân sự / phế liệu) hoàn toàn trống, để nạp bộ dữ liệu gốc (37 đơn hàng, 160 máy, 53 nhân viên từ báo cáo tháng 6/2026). Mục nào đã có dữ liệu được giữ nguyên, không bị xóa hay ghi đè; đơn đã xóa không được nhập lại. Không ảnh hưởng tài khoản đăng nhập.",
    action: rkh(Button, { variant: "danger", onClick: async () => { if (await askConfirm("Nhập dữ liệu mẫu vào các mục đang trống? Mục nào đã có dữ liệu sẽ được giữ nguyên.", { danger: false, confirmLabel: "Nhập dữ liệu" })) onResetSeedData(); } }, rkh(RefreshCw, { size: 14 }), " Nhập dữ liệu mẫu") });
}

/* ---------- Tài khoản & phân quyền ---------- */
function AdminAccountsPanel({ users, currentUser, onNew, onEdit, onDelete }) {
  const [q, setQ] = React.useState("");
  const t = q.trim().toLowerCase();
  const list = users.filter(u => !t || [u.username, u.fullName, u.team, amgRoleValueLabel(u.role)].some(v => String(v || "").toLowerCase().includes(t)));
  const roleColor = r => (r === "admin" ? COLORS.copper : r === "manager" ? COLORS.violet : COLORS.blue);
  return rkh("div", { className: "ad-stack" },
    rkh(AdPanel, { icon: Users, color: COLORS.violet, title: "Tài khoản & phân quyền", desc: `${users.length} tài khoản · Admin, Quản đốc, Nhân viên`, flush: true,
      action: rkh(Button, { variant: "primary", onClick: onNew }, rkh(Plus, { size: 14 }), " Tạo tài khoản") },
      rkh("div", { className: "ad-search ad-search--pad" }, rkh(Search, { size: 14 }), rkh("input", { className: "mes-input", placeholder: "Tìm tài khoản, họ tên, tổ, vai trò...", value: q, onChange: e => setQ(e.target.value) })),
      rkh("div", { className: "mes-scroll-x" }, rkh("table", { className: "mes-table ad-table" },
        rkh("thead", null, rkh("tr", null, ["Tài khoản đăng nhập", "Họ và tên", "Vai trò", "Tổ", ""].map((h, i) => rkh("th", { key: i }, h)))),
        rkh("tbody", null, list.length === 0 ? rkh("tr", null, rkh("td", { colSpan: 5, style: { textAlign: "center", color: COLORS.textFaint, padding: 22 } }, "Không tìm thấy tài khoản")) : list.map(u => rkh("tr", { key: u.username },
          rkh("td", null, rkh("div", { style: { display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" } },
            rkh("span", { className: "mes-mono", style: { fontWeight: 700, color: COLORS.copperBright } }, u.username),
            u.username === currentUser.username && rkh("span", { className: "od-chip" }, "bạn"),
            u.username.includes(" ") && rkh("span", { title: "Tên đăng nhập có khoảng trắng — cần gõ chính xác khi đăng nhập", style: { color: COLORS.amber } }, "⚠️"))),
          rkh("td", { style: { fontWeight: 600 } }, u.fullName),
          rkh("td", null, rkh("div", { style: { display: "flex", gap: 6, flexWrap: "wrap" } }, rkh(Badge, { color: roleColor(u.role) }, amgRoleValueLabel(u.role)), u.disabled && rkh(Badge, { color: COLORS.red }, "Đã khóa"))),
          rkh("td", null, u.team || "—"),
          rkh("td", { style: { width: 84 } }, rkh("div", { style: { display: "flex", gap: 4, justifyContent: "flex-end" } }, rkh(IconButton, { icon: Pencil, onClick: () => onEdit(u), title: "Sửa" }), rkh(IconButton, { icon: Trash2, danger: true, onClick: () => onDelete(u), title: "Xóa" }))))))))),
    rkh(LegacyAccountsPanel, { users, onRemoved: () => {} }));
}

/* ---------- Nhật ký theo dõi chỉnh sửa ---------- */
const AMG_AUDIT_TYPES = [["order_add", "Thêm đơn hàng"], ["order_update", "Sửa đơn hàng"], ["order_delete", "Xóa đơn hàng"], ["order_restore", "Khôi phục đơn đã xóa"], ["order_purge", "Dọn đơn đã xóa"], ["production_entry", "Nhập sản lượng"], ["machine_update", "Cập nhật máy móc"], ["scrap_add", "Ghi nhận phế liệu"], ["staff_update", "Nhân sự"], ["user_update", "Tài khoản"], ["sync_blocked_deleted", "Chặn ghi đơn đã xóa"], ["sync_conflict", "Xung đột đồng bộ"]];
function AdminAuditPanel({ auditLog }) {
  const [type, setType] = React.useState("all"), [q, setQ] = React.useState(""), [limit, setLimit] = React.useState(100);
  const t = q.trim().toLowerCase();
  const rows = auditLog.filter(a => (type === "all" || a.type === type) && (!t || [a.user, a.detail, a.targetId].some(v => String(v || "").toLowerCase().includes(t))));
  const known = new Set(AMG_AUDIT_TYPES.map(x => x[0]));
  const extra = [...new Set(auditLog.map(a => a.type).filter(x => x && !known.has(x)))];
  const tone = ty => (/delete|purge|blocked/.test(ty || "") ? COLORS.red : /restore/.test(ty || "") ? COLORS.green : /conflict/.test(ty || "") ? COLORS.amber : COLORS.blue);
  const tlabel = ty => (AMG_AUDIT_TYPES.find(x => x[0] === ty) || [0, ty || "—"])[1];
  return rkh(AdPanel, { icon: History, color: COLORS.blue, title: "Nhật ký theo dõi chỉnh sửa", desc: `${auditLog.length} bản ghi`, flush: true,
    action: rkh("select", { className: "mes-input", style: { width: 230 }, value: type, onChange: e => { setType(e.target.value); setLimit(100); } },
      rkh("option", { value: "all" }, "Tất cả hoạt động"), AMG_AUDIT_TYPES.map(([v, l]) => rkh("option", { key: v, value: v }, l)), extra.map(v => rkh("option", { key: v, value: v }, v))) },
    rkh("div", { className: "ad-search ad-search--pad" }, rkh(Search, { size: 14 }), rkh("input", { className: "mes-input", placeholder: "Tìm theo người thực hiện hoặc nội dung...", value: q, onChange: e => { setQ(e.target.value); setLimit(100); } })),
    rows.length === 0 ? rkh(EmptyState, { icon: History, title: "Chưa có hoạt động nào" }) : rkh("div", { className: "mes-scroll-x" }, rkh("table", { className: "mes-table ad-table" },
      rkh("thead", null, rkh("tr", null, ["Thời gian", "Người thực hiện", "Loại", "Nội dung"].map(h => rkh("th", { key: h }, h)))),
      rkh("tbody", null, rows.slice(0, limit).map(a => rkh("tr", { key: a.id },
        rkh("td", { className: "mes-mono", style: { whiteSpace: "nowrap", color: COLORS.textFaint, fontSize: FZ(12) } }, fmtDateTime(a.ts)),
        rkh("td", { style: { fontWeight: 600, whiteSpace: "nowrap" } }, a.user),
        rkh("td", null, rkh(Badge, { color: tone(a.type) }, tlabel(a.type))),
        rkh("td", { style: { color: COLORS.textDim } }, a.detail)))))),
    rows.length > limit && rkh("div", { className: "ad-more" }, rkh(Button, { size: "sm", onClick: () => setLimit(l => l + 200) }, `Xem thêm (${rows.length - limit} bản ghi nữa)`)));
}

function AdminPage({ users, auditLog, currentUser, onAddUser, onUpdateUser, onDeleteUser, onResetSeedData }) {
  const { askConfirm, showAlert } = useDialog();
  const [modal, setModal] = React.useState(null);
  const [tab, setTabState] = React.useState(() => window.__amgAdminTab || "accounts");
  const setTab = k => { window.__amgAdminTab = k; setTabState(k); };
  const st = useRtdbStatus(), deleted = useDeletedOrderCount();
  const adminCount = users.filter(u => u.role === "admin").length;
  async function handleDelete(u) {
    if (u.username === currentUser.username) { showAlert("Bạn không thể xóa tài khoản đang đăng nhập."); return; }
    if (u.role === "admin" && adminCount <= 1) { showAlert("Phải có ít nhất một quản trị viên."); return; }
    if (await askConfirm(`Xóa tài khoản ${u.username}?`, { danger: true, confirmLabel: "Xóa" })) { try { await onDeleteUser(u.username); } catch (e) { showAlert(e.message || String(e)); } }
  }
  const online = st.state === "online";
  const syncColor = online ? COLORS.green : st.state === "connecting" ? COLORS.orange : COLORS.red;
  const tabs = [["accounts", "Tài khoản", users.length, Users], ["deleted", "Đơn đã xóa", deleted, RotateCcwIcon], ["data", "Dữ liệu & đồng bộ", null, DatabaseIcon], ["update", "Cập nhật", null, Download], ["audit", "Nhật ký", auditLog.length, History]];
  return rkh("div", { className: "mes-page ad-root" },
    rkh(SectionHeading, { eyebrow: "Quản trị hệ thống", title: "Trung tâm quản trị", subtitle: "AOMAGA VIỆT NAM · MES · Phiên bản v" + ((window.AMG_OTA && window.AMG_OTA.info().version) || (typeof AMG_CONFIG !== "undefined" ? AMG_CONFIG.version : "")), icon: ShieldCheck, iconColor: COLORS.violet, action: tab === "update" ? null : rkh(AmgBrandLogo, { height: 44 }) }),
    rkh("div", { className: "ad-stats" },
      rkh(AdStat, { icon: ServerIcon, color: syncColor, label: "Máy chủ dữ liệu", value: online ? "Đang đồng bộ" : st.state === "offline" ? "Mất kết nối" : st.state === "error" ? "Lỗi" : "Đang kết nối", sub: st.pending ? st.pending + " thay đổi chờ gửi" : "Không có thay đổi chờ gửi", onClick: () => setTab("data") }),
      rkh(AdStat, { icon: Users, color: COLORS.violet, label: "Tài khoản", value: users.length, sub: adminCount + " quản trị viên", onClick: () => setTab("accounts") }),
      rkh(AdStat, { icon: RotateCcwIcon, color: deleted ? COLORS.orange : COLORS.textFaint, label: "Đơn có thể khôi phục", value: deleted, sub: "Dấu xóa trên máy chủ", onClick: () => setTab("deleted") }),
      rkh(AdStat, { icon: History, color: COLORS.blue, label: "Nhật ký", value: auditLog.length, sub: "Bản ghi chỉnh sửa", onClick: () => setTab("audit") })),
    rkh("div", { className: "ad-tabs", role: "tablist" }, tabs.map(([k, l, n, Ic]) => rkh("button", { key: k, type: "button", role: "tab", "aria-selected": tab === k, "data-tab": k, className: "ad-tab" + (tab === k ? " is-on" : ""), onClick: () => setTab(k) }, rkh(Ic, { size: 15 }), l, n !== null && n !== undefined && rkh("span", { className: "ad-tab-n" }, n)))),
    tab === "accounts" && rkh(AdminAccountsPanel, { users, currentUser, onNew: () => setModal({ data: { username: "", fullName: "", role: "employee", team: "" }, isNew: true }), onEdit: u => setModal({ data: u, isNew: false }), onDelete: handleDelete }),
    tab === "deleted" && rkh(DeletedOrdersCard, null),
    tab === "data" && rkh("div", { className: "ad-stack" }, rkh(AdminSyncPanel, null), rkh(BackupCard, null), rkh(AdminSeedPanel, { onResetSeedData })),
    tab === "update" && rkh(UpdateCenterCard, null),
    tab === "audit" && rkh(AdminAuditPanel, { auditLog }),
    modal && rkh(UserFormModal, { initial: modal.data, isNew: modal.isNew, onClose: () => setModal(null), onSave: (payload, isNew) => (isNew ? onAddUser(payload) : onUpdateUser(payload)) }));
}
