/* Thẻ sao lưu trong trang Quản trị (v45) */
function BackupCard() {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  async function run() {
    setBusy(true); setMsg("");
    try {
      const m = await amgDownloadBackup();
      const total = Object.values(m.counts).reduce((a, b) => a + b, 0);
      setMsg(`Đã xuất ${total} bản ghi (${Object.entries(m.counts).map(([k, v]) => k + ": " + v).join(", ")}).`);
    } catch (e) {
      setMsg("Không xuất được: " + (e && e.message ? e.message : e));
    } finally { setBusy(false); }
  }
  return rkh(AdPanel, { icon: Download, color: COLORS.blue, title: "Sao lưu dữ liệu", desc: "Tải về một tệp JSON chứa toàn bộ đơn hàng, máy móc, nhân sự, phế liệu, chấm công, nhật ký, chứng nhận, dấu xóa và tài khoản (không kèm mật khẩu). Nên làm trước mỗi lần nâng cấp hoặc dọn đơn đã xóa.",
    action: rkh(Button, { variant: "primary", onClick: run, disabled: busy }, rkh(Download, { size: 14 }), busy ? " Đang xuất..." : " Tải tệp sao lưu") },
    msg ? rkh("div", { className: "ad-msg ad-msg--ok" }, msg) : null);
}

/* v63 — Khung thẻ dùng chung của trang Quản trị: tiêu đề + mô tả + nút hành động + nội dung */
function AdPanel({ icon: Icon, color, title, desc, action, children, flush }) {
  const c = color || COLORS.copper;
  return rkh("section", { className: "mes-card ad-panel" },
    rkh("div", { className: "ad-ph" },
      rkh("div", { className: "ad-ico", style: { background: c + "18", color: c } }, Icon ? rkh(Icon, { size: 18 }) : null),
      rkh("div", { className: "ad-ph-t" }, rkh("h3", null, title), desc ? rkh("p", null, desc) : null),
      action ? rkh("div", { className: "ad-ph-a" }, action) : null),
    children ? rkh("div", { className: flush ? "ad-pb ad-pb--flush" : "ad-pb" }, children) : null);
}

/* v60/v63 — "Đơn đã xóa" (chỉ Admin): dấu xóa trên máy chủ, khôi phục CÓ KIỂM SOÁT, dọn tất cả/từng đơn, lịch sử.
   Mọi thao tác bắt buộc có lý do + hộp xác nhận và được ghi tombstoneLog + nhật ký Audit. Đơn đã xóa không tự quay lại từ F5, hàng đợi cũ hay thiết bị khác. */
const AMG_TOMB_EVENT = { delete: "Xóa đơn", restore_begin: "Bắt đầu khôi phục", restore_done: "Đã khôi phục", purge: "Dọn khỏi danh sách", reap: "Tự dọn bản ghi lọt lại" };
function AdReasonModal({ title, tone, children, confirmLabel, needTyped, onConfirm, onClose }) {
  const [reason, setReason] = useState(""), [typed, setTyped] = useState(""), [busy, setBusy] = useState(false), [err, setErr] = useState("");
  const okForm = reason.trim().length >= 3 && (!needTyped || typed.trim().toLowerCase() === needTyped.toLowerCase()) && !busy;
  async function go() {
    if (!okForm) return;
    setBusy(true); setErr("");
    try { await onConfirm(reason.trim()); onClose(true); } catch (e) { setErr((e && e.message) || String(e)); setBusy(false); }
  }
  return rkh(Modal, { title, onClose: () => onClose(false), width: 560 },
    children,
    rkh("div", { className: "ad-lbl" }, "Lý do * (ghi vào nhật ký)"),
    rkh("input", { className: "mes-input", "data-testid": "ad-reason", autoFocus: true, value: reason, onChange: e => setReason(e.target.value), placeholder: "Ít nhất 3 ký tự" }),
    needTyped && rkh("div", { className: "ad-lbl" }, `Gõ "${needTyped}" để xác nhận`),
    needTyped && rkh("input", { className: "mes-input", "data-testid": "ad-typed", value: typed, onChange: e => setTyped(e.target.value), autoComplete: "off" }),
    err && rkh("div", { className: "ad-msg ad-msg--err" }, err),
    rkh("div", { className: "ad-modal-foot" }, rkh(Button, { onClick: () => onClose(false), disabled: busy }, "Hủy"),
      rkh(Button, { variant: tone === "danger" ? "danger" : "primary", "data-testid": "ad-confirm", disabled: !okForm, onClick: go }, busy ? "Đang xử lý..." : confirmLabel)));
}
function DeletedOrdersCard() {
  const [items, setItems] = useState([]), [logs, setLogs] = useState([]), [view, setView] = useState("active"), [q, setQ] = useState("");
  const [dlg, setDlg] = useState(null), [msg, setMsg] = useState(null);
  useEffect(() => {
    const u1 = amgSnapDedup(window.__db.collection(FS.tombstones), s => setItems(s.docs.map(d => d.data()).filter(t => t && t.status === "deleted" && (t.col || "orders") === "orders").sort((a, b) => String(b.purgedAt || b.deletedAt).localeCompare(String(a.purgedAt || a.deletedAt)))), () => {});
    const u2 = amgSnapDedup(window.__db.collection(FS.tombstoneLog), s => setLogs(s.docs.map(d => d.data()).filter(Boolean).sort((a, b) => String(b.at).localeCompare(String(a.at)))), () => {});
    return () => { u1 && u1(); u2 && u2(); };
  }, []);
  const active = items.filter(t => !t.purged), purged = items.filter(t => t.purged);
  const labelOf = t => (t.snapshot && ((t.snapshot.customer || t.id) + (t.snapshot.spec ? " · " + t.snapshot.spec : ""))) || t.label || t.id;
  const needle = q.trim().toLowerCase();
  const pick = list => list.filter(t => !needle || [labelOf(t), t.deletedBy, t.reason, t.purgedBy, t.purgeReason].some(v => String(v || "").toLowerCase().includes(needle)));
  const shown = pick(view === "active" ? active : purged);
  const done = (ok, text) => { if (ok) setMsg({ tone: "ok", text }); };
  const restoreDlg = t => setDlg({ kind: "restore", t });
  const purgeDlg = (ids, label) => setDlg({ kind: "purge", ids, label });
  const tab = (k, label, n) => rkh("button", { type: "button", key: k, className: "ad-tab" + (view === k ? " is-on" : ""), onClick: () => setView(k) }, label, rkh("span", { className: "ad-tab-n" }, n));
  const delInfo = t => rkh("div", { className: "od-sub" }, "Xóa bởi ", rkh("b", null, t.deletedBy || "?"), " lúc ", fmtDateTime(t.deletedAt), t.reason ? " — " + t.reason : "", t.serverConfirmedAt || t.sv ? " · máy chủ đã xác nhận" : "");
  return rkh(AdPanel, { icon: RotateCcwIcon, color: COLORS.orange, title: "Đơn đã xóa (dấu xóa trên máy chủ)",
    desc: "Đơn đã xóa không tự quay lại từ F5, hàng đợi cũ hay thiết bị khác. Chỉ Admin khôi phục được, có lý do và nhật ký.",
    action: rkh(Button, { variant: "danger", "data-testid": "purge-all", disabled: active.length === 0, onClick: () => purgeDlg("all", `tất cả ${active.length} đơn đã xóa`) }, rkh(Trash2, { size: 14 }), " Xóa tất cả đơn đã xóa") },
    rkh("div", { className: "ad-tabs ad-tabs--inner" }, tab("active", "Có thể khôi phục", active.length), tab("purged", "Đã dọn", purged.length), tab("log", "Lịch sử", logs.length)),
    msg && rkh("div", { className: "ad-msg ad-msg--" + msg.tone }, msg.text),
    view !== "log" && rkh("div", { className: "ad-search" }, rkh(Search, { size: 14 }), rkh("input", { className: "mes-input", placeholder: "Tìm khách hàng, quy cách, người xóa, lý do...", value: q, onChange: e => setQ(e.target.value) })),
    view === "log" ? (logs.length === 0 ? rkh(EmptyState, { icon: History, title: "Chưa có lịch sử xóa / khôi phục" }) :
      rkh("div", { className: "ad-list" }, logs.slice(0, 100).map(l => rkh("div", { key: l.id, className: "ad-item" },
        rkh("div", { className: "ad-item-main" }, rkh("b", null, AMG_TOMB_EVENT[l.event] || l.event), l.count ? " · " + l.count + " đơn" : "", rkh("div", { className: "od-sub" }, (l.labels && l.labels.length ? l.labels.slice(0, 3).join("; ") + (l.labels.length > 3 ? "…" : "") : (l.snapshot && l.snapshot.customer) || l.docId || l.orderId || ""), l.reason ? " — lý do: " + l.reason : "")),
        rkh("div", { className: "od-sub ad-item-r" }, l.by || "hệ thống", rkh("br"), fmtDateTime(l.at)))))) :
    shown.length === 0 ? rkh(EmptyState, { icon: RotateCcwIcon, title: (view === "active" ? active : purged).length === 0 ? (view === "active" ? "Chưa có đơn nào bị xóa" : "Chưa dọn đơn nào") : "Không tìm thấy kết quả" }) :
      rkh("div", { className: "ad-list" }, shown.slice(0, 100).map(t => rkh("div", { key: t.id, className: "ad-item", "data-tomb": t.id },
        rkh("div", { className: "ad-item-main" }, rkh("div", { className: "ad-item-t" }, labelOf(t)), delInfo(t),
          t.purged && rkh("div", { className: "od-sub" }, "Đã dọn bởi ", rkh("b", null, t.purgedBy || "?"), " lúc ", fmtDateTime(t.purgedAt), t.purgeReason ? " — " + t.purgeReason : "")),
        !t.purged && rkh("div", { className: "ad-item-act" }, rkh(Button, { size: "sm", "data-testid": "restore-" + t.id, onClick: () => restoreDlg(t) }, rkh(RotateCcwIcon, { size: 13 }), " Khôi phục"),
          rkh(Button, { size: "sm", variant: "danger", title: "Xóa khỏi danh sách khôi phục", onClick: () => purgeDlg([t.id], `đơn "${labelOf(t)}"`) }, rkh(Trash2, { size: 13 }))),
        t.purged && rkh("span", { className: "od-chip" }, "Không còn khôi phục được")))),
    view === "active" && active.length > 100 && rkh("div", { className: "od-sub", style: { marginTop: 8 } }, `Hiển thị 100/${active.length} đơn đầu — dùng ô tìm kiếm để thu hẹp.`),
    dlg && dlg.kind === "restore" && rkh(AdReasonModal, { title: "Khôi phục đơn đã xóa", confirmLabel: "Khôi phục đơn", onClose: ok => { setDlg(null); done(ok, `Đã khôi phục đơn "${labelOf(dlg.t)}".`); },
      onConfirm: reason => window.__db.restoreDeleted(FS.orders, dlg.t.id, { reason, confirmed: true }) },
      rkh("div", { className: "ad-sum" }, rkh("b", null, labelOf(dlg.t)), delInfo(dlg.t)),
      rkh("div", { className: "ad-msg ad-msg--info" }, "Chỉ khôi phục bản ghi đơn. Lệnh máy / sản lượng đã xóa tận gốc cùng đơn không tự quay lại (lấy từ tệp sao lưu).")),
    dlg && dlg.kind === "purge" && rkh(AdReasonModal, { title: "Xóa đơn đã xóa khỏi máy chủ", tone: "danger", needTyped: "XOA", confirmLabel: "Xóa vĩnh viễn", onClose: ok => { setDlg(null); done(ok, "Đã xóa " + dlg.label + " khỏi danh sách khôi phục."); },
      onConfirm: reason => window.__db.purgeDeleted(FS.orders, dlg.ids, { reason, confirmed: true }) },
      rkh("div", { className: "ad-msg ad-msg--err" }, "Sẽ xóa vĩnh viễn bản chụp khôi phục của " + dlg.label + ". Sau đó KHÔNG khôi phục được nữa (chỉ lấy lại từ tệp sao lưu). Dấu chặn rút gọn vẫn được giữ trên máy chủ để các đơn này không tự sống lại từ F5, hàng đợi cũ hay thiết bị khác. Nên tải tệp sao lưu trước.")));
}
