/* ===================== XUẤT THÀNH PHẨM SANG KHO + LỊCH SỬ GIAO DỊCH (v83) — GIAO DIỆN =====================
   Nằm trong tab "Nhập liệu nguyên liệu" (TransferPage ở pages_transfer.js). Nghiệp vụ: domain/finishedexports.js · ghi dữ liệu: data/finishedexportdata.js.
   Màu: NHẬP nguyên liệu = xanh dương (--tx-in), XUẤT thành phẩm = xanh lá (--tx-out). */

const AMG_FX_CSS = `
.amg-fx-strip{display:flex;flex-wrap:wrap;gap:8px 18px;align-items:center;padding:10px 12px;border-radius:10px;background:rgba(15,157,88,.08);border:1px solid rgba(15,157,88,.25);margin-bottom:12px;font-size:13px}
.amg-fx-kg{font-weight:800;font-variant-numeric:tabular-nums}
.amg-fx-kg.in{color:#2563EB}.amg-fx-kg.out{color:#0F9D58}
.amg-fx-chip{display:inline-block;padding:2px 9px;border-radius:999px;font-size:12px;font-weight:700;white-space:nowrap}
.amg-fx-chip.in{background:rgba(37,99,235,.12);color:#1D4ED8}.amg-fx-chip.out{background:rgba(15,157,88,.14);color:#0B7A44}
.amg-fx-acts{display:flex;gap:6px;flex-wrap:nowrap;justify-content:flex-end}
.amg-fx-acts .mes-btn{min-width:84px;justify-content:center;white-space:nowrap}
.amg-fx-sum{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px 16px;margin-bottom:12px}
.amg-fx-meter{height:10px;border-radius:6px;background:rgba(100,116,139,.18);overflow:hidden;margin:6px 0 12px}
.amg-fx-meter>i{display:block;height:100%;background:#0F9D58}
.amg-fx-v{border:1px solid var(--c-border,#d8dee9);border-radius:10px;padding:10px 12px;margin-bottom:10px}
.amg-fx-v.huy{opacity:.6}
.amg-fx-vh{display:flex;flex-wrap:wrap;gap:6px 12px;justify-content:space-between;align-items:center}
.amg-fx-period{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.amg-fx-period .mes-input{width:auto;min-width:130px;flex:0 1 auto}
@media (max-width:720px){.amg-fx-acts{flex-wrap:wrap}.amg-fx-acts .mes-btn{flex:1 1 90px}.amg-fx-period .mes-input{flex:1 1 130px}}`;
function useAmgFxStyle() {
  useAmgTxStyle();
  useEffect(() => { if (document.getElementById("amg-fx-style")) return; const s = document.createElement("style"); s.id = "amg-fx-style"; s.textContent = AMG_FX_CSS; document.head.appendChild(s); }, []);
}
const amgFxUnitOf = r => (r && (r.orderUnit || r.unit)) === "m" ? "m" : "kg";

/* ---------- Bộ lọc kỳ + đơn hàng (dùng chung cho KPI, danh sách nhập, lịch sử) ---------- */
function amgFxRange(p, today) {
  today = today || amgTodayKey();
  if (!p || p.kind === "all") return { from: "", to: "" };
  if (p.kind === "day") return { from: p.day || today, to: p.day || today };
  if (p.kind === "month") { const m = p.month || today.slice(0, 7); return { from: m + "-01", to: m + "-31" }; }
  return { from: p.from || "", to: p.to || "" };
}

function FxStatusPill({ map, value }) { return rkh(StatusPill, { map, value }); }

/* ---------- Biểu mẫu lập / điều chỉnh phiếu xuất ---------- */
function FxForm({ rows, orderId, voucher, staff, user, known, onClose, onSaved }) {
  const { askConfirm } = useDialog();
  const keyRef = useRef(amgFxNewKey());
  const editing = !!voucher;
  const [v, setV] = useState(() => voucher ? Object.assign({}, voucher) : { date: amgTodayKey(), shift: amgTxShiftValue(), orderId: orderId || "", kg: "", giver: "", receiver: (user && (user.fullName || user.username)) || "", note: "" });
  const [reason, setReason] = useState(""), [errs, setErrs] = useState({}), [busy, setBusy] = useState(false), [top, setTop] = useState("");
  const set = (k, x) => setV(p => Object.assign({}, p, { [k]: x }));
  const row = rows.find(r => r.id === v.orderId);
  const unit = row ? row.unit : "kg";
  const remaining = row ? amgFxR2(row.remainingKg + (editing && voucher.status !== "huy" ? (Number(voucher.kg) || 0) : 0)) : 0;
  const options = rows.filter(r => r.remainingKg > AMG_FX_EPS || r.id === v.orderId);
  async function submit(e) {
    e.preventDefault(); if (busy) return;
    const er = amgFxValidate(v, row ? remaining : undefined); if (!row && v.orderId) er.orderId = "Đơn chưa có thành phẩm đủ điều kiện xuất kho";
    if (editing && reason.trim().length < 3) er.reason = "Nhập lý do điều chỉnh (≥ 3 ký tự)";
    setErrs(er);
    if (Object.keys(er).length) { setTop(`Còn ${Object.keys(er).length} mục chưa hợp lệ, xem các dòng báo đỏ.`); return; }
    setTop("");
    const kg = amgFxR2(amgTxKg(v.kg));
    const msg = editing ? `Điều chỉnh phiếu ${voucher.code || voucher.id}: ${fmtNum(voucher.kg)} → ${fmtNum(kg)} ${unit}?` : `Lập phiếu xuất ${fmtNum(kg)} ${unit} thành phẩm sang kho cho đơn ${amgOrderLabel(row.order)}? Còn chờ xuất sau phiếu này: ${fmtNum(amgFxR2(remaining - kg))} ${unit}.`;
    if (!(await askConfirm(msg, { confirmLabel: editing ? "Điều chỉnh" : "Lập phiếu" }))) return;
    setBusy(true);
    try {
      const res = editing ? await amgFxAdjust(voucher.id, v, reason, voucher.version, known) : await amgFxCreate(Object.assign({}, v, { clientKey: keyRef.current }), known);
      onSaved(res && res.doc ? res.doc : res, !!(res && res.duplicate));
    } catch (x) { setTop(x.message || "Không lưu được"); setBusy(false); }
  }
  const I = (k, p) => rkh("input", Object.assign({ className: "mes-input", value: v[k] ?? "", onChange: e => set(k, e.target.value) }, p || {}));
  const fixed = t => rkh("div", { className: "amg-tx-fixed" }, t === undefined || t === null || t === "" ? "—" : t);
  return rkh(Modal, { title: editing ? `Điều chỉnh phiếu xuất · ${voucher.code || voucher.id}` : "Lập phiếu xuất thành phẩm sang kho", onClose, width: 780 },
    rkh("div", { className: "amg-tx amg-tx-band", style: { background: "var(--tx-out)" } }),
    rkh("form", { onSubmit: submit, noValidate: true },
      rkh(TxGroup, { title: "A. Phiếu xuất" },
        rkh(TxField, { label: "Mã phiếu xuất" }, rkh("div", { className: "amg-tx-fixed mes-mono" }, editing ? (voucher.code || voucher.id) : `Tự sinh khi lưu (${amgFxCode(v.date, amgFxNextSeq(known, v.date))})`)),
        rkh(TxField, { label: "Ngày xuất *", err: errs.date }, I("date", { type: "date" })),
        rkh(TxField, { label: "Ca" }, rkh("select", { className: "mes-input", value: v.shift || "", onChange: e => set("shift", e.target.value) }, rkh("option", { value: "" }, "— Chọn —"), AMG_SHIFT_OPTS.map(o => rkh("option", { key: o.value, value: o.value }, o.label)))),
        rkh(TxField, { label: "Trạng thái bàn giao" }, fixed(editing ? AMG_FX_VOUCHER_STATUS[voucher.status].label : "Chờ kho nhận"))),
      rkh(TxGroup, { title: "B. Đơn hàng & thành phẩm" },
        rkh(TxField, { label: "Đơn hàng đã có thành phẩm *", err: errs.orderId, wide: true }, rkh("select", { className: "mes-input", disabled: editing, value: v.orderId || "", onChange: e => set("orderId", e.target.value) },
          rkh("option", { value: "" }, "— Chọn đơn —"), options.map(r => rkh("option", { key: r.id, value: r.id }, `${amgOrderLabel(r.order)} — còn ${fmtNum(r.remainingKg)} ${r.unit}`)))),
        rkh(TxField, { label: "Khách hàng" }, fixed(row && row.customer)),
        rkh(TxField, { label: "Tên sản phẩm" }, fixed(row && row.productName)),
        rkh(TxField, { label: "Mã sản phẩm" }, fixed(row && (row.order.productCode || row.spec))),
        rkh(TxField, { label: "Nguyên liệu" }, fixed(row && row.materialCode)),
        rkh(TxField, { label: "Quy cách" }, fixed(row && row.spec)),
        rkh(TxField, { label: "SL thành phẩm hoàn thành" }, rkh("div", { className: "amg-tx-fixed amg-fx-kg out" }, row ? `${fmtNum(row.eligibleKg)} ${unit}` : "—")),
        rkh(TxField, { label: "Đã xuất kho (không tính phiếu hủy)" }, rkh("div", { className: "amg-tx-fixed amg-fx-kg" }, row ? `${fmtNum(editing ? amgFxR2(row.exportedKg - (voucher.status !== "huy" ? (Number(voucher.kg) || 0) : 0)) : row.exportedKg)} ${unit}` : "—")),
        rkh(TxField, { label: "Còn chờ xuất" }, rkh("div", { className: "amg-tx-fixed amg-fx-kg out" }, row ? `${fmtNum(remaining)} ${unit}` : "—"))),
      rkh(TxGroup, { title: "C. Bàn giao" },
        rkh(TxField, { label: `Số lượng xuất kho (${unit}) *`, err: errs.kg }, rkh("div", { style: { display: "flex", gap: 6 } }, I("kg", { type: "number", step: "any", min: 0, inputMode: "decimal", style: { flex: 1 } }),
          row && rkh(Button, { type: "button", variant: "ghost", size: "sm", onClick: () => set("kg", String(remaining)) }, "Xuất hết"))),
        rkh(TxField, { label: "Người giao *", err: errs.giver }, I("giver", { list: "amg-fx-staff", maxLength: 60 })),
        rkh(TxField, { label: "Người nhận kho *", err: errs.receiver }, I("receiver", { list: "amg-fx-staff", maxLength: 60 })),
        rkh(TxField, { label: "Ghi chú", wide: true }, rkh("textarea", { className: "mes-input", rows: 2, maxLength: 300, value: v.note || "", onChange: e => set("note", e.target.value) })),
        editing && rkh(TxField, { label: "Lý do điều chỉnh *", err: errs.reason, wide: true }, rkh("textarea", { className: "mes-input", rows: 2, maxLength: 300, value: reason, onChange: e => setReason(e.target.value) }))),
      amgTxStaffList(staff, "amg-fx-staff"),
      top && rkh("div", { role: "alert", style: { color: COLORS.copper, fontSize: FZ(13), marginBottom: 8 } }, top),
      rkh("div", { className: "amg-tx-actions" }, rkh(Button, { type: "button", variant: "ghost", className: "amg-tx-btn", onClick: onClose }, "Đóng"),
        rkh(Button, { type: "submit", className: "amg-tx-btn", style: { background: "#0F9D58", borderColor: "#0F9D58", color: "#fff" }, disabled: busy }, busy ? "Đang lưu..." : (editing ? "Lưu điều chỉnh" : "Lập phiếu xuất")))));
}

/* ---------- Chi tiết một đơn: số liệu + các lần xuất + lịch sử ---------- */
function FxOrderDetail({ row, rows, staff, auditLog, user, known, onClose, onToast, initialTab }) {
  useAmgFxStyle();
  const { askConfirm, showAlert } = useDialog();
  const [tab, setTab] = useState(initialTab || "ls"), [form, setForm] = useState(null), [cancel, setCancel] = useState(null), [busy, setBusy] = useState(false), [exp, setExp] = useState(null);
  const unit = row.unit, pct = row.eligibleKg > 0 ? Math.min(100, row.exportedKg / row.eligibleKg * 100) : 0;
  async function run(fn) { if (busy) return; setBusy(true); try { const r = await fn(); if (r && r.duplicate) await showAlert("Phiếu đã ở trạng thái này (có thể người khác vừa thực hiện)."); } catch (e) { await showAlert("Không thực hiện được: " + (e.message || e)); } setBusy(false); }
  async function receive(v) { if (!(await askConfirm(`Xác nhận kho đã nhận bàn giao ${fmtNum(v.kg)} ${unit} theo phiếu ${v.code || v.id}? Thao tác được ghi nhật ký.`, { confirmLabel: "Xác nhận" }))) return; await run(() => amgFxConfirmReceive(v.id, v.version)); }
  const kv = (a, b) => rkh("div", { key: a }, rkh("div", { style: { fontSize: FZ(12), color: COLORS.textFaint } }, a), rkh("div", { style: { fontSize: FZ(14), whiteSpace: "pre-wrap" } }, b === undefined || b === null || b === "" ? "—" : b));
  const vids = row.vouchers.map(v => v.id);
  return rkh(Modal, { title: `Xuất thành phẩm · ${amgOrderLabel(row.order)}`, onClose, width: 860 },
    rkh("div", { className: "amg-tx amg-tx-band", style: { background: "var(--tx-out)" } }),
    rkh("div", { style: { marginBottom: 8 } }, rkh(FxStatusPill, { map: AMG_FX_ORDER_STATUS, value: row.status })),
    row.over && rkh("div", { role: "alert", style: { color: COLORS.copper, fontSize: FZ(13), marginBottom: 8 } }, `Cảnh báo: tổng đã xuất (${fmtNum(row.exportedKg)} ${unit}) lớn hơn thành phẩm hiện ghi nhận (${fmtNum(row.eligibleKg)} ${unit}) — sản lượng công đoạn cuối có thể vừa được điều chỉnh giảm. Hãy kiểm tra và điều chỉnh/hủy phiếu cho khớp.`),
    rkh("div", { className: "amg-fx-sum" }, kv("Khách hàng", row.customer), kv("Sản phẩm / quy cách", row.spec), kv("Nguyên liệu", row.materialCode),
      kv("Công đoạn cuối", row.stageKey ? amgStageLabel(row.stageKey) : ""), kv("Số lượng đặt", row.orderQty === null ? "" : `${fmtNum(row.orderQty)} ${unit}`),
      kv("Hoàn thành (đủ điều kiện xuất)", rkh("b", { className: "amg-fx-kg out" }, `${fmtNum(row.eligibleKg)} ${unit}`)), kv("Đã xuất kho", rkh("b", { className: "amg-fx-kg" }, `${fmtNum(row.exportedKg)} ${unit}`)),
      kv("Còn chờ xuất", rkh("b", { className: "amg-fx-kg out" }, `${fmtNum(row.remainingKg)} ${unit}`))),
    rkh("div", { className: "amg-fx-meter", "aria-label": "Tiến độ xuất kho" }, rkh("i", { style: { width: pct + "%" } })),
    rkh(DetailTabs, { tabs: [{ key: "ls", label: `Các lần xuất (${row.vouchers.length})` }, { key: "hist", label: "Lịch sử thao tác" }], active: tab, onChange: setTab }),
    tab === "ls" && rkh("div", null,
      row.vouchers.length === 0 ? rkh("div", { style: { fontSize: FZ(13), color: COLORS.textDim, marginBottom: 10 } }, "Chưa có lần xuất nào cho đơn này.") : row.vouchers.map((v, i) => rkh("div", { key: v.id, className: "amg-fx-v" + (v.status === "huy" ? " huy" : "") },
        rkh("div", { className: "amg-fx-vh" },
          rkh("div", null, rkh("b", { className: "mes-mono" }, v.code || v.id), rkh("span", { style: { marginLeft: 8, fontSize: FZ(13), color: COLORS.textDim } }, `Lần ${i + 1} · ${amgFmtDate(v.date)}${v.shift ? " · " + (AMG_SHIFT_LABEL[v.shift] || "") : ""}`)),
          rkh("div", { style: { display: "flex", gap: 10, alignItems: "center" } }, rkh("b", { className: "amg-fx-kg out" }, `${fmtNum(v.kg)} ${unit}`), rkh(FxStatusPill, { map: AMG_FX_VOUCHER_STATUS, value: v.status }))),
        rkh("div", { style: { fontSize: FZ(13), color: COLORS.textDim, margin: "4px 0 8px" } }, `Giao: ${v.giver || "—"} → Nhận kho: ${v.receiver || "—"}${v.note ? " · " + v.note : ""}`),
        v.status === "huy" && rkh("div", { style: { fontSize: FZ(12), color: COLORS.textFaint, marginBottom: 6 } }, `Hủy bởi ${v.cancelledBy || ""} lúc ${amgFmtDateTime(v.cancelledAt)} — ${v.cancelReason || ""}`),
        v.receivedAt && rkh("div", { style: { fontSize: FZ(12), color: COLORS.textFaint, marginBottom: 6 } }, `Kho nhận: ${v.receivedBy || ""} lúc ${amgFmtDateTime(v.receivedAt)}`),
        (v.adjustments || []).length > 0 && rkh("div", { style: { marginBottom: 6 } }, rkh("button", { type: "button", className: "mes-btn mes-btn--ghost mes-btn-ghost mes-btn--sm", onClick: () => setExp(exp === v.id ? null : v.id) }, (exp === v.id ? "▾ " : "▸ ") + `Điều chỉnh (${v.adjustments.length})`),
          exp === v.id && v.adjustments.map((a, j) => rkh("div", { key: j, style: { fontSize: FZ(12), color: COLORS.textDim, padding: "4px 0" } }, `${amgFmtDateTime(a.at)} · ${a.by}: ${fmtNum(a.fromKg)} → ${fmtNum(a.toKg)} ${unit} — ${a.reason}`))),
        rkh("div", { className: "amg-fx-acts mes-no-print" },
          v.status === "cho_nhan" && amgFxCanConfirm(user) && rkh(Button, { size: "sm", disabled: busy, onClick: () => receive(v) }, "Xác nhận nhận"),
          amgFxEditable(user, v) && rkh(Button, { size: "sm", variant: "ghost", disabled: busy, onClick: () => setForm(v) }, "Điều chỉnh"),
          amgFxEditable(user, v) && rkh(Button, { size: "sm", variant: "danger", disabled: busy, onClick: () => setCancel(v) }, "Hủy phiếu"))))),
    tab === "hist" && rkh(HistoryList, { auditLog, targetId: row.id, extraIds: vids }),
    rkh("div", { className: "amg-tx-actions mes-no-print" },
      amgFxCanAdd(user) && row.remainingKg > AMG_FX_EPS && rkh(Button, { className: "amg-tx-btn", style: { background: "#0F9D58", borderColor: "#0F9D58", color: "#fff" }, disabled: busy, onClick: () => setForm({ __new: true }) }, "+ Xuất kho"),
      rkh(Button, { variant: "ghost", className: "amg-tx-btn", onClick: onClose }, "Đóng")),
    form && rkh(FxForm, { rows, orderId: row.id, voucher: form.__new ? null : form, staff, user, known, onClose: () => setForm(null), onSaved: (doc, dup) => { setForm(null); onToast(dup ? "Phiếu này đã được ghi nhận trước đó — không tạo phiếu thứ hai" : `Đã lưu phiếu ${doc.code || doc.id}`); } }),
    cancel && rkh(TxReasonModal, { title: `Hủy phiếu xuất ${cancel.code || cancel.id}`, label: "Lý do hủy", onClose: () => setCancel(null), onSubmit: async reason => { const r = await amgFxCancel(cancel.id, reason, cancel.version, known); onToast(`Đã hủy phiếu ${cancel.code || cancel.id}`); return r; } }));
}

/* ---------- KHU VỰC 3: bảng theo dõi xuất thành phẩm ---------- */
function FxPanel({ rows, orders, vouchers, staff, auditLog, user, openOrderId, onOpened }) {
  useAmgFxStyle();
  const [f, setF] = useState({ q: "", customer: "", status: "", from: "", to: "" });
  const [form, setForm] = useState(null), [viewId, setViewId] = useState(null), [viewTab, setViewTab] = useState("ls"), [toast, setToast] = useState("");
  useEffect(() => { if (openOrderId) { setViewTab("ls"); setViewId(openOrderId); onOpened && onOpened(); } }, [openOrderId]);
  const setFv = (k, val) => setF(p => Object.assign({}, p, { [k]: val }));
  const tn = amgTxNorm(f.q);
  const list = useMemo(() => rows.filter(r => {
    if (f.status && r.status !== f.status) return false;
    if (f.customer && r.customer !== f.customer) return false;
    if (f.from && (!r.finishedDate || r.finishedDate < f.from)) return false;
    if (f.to && (!r.finishedDate || r.finishedDate > f.to)) return false;
    return !tn || [r.customer, r.spec, r.productName, r.materialCode, amgOrderLabel(r.order)].some(x => amgTxNorm(x).includes(tn));
  }), [rows, f, tn]);
  const customers = [...new Set(rows.map(r => r.customer).filter(Boolean))].sort();
  const pending = rows.filter(r => r.remainingKg > AMG_FX_EPS && r.unit === "kg");
  const note = m => { setToast(m); setTimeout(() => setToast(""), 5000); };
  const viewRow = viewId ? rows.find(r => r.id === viewId) : null;
  const sel = (k, label, opts) => rkh("select", { className: "mes-input", "aria-label": label, value: f[k], onChange: e => setFv(k, e.target.value) }, rkh("option", { value: "" }, label), opts.map(o => rkh("option", { key: o.value, value: o.value }, o.label)));
  const open = (r, tab) => { setViewTab(tab); setViewId(r.id); };
  const cols = [
    { key: "stt", label: "STT", render: (r, i) => i + 1 },
    { key: "order", label: "Mã đơn", sortValue: r => amgOrderLabel(r.order), render: r => rkh("b", null, amgOrderLabel(r.order)), export: r => amgOrderLabel(r.order) },
    { key: "customer", label: "Khách hàng", sortValue: r => r.customer },
    { key: "productName", label: "Sản phẩm", sortValue: r => r.productName },
    { key: "spec", label: "Quy cách", sortValue: r => r.spec },
    { key: "eligibleKg", label: "SL hoàn thành", align: "right", sortValue: r => r.eligibleKg, render: r => rkh("b", { className: "mes-mono amg-fx-kg out" }, `${fmtNum(r.eligibleKg)} ${r.unit}`), export: r => r.eligibleKg },
    { key: "exportedKg", label: "Đã xuất kho", align: "right", sortValue: r => r.exportedKg, render: r => rkh("b", { className: "mes-mono amg-fx-kg" }, fmtNum(r.exportedKg)), export: r => r.exportedKg },
    { key: "remainingKg", label: "Còn chờ xuất", align: "right", sortValue: r => r.remainingKg, render: r => rkh("b", { className: "mes-mono amg-fx-kg out" }, fmtNum(r.remainingKg)), export: r => r.remainingKg },
    { key: "status", label: "Trạng thái", sortValue: r => r.status, render: r => rkh(FxStatusPill, { map: AMG_FX_ORDER_STATUS, value: r.status }), export: r => AMG_FX_ORDER_STATUS[r.status].label },
    { key: "act", label: "Thao tác", align: "right", render: r => rkh("div", { className: "amg-fx-acts mes-no-print", onClick: e => e.stopPropagation() },
      amgFxCanAdd(user) && r.remainingKg > AMG_FX_EPS && rkh(Button, { size: "sm", style: { background: "#0F9D58", borderColor: "#0F9D58", color: "#fff" }, onClick: () => setForm({ orderId: r.id }) }, "Xuất kho"),
      rkh(Button, { size: "sm", variant: "ghost", onClick: () => open(r, "ls") }, "Chi tiết"),
      rkh(Button, { size: "sm", variant: "ghost", onClick: () => open(r, "hist") }, "Lịch sử")) }
  ];
  const exportCols = cols.filter(c => c.key !== "act").map(c => c.key === "stt" ? { label: "STT", export: r => list.indexOf(r) + 1 } : c).concat([{ label: "Ngày hoàn thành", export: r => amgFmtDate(r.finishedDate) }]);
  return rkh("div", { className: "amg-tx" },
    rkh("div", { className: "amg-tx-band", style: { background: "#0F9D58" } }),
    toast && rkh("div", { className: "mes-fade-in", role: "status", style: { padding: "10px 14px", borderRadius: 10, marginBottom: 10, color: "#fff", background: COLORS.green, fontWeight: 600 } }, toast),
    rkh("div", { className: "amg-fx-strip" },
      rkh("span", null, "Thành phẩm chờ xuất kho: ", rkh("b", { className: "amg-fx-kg out" }, `${fmtNum(amgFxR2(pending.reduce((s, r) => s + r.remainingKg, 0)))} kg`), ` · ${pending.length} đơn`),
      rkh("span", { style: { color: COLORS.textDim } }, "Thành phẩm = sản lượng thực tế ở công đoạn CUỐI của đơn. Nguyên liệu và bán thành phẩm không được tính. Số liệu ở bảng là lũy kế theo đơn.")),
    rkh("div", { className: "mes-card", style: { padding: 14, marginBottom: 16 } },
      rkh("div", { className: "amg-tx-toolbar mes-no-print" },
        rkh("input", { className: "mes-input amg-tx-search", placeholder: "Tìm đơn, khách hàng, sản phẩm, quy cách...", "aria-label": "Tìm kiếm", value: f.q, onChange: e => setFv("q", e.target.value) }),
        sel("customer", "Khách hàng: tất cả", customers.map(c => ({ value: c, label: c }))),
        rkh("input", { className: "mes-input", type: "date", "aria-label": "Hoàn thành từ ngày", title: "Hoàn thành từ ngày", value: f.from, onChange: e => setFv("from", e.target.value) }),
        rkh("input", { className: "mes-input", type: "date", "aria-label": "Hoàn thành đến ngày", title: "Hoàn thành đến ngày", value: f.to, onChange: e => setFv("to", e.target.value) }),
        sel("status", "Trạng thái xuất kho: tất cả", Object.keys(AMG_FX_ORDER_STATUS).map(k => ({ value: k, label: AMG_FX_ORDER_STATUS[k].label }))),
        rkh(Button, { variant: "ghost", onClick: () => setF({ q: "", customer: "", status: "", from: "", to: "" }) }, "Xóa lọc"),
        amgFxCanAdd(user) && rkh(Button, { className: "amg-tx-btn", style: { background: "#0F9D58", borderColor: "#0F9D58", color: "#fff" }, disabled: pending.length === 0, onClick: () => setForm({ orderId: "" }) }, "+ Tạo phiếu xuất"),
        rkh(Button, { variant: "ghost", className: "amg-tx-btn", disabled: list.length === 0, onClick: () => amgExportExcel("xuat-thanh-pham-theo-don", exportCols, list, "Xuất thành phẩm") }, "Xuất Excel")),
      rkh("div", { style: { fontWeight: 700, fontSize: FZ(14), marginBottom: 8 } }, `Đơn hàng có thành phẩm (${list.length})`),
      list.length === 0 ? rkh(EmptyState, { icon: ClipboardList, title: rows.length === 0 ? "Chưa có đơn nào có thành phẩm hoàn thành" : "Không có đơn phù hợp bộ lọc", hint: rows.length === 0 ? "Đơn xuất hiện ở đây khi công đoạn cuối của đơn đã có sản lượng thực tế. Hệ thống không tạo dữ liệu mẫu và không tự lập phiếu xuất." : "Thử đổi từ khóa hoặc bộ lọc." })
        : rkh(TxTable, { columns: cols, rows: list, onRow: r => open(r, "ls"), resetKey: JSON.stringify(f), unitLabel: "đơn", defaultSort: { key: "remainingKg", dir: "desc" } })),
    form && rkh(FxForm, { rows, orderId: form.orderId, voucher: null, staff, user, known: vouchers, onClose: () => setForm(null), onSaved: (doc, dup) => { setForm(null); note(dup ? "Phiếu này đã được ghi nhận trước đó — không tạo phiếu thứ hai" : `Đã lưu phiếu ${doc.code || doc.id}`); } }),
    viewRow && rkh(FxOrderDetail, { row: viewRow, rows, staff, auditLog, user, known: vouchers, initialTab: viewTab, onClose: () => setViewId(null), onToast: note }));
}

/* ---------- KHU VỰC 4: lịch sử giao dịch (nhập nguyên liệu + xuất thành phẩm) ---------- */
function HistoryPanel({ receipts, vouchers, onOpen }) {
  useAmgFxStyle();
  const [f, setF] = useState({ q: "", kind: "", status: "" });
  const setFv = (k, v) => setF(p => Object.assign({}, p, { [k]: v }));
  const all = useMemo(() => {
    const a = (receipts || []).map(r => ({ id: "in:" + r.id, kind: "in", rec: r, ts: r.createdAt || r.date || "", date: r.date, code: r.code || r.id, orderId: r.orderId, customer: r.customer || "",
      content: `${AMG_TX_MATERIALNAME(r)}${r.wireSpec ? " · " + r.wireSpec : ""}`, kg: Number(r.kg) || 0, unit: "kg", who: r.createdBy || r.receiver || "", status: r.status, statusLabel: AMG_TX_RECEIPT_STATUS[r.status] ? AMG_TX_RECEIPT_STATUS[r.status].label : r.status }));
    const b = (vouchers || []).map(v => ({ id: "out:" + v.id, kind: "out", rec: v, ts: v.createdAt || v.date || "", date: v.date, code: v.code || v.id, orderId: v.orderId, customer: v.customer || "",
      content: `${v.productName || v.orderSpec || ""}${v.orderSpec && v.productName !== v.orderSpec ? " · " + v.orderSpec : ""}`, kg: Number(v.kg) || 0, unit: amgFxUnitOf(v), who: v.createdBy || v.giver || "", status: v.status, statusLabel: AMG_FX_VOUCHER_STATUS[v.status] ? AMG_FX_VOUCHER_STATUS[v.status].label : v.status }));
    return a.concat(b);
  }, [receipts, vouchers]);
  const tn = amgTxNorm(f.q);
  const list = useMemo(() => all.filter(r => {
    if (f.kind && r.kind !== f.kind) return false;
    if (f.status === "huy" ? r.status !== "huy" : f.status === "live" ? r.status === "huy" : false) return false;
    return !tn || [r.code, r.customer, r.content, r.who, r.orderId && amgOrderLabel(r.orderId)].some(x => amgTxNorm(x).includes(tn));
  }).sort((a, b) => String(b.ts).localeCompare(String(a.ts))), [all, f, tn]);
  const cols = [
    { key: "stt", label: "STT", render: (r, i) => i + 1 },
    { key: "ts", label: "Thời gian", sortValue: r => r.ts, render: r => amgFmtDateTime(r.ts), export: r => amgFmtDateTime(r.ts) },
    { key: "kind", label: "Loại", sortValue: r => r.kind, render: r => rkh("span", { className: "amg-fx-chip " + r.kind }, r.kind === "in" ? "Nhập NL" : "Xuất TP"), export: r => r.kind === "in" ? "Nhập nguyên liệu" : "Xuất thành phẩm" },
    { key: "code", label: "Mã phiếu", sortValue: r => r.code, render: r => rkh("b", { className: "mes-mono" }, r.code) },
    { key: "orderId", label: "Đơn hàng", sortValue: r => r.orderId ? amgOrderLabel(r.orderId) : "", render: r => r.orderId ? amgOrderLabel(r.orderId) : "Cấp chung", export: r => r.orderId ? amgOrderLabel(r.orderId) : "Cấp chung" },
    { key: "content", label: "Nội dung" },
    { key: "kg", label: "Số lượng", align: "right", sortValue: r => r.kg, render: r => rkh("b", { className: "mes-mono amg-fx-kg " + r.kind }, `${r.kind === "in" ? "+" : "−"}${fmtNum(r.kg)} ${r.unit}`), export: r => (r.kind === "in" ? 1 : -1) * r.kg },
    { key: "who", label: "Người thực hiện", sortValue: r => r.who },
    { key: "status", label: "Trạng thái", sortValue: r => r.status, render: r => r.kind === "in" ? rkh(StatusPill, { map: AMG_TX_RECEIPT_STATUS, value: r.status }) : rkh(StatusPill, { map: AMG_FX_VOUCHER_STATUS, value: r.status }), export: r => r.statusLabel }
  ];
  const exportCols = cols.map(c => c.key === "stt" ? { label: "STT", export: r => list.indexOf(r) + 1 } : c);
  return rkh("div", { className: "amg-tx" },
    rkh("div", { className: "amg-tx-band", style: { background: "linear-gradient(90deg,#2563EB 50%,#0F9D58 50%)" } }),
    rkh("div", { className: "mes-card", style: { padding: 14 } },
      rkh("div", { className: "amg-tx-toolbar mes-no-print" },
        rkh("input", { className: "mes-input amg-tx-search", placeholder: "Tìm mã phiếu, đơn hàng, khách hàng, người thực hiện...", "aria-label": "Tìm kiếm", value: f.q, onChange: e => setFv("q", e.target.value) }),
        rkh("select", { className: "mes-input", "aria-label": "Loại giao dịch", value: f.kind, onChange: e => setFv("kind", e.target.value) }, rkh("option", { value: "" }, "Loại: nhập + xuất"), rkh("option", { value: "in" }, "Chỉ nhập nguyên liệu"), rkh("option", { value: "out" }, "Chỉ xuất thành phẩm")),
        rkh("select", { className: "mes-input", "aria-label": "Hiệu lực", value: f.status, onChange: e => setFv("status", e.target.value) }, rkh("option", { value: "" }, "Phiếu: tất cả"), rkh("option", { value: "live" }, "Chỉ phiếu còn hiệu lực"), rkh("option", { value: "huy" }, "Chỉ phiếu đã hủy")),
        rkh(Button, { variant: "ghost", onClick: () => setF({ q: "", kind: "", status: "" }) }, "Xóa lọc"),
        rkh(Button, { variant: "ghost", className: "amg-tx-btn", disabled: list.length === 0, onClick: () => amgExportExcel("lich-su-nhap-xuat", exportCols, list, "Lịch sử") }, "Xuất Excel")),
      rkh("div", { style: { fontWeight: 700, fontSize: FZ(14), marginBottom: 8 } }, `Lịch sử giao dịch (${list.length})`),
      list.length === 0 ? rkh(EmptyState, { icon: ClipboardList, title: all.length === 0 ? "Chưa có giao dịch nhập / xuất" : "Không có giao dịch phù hợp bộ lọc", hint: all.length === 0 ? "Lịch sử xuất hiện khi có phiếu nhập nguyên liệu hoặc phiếu xuất thành phẩm." : "Thử đổi từ khóa hoặc bộ lọc." })
        : rkh(TxTable, { columns: cols, rows: list, onRow: r => onOpen(r), resetKey: JSON.stringify(f), unitLabel: "giao dịch" })));
}
