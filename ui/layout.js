/* ===================== LAYOUT: SIDEBAR + TOPBAR (v49) =====================
   Sidebar: logo cố định phía trên · danh sách menu (CHỈ vùng này cuộn) · nút thu gọn cố định phía dưới.
   Menu được nhóm theo NAV_GROUPS; chỉ hiện những mục thật sự có trong NAV_ITEMS mà người dùng có quyền xem.
   Cuộn độc lập: .mes-sb-nav { overflow-y:auto; min-height:0; overscroll-behavior:contain } nằm trong khung flex cột;
   vùng nội dung (.mes-content-scroll) là một khối anh em riêng nên lăn chuột trên Sidebar không thể làm nội dung cuộn theo. */
const AMG_NAV_ORDER = ["dashboard", "orders", "completed", "machines", "ops", "downtime", "qc", "trace", "warehouse", "staff", "training", "reports", "reports2", "maintenance", "perms", "admin"];
function amgNavVisible(currentUser, role) {
  return NAV_ITEMS.filter(n => n.roles.includes(role) && (!n.mod || amgIsPower(currentUser) || amgCan(currentUser, "v", n.mod)) && amgTabAllowed(currentUser, n.key)); // v75.2: menu bám đúng ma trận quyền (Tổ trưởng xem được mọi tab trừ Quản trị)
}
// Danh sách nhóm đã lọc quyền, theo thứ tự cố định (dùng cho Sidebar và kiểm thử)
function amgNavGroups(currentUser, role) {
  const vis = amgNavVisible(currentUser, role);
  const rank = k => { const i = AMG_NAV_ORDER.indexOf(k); return i < 0 ? 99 : i; };
  return NAV_GROUPS.map(g => ({ key: g.key, label: g.label, items: vis.filter(n => n.group === g.key).sort((a, b) => rank(a.key) - rank(b.key)) })).filter(g => g.items.length > 0);
}
/* Thanh điều hướng dưới (chỉ hiện trên mobile): tối đa 4 mục được phép + nút mở toàn bộ menu */
const AMG_BOTTOM_TABS = [["dashboard", "Tổng quan"], ["orders", "Đơn hàng"], ["machines", "Kế hoạch"], ["completed", "Hoàn thành"], ["ops", "Điều hành"], ["downtime", "Dừng máy"], ["qc", "Chất lượng"]];
function AmgBottomNav({ active, onChange, currentUser, onMore }) {
  const vis = amgNavVisible(currentUser, currentUser.role);
  const tabs = AMG_BOTTOM_TABS.map(([key, short]) => { const n = vis.find(x => x.key === key); return n && { key, short, icon: n.icon }; }).filter(Boolean).slice(0, 4);
  const item = (key, label, Icon, on, click) => React.createElement("button", { key, type: "button", className: "amg-bnav-item" + (on ? " is-active" : ""), "aria-current": on ? "page" : undefined, onClick: click },
    React.createElement("span", null, React.createElement(Icon, { size: 20 })), label);
  return React.createElement("nav", { className: "amg-bnav mes-no-print", "aria-label": "Điều hướng nhanh" },
    tabs.map(t => item(t.key, t.short, t.icon, active === t.key, () => onChange(t.key))),
    item("more", "Thêm", AmgMoreIcon, !tabs.some(t => t.key === active), onMore));
}
function AmgMoreIcon({ size }) {
  return React.createElement("svg", { width: size, height: size, viewBox: "0 0 24 24", fill: "currentColor", "aria-hidden": true },
    [5, 12, 19].map(x => React.createElement("circle", { key: x, cx: x, cy: 12, r: 2 })));
}
function amgNavMeta(tabKey) {
  const it = NAV_ITEMS.find(n => n.key === tabKey);
  const g = it && NAV_GROUPS.find(x => x.key === it.group);
  return { label: it ? it.label : "", group: g ? g.label : "" };
}

function Sidebar({
  active,
  onChange,
  role,
  currentUser,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile
}) {
  const h = React.createElement;
  const [tip, setTip] = useState(null);
  const groups = useMemo(() => amgNavGroups(currentUser, role), [currentUser, role]);
  const showTip = (e, label) => {
    if (!collapsed) return;
    const r = e.currentTarget.getBoundingClientRect();
    setTip({ label, top: r.top + r.height / 2, left: r.right + 10 });
  };
  const hideTip = () => setTip(null);
  return h("aside", {
    className: "mes-sidebar" + (collapsed ? " mes-sidebar--collapsed" : "") + (mobileOpen ? " mes-sidebar--open" : ""),
    "aria-label": "Điều hướng chính"
  },
  h("div", { className: "mes-sb-head" },
    h("div", { className: "mes-sb-logo" }, h("img", { src: LOGO_DATA_URI, alt: "AOMAGA", style: { width: "100%", height: "100%", objectFit: "contain" } })),
    h("div", { className: "mes-sb-brand" }, h("b", { className: "mes-display" }, "AOMAGA"), h("span", null, "VIỆT NAM · MES")),
    h("button", { onClick: onCloseMobile, className: "mes-sidebar-close mes-btn-ghost", "aria-label": "Đóng menu", style: { border: "none", background: "transparent", color: "rgba(255,255,255,.75)", cursor: "pointer", padding: 6, alignItems: "center" } }, h(X, { size: 20 }))),
  h("nav", { className: "mes-sb-nav", onScroll: hideTip },
    groups.map(g => h("div", { key: g.key, className: "mes-sb-group", role: "group", "aria-label": g.label },
      h("div", { className: "mes-sb-title" }, g.label),
      g.items.map(item => {
        const isActive = active === item.key;
        const Icon = item.icon;
        return h("button", {
          key: item.key,
          onClick: () => { hideTip(); onChange(item.key); },
          onMouseEnter: e => showTip(e, item.label),
          onMouseLeave: hideTip,
          onFocus: e => showTip(e, item.label),
          onBlur: hideTip,
          title: collapsed ? undefined : item.label,
          "aria-label": item.label,
          "aria-current": isActive ? "page" : undefined,
          className: "mes-nav-item" + (isActive ? " is-active" : "")
        }, h(Icon, { size: 18 }), h("span", null, item.label));
      })))),
  h("div", { className: "mes-sb-photo", "aria-hidden": "true", style: { backgroundImage: `url(${LOGIN_FULL_BG_DATA_URI})` } },
    h("div", { className: "mes-sb-photo-t" }, h("b", null, "AOMAGA MES"), h("i", null, "Kiến tạo nhà máy thông minh"))),
  h("div", { className: "mes-sb-foot" },
    h("button", { onClick: onToggleCollapse, className: "mes-sb-collapse", title: collapsed ? "Mở rộng menu" : "Thu gọn menu", "aria-label": collapsed ? "Mở rộng menu" : "Thu gọn menu", "aria-expanded": !collapsed },
      collapsed ? h(ChevronRight, { size: 16 }) : h(React.Fragment, null, h(ChevronDown, { size: 16, style: { transform: "rotate(90deg)" } }), "Thu gọn"))),
  tip && collapsed && h("div", { className: "mes-sb-tip", style: { top: tip.top, left: tip.left }, role: "tooltip" }, tip.label));
}

// Danh sách cảnh báo tính từ dữ liệu thật; chỉ tính lại khi dữ liệu nguồn đổi (không tính lại mỗi lần vẽ lại cả ứng dụng)
function useAlerts(orders, machines, attendance, extra) {
  return useMemo(() => amgComputeAlerts({ orders, machines, attendance, extra }), [orders, machines, attendance, extra]);
}

const AMG_WEEKDAYS = ["Chủ nhật", "Thứ hai", "Thứ ba", "Thứ tư", "Thứ năm", "Thứ sáu", "Thứ bảy"];
// Đồng hồ thời gian thực: bộ đếm riêng của giao diện (1 giây/lần), KHÔNG ghi gì lên Firebase; chỉ component này vẽ lại mỗi giây.
function HeaderClock() {
  const h = React.createElement;
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const id = setInterval(() => setNow(new Date()), 1000); return () => clearInterval(id); }, []);
  const p = n => String(n).padStart(2, "0");
  const shift = amgCurrentShift(now);
  return h("div", { className: "mes-clock", title: `Ca hiện tại theo giờ máy (${shift.range})` },
    h("div", { className: "mes-clock-td" },
      h("div", { className: "mes-clock-time mes-mono", "data-testid": "clock" }, `${p(now.getHours())}:${p(now.getMinutes())}:${p(now.getSeconds())}`),
      h("div", { className: "mes-clock-date" }, `${AMG_WEEKDAYS[now.getDay()]}, ${p(now.getDate())}/${p(now.getMonth() + 1)}/${now.getFullYear()}`)),
    h("span", { className: "mes-topbar-shift mes-clock-shift" }, shift.label));
}
// Trạng thái đồng bộ lấy từ lớp dữ liệu thật (SSE + hàng đợi ghi), không phải từ việc giao diện vừa vẽ xong.
// v59: bấm vào chỉ báo để xem chi tiết (hàng đợi, lần đồng bộ cuối), xử lý xung đột, gửi lại thao tác bị từ chối. Vẫn chỉ MỘT chỉ báo đồng bộ toàn cục.
function amgShowVal(v) { try { if (v === undefined) return "(trống)"; const t = typeof v === "string" ? v : JSON.stringify(v); return t.length > 60 ? t.slice(0, 57) + "…" : t; } catch (e) { return "?"; } }
function SyncPanel({ st, v, onClose }) {
  const h = React.createElement;
  const [, bump] = useState(0);
  const api = window;
  const conflicts = api.__rtdbConflicts ? api.__rtdbConflicts() : [];
  const failed = api.__rtdbFailed ? api.__rtdbFailed() : [];
  const dev = api.__rtdbDevice ? api.__rtdbDevice() : null;
  const hm = ms => { if (!ms) return "—"; const d = new Date(ms), p = n => String(n).padStart(2, "0"); return `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`; };
  const row = (k, val) => h("div", { key: k, style: { display: "flex", justifyContent: "space-between", gap: 12, padding: "3px 0", fontSize: 12 } }, h("span", { style: { color: "var(--c-faint, #64748b)" } }, k), h("b", null, val));
  const btn = (label, fn, key) => h("button", { key, onClick: () => { try { fn(); } catch (e) {} bump(n => n + 1); }, className: "mes-btn", style: { padding: "3px 8px", fontSize: 11 } }, label);
  return h("div", { className: "mes-syncpanel", role: "dialog", "aria-label": "Chi tiết đồng bộ", "data-testid": "sync-panel" },
    h("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 } }, h("b", { style: { fontSize: 13 } }, "Trạng thái đồng bộ"), h("button", { onClick: onClose, "aria-label": "Đóng", className: "mes-iconbtn" }, "✕")),
    row("Trạng thái", v.label), row("Đồng bộ lần cuối", hm(st.lastSync)), row("Đang chờ gửi", String(st.pending || 0)), row("Đã gửi (phiên này)", String(st.sent || 0)),
    row("Bị máy chủ từ chối", String(st.failed || 0)), row("Xung đột cần kiểm tra", String(st.conflicts || 0)), dev ? row("Thiết bị này", dev.label + " · " + String(dev.id).slice(-6)) : null,
    conflicts.length ? h("div", { style: { marginTop: 8, borderTop: "1px solid var(--c-border2, rgba(0,0,0,.1))", paddingTop: 6 } },
      h("div", { style: { fontSize: 12, fontWeight: 700, marginBottom: 4 } }, "Xung đột — máy chủ đang giữ giá trị của người khác, chưa bị ghi đè"),
      conflicts.slice(0, 20).map(c => h("div", { key: c.id, style: { fontSize: 12, padding: "4px 0", borderBottom: "1px dashed var(--c-border2, rgba(0,0,0,.1))" } },
        h("div", null, h("b", null, c.col + "/" + c.docId), " · trường ", h("b", null, c.field)),
        h("div", null, "Của bạn: ", amgShowVal(c.mine)), h("div", null, "Trên máy chủ: ", amgShowVal(c.theirs)),
        h("div", { style: { display: "flex", gap: 6, marginTop: 3 } }, btn("Giữ bản máy chủ", () => api.__rtdbResolveConflict(c.id, "theirs"), "t"), btn("Dùng giá trị của tôi", () => api.__rtdbResolveConflict(c.id, "mine"), "m"))))) : null,
    failed.length ? h("div", { style: { marginTop: 8, borderTop: "1px solid var(--c-border2, rgba(0,0,0,.1))", paddingTop: 6 } },
      h("div", { style: { fontSize: 12, fontWeight: 700, marginBottom: 4 } }, "Thao tác bị máy chủ từ chối (đang được giữ lại)"),
      failed.slice(0, 20).map(f => h("div", { key: f.id, style: { fontSize: 12, padding: "4px 0", borderBottom: "1px dashed var(--c-border2, rgba(0,0,0,.1))" } },
        h("div", null, f.targets), h("div", { style: { opacity: .75 } }, f.reason + " · " + hm(f.ts)),
        h("div", { style: { display: "flex", gap: 6, marginTop: 3 } }, btn("Gửi lại", () => api.__rtdbRetryFailed(f.id), "r"), btn("Bỏ", () => api.__rtdbDiscardFailed(f.id), "d"))))) : null,
    h("div", { style: { marginTop: 8 } }, btn("Đồng bộ lại ngay", () => api.__rtdbResync && api.__rtdbResync(), "s")));
}
// v69 — Chấm sáng đồng bộ realtime (Global Header, DUY NHẤT một bản). Trạng thái lấy từ lớp dữ liệu thật (luồng SSE tới Firebase Realtime Database,
// sự kiện online/offline của trình duyệt, keep-alive của máy chủ) qua amgSyncView — KHÔNG dùng setInterval giả lập, KHÔNG suy ra online chỉ vì trang đang mở.
// Chỉ có một bộ hẹn giờ một lần (setTimeout) để đánh giá lại khi luồng im lặng quá hạn, và một bộ hẹn giờ tắt nhãn "vừa nhận cập nhật".
const AMG_SYNC_COLOR = { online: "green", syncing: "blue", connecting: "amber", offline: "red", error: "red", attention: "amber" };
function SyncBadge() {
  const h = React.createElement;
  const [st, setSt] = useState(() => Object.assign({}, window.__rtdbStatus || {}));
  const [, tick] = useState(0);
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState(null);
  const wrapRef = useRef(null);
  const prevPhase = useRef(null);
  useEffect(() => {
    if (!window.__rtdbSubscribe) return;
    setSt(Object.assign({}, window.__rtdbStatus));
    return window.__rtdbSubscribe(x => setSt(Object.assign({}, x)));
  }, []);
  useEffect(() => { if (!st.lastRemote) return; const id = setTimeout(() => tick(n => n + 1), 4100); return () => clearTimeout(id); }, [st.lastRemote]);
  // Đánh giá lại đúng thời điểm luồng quá hạn im lặng (không dò định kỳ)
  useEffect(() => {
    if (!st.lastAlive || st.state !== "online") return;
    const wait = st.lastAlive + 90000 - Date.now() + 50;
    if (wait <= 0) return;
    const id = setTimeout(() => tick(n => n + 1), wait);
    return () => clearTimeout(id);
  }, [st.lastAlive, st.state]);
  useEffect(() => {
    if (!open) return;
    const away = e => { if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false); };
    const esc = e => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", away); document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", away); document.removeEventListener("keydown", esc); };
  }, [open]);
  const v = amgSyncView(st, Date.now());
  const phase = v.phase || "online";
  // Thông báo khi MẤT kết nối / KẾT NỐI LẠI (chỉ khi chuyển trạng thái thật, không báo lúc mở ứng dụng)
  useEffect(() => {
    const prev = prevPhase.current; prevPhase.current = phase;
    if (!prev || prev === phase) return;
    const down = p => p === "offline" || p === "error";
    let n = null;
    if (down(phase) && !down(prev)) n = { tone: "err", text: phase === "offline" ? "Mất kết nối máy chủ. Dữ liệu được giữ trên máy và sẽ tự gửi khi có mạng." : "Có lỗi đồng bộ với máy chủ. Chạm vào chỉ báo đồng bộ để xem chi tiết." };
    else if (down(prev) && (phase === "online" || phase === "syncing")) n = { tone: "ok", text: "Đã kết nối lại máy chủ. Dữ liệu đang được đồng bộ." };
    if (!n) return;
    setNote(n);
    const id = setTimeout(() => setNote(null), n.tone === "ok" ? 4500 : 7000);
    return () => clearTimeout(id);
  }, [phase]);
  const col = COLORS[AMG_SYNC_COLOR[phase]] || COLORS.green;
  return h("span", { ref: wrapRef, style: { position: "relative", display: "inline-flex", flexShrink: 0 } },
    h("button", { type: "button", className: "mes-sync mes-sync--" + v.key + " mes-sync--" + phase, title: v.title, role: "status", "aria-live": "polite", "aria-label": v.label + (v.sub ? ". " + v.sub : ""), "data-sync": v.key, "data-sync-phase": phase, "aria-expanded": open, onClick: () => setOpen(o => !o), style: { color: col, borderColor: col + "55", background: col + "14" } },
      h("span", { className: "mes-sync-dot", "aria-hidden": "true", style: { background: col } }),
      h("span", { className: "mes-sync-text" }, h("b", null, v.label), v.sub ? h("small", null, v.sub) : null)),
    open ? h(SyncPanel, { st, v, onClose: () => setOpen(false) }) : null,
    note ? h("div", { className: "mes-sync-toast mes-sync-toast--" + note.tone, role: "status", "aria-live": "polite", "data-testid": "sync-toast", onClick: () => setNote(null) }, h("span", { className: "mes-sync-dot", "aria-hidden": "true", style: { background: note.tone === "ok" ? COLORS.green : COLORS.red } }), note.text) : null);
}
// Tìm kiếm toàn hệ thống: Ctrl/⌘+K mở, ESC đóng, ↑↓ chọn, Enter mở đúng tab + đúng bản ghi.
function GlobalSearch({ index, onPick }) {
  const h = React.createElement;
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [act, setAct] = useState(0);
  const inputRef = useRef(null);
  useEffect(() => {
    const f = e => { if ((e.ctrlKey || e.metaKey) && String(e.key).toLowerCase() === "k") { e.preventDefault(); setOpen(true); setTimeout(() => inputRef.current && inputRef.current.focus(), 0); } };
    window.addEventListener("keydown", f);
    return () => window.removeEventListener("keydown", f);
  }, []);
  const res = useMemo(() => (q.trim() ? amgSearchRun(index, q, 6) : null), [index, q]);
  const flat = useMemo(() => (res ? res.groups.reduce((a, g) => a.concat(g.items), []) : []), [res]);
  useEffect(() => { setAct(0); }, [q]);
  const close = () => { setOpen(false); if (inputRef.current) inputRef.current.blur(); };
  const pick = it => { if (!it) return; close(); setQ(""); onPick(it); };
  const onKey = e => {
    if (e.key === "Escape") { e.preventDefault(); close(); }
    else if (e.key === "ArrowDown") { e.preventDefault(); setAct(i => Math.min(flat.length - 1, i + 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setAct(i => Math.max(0, i - 1)); }
    else if (e.key === "Enter") { e.preventDefault(); pick(flat[act]); }
  };
  let n = -1;
  return h("div", { className: "mes-gsearch", role: "search" },
    open && h("div", { style: { position: "fixed", inset: 0, zIndex: 90 }, onClick: close }),
    h("div", { className: "mes-gsearch-box" + (open ? " is-open" : "") },
      h(Search, { size: 15, style: { color: COLORS.textFaint, flexShrink: 0 } }),
      h("input", { ref: inputRef, className: "mes-gsearch-input", value: q, placeholder: "Tìm đơn, khách hàng, máy, nhân sự…", "aria-label": "Tìm kiếm toàn hệ thống (Ctrl+K)", autoComplete: "off", onFocus: () => setOpen(true), onChange: e => { setQ(e.target.value); setOpen(true); }, onKeyDown: onKey }),
      h("kbd", { className: "mes-gsearch-kbd" }, "Ctrl K")),
    open && q.trim() && h("div", { className: "mes-card mes-gsearch-panel", style: { boxShadow: AMG_SHADOW.lg } },
      res && res.total === 0 && h("div", { className: "mes-gsearch-empty" }, `Không tìm thấy kết quả cho “${q.trim()}”. Thử tên khách hàng, mã máy hoặc tên nhân viên.`),
      res && res.groups.map(g => h("div", { key: g.key, className: "mes-gsearch-group" },
        h("div", { className: "mes-gsearch-gh" }, `${g.label} (${g.count})`),
        g.items.map(it => { n++; const idx = n; return h("button", { key: g.key + it.id, className: "mes-gsearch-item" + (idx === act ? " is-active" : ""), onMouseEnter: () => setAct(idx), onClick: () => pick(it) },
          h("span", { className: "mes-gsearch-t" }, it.title), it.sub ? h("span", { className: "mes-gsearch-s" }, it.sub) : null); })))));
}

function TopBar({
  currentUser,
  onLogout,
  pageTitle,
  groupLabel,
  onRefresh,
  onOpenMobileNav,
  onToggleSidebar,
  collapsed,
  theme,
  onToggleTheme,
  orders,
  machines,
  attendance,
  extra,
  onNavigate,
  onNavigateFocus,
  searchOrders,
  searchRuns,
  searchStaff
}) {
  const h = React.createElement;
  const [bellOpen, setBellOpen] = useState(false);
  const roleKey = amgRoleOf(currentUser);
  const roleLabel = AMG_ROLES[roleKey] || "";
  const unit = amgIsPower(currentUser) ? "" : currentUser.team ? `Tổ ${currentUser.team}` : "";
  const list = useAlerts(orders, machines, attendance, extra);
  const LV = { err: COLORS.red, warn: COLORS.amber, info: COLORS.blue };
  // Chỉ mục tìm kiếm dựng từ dữ liệu ĐÃ có trong bộ nhớ; chỉ gồm các tab người dùng được xem
  const allowedTabs = useMemo(() => amgNavVisible(currentUser, currentUser.role).map(n => n.key), [currentUser]);
  const index = useMemo(() => amgBuildSearchIndex({ orders: searchOrders || orders, runs: searchRuns, machines, staff: searchStaff, extra, allowedTabs }), [searchOrders, orders, searchRuns, machines, searchStaff, extra, allowedTabs]);
  const go = it => { const f = Object.assign({ id: it.id }, it.focus); if (onNavigateFocus) onNavigateFocus(it.tab, f); else if (onNavigate) onNavigate(it.tab); };
  const sync = () => { try { if (window.__rtdbResync) window.__rtdbResync(); } catch (e) {} if (onRefresh) onRefresh(); };
  return h("header", { className: "mes-topbar" },
    h("div", { className: "mes-topbar-left", style: { display: "flex", alignItems: "center", gap: 10, minWidth: 0 } },
      h("button", { onClick: onOpenMobileNav, className: "mes-btn mes-btn-ghost mes-hamburger-btn", "aria-label": "Mở menu", style: { padding: 8, flexShrink: 0 } }, h(Menu, { size: 19 })),
      h("button", { onClick: onToggleSidebar, className: "mes-iconbtn mes-collapse-btn", title: collapsed ? "Mở rộng menu" : "Thu gọn menu", "aria-label": collapsed ? "Mở rộng menu" : "Thu gọn menu", "aria-expanded": !collapsed }, h(Menu, { size: 17 })),
      h("div", { className: "mes-topbar-crumb" }, groupLabel ? h("small", null, groupLabel) : null, h("b", { className: "mes-display" }, pageTitle))),
    h(GlobalSearch, { index, onPick: go }),
    h("div", { className: "mes-topbar-right", style: { display: "flex", alignItems: "center", gap: 8, flexShrink: 0 } },
      h(HeaderClock, null),
      h(SyncBadge, null),
      h("div", { style: { position: "relative" } },
        h("button", { onClick: () => setBellOpen(o => !o), className: "mes-iconbtn", title: "Thông báo", "aria-label": `Thông báo, ${list.length} mục`, "aria-expanded": bellOpen, style: { position: "relative" } },
          h(Bell, { size: 17 }),
          list.length > 0 && h("span", { style: { position: "absolute", top: -5, right: -5, minWidth: 18, height: 18, borderRadius: 999, background: COLORS.red, color: "#fff", fontSize: FZ(11), fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center", padding: "0 4px" } }, list.length > 99 ? "99+" : list.length)),
        bellOpen && h("div", { style: { position: "fixed", inset: 0, zIndex: 90 }, onClick: () => setBellOpen(false) }),
        bellOpen && h("div", { className: "mes-card", style: { position: "absolute", right: 0, top: 42, width: 360, maxWidth: "90vw", boxShadow: AMG_SHADOW.lg, zIndex: 100, overflow: "hidden" } },
          h("div", { style: { padding: "11px 14px", fontSize: FZ(AMG_TYPE.md), fontWeight: 700, borderBottom: `1px solid ${COLORS.border}`, color: COLORS.text } }, `Cảnh báo cần xử lý (${list.length})`),
          list.length === 0 && h("div", { style: { padding: 16, fontSize: FZ(AMG_TYPE.sm), color: COLORS.textDim } }, "Không có cảnh báo từ dữ liệu hiện có."),
          h("div", { style: { maxHeight: "60vh", overflowY: "auto", overscrollBehavior: "contain" } },
            list.map(a => h("button", { key: a.id, onClick: () => { setBellOpen(false); onNavigate && onNavigate(a.tab); }, className: "dx-alert" },
              h("span", { className: "dx-alert-dot", style: { background: LV[a.level] } }),
              h("span", { style: { minWidth: 0 } }, h("span", { className: "dx-alert-t", style: { display: "block" } }, a.title), a.detail ? h("span", { className: "dx-alert-d", style: { display: "block" } }, a.detail) : null)))))),
      h("button", { onClick: onToggleTheme, title: theme === "dark" ? "Chuyển sang giao diện sáng" : "Chuyển sang giao diện tối", "aria-label": "Đổi giao diện sáng/tối", className: "mes-iconbtn" }, theme === "dark" ? h(SunIcon, { size: 16 }) : h(MoonIcon, { size: 16 })),
      h("button", { onClick: sync, title: "Đồng bộ ngay: nối lại luồng dữ liệu và gửi các thay đổi đang chờ", "aria-label": "Đồng bộ dữ liệu ngay", className: "mes-iconbtn" }, h(RefreshCw, { size: 15 })),
      h("div", { className: "mes-topbar-divider", style: { width: 1, height: 24, background: COLORS.border, margin: "0 4px" } }),
      h("div", { className: "mes-topbar-user", style: { textAlign: "right", lineHeight: 1.25 } },
        h("div", { style: { fontSize: FZ(AMG_TYPE.md), fontWeight: 600, color: COLORS.text } }, currentUser.fullName),
        h("div", { style: { fontSize: FZ(AMG_TYPE.xs), color: COLORS.textFaint } }, [roleLabel, unit].filter(Boolean).join(" · "))),
      h("div", { style: { width: 34, height: 34, borderRadius: 999, background: amgIsPower(currentUser) ? COLORS.copper : COLORS.blue, display: "flex", alignItems: "center", justifyContent: "center", fontSize: FZ(AMG_TYPE.md), fontWeight: 700, color: "#FFFFFF", flexShrink: 0 } }, (currentUser.fullName || "?").trim().charAt(0).toUpperCase()),
      h(IconButton, { icon: History, onClick: () => window.dispatchEvent(new Event("amg-releases-open")), title: "Lịch sử phiên bản" }),
      h(IconButton, { icon: LogOut, onClick: onLogout, title: "Đăng xuất" })));
}

/* ===================== THANH THÔNG BÁO CẬP NHẬT PHIÊN BẢN TOÀN APP (v71) =====================
   Nằm giữa Global Header và vùng nội dung, hiện ở MỌI tab; không che Header/Sidebar/nút chức năng.
   KHÔNG có hệ thống cập nhật riêng: chỉ đọc/điều khiển lớp cập nhật sẵn có core/ota.js (window.AMG_OTA) — cùng bộ kiểm tra an toàn,
   cùng chữ ký/khôi phục ở lớp native, cùng Service Worker ở bản Web. Mọi số liệu là thật:
   - Phiên bản hiện tại: AMG_OTA.info().version · Phiên bản mới / Release Notes: con trỏ kênh đã ký (native) hoặc ota/channels/*.json (Web).
   - Trạng thái: Đang tải (kèm % thật khi lớp dưới báo được số tệp) → Đã tải, chờ cập nhật → (bấm) Cập nhật ngay.
   - "Để sau": nhớ theo đúng bản phát hành (không hiện lại sau khi tải lại trang); báo lại khi có bản MỚI HƠN hoặc sau 4 giờ.
   - An toàn: "Cập nhật ngay" bị từ chối khi còn thay đổi chưa gửi / đang mở hộp thoại / đang gõ dở (AMG_OTA.isSafe). Phiên đăng nhập được trao tay qua lần tải lại. */
function amgUpdNotes(notes) {
  const seen = {}, out = [];
  (notes || []).forEach(n => {
    const t = typeof ucNoteText === "function" ? ucNoteText(n) : { text: String(n || "").trim(), generic: false };
    if (!t.text || t.generic || seen[t.text]) return;
    seen[t.text] = 1; out.push(t.text);
  });
  return out;
}
function UpdateDetailModal({ onClose, cur, next, status, notes }) {
  const h = React.createElement;
  const [hist, setHist] = useState(null);
  useEffect(() => {
    let live = true;
    const OTA = window.AMG_OTA;
    if (!OTA || !OTA.fetchRemote) { setHist({ err: "Không đọc được máy chủ phát hành.", items: [] }); return; }
    OTA.fetchRemote().then(a => { if (live) setHist({ items: (a.history || []).slice(0, 8) }); }).catch(e => { if (live) setHist({ err: "Không đọc được lịch sử phát hành (" + (e && e.message ? e.message : "lỗi mạng") + ").", items: [] }); });
    return () => { live = false; };
  }, []);
  const when = v => { try { const d = v ? new Date(v) : null; return d && !isNaN(d) ? d.toLocaleString("vi-VN") : "—"; } catch (e) { return "—"; } };
  const kv = (k, v) => h("div", { key: k, className: "amg-upd-kv" }, h("span", null, k), h("b", null, v));
  return h(Modal, { title: "Chi tiết phiên bản mới", onClose, width: 640 },
    h("div", { className: "mes-card", style: { padding: "6px 14px", marginBottom: 12 } }, kv("Phiên bản hiện tại", cur || "—"), kv("Phiên bản mới", next || "—"), kv("Trạng thái", status)),
    h("div", { className: "amg-upd-h" }, "NỘI DUNG CẬP NHẬT"),
    window.AMG_RELEASES && window.AMG_RELEASES.get(next) ? h("div", { className: "rl-scroll" }, h(ReleaseBody, { rel: window.AMG_RELEASES.get(next) })) : notes.length ? h("ul", { className: "amg-upd-notes" }, notes.map((t, i) => h("li", { key: i }, t))) : h("div", { className: "amg-upd-muted" }, "Bản phát hành này chưa có mô tả chi tiết."),
    h("div", { className: "amg-upd-h", style: { marginTop: 14 } }, "LỊCH SỬ THAY ĐỔI PHIÊN BẢN"),
    hist === null ? h("div", { className: "amg-upd-muted" }, "Đang đọc từ máy chủ phát hành…") :
      hist.items.length === 0 ? h("div", { className: "amg-upd-muted" }, hist.err || "Máy chủ phát hành chưa có lịch sử.") :
        h("div", { style: { display: "grid", gap: 8, maxHeight: 280, overflowY: "auto" } }, hist.items.map((it, i) => {
          const ns = amgUpdNotes(it.notes).slice(0, 4);
          return h("div", { key: (it.id || "") + i, className: "amg-upd-hist" },
            h("div", null, h("b", null, "v" + (it.version || "?")), h("span", { className: "amg-upd-muted" }, " · " + when(it.ts || it.builtAt))),
            ns.length ? h("ul", { className: "amg-upd-notes" }, ns.map((t, j) => h("li", { key: j }, t))) : null);
        })),
    h("div", { style: { marginTop: 14, display: "flex", justifyContent: "flex-end" } }, h(Button, { onClick: onClose }, "Đóng")));
}
function UpdateBanner() {
  const h = React.createElement;
  const OTA = window.AMG_OTA;
  const [, bump] = useState(0);
  const [detail, setDetail] = useState(false);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!OTA) return;
    window.__AMG_BANNER_UI = true;
    try { const old = document.getElementById("amg-ota-bar"); if (old) old.remove(); } catch (e) { /* bỏ qua */ }
    const un = OTA.subscribe(() => bump(n => n + 1));
    const t = setInterval(() => bump(n => n + 1), 5000); // đánh giá lại: hết hạn "Để sau", điều kiện an toàn
    return () => { un(); clearInterval(t); window.__AMG_BANNER_UI = false; };
  }, []);
  if (!OTA) return null;
  // v78: bản BẮT BUỘC do Global Update Manager (core/forceupdate.js) xử lý bằng cửa sổ khóa toàn màn hình — thanh này (có "Để sau") không hiện
  if (window.AMG_FORCE && window.AMG_FORCE.isMandatoryPending && window.AMG_FORCE.isMandatoryPending()) return null;
  const st = OTA.getState() || {}, prog = OTA.getProgress ? OTA.getProgress() : { phase: "idle" };
  const staged = st.staged || null;
  const downloading = !staged && prog.phase === "downloading";
  const waiting = !!staged && !OTA.isSnoozed(staged);
  if (!downloading && !waiting) return null;
  const info = OTA.info(), safe = OTA.isSafe();
  const cur = info.version ? "v" + info.version : "—";
  const nv = staged ? staged.version : prog.version;
  const next = nv && nv !== "mới" ? "v" + nv : "đang xác định…";
  const notes = amgUpdNotes(staged ? staged.notes : []);
  const pct = downloading && prog.total > 0 ? Math.min(100, Math.round(prog.done / prog.total * 100)) : null;
  const status = downloading ? (pct === null ? "Đang tải" : `Đang tải ${pct}%`) : safe.safe ? "Đã tải — chờ cập nhật" : "Chờ cập nhật";
  const tone = downloading ? "var(--amg-upd-blue, #78AEF2)" : "#7BE3A4";
  const apply = () => {
    if (busy) return;
    setBusy(true); setMsg("");
    OTA.applyNow().then(r => {
      if (r && r.status === "unsafe") setMsg("Chưa thể cập nhật: " + (r.reasons && r.reasons.length ? r.reasons.join("; ") : "còn thay đổi chưa gửi hoặc đang nhập liệu") + ". Hoàn tất việc đang làm rồi thử lại.");
      else if (r && r.status === "applied") setMsg("Đang chuyển sang phiên bản mới — ứng dụng sẽ tải lại trong giây lát.");
      else if (r && r.status === "none") setMsg("Chưa có bản nào được tải xong để cập nhật.");
      else if (r && r.status === "error") setMsg("Không cập nhật được: " + (r.error || "kiểm tra kết nối mạng") + ".");
      setBusy(false);
    }).catch(() => { setMsg("Không cập nhật được. Vui lòng thử lại."); setBusy(false); });
  };
  const later = () => { OTA.snooze(staged); setMsg(""); };
  return h(React.Fragment, null,
    h("section", { className: "amg-upd", role: "status", "aria-live": "polite", "data-testid": "update-banner", "data-phase": downloading ? "downloading" : "staged" },
      h("div", { className: "amg-upd-ic", "aria-hidden": "true" }, h(RefreshCw, { size: 18, className: downloading ? "ov-spin" : "" })),
      h("div", { className: "amg-upd-body" },
        h("div", { className: "amg-upd-title" }, "AOMAGA MES – ĐÃ CÓ PHIÊN BẢN MỚI!", h("span", { className: "amg-upd-chip", style: { color: tone, borderColor: tone } }, status)),
        h("div", { className: "amg-upd-meta" },
          h("span", null, "Hiện tại: ", h("b", null, cur)), h("span", null, "Mới: ", h("b", null, next)),
          notes.length ? h("span", { className: "amg-upd-note", title: notes.join("\n") }, notes[0] + (notes.length > 1 ? ` (+${notes.length - 1} thay đổi khác)` : "")) : null),
        downloading ? h("div", { className: "amg-upd-bar" + (pct === null ? " is-indet" : ""), role: "progressbar", "aria-valuemin": 0, "aria-valuemax": 100, "aria-valuenow": pct === null ? undefined : pct }, h("i", { style: pct === null ? undefined : { width: pct + "%" } })) : null,
        msg ? h("div", { className: "amg-upd-msg" }, msg) : (!safe.safe && staged ? h("div", { className: "amg-upd-msg" }, "Sẽ cập nhật khi xong việc đang làm (" + safe.reasons[0].toLowerCase() + ").") : null)),
      h("div", { className: "amg-upd-act" },
        staged ? h("button", { type: "button", className: "amg-upd-btn amg-upd-btn--go", onClick: apply, disabled: busy }, busy ? "Đang cập nhật…" : "Cập nhật ngay") : null,
        staged ? h("button", { type: "button", className: "amg-upd-btn", onClick: later }, "Để sau") : null,
        h("button", { type: "button", className: "amg-upd-btn", onClick: () => setDetail(true) }, "Xem chi tiết"))),
    detail ? h(UpdateDetailModal, { onClose: () => setDetail(false), cur, next, status, notes }) : null);
}
