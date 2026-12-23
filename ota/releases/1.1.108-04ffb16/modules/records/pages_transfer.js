/* ===================== NHẬP LIỆU NGUYÊN LIỆU + XUẤT THÀNH PHẨM SANG KHO (v74; v83 thiết kế lại 4 khu vực) — GIAO DIỆN =====================
   v83: đã GỠ HẲN mục quản lý kho theo lô. Dữ liệu cũ (lots, stockMoves) KHÔNG bị xóa — chỉ không còn giao diện quản lý lô (QA/QC vẫn dùng lô khi kiểm tra đầu vào).
   Khu vực: (1) Tổng quan KPI + bộ lọc kỳ/đơn · (2) Nhập nguyên liệu · (3) Xuất thành phẩm sang kho (pages_fgexport.js) · (4) Lịch sử giao dịch.
   Nghiệp vụ: domain/transfers.js · ghi dữ liệu: data/transferdata.js · quyền: core/policy.js (phân hệ "kho"). */

const AMG_TX_CSS = `
.amg-tx{--tx-in:#2563EB;--tx-out:#0F9D58;}
.amg-tx-toolbar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:12px}
.amg-tx-toolbar .mes-input{width:auto;min-width:130px;flex:0 1 auto}
.amg-tx-toolbar .amg-tx-search{flex:1 1 220px;min-width:180px}
.amg-tx-btn{min-width:112px;justify-content:center}
.amg-tx-band{height:4px;border-radius:4px;margin-bottom:12px}
.amg-tx-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:0 14px}
.amg-tx-group{border:1px solid var(--c-border,#d8dee9);border-radius:10px;padding:12px 12px 2px;margin-bottom:12px}
.amg-tx-group>h4{margin:0 0 10px;font-size:12px;letter-spacing:.04em;text-transform:uppercase;opacity:.75}
.amg-tx-err{color:#B91C1C;font-size:12px;margin:-6px 0 8px}
.amg-tx-fixed{padding:8px 10px;border-radius:8px;background:rgba(100,116,139,.10);font-size:13px;min-height:36px}
.amg-tx-bar{display:flex;align-items:center;gap:8px;margin:5px 0;font-size:13px}
.amg-tx-bar>span:first-child{flex:0 0 38%;max-width:200px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.amg-tx-bar>i{display:block;height:12px;border-radius:6px;min-width:2px}
.amg-tx-pager{display:flex;gap:8px;align-items:center;justify-content:flex-end;padding-top:10px;flex-wrap:wrap}
.amg-tx-actions{display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end;margin-top:12px}
@media (max-width:720px){
  .amg-tx-toolbar .mes-input{flex:1 1 140px}
  .amg-tx-btn{flex:1 1 140px}
  .amg-tx-cards thead{display:none}
  .amg-tx-cards,.amg-tx-cards tbody,.amg-tx-cards tr,.amg-tx-cards td{display:block;width:100%}
  .amg-tx-cards tr{border:1px solid var(--c-border,#d8dee9);border-radius:10px;margin-bottom:10px;padding:6px 10px}
  .amg-tx-cards td{display:flex;justify-content:space-between;gap:12px;border:0!important;padding:4px 0!important;text-align:right!important}
  .amg-tx-cards td::before{content:attr(data-label);font-weight:600;opacity:.7;text-align:left;flex:0 0 42%}
}`;
function useAmgTxStyle() {
  useEffect(() => { if (document.getElementById("amg-tx-style")) return; const s = document.createElement("style"); s.id = "amg-tx-style"; s.textContent = AMG_TX_CSS; document.head.appendChild(s); }, []);
}
const amgTxShiftValue = () => (amgCurrentShift().key === "caDem" ? "dem" : "ngay");
const amgTxInDateRange = (d, from, to) => !(from && d < from) && !(to && d > to);
const amgTxNorm = v => (typeof amgSearchNorm === "function" ? amgSearchNorm(v) : String(v || "").toLowerCase());

/* ---------- Thành phần dùng chung ---------- */
function TxField({ label, err, wide, children }) {
  return rkh("div", { style: { gridColumn: wide ? "1 / -1" : "auto" } }, rkh(Field, { label }, children), err && rkh("div", { className: "amg-tx-err", role: "alert" }, err));
}
function TxGroup({ title, children }) { return rkh("div", { className: "amg-tx-group" }, rkh("h4", null, title), rkh("div", { className: "amg-tx-grid" }, children)); }
function TxBars({ title, data, color, unit, limit, sortByKey }) {
  let items = Object.keys(data || {}).map(k => [k, data[k]]);
  items = sortByKey ? items.sort((a, b) => String(a[0]).localeCompare(String(b[0]))) : items.sort((a, b) => b[1] - a[1]);
  if (limit) items = sortByKey ? items.slice(-limit) : items.slice(0, limit);
  const max = Math.max.apply(null, items.map(x => x[1]).concat([1]));
  return rkh("div", { className: "mes-card", style: { padding: 14 } },
    rkh("div", { style: { fontWeight: 700, fontSize: FZ(13), marginBottom: 8 } }, title),
    items.length === 0 ? rkh("div", { style: { fontSize: FZ(13), color: COLORS.textDim } }, "Chưa có dữ liệu.") : items.map(([k, v]) => rkh("div", { key: k, className: "amg-tx-bar", title: `${k}: ${fmtNum(v)} ${unit || "kg"}` },
      rkh("span", null, k), rkh("i", { style: { width: Math.max(2, v / max * 55) + "%", background: color } }), rkh("b", { className: "mes-mono" }, fmtNum(v)))));
}
// Bảng có phân trang + sắp xếp (bấm tiêu đề cột) + chế độ thẻ trên mobile
function TxTable({ columns, rows, onRow, pageSize = 20, resetKey, unitLabel, defaultSort }) {
  const [page, setPage] = useState(0), [sort, setSort] = useState(defaultSort || null);
  useEffect(() => setPage(0), [resetKey]);
  const sorted = useMemo(() => {
    if (!sort) return rows;
    const col = columns.find(c => c.key === sort.key); if (!col || !col.sortValue) return rows;
    const dir = sort.dir === "asc" ? 1 : -1;
    return rows.slice().sort((a, b) => { const A = col.sortValue(a), B = col.sortValue(b); const c = typeof A === "number" && typeof B === "number" ? A - B : String(A ?? "").localeCompare(String(B ?? ""), "vi"); return c * dir; });
  }, [rows, sort, columns]);
  const pages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const cur = Math.min(page, pages - 1);
  const slice = sorted.slice(cur * pageSize, cur * pageSize + pageSize);
  const toggle = c => { if (!c.sortValue) return; setSort(p => p && p.key === c.key ? { key: c.key, dir: p.dir === "asc" ? "desc" : "asc" } : { key: c.key, dir: "asc" }); };
  return rkh("div", null,
    rkh("div", { className: "mes-scroll-x" }, rkh("table", { className: "mes-table amg-tx-cards" },
      rkh("thead", null, rkh("tr", null, columns.map(c => rkh("th", { key: c.key, "aria-sort": sort && sort.key === c.key ? (sort.dir === "asc" ? "ascending" : "descending") : undefined, onClick: c.sortValue ? () => toggle(c) : undefined, style: { textAlign: c.align || "left", whiteSpace: "nowrap", cursor: c.sortValue ? "pointer" : "default", userSelect: "none" } }, c.label + (sort && sort.key === c.key ? (sort.dir === "asc" ? " ▲" : " ▼") : ""))))),
      rkh("tbody", null, slice.map((r, i) => rkh("tr", { key: r.id, style: { cursor: onRow ? "pointer" : "default" }, onClick: onRow ? () => onRow(r) : undefined },
        columns.map(c => rkh("td", { key: c.key, "data-label": c.label, style: { textAlign: c.align || "left" } }, c.render ? c.render(r, cur * pageSize + i) : (r[c.key] ?? "—")))))))),
    rkh("div", { className: "amg-tx-pager mes-no-print" },
      rkh("span", { style: { fontSize: FZ(13), color: COLORS.textDim } }, `${sorted.length === 0 ? 0 : cur * pageSize + 1}–${Math.min(sorted.length, cur * pageSize + pageSize)} / ${sorted.length} ${unitLabel || "phiếu"}`),
      rkh(Button, { size: "sm", variant: "ghost", disabled: cur === 0, onClick: () => setPage(cur - 1) }, "‹ Trước"),
      rkh("span", { style: { fontSize: FZ(13) } }, `Trang ${cur + 1}/${pages}`),
      rkh(Button, { size: "sm", variant: "ghost", disabled: cur >= pages - 1, onClick: () => setPage(cur + 1) }, "Sau ›")));
}
function TxReasonModal({ title, label, onClose, onSubmit }) {
  const [reason, setReason] = useState(""), [busy, setBusy] = useState(false), [err, setErr] = useState("");
  async function go() { if (busy) return; if (reason.trim().length < 3) { setErr("Nhập lý do (≥ 3 ký tự)"); return; } setBusy(true); try { await onSubmit(reason.trim()); onClose(); } catch (e) { setErr(e.message || String(e)); setBusy(false); } }
  return rkh(Modal, { title, onClose, width: 480 },
    rkh(TxField, { label: label + " *", err }, rkh("textarea", { className: "mes-input", autoFocus: true, rows: 3, value: reason, onChange: e => setReason(e.target.value) })),
    rkh("div", { className: "amg-tx-actions" }, rkh(Button, { variant: "ghost", className: "amg-tx-btn", onClick: onClose }, "Đóng"), rkh(Button, { variant: "danger", className: "amg-tx-btn", disabled: busy, onClick: go }, busy ? "Đang lưu..." : "Hủy phiếu")));
}
const amgTxStaffList = (staff, id) => rkh("datalist", { id }, (staff || []).map(s => s.name || s.fullName).filter(Boolean).map(n => rkh("option", { key: n, value: n })));
const amgTxActiveOrders = (orders, keepId) => (orders || []).filter(o => amgIsActiveOrder(o) || o.id === keepId);

/* ---------- Form phiếu nhập liệu ---------- */
function ReceiptForm({ rec, orders, staff, user, known, onClose, onSaved }) {
  const [v, setV] = useState(() => rec ? Object.assign({}, rec) : { date: amgTodayKey(), shift: amgTxShiftValue(), giver: "", receiver: (user && (user.fullName || user.username)) || "", materialType: "day_fi_2_6", materialName: "", wireSpec: "fi 2.6", diameter: "2.6", kg: "", lotNo: "", note: "", orderId: "", purpose: "", stageKey: "" });
  const [errs, setErrs] = useState({}), [busy, setBusy] = useState(false), [top, setTop] = useState("");
  const set = (k, x) => setV(p => Object.assign({}, p, { [k]: x }));
  const order = v.orderId ? (orders || []).find(o => o.id === v.orderId) : null;
  const typeChange = val => { const t = AMG_TX_MATERIAL_TYPES.find(x => x.value === val); setV(p => Object.assign({}, p, { materialType: val }, t && t.dia ? { wireSpec: "fi " + t.dia, diameter: String(t.dia) } : {})); };
  const specChange = val => { const s = AMG_TX_WIRE_SPECS.find(x => x.value === val); setV(p => Object.assign({}, p, { wireSpec: val, diameter: s ? String(s.dia) : p.diameter })); };
  async function submit(e) {
    e.preventDefault(); if (busy) return;
    const er = amgTxValidateReceipt(v); setErrs(er);
    if (Object.keys(er).length) { setTop(`Còn ${Object.keys(er).length} mục chưa hợp lệ, xem các dòng báo đỏ.`); return; }
    setTop(""); setBusy(true);
    try { const saved = rec ? await amgTxUpdate("productionMaterialReceipts", rec.id, v, rec.version) : await amgTxCreate("productionMaterialReceipts", v, known); onSaved(saved); }
    catch (x) { setTop(x.message || "Không lưu được"); setBusy(false); }
  }
  const I = (k, p) => rkh("input", Object.assign({ className: "mes-input", value: v[k] ?? "", onChange: e => set(k, e.target.value) }, p || {}));
  return rkh(Modal, { title: rec ? `Sửa phiếu nhập liệu · ${rec.code || rec.id}` : "Lập phiếu nhập liệu nguyên liệu", onClose, width: 760 },
    rkh("div", { className: "amg-tx amg-tx-band", style: { background: "var(--tx-in)" } }),
    rkh("form", { onSubmit: submit, noValidate: true },
      rkh(TxGroup, { title: "A. Thông tin phiếu" },
        rkh(TxField, { label: "Mã phiếu" }, rkh("div", { className: "amg-tx-fixed mes-mono" }, rec ? (rec.code || rec.id) : `Tự sinh khi lưu (${AMG_TX_PREFIX.productionMaterialReceipts}-${amgTxDateCompact(v.date)}-${String(amgTxNextSeq(known, "NL", v.date)).padStart(3, "0")})`)),
        rkh(TxField, { label: "Ngày nhập liệu *", err: errs.date }, I("date", { type: "date" })),
        rkh(TxField, { label: "Ca sản xuất *", err: errs.shift }, rkh("select", { className: "mes-input", value: v.shift || "", onChange: e => set("shift", e.target.value) }, rkh("option", { value: "" }, "— Chọn —"), AMG_SHIFT_OPTS.map(o => rkh("option", { key: o.value, value: o.value }, o.label)))),
        rkh(TxField, { label: "Người giao (kho) *", err: errs.giver }, I("giver", { list: "amg-tx-staff", maxLength: 60 })),
        rkh(TxField, { label: "Người nhận (xưởng) *", err: errs.receiver }, I("receiver", { list: "amg-tx-staff", maxLength: 60 })),
        rkh(TxField, { label: "Trạng thái" }, rkh("div", { className: "amg-tx-fixed" }, rec ? AMG_TX_RECEIPT_STATUS[rec.status].label : "Chờ xác nhận"))),
      rkh(TxGroup, { title: "B. Thông tin nguyên liệu" },
        rkh(TxField, { label: "Loại nguyên liệu *", err: errs.materialType }, rkh("select", { className: "mes-input", value: v.materialType || "", onChange: e => typeChange(e.target.value) }, rkh("option", { value: "" }, "— Chọn —"), AMG_TX_MATERIAL_TYPES.map(o => rkh("option", { key: o.value, value: o.value }, o.label)))),
        v.materialType === "khac" && rkh(TxField, { label: "Tên nguyên liệu *", err: errs.materialName }, I("materialName", { maxLength: 60, placeholder: "VD: Phôi đồng Ø8" })),
        rkh(TxField, { label: "Quy cách nguyên liệu *", err: errs.wireSpec }, rkh("select", { className: "mes-input", value: AMG_TX_WIRE_SPECS.some(s => s.value === v.wireSpec) ? v.wireSpec : (v.wireSpec ? "__khac" : ""), onChange: e => e.target.value === "__khac" ? set("wireSpec", " ") : specChange(e.target.value) }, rkh("option", { value: "" }, "— Chọn —"), AMG_TX_WIRE_SPECS.map(o => rkh("option", { key: o.value, value: o.value }, o.label)), rkh("option", { value: "__khac" }, "Quy cách khác..."))),
        !AMG_TX_WIRE_SPECS.some(s => s.value === v.wireSpec) && v.wireSpec && rkh(TxField, { label: "Ghi quy cách khác" }, I("wireSpec", { maxLength: 40, placeholder: "VD: fi 1.2" })),
        rkh(TxField, { label: "Đường kính (mm)", err: errs.diameter }, I("diameter", { type: "number", step: "any", min: 0 })),
        rkh(TxField, { label: "Số kg thực nhập *", err: errs.kg }, I("kg", { type: "number", step: "any", min: 0, inputMode: "decimal" })),
        rkh(TxField, { label: "Mã lô nguyên liệu" }, I("lotNo", { maxLength: 40 })),
        rkh(TxField, { label: "Ghi chú", wide: true }, rkh("textarea", { className: "mes-input", rows: 2, maxLength: 300, value: v.note || "", onChange: e => set("note", e.target.value) }))),
      rkh(TxGroup, { title: "C. Liên kết sản xuất" },
        rkh(TxField, { label: "Đơn hàng (không bắt buộc)", wide: true }, rkh("select", { className: "mes-input", value: v.orderId || "", onChange: e => set("orderId", e.target.value) }, rkh("option", { value: "" }, "— Cấp chung cho sản xuất —"), amgTxActiveOrders(orders, v.orderId).map(o => rkh("option", { key: o.id, value: o.id }, amgOrderLabel(o))))),
        rkh(TxField, { label: "Khách hàng" }, rkh("div", { className: "amg-tx-fixed" }, order ? (order.customer || "—") : "— (theo đơn hàng)")),
        rkh(TxField, { label: "Sản phẩm / quy cách" }, rkh("div", { className: "amg-tx-fixed" }, order ? (order.spec || "—") : "—")),
        rkh(TxField, { label: "Mã nguyên liệu (theo đơn)" }, rkh("div", { className: "amg-tx-fixed" }, order ? (order.materialCode || "Đơn chưa khai báo") : "—")),
        rkh(TxField, { label: "Công đoạn dự kiến sử dụng" }, rkh("select", { className: "mes-input", value: v.stageKey || "", onChange: e => set("stageKey", e.target.value) }, rkh("option", { value: "" }, "— Không xác định —"), (order ? amgOrderRoute(order) : STAGES.map(s => s.key)).map(k => rkh("option", { key: k, value: k }, amgStageLabel(k))))),
        rkh(TxField, { label: order ? "Mục đích cấp nguyên liệu" : "Mục đích cấp nguyên liệu *", err: errs.purpose, wide: true }, I("purpose", { maxLength: 160, placeholder: order ? "Không bắt buộc khi đã chọn đơn" : "Bắt buộc khi cấp chung (không chọn đơn)" }))),
      amgTxStaffList(staff, "amg-tx-staff"),
      top && rkh("div", { role: "alert", style: { color: COLORS.copper, fontSize: FZ(13), marginBottom: 8 } }, top),
      rkh("div", { className: "amg-tx-actions" }, rkh(Button, { type: "button", variant: "ghost", className: "amg-tx-btn", onClick: onClose }, "Hủy"), rkh(Button, { type: "submit", className: "amg-tx-btn", disabled: busy }, busy ? "Đang lưu..." : "Lưu phiếu"))));
}

function TxDetail({ kind, rec, orders, entries, transfers, receipts, auditLog, user, onClose, onEdit }) {
  const { askConfirm, showAlert } = useDialog();
  const isR = true, col = "productionMaterialReceipts", ST = AMG_TX_RECEIPT_STATUS; // v82: chỉ còn phiếu nhập liệu nguyên liệu
  const [tab, setTab] = useState("ct"), [cancel, setCancel] = useState(false), [busy, setBusy] = useState(false);
  const order = rec.orderId ? orders.find(o => o.id === rec.orderId) : null;
  const unit = order ? amgOrderUnit(order) : "kg";
  async function run(fn, okMsg) { if (busy) return; setBusy(true); try { const r = await fn(); if (r && r.duplicate) await showAlert("Phiếu đã ở trạng thái này (có thể người khác vừa thực hiện)."); } catch (e) { await showAlert("Không thực hiện được: " + (e.message || e)); } setBusy(false); }
  async function confirmIt(to) {
    const known = 0;
    const msg = to === "da_cap" ? `Xác nhận phiếu ${rec.code || rec.id} đã cấp cho sản xuất?` : `Xác nhận phiếu ${rec.code || rec.id}? Thao tác được ghi nhật ký.`;
    if (!(await askConfirm(msg, { confirmLabel: "Xác nhận" }))) return;
    await run(async () => {
      try { return await amgTxTransition(col, rec.id, to, rec.version, { knownOkKg: known }); }
      catch (e) { if (e.code === "needs-confirm" && await askConfirm(e.message + "\nVẫn xác nhận phiếu này?", { danger: true, confirmLabel: "Vẫn xác nhận" })) return amgTxTransition(col, rec.id, to, rec.version, { knownOkKg: known, confirmWarnings: true }); if (e.code === "needs-confirm") return null; throw e; }
    });
  }
  async function removeIt() { if (!(await askConfirm(`Xóa phiếu ${rec.code || rec.id}? Chỉ phiếu chưa xác nhận hoặc đã hủy được xóa. Thao tác được ghi vào nhật ký.`, { danger: true, confirmLabel: "Xóa" }))) return; await run(async () => { const r = await amgTxDelete(col, rec.id); onClose(); return r; }); }
  const canConfirm = amgTxCanConfirm(user), canEdit = amgTxEditable(user, rec);
  const kv = (a, b) => rkh("div", { key: a }, rkh("div", { style: { fontSize: FZ(12), color: COLORS.textFaint } }, a), rkh("div", { style: { fontSize: FZ(14), whiteSpace: "pre-wrap" } }, b === undefined || b === null || b === "" ? "—" : b));
  const items = [
    ["Mã phiếu", rec.code || rec.id], ["Ngày nhập liệu", amgFmtDate(rec.date)], ["Ca", AMG_SHIFT_LABEL[rec.shift]], ["Người giao", rec.giver], ["Người nhận", rec.receiver],
    ["Loại nguyên liệu", AMG_TX_MATERIALNAME(rec)], ["Quy cách nguyên liệu", rec.wireSpec], ["Đường kính", rec.diameter ? rec.diameter + " mm" : ""], ["Số kg thực nhập", fmtNum(rec.kg) + " kg"], ["Mã lô nguyên liệu", rec.lotNo],
    ["Đơn hàng", rec.orderId ? amgOrderLabel(order || rec.orderId) : "Cấp chung"], ["Khách hàng", rec.customer], ["Sản phẩm / quy cách", rec.orderSpec], ["Mã nguyên liệu", rec.materialCode], ["Công đoạn dự kiến", rec.stageKey ? amgStageLabel(rec.stageKey) : ""], ["Mục đích", rec.purpose], ["Ghi chú", rec.note]
  ];
  const stamps = [rec.confirmedAt && ["Xác nhận", `${amgFmtDateTime(rec.confirmedAt)} · ${rec.confirmedBy || ""}`], rec.issuedAt && ["Xác nhận đã cấp", `${amgFmtDateTime(rec.issuedAt)} · ${rec.issuedBy || ""}`], rec.cancelledAt && ["Hủy phiếu", `${amgFmtDateTime(rec.cancelledAt)} · ${rec.cancelledBy || ""} — ${rec.cancelReason || ""}`], ["Lập phiếu", `${amgFmtDateTime(rec.createdAt)} · ${rec.createdBy || ""}`], ["Cập nhật cuối", `${amgFmtDateTime(rec.updatedAt)} · ${rec.updatedBy || ""} (phiên bản ${rec.version || 1})`]].filter(Boolean);
  const siblings = (receipts || []).filter(r => r.orderId && r.orderId === rec.orderId && r.id !== rec.id);
  return rkh(Modal, { title: `Phiếu nhập liệu · ${rec.code || rec.id}`, onClose, width: 780 },
    rkh("div", { className: "amg-tx amg-tx-band", style: { background: isR ? "var(--tx-in)" : "var(--tx-out)" } }),
    rkh("div", { style: { marginBottom: 10 } }, rkh(StatusPill, { map: ST, value: rec.status })),
    rkh(DetailTabs, { tabs: [{ key: "ct", label: "Chi tiết" }, { key: "tx", label: "Truy xuất" }, { key: "ls", label: "Lịch sử" }], active: tab, onChange: setTab }),
    tab === "ct" && rkh("div", null,
      rkh("div", { className: "amg-tx-grid", style: { gap: "10px 16px", marginBottom: 12 } }, items.map(([a, b]) => kv(a, b))),
      rkh("div", { style: { borderTop: `1px solid ${COLORS.border}`, paddingTop: 8, fontSize: FZ(12), color: COLORS.textDim } }, stamps.map(([a, b]) => rkh("div", { key: a }, rkh("b", null, a + ": "), b)))),
    tab === "tx" && rkh("div", null,
      rkh("div", { style: { fontWeight: 700, fontSize: FZ(13), margin: "0 0 6px" } }, "Liên kết đơn hàng"),
      order ? rkh("div", { style: { fontSize: FZ(13), marginBottom: 10 } }, `${amgOrderLabel(order)} · đặt ${fmtNum(order.quantity)} ${unit} · ${order.status === "completed" ? "đã hoàn thành" : "đang hoạt động"}`) : rkh("div", { style: { fontSize: FZ(13), color: COLORS.textDim, marginBottom: 10 } }, rec.orderId ? "Đơn hàng không còn tồn tại (thông tin đơn được giữ trong phiếu)." : "Phiếu cấp chung, không gắn đơn hàng."),
      rkh("div", { style: { fontWeight: 700, fontSize: FZ(13), margin: "8px 0 6px" } }, `Các phiếu nhập liệu khác của cùng đơn (${siblings.length})`),
      siblings.length === 0 ? rkh("div", { style: { fontSize: FZ(13), color: COLORS.textDim } }, "Không có.") : siblings.slice(0, 30).map(s => rkh("div", { key: s.id, style: { display: "flex", justifyContent: "space-between", gap: 10, padding: "6px 0", borderBottom: `1px solid ${COLORS.border}`, fontSize: FZ(13) } }, rkh("span", { className: "mes-mono" }, s.code || s.id), rkh("span", null, `${fmtNum(s.kg)} kg`), rkh(StatusPill, { map: ST, value: s.status })))),
    tab === "ls" && rkh(HistoryList, { auditLog, targetId: rec.id }),
    rkh("div", { className: "amg-tx-actions mes-no-print" },
      rec.status === "cho_xn" && canConfirm && rkh(Button, { className: "amg-tx-btn", disabled: busy, onClick: () => confirmIt("da_xn") }, "Xác nhận"),
      isR && rec.status === "da_xn" && canConfirm && rkh(Button, { className: "amg-tx-btn", disabled: busy, onClick: () => confirmIt("da_cap") }, "Đã cấp cho SX"),
      canEdit && rkh(Button, { variant: "ghost", className: "amg-tx-btn", disabled: busy, onClick: () => onEdit(rec) }, "Sửa"),
      rec.status !== "huy" && amgTxCanEdit(user) && (rec.status === "cho_xn" || amgIsPower(user)) && rkh(Button, { variant: "danger", className: "amg-tx-btn", disabled: busy, onClick: () => setCancel(true) }, "Hủy phiếu"),
      (rec.status === "cho_xn" || rec.status === "huy") && amgTxCanDelete(user) && rkh(Button, { variant: "ghost", className: "amg-tx-btn", disabled: busy, onClick: removeIt }, "Xóa"),
      rkh(Button, { variant: "ghost", className: "amg-tx-btn", onClick: () => window.print() }, "In / PDF"),
      rkh(Button, { variant: "ghost", className: "amg-tx-btn", onClick: onClose }, "Đóng")),
    cancel && rkh(TxReasonModal, { title: `Hủy phiếu ${rec.code || rec.id}`, label: "Lý do hủy", onClose: () => setCancel(false), onSubmit: reason => amgTxTransition(col, rec.id, "huy", rec.version, { reason }) }));
}

/* ---------- Danh sách + bộ lọc (dùng cho cả hai luồng) ---------- */
function TxListPage({ kind, rows, orders, machines, staff, entries, transfers, receipts, auditLog, user, runs, openId, onOpened }) {
  useAmgTxStyle();
  const isR = true, ST = AMG_TX_RECEIPT_STATUS, accent = "#2563EB"; // v82: chỉ còn phiếu nhập liệu nguyên liệu
  const col = "productionMaterialReceipts";
  const [f, setF] = useState({ q: "", from: "", to: "", status: "", shift: "", type: "", stage: "", machine: "", customer: "", orderId: "" });
  const [form, setForm] = useState(null), [viewId, setViewId] = useState(null), [toast, setToast] = useState("");
  useEffect(() => { if (openId) { setViewId(openId); onOpened && onOpened(); } }, [openId]);
  const today = amgTodayKey(), month = today.slice(0, 7);
  const setFv = (k, val) => setF(p => Object.assign({}, p, { [k]: val }));
  const tn = amgTxNorm(f.q);
  const list = useMemo(() => rows.filter(r => {
    if (f.status && r.status !== f.status) return false;
    if (f.shift && r.shift !== f.shift) return false;
    if (!amgTxInDateRange(r.date || "", f.from, f.to)) return false;
    if (isR && f.type && r.materialType !== f.type) return false;
    if (f.customer && (r.customer || "") !== f.customer) return false;
    if (f.orderId && r.orderId !== f.orderId) return false;
    return !tn || [r.code, r.id, r.customer, r.orderSpec, r.orderId && amgOrderLabel(r.orderId), r.giver, r.receiver, r.lotNo, r.machineId, r.wireSpec].some(x => amgTxNorm(x).includes(tn));
  }).sort((a, b) => String(b.createdAt || b.date || "").localeCompare(String(a.createdAt || a.date || ""))), [rows, f, tn, isR]);
  const cols = [
    { key: "stt", label: "STT", render: (r, i) => i + 1 },
    { key: "code", label: "Mã phiếu", sortValue: r => r.code || r.id, render: r => rkh("b", { className: "mes-mono" }, r.code || r.id) },
    { key: "date", label: "Ngày nhập", sortValue: r => r.date || "", render: r => amgFmtDate(r.date), export: r => amgFmtDate(r.date) },
    { key: "shift", label: "Ca", render: r => AMG_SHIFT_LABEL[r.shift] || "—", export: r => AMG_SHIFT_LABEL[r.shift] || "" },
    { key: "materialType", label: "Loại nguyên liệu", sortValue: r => AMG_TX_MATERIALNAME(r), render: r => AMG_TX_MATERIALNAME(r), export: r => AMG_TX_MATERIALNAME(r) },
    { key: "wireSpec", label: "Quy cách nguyên liệu" },
    { key: "diameter", label: "Đường kính (mm)", align: "right", render: r => r.diameter ?? "—" },
    { key: "kg", label: "Số kg", align: "right", sortValue: r => Number(r.kg) || 0, render: r => rkh("b", { className: "mes-mono" }, fmtNum(r.kg)) },
    { key: "orderId", label: "Đơn hàng", sortValue: r => r.orderId ? amgOrderLabel(r.orderId) : "", render: r => r.orderId ? amgOrderLabel(r.orderId) : "Cấp chung", export: r => r.orderId ? amgOrderLabel(r.orderId) : "Cấp chung" },
    { key: "customer", label: "Khách hàng", sortValue: r => r.customer || "" }, { key: "giver", label: "Người giao" }, { key: "receiver", label: "Người nhận" },
    { key: "status", label: "Trạng thái", sortValue: r => r.status, render: r => rkh(StatusPill, { map: ST, value: r.status }), export: r => ST[r.status].label }
  ];
  const exportCols = cols.map(c => c.key === "stt" ? { label: "STT", export: r => list.indexOf(r) + 1 } : c);
  const customers = [...new Set(rows.map(r => r.customer).filter(Boolean))].sort();
  const orderOpts = [...new Set(rows.map(r => r.orderId).filter(Boolean))];
  const viewRec = viewId ? rows.find(r => r.id === viewId) : null;
  const note = m => { setToast(m); setTimeout(() => setToast(""), 5000); };
  const sel = (k, label, opts) => rkh("select", { className: "mes-input", "aria-label": label, value: f[k], onChange: e => setFv(k, e.target.value) }, rkh("option", { value: "" }, label), opts.map(o => rkh("option", { key: o.value, value: o.value }, o.label)));
  return rkh("div", { className: "amg-tx" },
    rkh("div", { className: "amg-tx-band", style: { background: accent } }),
    toast && rkh("div", { className: "mes-fade-in", role: "status", style: { padding: "10px 14px", borderRadius: 10, marginBottom: 10, color: "#fff", background: COLORS.green, fontWeight: 600 } }, toast),
    rkh("div", { className: "mes-card", style: { padding: 14, marginBottom: 16 } },
      rkh("div", { className: "amg-tx-toolbar mes-no-print" },
        rkh("input", { className: "mes-input amg-tx-search", placeholder: "Tìm mã phiếu, đơn hàng, khách hàng, người giao/nhận...", "aria-label": "Tìm kiếm", value: f.q, onChange: e => setFv("q", e.target.value) }),
        rkh("input", { className: "mes-input", type: "date", "aria-label": "Từ ngày", title: "Từ ngày", value: f.from, onChange: e => setFv("from", e.target.value) }),
        rkh("input", { className: "mes-input", type: "date", "aria-label": "Đến ngày", title: "Đến ngày", value: f.to, onChange: e => setFv("to", e.target.value) }),
        isR && sel("type", "Loại nguyên liệu: tất cả", AMG_TX_MATERIAL_TYPES),
        sel("shift", "Ca: tất cả", AMG_SHIFT_OPTS),
        sel("status", "Trạng thái: tất cả", Object.keys(ST).map(k => ({ value: k, label: ST[k].label }))),
        rkh(Button, { variant: "ghost", onClick: () => setF({ q: "", from: "", to: "", status: "", shift: "", type: "", stage: "", machine: "", customer: "", orderId: "" }) }, "Xóa lọc"),
        amgTxCanAdd(user) && rkh(Button, { className: "amg-tx-btn", style: { background: accent, borderColor: accent, color: "#fff" }, onClick: () => setForm({ rec: null }) }, "+ Tạo phiếu nhập"),
        rkh(Button, { variant: "ghost", className: "amg-tx-btn", disabled: list.length === 0, onClick: () => amgExportExcel("nhap-lieu-nguyen-lieu", exportCols, list, "Nhập liệu") }, "Xuất Excel")),
      rkh("div", { style: { fontWeight: 700, fontSize: FZ(14), marginBottom: 8 } }, `Phiếu nhập nguyên liệu (${list.length})`),
      list.length === 0 ? rkh(EmptyState, { icon: ClipboardList, title: rows.length === 0 ? "Chưa có phiếu nhập liệu" : "Không có phiếu phù hợp bộ lọc", hint: rows.length === 0 ? "Bấm nút thêm phía trên để lập phiếu đầu tiên. Hệ thống không tạo dữ liệu mẫu." : "Thử đổi từ khóa hoặc bộ lọc." })
        : rkh(TxTable, { columns: cols, rows: list, onRow: r => setViewId(r.id), resetKey: JSON.stringify(f) })),
    form && rkh(ReceiptForm, { rec: form.rec, orders, staff, user, known: rows, onClose: () => setForm(null), onSaved: s => { setForm(null); note(`Đã lưu phiếu ${s.code || s.id}`); if (!form.rec) setViewId(s.id); } }),
    viewRec && rkh(TxDetail, { kind, rec: viewRec, orders, entries, transfers: isR ? transfers : rows, receipts: isR ? rows : receipts, auditLog, user, onClose: () => setViewId(null), onEdit: r => { setViewId(null); setForm({ rec: r }); } }));
}

/* ---------- Trang tab "Nhập liệu nguyên liệu": 4 khu vực ---------- */
function TransferPage({ extra, orders, machines, staff, runs, entries, auditLog, currentUser }) {
  useAmgFxStyle();
  const allReceipts = (extra && extra.productionMaterialReceipts) || [];
  const allVouchers = (extra && extra.productionFinishedExports) || [];
  const [tab, setTab] = useState("in");
  const [pf, setPf] = useState({ kind: "month", day: "", month: "", from: "", to: "", orderId: "" });
  const [focusIn, setFocusIn] = useState(null), [focusOut, setFocusOut] = useState(null);
  const today = amgTodayKey();
  const setP = (k, v) => setPf(p => Object.assign({}, p, { [k]: v }));
  const rg = amgFxRange(Object.assign({}, pf, { day: pf.day || today, month: pf.month || today.slice(0, 7) }), today);
  const inPeriod = d => amgTxInDateRange(d || "", rg.from, rg.to);
  // Bộ lọc kỳ + đơn áp dụng cho KPI, danh sách phiếu nhập và lịch sử
  const receipts = useMemo(() => allReceipts.filter(r => inPeriod(r.date) && (!pf.orderId || r.orderId === pf.orderId)), [allReceipts, pf]);
  const vouchers = useMemo(() => allVouchers.filter(v => inPeriod(v.date) && (!pf.orderId || v.orderId === pf.orderId)), [allVouchers, pf]);
  const fgRows = useMemo(() => amgFxOrderRows(orders, allVouchers, entries).filter(r => !pf.orderId || r.id === pf.orderId), [orders, allVouchers, entries, pf.orderId]);
  const rin = receipts.filter(r => r.status !== "huy"), vout = vouchers.filter(amgFxLive);
  const kgIn = amgTxR2(rin.reduce((s, r) => s + (Number(r.kg) || 0), 0));
  const kgOut = amgFxR2(vout.filter(v => amgFxUnitOf(v) === "kg").reduce((s, v) => s + (Number(v.kg) || 0), 0));
  const tiles = [
    { label: "Nguyên liệu đã nhập trong kỳ", value: fmtNum(kgIn) + " kg", tone: "info" },
    { label: "Thành phẩm đã xuất sang kho", value: fmtNum(kgOut) + " kg", tone: "ok" },
    { label: "Đơn hàng đã nhập nguyên liệu", value: new Set(rin.filter(r => r.orderId).map(r => r.orderId)).size, tone: "info" },
    { label: "Đơn hàng đã xuất thành phẩm", value: new Set(vout.map(v => v.orderId)).size, tone: "ok" },
    { label: "Số phiếu nhập", value: rin.length, sub: receipts.length - rin.length ? `${receipts.length - rin.length} phiếu hủy` : undefined, tone: "info" },
    { label: "Số phiếu xuất", value: vout.length, sub: vouchers.length - vout.length ? `${vouchers.length - vout.length} phiếu hủy` : undefined, tone: "ok" }
  ];
  const orderOpts = (orders || []).filter(o => allReceipts.some(r => r.orderId === o.id) || allVouchers.some(v => v.orderId === o.id) || amgFxEligible(o).kg > 0 || amgIsActiveOrder(o));
  const common = { orders, machines, staff, runs, entries, auditLog, user: currentUser, transfers: [] };
  const openHistory = r => { if (r.kind === "in") { setTab("in"); setFocusIn(r.rec.id); } else { setTab("out"); setFocusOut(r.rec.orderId); } };
  return rkh(PageFrame, {
    eyebrow: "Luân chuyển", title: "Nhập liệu nguyên liệu & Xuất thành phẩm", subtitle: "Nguyên liệu từ kho vào sản xuất · thành phẩm từ sản xuất sang kho", icon: Package,
    guide: ["Khu vực 1: số liệu tổng quan theo kỳ — lọc theo ngày, tháng, khoảng ngày và đơn hàng (áp dụng cho KPI, phiếu nhập và lịch sử).", "Khu vực 2 — Nhập nguyên liệu: ghi số kg kho cấp vào sản xuất (dây fi tròn 2.6 / 3.1 / 1.6, loại A, Osan...), mỗi lần nhập là một phiếu riêng.", "Khu vực 3 — Xuất thành phẩm: chọn đơn đã có thành phẩm ở công đoạn cuối, nhập khối lượng thực tế bàn giao; một đơn xuất được nhiều lần, hệ thống chặn xuất vượt.", "Khu vực 4 — Lịch sử: toàn bộ phiếu nhập và phiếu xuất. Phiếu sai thì HỦY (kèm lý do), không xóa — để số liệu luôn truy vết được."]
  },
    rkh("div", { className: "mes-card amg-tx", style: { padding: 14, marginBottom: 14 } },
      rkh("div", { style: { fontWeight: 700, fontSize: FZ(13), marginBottom: 8, textTransform: "uppercase", letterSpacing: ".04em", opacity: .75 } }, "Khu vực 1 · Tổng quan"),
      rkh("div", { className: "amg-fx-period mes-no-print", style: { marginBottom: 12 } },
        rkh("select", { className: "mes-input", "aria-label": "Kỳ báo cáo", value: pf.kind, onChange: e => setP("kind", e.target.value) },
          rkh("option", { value: "month" }, "Theo tháng"), rkh("option", { value: "day" }, "Theo ngày"), rkh("option", { value: "range" }, "Khoảng thời gian"), rkh("option", { value: "all" }, "Tất cả")),
        pf.kind === "day" && rkh("input", { className: "mes-input", type: "date", "aria-label": "Ngày", value: pf.day || today, onChange: e => setP("day", e.target.value) }),
        pf.kind === "month" && rkh("input", { className: "mes-input", type: "month", "aria-label": "Tháng", value: pf.month || today.slice(0, 7), onChange: e => setP("month", e.target.value) }),
        pf.kind === "range" && rkh("input", { className: "mes-input", type: "date", "aria-label": "Từ ngày", title: "Từ ngày", value: pf.from, onChange: e => setP("from", e.target.value) }),
        pf.kind === "range" && rkh("input", { className: "mes-input", type: "date", "aria-label": "Đến ngày", title: "Đến ngày", value: pf.to, onChange: e => setP("to", e.target.value) }),
        rkh("select", { className: "mes-input", "aria-label": "Đơn hàng", value: pf.orderId, onChange: e => setP("orderId", e.target.value) }, rkh("option", { value: "" }, "Đơn hàng: tất cả"), orderOpts.map(o => rkh("option", { key: o.id, value: o.id }, amgOrderLabel(o)))),
        rkh(Button, { variant: "ghost", onClick: () => setPf({ kind: "month", day: "", month: "", from: "", to: "", orderId: "" }) }, "Đặt lại")),
      rkh(KpiRow, { tiles })),
    rkh(DetailTabs, { tabs: [{ key: "in", label: "Khu vực 2 · Nhập nguyên liệu" }, { key: "out", label: "Khu vực 3 · Xuất thành phẩm sang kho" }, { key: "history", label: "Khu vực 4 · Lịch sử giao dịch" }], active: tab, onChange: setTab }),
    tab === "in" && rkh(TxListPage, Object.assign({ kind: "receipt", rows: receipts, receipts: allReceipts, openId: focusIn, onOpened: () => setFocusIn(null) }, common)),
    tab === "out" && rkh(FxPanel, { rows: fgRows, orders, vouchers: allVouchers, staff, auditLog, user: currentUser, openOrderId: focusOut, onOpened: () => setFocusOut(null) }),
    tab === "history" && rkh(HistoryPanel, { receipts, vouchers, onOpen: openHistory }));
}

/* ---------- Truy xuất NGƯỢC từ đơn hàng: phiếu nhập liệu nguyên liệu của đơn ---------- */
function TxOrderTrace({ order, receipts, exports }) {
  useAmgFxStyle();
  const rc = (receipts || []).filter(r => r.orderId === order.id).sort((a, b) => String(a.date || "").localeCompare(String(b.date || "")));
  const live = rc.filter(r => r.status !== "huy");
  const byType = {}; live.forEach(r => { const k = AMG_TX_MATERIALNAME(r) + (r.wireSpec ? " · " + r.wireSpec : ""); byType[k] = amgTxR2((byType[k] || 0) + (Number(r.kg) || 0)); });
  const total = amgTxR2(live.reduce((s, r) => s + (Number(r.kg) || 0), 0));
  const xs = (exports || []).filter(v => v.orderId === order.id).sort((a, b) => String(a.date || "").localeCompare(String(b.date || "")));
  const el = amgFxEligible(order), exportedKg = amgFxR2(xs.filter(amgFxLive).reduce((s, v) => s + (Number(v.kg) || 0), 0));
  const th = hs => rkh("thead", null, rkh("tr", null, hs.map(h => rkh("th", { key: h, style: { whiteSpace: "nowrap" } }, h))));
  const h = t => rkh("div", { style: { fontWeight: 700, fontSize: FZ(13), margin: "10px 0 6px" } }, t);
  return rkh("div", { className: "amg-tx" },
    h(`Nguyên liệu đã nhập cho đơn (${live.length} lần nhập)`),
    rkh("div", { className: "amg-fx-strip", style: { background: "rgba(37,99,235,.08)", borderColor: "rgba(37,99,235,.25)" } },
      rkh("span", null, "Tổng đã nhập: ", rkh("b", { className: "amg-fx-kg in" }, `${fmtNum(total)} kg`)),
      Object.keys(byType).map(k => rkh("span", { key: k, style: { color: COLORS.textDim } }, `${k}: `, rkh("b", null, `${fmtNum(byType[k])} kg`)))),
    rc.length === 0 ? rkh("div", { style: { fontSize: FZ(13), color: COLORS.textDim } }, "Chưa có phiếu nhập nguyên liệu gắn với đơn này.") : rkh("div", { className: "mes-scroll-x" }, rkh("table", { className: "mes-table", style: { fontSize: FZ(13) } }, th(["Mã phiếu", "Ngày nhập", "Loại nguyên liệu", "Quy cách", "Số kg", "Người thực hiện", "Trạng thái", "Điều chỉnh"]),
      rkh("tbody", null, rc.map(r => rkh("tr", { key: r.id }, rkh("td", null, r.code || r.id), rkh("td", null, amgFmtDate(r.date)), rkh("td", null, AMG_TX_MATERIALNAME(r)), rkh("td", null, r.wireSpec || (r.diameter ? "fi " + r.diameter : "—")), rkh("td", null, fmtNum(r.kg)), rkh("td", null, (r.giver || "—") + " → " + (r.receiver || "—")), rkh("td", null, (AMG_TX_RECEIPT_STATUS[r.status] || {}).label || r.status), rkh("td", null, r.version > 1 ? `Đã sửa (v${r.version})` : "—")))))),
    h(`Thành phẩm đã xuất sang kho (${xs.filter(amgFxLive).length} lần xuất)`),
    rkh("div", { className: "amg-fx-strip" },
      rkh("span", null, "Hoàn thành: ", rkh("b", { className: "amg-fx-kg out" }, `${fmtNum(el.kg)} ${el.unit}`)),
      rkh("span", null, "Đã xuất kho: ", rkh("b", { className: "amg-fx-kg" }, `${fmtNum(exportedKg)} ${el.unit}`)),
      rkh("span", null, "Còn chờ xuất: ", rkh("b", { className: "amg-fx-kg out" }, `${fmtNum(Math.max(0, amgFxR2(el.kg - exportedKg)))} ${el.unit}`)),
      rkh(StatusPill, { map: AMG_FX_ORDER_STATUS, value: amgFxStatusOf(el.kg, exportedKg) })),
    xs.length === 0 ? rkh("div", { style: { fontSize: FZ(13), color: COLORS.textDim } }, "Chưa có phiếu xuất thành phẩm cho đơn này.") : rkh("div", { className: "mes-scroll-x" }, rkh("table", { className: "mes-table", style: { fontSize: FZ(13) } }, th(["Mã phiếu", "Ngày xuất", "Số lượng", "Người giao → nhận kho", "Trạng thái", "Điều chỉnh"]),
      rkh("tbody", null, xs.map(v => rkh("tr", { key: v.id }, rkh("td", null, v.code || v.id), rkh("td", null, amgFmtDate(v.date)), rkh("td", null, `${fmtNum(v.kg)} ${amgFxUnitOf(v)}`), rkh("td", null, (v.giver || "—") + " → " + (v.receiver || "—")), rkh("td", null, (AMG_FX_VOUCHER_STATUS[v.status] || {}).label || v.status), rkh("td", null, (v.adjustments || []).length ? `${v.adjustments.length} lần` : "—")))))));
}

/* ---------- Báo cáo nhập liệu nguyên liệu (nhúng vào Báo cáo nâng cao) ---------- */
function TxReportSection({ extra, from, to }) {
  const [inBy, setInBy] = useState("day");
  const rc = ((extra && extra.productionMaterialReceipts) || []).filter(r => r.status !== "huy" && amgTxInDateRange(r.date || "", from, to));
  const bucket = (d, m) => m === "month" ? String(d || "").slice(0, 7) : d || "—";
  const inG = { day: ["Ngày", r => bucket(r.date, "day")], month: ["Tháng", r => bucket(r.date, "month")], type: ["Loại nguyên liệu", r => AMG_TX_MATERIALNAME(r)], diameter: ["Đường kính / quy cách", r => r.diameter ? "fi " + r.diameter : "—"] };
  const m = {}; rc.forEach(r => { const k = inG[inBy][1](r); const o = m[k] = m[k] || { id: k, name: k, n: 0, kg: 0 }; o.n++; o.kg = amgTxR2(o.kg + (Number(r.kg) || 0)); });
  return rkh("div", null,
    rkh(KpiRow, { tiles: [{ label: "Kg nguyên liệu nhập (không tính hủy)", value: fmtNum(amgTxR2(rc.reduce((s, r) => s + (Number(r.kg) || 0), 0))), tone: "info" }, { label: "Kg nguyên liệu đã cấp cho sản xuất", value: fmtNum(amgTxIssuedKg(rc)), tone: "ok" }] }),
    rkh("div", { className: "mes-no-print", style: { marginBottom: 10 } }, rkh("select", { className: "mes-input", style: { width: "auto" }, "aria-label": "Nhóm nhập liệu theo", value: inBy, onChange: e => setInBy(e.target.value) }, Object.keys(inG).map(k => rkh("option", { key: k, value: k }, "Nhóm theo: " + inG[k][0].toLowerCase())))),
    rkh(RecordList, { title: "Nhập liệu nguyên liệu theo " + inG[inBy][0].toLowerCase(), rows: Object.values(m), searchKeys: ["name"], exportName: "bao-cao-nhap-lieu", defaultSort: { key: "kg", dir: "desc" }, emptyTitle: "Không có phiếu nhập liệu trong kỳ",
      columns: [{ key: "name", label: inG[inBy][0] }, { key: "n", label: "Số phiếu", align: "right" }, { key: "kg", label: "Số kg", align: "right", render: r => fmtNum(r.kg), export: r => r.kg }] }));
}
