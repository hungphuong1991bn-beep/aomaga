/* ===================== NHẬP LIỆU & XUẤT THÀNH PHẨM (v74) — GIAO DIỆN =====================
   Thay tab "Kho & nguyên liệu". Dữ liệu kho cũ (lots, stockMoves) KHÔNG bị đụng tới và vẫn xem được ở tab "Kho cũ (lô)".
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
// Bảng có phân trang + chế độ thẻ trên mobile
function TxTable({ columns, rows, onRow, pageSize = 20, resetKey }) {
  const [page, setPage] = useState(0);
  useEffect(() => setPage(0), [resetKey]);
  const pages = Math.max(1, Math.ceil(rows.length / pageSize));
  const cur = Math.min(page, pages - 1);
  const slice = rows.slice(cur * pageSize, cur * pageSize + pageSize);
  return rkh("div", null,
    rkh("div", { className: "mes-scroll-x" }, rkh("table", { className: "mes-table amg-tx-cards" },
      rkh("thead", null, rkh("tr", null, columns.map(c => rkh("th", { key: c.key, style: { textAlign: c.align || "left", whiteSpace: "nowrap" } }, c.label)))),
      rkh("tbody", null, slice.map((r, i) => rkh("tr", { key: r.id, style: { cursor: onRow ? "pointer" : "default" }, onClick: onRow ? () => onRow(r) : undefined },
        columns.map(c => rkh("td", { key: c.key, "data-label": c.label, style: { textAlign: c.align || "left" } }, c.render ? c.render(r, cur * pageSize + i) : (r[c.key] ?? "—")))))))),
    rkh("div", { className: "amg-tx-pager mes-no-print" },
      rkh("span", { style: { fontSize: FZ(13), color: COLORS.textDim } }, `${rows.length === 0 ? 0 : cur * pageSize + 1}–${Math.min(rows.length, cur * pageSize + pageSize)} / ${rows.length} phiếu`),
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
  const [v, setV] = useState(() => rec ? Object.assign({}, rec) : { date: amgTodayKey(), shift: amgTxShiftValue(), giver: "", receiver: (user && (user.fullName || user.username)) || "", materialType: "loai_a", wireSpec: "fi 2.6", diameter: "2.6", kg: "", lotNo: "", note: "", orderId: "", purpose: "", stageKey: "" });
  const [errs, setErrs] = useState({}), [busy, setBusy] = useState(false), [top, setTop] = useState("");
  const set = (k, x) => setV(p => Object.assign({}, p, { [k]: x }));
  const order = v.orderId ? (orders || []).find(o => o.id === v.orderId) : null;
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
        rkh(TxField, { label: "Loại nguyên liệu *", err: errs.materialType }, rkh("select", { className: "mes-input", value: v.materialType || "", onChange: e => set("materialType", e.target.value) }, rkh("option", { value: "" }, "— Chọn —"), AMG_TX_MATERIAL_TYPES.map(o => rkh("option", { key: o.value, value: o.value }, o.label)))),
        rkh(TxField, { label: "Quy cách dây *", err: errs.wireSpec }, rkh("select", { className: "mes-input", value: AMG_TX_WIRE_SPECS.some(s => s.value === v.wireSpec) ? v.wireSpec : (v.wireSpec ? "__khac" : ""), onChange: e => e.target.value === "__khac" ? set("wireSpec", " ") : specChange(e.target.value) }, rkh("option", { value: "" }, "— Chọn —"), AMG_TX_WIRE_SPECS.map(o => rkh("option", { key: o.value, value: o.value }, o.label)), rkh("option", { value: "__khac" }, "Quy cách khác..."))),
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

/* ---------- Form phiếu xuất thành phẩm ---------- */
function TransferForm({ rec, orders, machines, staff, entries, transfers, user, known, onClose, onSaved }) {
  const [v, setV] = useState(() => rec ? Object.assign({}, rec) : { date: amgTodayKey(), shift: amgTxShiftValue(), orderId: "", stageKey: "", machineId: "", productKind: "cong_doan", productName: "", spec: "", kgDone: "", kgOk: "", kgNg: "", rolls: "", note: "", area: "kho_tp", areaNote: "", giver: (user && (user.fullName || user.username)) || "", receiver: "" });
  const [errs, setErrs] = useState({}), [busy, setBusy] = useState(false), [top, setTop] = useState("");
  const set = (k, x) => setV(p => Object.assign({}, p, { [k]: x }));
  const order = v.orderId ? (orders || []).find(o => o.id === v.orderId) : null;
  const route = order ? amgOrderRoute(order) : STAGES.map(s => s.key);
  const rc = order && v.stageKey ? amgTxReconcile(order, entries, (transfers || []).filter(t => !rec || t.id !== rec.id)).find(r => r.stageKey === v.stageKey) : null;
  const stageMachines = v.stageKey ? amgMachinesForStage(machines, v.stageKey) : [];
  const unit = order ? amgOrderUnit(order) : "kg";
  async function submit(e) {
    e.preventDefault(); if (busy) return;
    const er = amgTxValidateTransfer(v); setErrs(er);
    if (Object.keys(er).length) { setTop(`Còn ${Object.keys(er).length} mục chưa hợp lệ, xem các dòng báo đỏ.`); return; }
    setTop(""); setBusy(true);
    try { const saved = rec ? await amgTxUpdate("productionFinishedTransfers", rec.id, v, rec.version) : await amgTxCreate("productionFinishedTransfers", v, known); onSaved(saved); }
    catch (x) { setTop(x.message || "Không lưu được"); setBusy(false); }
  }
  const I = (k, p) => rkh("input", Object.assign({ className: "mes-input", value: v[k] ?? "", onChange: e => set(k, e.target.value) }, p || {}));
  const num = k => I(k, { type: "number", step: "any", min: 0, inputMode: "decimal" });
  const sel = (k, opts, ph) => rkh("select", { className: "mes-input", value: v[k] || "", onChange: e => set(k, e.target.value) }, rkh("option", { value: "" }, ph || "— Chọn —"), opts.map(o => rkh("option", { key: o.value, value: o.value }, o.label)));
  return rkh(Modal, { title: rec ? `Sửa phiếu xuất thành phẩm · ${rec.code || rec.id}` : "Lập phiếu xuất thành phẩm", onClose, width: 800 },
    rkh("div", { className: "amg-tx amg-tx-band", style: { background: "var(--tx-out)" } }),
    rkh("form", { onSubmit: submit, noValidate: true },
      rkh(TxGroup, { title: "A. Thông tin phiếu" },
        rkh(TxField, { label: "Mã phiếu" }, rkh("div", { className: "amg-tx-fixed mes-mono" }, rec ? (rec.code || rec.id) : `Tự sinh khi lưu (TP-${amgTxDateCompact(v.date)}-${String(amgTxNextSeq(known, "TP", v.date)).padStart(3, "0")})`)),
        rkh(TxField, { label: "Ngày xuất *", err: errs.date }, I("date", { type: "date" })),
        rkh(TxField, { label: "Ca sản xuất *", err: errs.shift }, sel("shift", AMG_SHIFT_OPTS)),
        rkh(TxField, { label: "Người bàn giao *", err: errs.giver }, I("giver", { list: "amg-tx-staff", maxLength: 60 })),
        rkh(TxField, { label: "Người nhận *", err: errs.receiver }, I("receiver", { list: "amg-tx-staff", maxLength: 60 })),
        rkh(TxField, { label: "Trạng thái" }, rkh("div", { className: "amg-tx-fixed" }, rec ? AMG_TX_TRANSFER_STATUS[rec.status].label : "Chờ xác nhận"))),
      rkh(TxGroup, { title: "B. Thông tin đơn hàng (lấy tự động)" },
        rkh(TxField, { label: "Đơn hàng *", err: errs.orderId, wide: true }, rkh("select", { className: "mes-input", value: v.orderId || "", onChange: e => { set("orderId", e.target.value); set("stageKey", ""); set("machineId", ""); } }, rkh("option", { value: "" }, "— Chọn đơn hàng —"), amgTxActiveOrders(orders, v.orderId).map(o => rkh("option", { key: o.id, value: o.id }, amgOrderLabel(o))))),
        rkh(TxField, { label: "Khách hàng" }, rkh("div", { className: "amg-tx-fixed" }, order ? (order.customer || "—") : "—")),
        rkh(TxField, { label: "Sản phẩm / mã liệu" }, rkh("div", { className: "amg-tx-fixed" }, order ? [order.materialCode, order.spec].filter(Boolean).join(" · ") || "—" : "—")),
        rkh(TxField, { label: "Quy cách" }, rkh("div", { className: "amg-tx-fixed" }, order ? (order.spec || "—") : "—")),
        rkh(TxField, { label: "Số lượng đặt" }, rkh("div", { className: "amg-tx-fixed" }, order ? `${fmtNum(order.quantity)} ${unit}` : "—")),
        rkh(TxField, { label: "Tiến độ công đoạn đã chọn", wide: true }, rkh("div", { className: "amg-tx-fixed" }, rc ? `Đã sản xuất ${fmtNum(rc.produced)} ${unit} · đã bàn giao ${fmtNum(rc.handedOk + rc.handedNg)} · còn chờ bàn giao ${fmtNum(rc.pending)}${order && order.quantity ? ` · so với đặt ${Math.round(rc.produced / order.quantity * 100)}%` : ""}` : "Chọn đơn hàng và công đoạn để xem tiến độ"))),
      rkh(TxGroup, { title: "C. Thông tin sản xuất" },
        rkh(TxField, { label: "Công đoạn sản xuất *", err: errs.stageKey }, rkh("select", { className: "mes-input", value: v.stageKey || "", onChange: e => { set("stageKey", e.target.value); set("machineId", ""); } }, rkh("option", { value: "" }, "— Chọn —"), route.map(k => rkh("option", { key: k, value: k }, amgStageLabel(k))))),
        rkh(TxField, { label: "Máy sản xuất" }, rkh("select", { className: "mes-input", value: v.machineId || "", onChange: e => set("machineId", e.target.value) }, rkh("option", { value: "" }, "— Không ghi —"), stageMachines.map(m => rkh("option", { key: m.id, value: m.id }, amgMachineLabel(m))))),
        rkh(TxField, { label: "Loại sản phẩm" }, sel("productKind", AMG_TX_PRODUCT_KINDS)),
        rkh(TxField, { label: "Quy cách thành phẩm" }, I("spec", { maxLength: 60, placeholder: order ? (order.spec || "") : "" })),
        rkh(TxField, { label: "Số kg hoàn thành *", err: errs.kgDone }, num("kgDone")),
        rkh(TxField, { label: "Số kg đạt *", err: errs.kgOk }, num("kgOk")),
        rkh(TxField, { label: "Số kg NG / phế liệu", err: errs.kgNg }, num("kgNg")),
        rkh(TxField, { label: "Số cuộn / kiện" }, num("rolls")),
        rkh(TxField, { label: "Ghi chú", wide: true }, rkh("textarea", { className: "mes-input", rows: 2, maxLength: 300, value: v.note || "", onChange: e => set("note", e.target.value) }))),
      rkh(TxGroup, { title: "D. Thông tin bàn giao" },
        rkh(TxField, { label: "Khu vực nhận *", err: errs.area }, sel("area", AMG_TX_RECEIVE_AREAS)),
        v.area === "khac" && rkh(TxField, { label: "Ghi rõ khu vực" }, I("areaNote", { maxLength: 80 })),
        rkh(TxField, { label: "Thời gian bàn giao" }, rkh("div", { className: "amg-tx-fixed" }, rec && rec.handoverAt ? amgFmtDateTime(rec.handoverAt) : "Ghi nhận khi lưu phiếu")),
        rkh(TxField, { label: "Trạng thái xác nhận" }, rkh("div", { className: "amg-tx-fixed" }, rec ? AMG_TX_TRANSFER_STATUS[rec.status].label : "Chờ xác nhận (người có quyền xác nhận sau)"))),
      amgTxStaffList(staff, "amg-tx-staff"),
      top && rkh("div", { role: "alert", style: { color: COLORS.copper, fontSize: FZ(13), marginBottom: 8 } }, top),
      rkh("div", { className: "amg-tx-actions" }, rkh(Button, { type: "button", variant: "ghost", className: "amg-tx-btn", onClick: onClose }, "Hủy"), rkh(Button, { type: "submit", className: "amg-tx-btn", disabled: busy }, busy ? "Đang lưu..." : "Lưu phiếu"))));
}

/* ---------- Chi tiết + thao tác (xác nhận / sửa / hủy / xóa) ---------- */
function TxDetail({ kind, rec, orders, entries, transfers, receipts, auditLog, user, onClose, onEdit }) {
  const { askConfirm, showAlert } = useDialog();
  const isR = kind === "receipt", col = isR ? "productionMaterialReceipts" : "productionFinishedTransfers", ST = isR ? AMG_TX_RECEIPT_STATUS : AMG_TX_TRANSFER_STATUS;
  const [tab, setTab] = useState("ct"), [cancel, setCancel] = useState(false), [busy, setBusy] = useState(false);
  const order = rec.orderId ? orders.find(o => o.id === rec.orderId) : null;
  const unit = order ? amgOrderUnit(order) : "kg";
  async function run(fn, okMsg) { if (busy) return; setBusy(true); try { const r = await fn(); if (r && r.duplicate) await showAlert("Phiếu đã ở trạng thái này (có thể người khác vừa thực hiện)."); } catch (e) { await showAlert("Không thực hiện được: " + (e.message || e)); } setBusy(false); }
  async function confirmIt(to) {
    const known = isR ? 0 : amgTxR2((transfers || []).filter(t => t.id !== rec.id && t.status === "da_xn" && t.orderId === rec.orderId && t.stageKey === rec.stageKey).reduce((s, t) => s + (Number(t.kgOk) || 0) + (Number(t.kgNg) || 0), 0));
    const msg = to === "da_cap" ? `Xác nhận phiếu ${rec.code || rec.id} đã cấp cho sản xuất?` : `Xác nhận phiếu ${rec.code || rec.id}${isR ? "" : " — số kg đạt sẽ được tính vào số đã bàn giao của đơn"}? Thao tác được ghi nhật ký.`;
    if (!(await askConfirm(msg, { confirmLabel: "Xác nhận" }))) return;
    await run(async () => {
      try { return await amgTxTransition(col, rec.id, to, rec.version, { knownOkKg: known }); }
      catch (e) { if (e.code === "needs-confirm" && await askConfirm(e.message + "\nVẫn xác nhận phiếu này?", { danger: true, confirmLabel: "Vẫn xác nhận" })) return amgTxTransition(col, rec.id, to, rec.version, { knownOkKg: known, confirmWarnings: true }); if (e.code === "needs-confirm") return null; throw e; }
    });
  }
  async function removeIt() { if (!(await askConfirm(`Xóa phiếu ${rec.code || rec.id}? Chỉ phiếu chưa xác nhận hoặc đã hủy được xóa. Thao tác được ghi vào nhật ký.`, { danger: true, confirmLabel: "Xóa" }))) return; await run(async () => { const r = await amgTxDelete(col, rec.id); onClose(); return r; }); }
  const canConfirm = amgTxCanConfirm(user), canEdit = amgTxEditable(user, rec);
  const kv = (a, b) => rkh("div", { key: a }, rkh("div", { style: { fontSize: FZ(12), color: COLORS.textFaint } }, a), rkh("div", { style: { fontSize: FZ(14), whiteSpace: "pre-wrap" } }, b === undefined || b === null || b === "" ? "—" : b));
  const items = isR ? [
    ["Mã phiếu", rec.code || rec.id], ["Ngày nhập liệu", amgFmtDate(rec.date)], ["Ca", AMG_SHIFT_LABEL[rec.shift]], ["Người giao", rec.giver], ["Người nhận", rec.receiver],
    ["Loại nguyên liệu", AMG_TX_LABEL(AMG_TX_MATERIAL_TYPES, rec.materialType)], ["Quy cách dây", rec.wireSpec], ["Đường kính", rec.diameter ? rec.diameter + " mm" : ""], ["Số kg thực nhập", fmtNum(rec.kg) + " kg"], ["Mã lô nguyên liệu", rec.lotNo],
    ["Đơn hàng", rec.orderId ? amgOrderLabel(order || rec.orderId) : "Cấp chung"], ["Khách hàng", rec.customer], ["Sản phẩm / quy cách", rec.orderSpec], ["Mã nguyên liệu", rec.materialCode], ["Công đoạn dự kiến", rec.stageKey ? amgStageLabel(rec.stageKey) : ""], ["Mục đích", rec.purpose], ["Ghi chú", rec.note]
  ] : [
    ["Mã phiếu", rec.code || rec.id], ["Ngày xuất", amgFmtDate(rec.date)], ["Ca", AMG_SHIFT_LABEL[rec.shift]], ["Người bàn giao", rec.giver], ["Người nhận", rec.receiver],
    ["Đơn hàng", amgOrderLabel(order || rec.orderId)], ["Khách hàng", rec.customer], ["Quy cách đơn", rec.orderSpec], ["Số lượng đặt", rec.orderQty !== null && rec.orderQty !== undefined ? fmtNum(rec.orderQty) + " " + (rec.orderUnit || "kg") : ""],
    ["Công đoạn", amgStageLabel(rec.stageKey)], ["Máy", rec.machineId], ["Loại sản phẩm", AMG_TX_LABEL(AMG_TX_PRODUCT_KINDS, rec.productKind)], ["Quy cách thành phẩm", rec.spec],
    ["Số kg hoàn thành", fmtNum(rec.kgDone) + " kg"], ["Số kg đạt", fmtNum(rec.kgOk) + " kg"], ["Số kg NG", fmtNum(rec.kgNg || 0) + " kg"], ["Số cuộn / kiện", rec.rolls],
    ["Khu vực nhận", AMG_TX_LABEL(AMG_TX_RECEIVE_AREAS, rec.area) + (rec.areaNote ? " · " + rec.areaNote : "")], ["Thời gian bàn giao", rec.handoverAt ? amgFmtDateTime(rec.handoverAt) : ""], ["Ghi chú", rec.note]
  ];
  const stamps = [rec.confirmedAt && ["Xác nhận", `${amgFmtDateTime(rec.confirmedAt)} · ${rec.confirmedBy || ""}`], rec.issuedAt && ["Xác nhận đã cấp", `${amgFmtDateTime(rec.issuedAt)} · ${rec.issuedBy || ""}`], rec.cancelledAt && ["Hủy phiếu", `${amgFmtDateTime(rec.cancelledAt)} · ${rec.cancelledBy || ""} — ${rec.cancelReason || ""}`], ["Lập phiếu", `${amgFmtDateTime(rec.createdAt)} · ${rec.createdBy || ""}`], ["Cập nhật cuối", `${amgFmtDateTime(rec.updatedAt)} · ${rec.updatedBy || ""} (phiên bản ${rec.version || 1})`]].filter(Boolean);
  const siblings = isR ? (receipts || []).filter(r => r.orderId && r.orderId === rec.orderId && r.id !== rec.id) : (transfers || []).filter(t => t.orderId === rec.orderId && t.id !== rec.id);
  const rc = !isR && order ? amgTxReconcile(order, entries, transfers).find(r => r.stageKey === rec.stageKey) : null;
  const stageEntries = !isR && order ? (entries || []).filter(e => e.orderId === order.id && e.stageKey === rec.stageKey && !e.voided) : [];
  return rkh(Modal, { title: `${isR ? "Phiếu nhập liệu" : "Phiếu xuất thành phẩm"} · ${rec.code || rec.id}`, onClose, width: 780 },
    rkh("div", { className: "amg-tx amg-tx-band", style: { background: isR ? "var(--tx-in)" : "var(--tx-out)" } }),
    rkh("div", { style: { marginBottom: 10 } }, rkh(StatusPill, { map: ST, value: rec.status })),
    rkh(DetailTabs, { tabs: [{ key: "ct", label: "Chi tiết" }, { key: "tx", label: "Truy xuất" }, { key: "ls", label: "Lịch sử" }], active: tab, onChange: setTab }),
    tab === "ct" && rkh("div", null,
      rkh("div", { className: "amg-tx-grid", style: { gap: "10px 16px", marginBottom: 12 } }, items.map(([a, b]) => kv(a, b))),
      rkh("div", { style: { borderTop: `1px solid ${COLORS.border}`, paddingTop: 8, fontSize: FZ(12), color: COLORS.textDim } }, stamps.map(([a, b]) => rkh("div", { key: a }, rkh("b", null, a + ": "), b)))),
    tab === "tx" && rkh("div", null,
      rkh("div", { style: { fontWeight: 700, fontSize: FZ(13), margin: "0 0 6px" } }, "Liên kết đơn hàng"),
      order ? rkh("div", { style: { fontSize: FZ(13), marginBottom: 10 } }, `${amgOrderLabel(order)} · đặt ${fmtNum(order.quantity)} ${unit} · ${order.status === "completed" ? "đã hoàn thành" : "đang hoạt động"}`) : rkh("div", { style: { fontSize: FZ(13), color: COLORS.textDim, marginBottom: 10 } }, rec.orderId ? "Đơn hàng không còn tồn tại (thông tin đơn được giữ trong phiếu)." : "Phiếu cấp chung, không gắn đơn hàng."),
      rc && rkh("div", { style: { fontSize: FZ(13), marginBottom: 10 } }, rkh("b", null, `Đối chiếu công đoạn ${amgStageLabel(rec.stageKey)}: `), `đã sản xuất ${fmtNum(rc.produced)} ${unit} · đã bàn giao đạt ${fmtNum(rc.handedOk)} + NG ${fmtNum(rc.handedNg)} · còn chờ bàn giao ${fmtNum(rc.pending)}${rc.over ? " ⚠ bàn giao vượt sản lượng ghi nhận" : ""}`),
      stageEntries.length > 0 && rkh("div", { style: { fontSize: FZ(12), color: COLORS.textDim, marginBottom: 10 } }, `Nguồn sản lượng: ${stageEntries.length} lượt ghi tại ${amgStageLabel(rec.stageKey)} (máy ${[...new Set(stageEntries.map(e => e.machineId))].join(", ")}).`),
      rkh("div", { style: { fontWeight: 700, fontSize: FZ(13), margin: "8px 0 6px" } }, `Các phiếu ${isR ? "nhập liệu" : "bàn giao"} khác của cùng đơn (${siblings.length})`),
      siblings.length === 0 ? rkh("div", { style: { fontSize: FZ(13), color: COLORS.textDim } }, "Không có.") : siblings.slice(0, 30).map(s => rkh("div", { key: s.id, style: { display: "flex", justifyContent: "space-between", gap: 10, padding: "6px 0", borderBottom: `1px solid ${COLORS.border}`, fontSize: FZ(13) } }, rkh("span", { className: "mes-mono" }, s.code || s.id), rkh("span", null, isR ? `${fmtNum(s.kg)} kg` : `${amgStageLabel(s.stageKey)} · đạt ${fmtNum(s.kgOk)} kg`), rkh(StatusPill, { map: ST, value: s.status })))),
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
function TxListPage({ kind, rows, orders, machines, staff, entries, transfers, receipts, auditLog, user, runs }) {
  useAmgTxStyle();
  const isR = kind === "receipt", ST = isR ? AMG_TX_RECEIPT_STATUS : AMG_TX_TRANSFER_STATUS, accent = isR ? "#2563EB" : "#0F9D58";
  const col = isR ? "productionMaterialReceipts" : "productionFinishedTransfers";
  const [f, setF] = useState({ q: "", from: "", to: "", status: "", shift: "", type: "", stage: "", machine: "", customer: "", orderId: "" });
  const [form, setForm] = useState(null), [viewId, setViewId] = useState(null), [toast, setToast] = useState("");
  const today = amgTodayKey(), month = today.slice(0, 7);
  const setFv = (k, val) => setF(p => Object.assign({}, p, { [k]: val }));
  const tn = amgTxNorm(f.q);
  const list = useMemo(() => rows.filter(r => {
    if (f.status && r.status !== f.status) return false;
    if (f.shift && r.shift !== f.shift) return false;
    if (!amgTxInDateRange(r.date || "", f.from, f.to)) return false;
    if (isR && f.type && r.materialType !== f.type) return false;
    if (!isR && f.stage && r.stageKey !== f.stage) return false;
    if (!isR && f.machine && r.machineId !== f.machine) return false;
    if (f.customer && (r.customer || "") !== f.customer) return false;
    if (f.orderId && r.orderId !== f.orderId) return false;
    return !tn || [r.code, r.id, r.customer, r.orderSpec, r.orderId && amgOrderLabel(r.orderId), r.giver, r.receiver, r.lotNo, r.machineId, r.wireSpec].some(x => amgTxNorm(x).includes(tn));
  }).sort((a, b) => String(b.createdAt || b.date || "").localeCompare(String(a.createdAt || a.date || ""))), [rows, f, tn, isR]);
  const live = rows.filter(r => r.status !== "huy");
  const sumKg = (arr, k) => amgTxR2(arr.reduce((s, r) => s + (Number(r[k]) || 0), 0));
  const kEntriesToday = (entries || []).filter(e => !e.voided && e.unit !== "m" && e.enteredAt && amgTodayKey(new Date(e.enteredAt)) === today);
  const activeOrders = (orders || []).filter(amgIsActiveOrder);
  const tiles = isR ? [
    { label: "Tổng số phiếu nhập liệu", value: live.length, sub: rows.length - live.length ? `${rows.length - live.length} phiếu hủy` : undefined, tone: "info" },
    { label: "Kg nhập hôm nay", value: fmtNum(sumKg(live.filter(r => r.date === today), "kg")), tone: "info" },
    { label: "Kg nhập trong tháng", value: fmtNum(sumKg(live.filter(r => amgTxMonthKey(r.date) === month), "kg")), tone: "info" },
    { label: "Đơn hàng được cấp nguyên liệu", value: new Set(live.filter(r => r.orderId).map(r => r.orderId)).size, tone: "none" },
    { label: "Phiếu chờ xác nhận", value: rows.filter(r => r.status === "cho_xn").length, tone: rows.some(r => r.status === "cho_xn") ? "warn" : "none" },
    { label: "Kg đã cấp cho sản xuất", value: fmtNum(amgTxIssuedKg(rows)), tone: "ok" }
  ] : [
    { label: "Kg sản xuất hôm nay", value: fmtNum(amgTxR2(kEntriesToday.reduce((s, e) => s + (Number(e.qty) || 0), 0))), sub: "từ lượt ghi sản lượng", tone: "info" },
    { label: "Kg bàn giao hôm nay", value: fmtNum(sumKg(rows.filter(r => amgTxCounted(r) && r.date === today), "kgOk")), sub: "phiếu đã xác nhận", tone: "ok" },
    { label: "Kg thành phẩm trong tháng", value: fmtNum(sumKg(rows.filter(r => amgTxCounted(r) && amgTxMonthKey(r.date) === month), "kgOk")), tone: "ok" },
    { label: "Số phiếu xuất thành phẩm", value: live.length, sub: rows.length - live.length ? `${rows.length - live.length} phiếu hủy` : undefined, tone: "info" },
    { label: "Đơn hàng đang sản xuất", value: activeOrders.filter(o => amgRunsOfOrder(runs, o.id).some(amgIsOpenRun) || STAGES.some(s => amgStageDone(o, s.key) > 0)).length, tone: "none" },
    { label: "Đơn hàng đã hoàn thành", value: (orders || []).filter(o => o.status === "completed").length, tone: "none" },
    { label: "Phiếu chờ xác nhận", value: rows.filter(r => r.status === "cho_xn").length, tone: rows.some(r => r.status === "cho_xn") ? "warn" : "none" }
  ];
  const cols = isR ? [
    { key: "stt", label: "STT", render: (r, i) => i + 1 },
    { key: "code", label: "Mã phiếu", render: r => rkh("b", { className: "mes-mono" }, r.code || r.id) },
    { key: "date", label: "Ngày nhập", render: r => amgFmtDate(r.date), export: r => amgFmtDate(r.date) },
    { key: "shift", label: "Ca", render: r => AMG_SHIFT_LABEL[r.shift] || "—", export: r => AMG_SHIFT_LABEL[r.shift] || "" },
    { key: "materialType", label: "Loại nguyên liệu", render: r => AMG_TX_LABEL(AMG_TX_MATERIAL_TYPES, r.materialType), export: r => AMG_TX_LABEL(AMG_TX_MATERIAL_TYPES, r.materialType) },
    { key: "wireSpec", label: "Quy cách dây" },
    { key: "diameter", label: "Đường kính (mm)", align: "right", render: r => r.diameter ?? "—" },
    { key: "kg", label: "Số kg", align: "right", render: r => rkh("b", { className: "mes-mono" }, fmtNum(r.kg)) },
    { key: "orderId", label: "Đơn hàng", render: r => r.orderId ? amgOrderLabel(r.orderId) : "Cấp chung", export: r => r.orderId ? amgOrderLabel(r.orderId) : "Cấp chung" },
    { key: "customer", label: "Khách hàng" }, { key: "giver", label: "Người giao" }, { key: "receiver", label: "Người nhận" },
    { key: "status", label: "Trạng thái", render: r => rkh(StatusPill, { map: ST, value: r.status }), export: r => ST[r.status].label }
  ] : [
    { key: "stt", label: "STT", render: (r, i) => i + 1 },
    { key: "code", label: "Mã phiếu", render: r => rkh("b", { className: "mes-mono" }, r.code || r.id) },
    { key: "date", label: "Ngày xuất", render: r => amgFmtDate(r.date), export: r => amgFmtDate(r.date) },
    { key: "orderId", label: "Đơn hàng", render: r => amgOrderLabel(r.orderId), export: r => amgOrderLabel(r.orderId) },
    { key: "customer", label: "Khách hàng" }, { key: "productName", label: "Sản phẩm", render: r => r.productName || r.orderMaterial || "—", export: r => r.productName || r.orderMaterial || "" },
    { key: "spec", label: "Quy cách" },
    { key: "stageKey", label: "Công đoạn", render: r => amgStageLabel(r.stageKey), export: r => amgStageLabel(r.stageKey) },
    { key: "machineId", label: "Máy" },
    { key: "kgOk", label: "Kg đạt", align: "right", render: r => rkh("b", { className: "mes-mono" }, fmtNum(r.kgOk)) },
    { key: "kgNg", label: "Kg NG", align: "right", render: r => fmtNum(r.kgNg || 0) },
    { key: "giver", label: "Người giao" }, { key: "receiver", label: "Người nhận" },
    { key: "area", label: "Khu vực nhận", render: r => AMG_TX_LABEL(AMG_TX_RECEIVE_AREAS, r.area), export: r => AMG_TX_LABEL(AMG_TX_RECEIVE_AREAS, r.area) },
    { key: "status", label: "Trạng thái", render: r => rkh(StatusPill, { map: ST, value: r.status }), export: r => ST[r.status].label }
  ];
  const exportCols = cols.map(c => c.key === "stt" ? { label: "STT", export: r => list.indexOf(r) + 1 } : c);
  const customers = [...new Set(rows.map(r => r.customer).filter(Boolean))].sort();
  const orderOpts = [...new Set(rows.map(r => r.orderId).filter(Boolean))];
  const viewRec = viewId ? rows.find(r => r.id === viewId) : null;
  const note = m => { setToast(m); setTimeout(() => setToast(""), 5000); };
  const sel = (k, label, opts) => rkh("select", { className: "mes-input", "aria-label": label, value: f[k], onChange: e => setFv(k, e.target.value) }, rkh("option", { value: "" }, label), opts.map(o => rkh("option", { key: o.value, value: o.value }, o.label)));
  return rkh("div", { className: "amg-tx" },
    rkh("div", { className: "amg-tx-band", style: { background: accent } }),
    rkh(KpiRow, { tiles }),
    toast && rkh("div", { className: "mes-fade-in", role: "status", style: { padding: "10px 14px", borderRadius: 10, marginBottom: 10, color: "#fff", background: COLORS.green, fontWeight: 600 } }, toast),
    rkh("div", { className: "mes-card", style: { padding: 14, marginBottom: 16 } },
      rkh("div", { className: "amg-tx-toolbar mes-no-print" },
        rkh("input", { className: "mes-input amg-tx-search", placeholder: "Tìm mã phiếu, đơn hàng, khách hàng, người giao/nhận...", "aria-label": "Tìm kiếm", value: f.q, onChange: e => setFv("q", e.target.value) }),
        rkh("input", { className: "mes-input", type: "date", "aria-label": "Từ ngày", title: "Từ ngày", value: f.from, onChange: e => setFv("from", e.target.value) }),
        rkh("input", { className: "mes-input", type: "date", "aria-label": "Đến ngày", title: "Đến ngày", value: f.to, onChange: e => setFv("to", e.target.value) }),
        isR && sel("type", "Loại nguyên liệu: tất cả", AMG_TX_MATERIAL_TYPES),
        !isR && sel("stage", "Công đoạn: tất cả", STAGES.map(s => ({ value: s.key, label: s.label }))),
        !isR && sel("machine", "Máy: tất cả", [...new Set(rows.map(r => r.machineId).filter(Boolean))].sort(amgNaturalCmp).map(m => ({ value: m, label: m }))),
        !isR && sel("customer", "Khách hàng: tất cả", customers.map(c => ({ value: c, label: c }))),
        !isR && sel("orderId", "Đơn hàng: tất cả", orderOpts.map(id => ({ value: id, label: amgOrderLabel(id) }))),
        sel("shift", "Ca: tất cả", AMG_SHIFT_OPTS),
        sel("status", "Trạng thái: tất cả", Object.keys(ST).map(k => ({ value: k, label: ST[k].label }))),
        rkh(Button, { variant: "ghost", onClick: () => setF({ q: "", from: "", to: "", status: "", shift: "", type: "", stage: "", machine: "", customer: "", orderId: "" }) }, "Xóa lọc"),
        amgTxCanAdd(user) && rkh(Button, { className: "amg-tx-btn", style: { background: accent, borderColor: accent, color: "#fff" }, onClick: () => setForm({ rec: null }) }, isR ? "+ Nhập liệu" : "+ Xuất thành phẩm"),
        rkh(Button, { variant: "ghost", className: "amg-tx-btn", disabled: list.length === 0, onClick: () => amgExportExcel(isR ? "nhap-lieu-nguyen-lieu" : "xuat-thanh-pham", exportCols, list, isR ? "Nhập liệu" : "Xuất thành phẩm") }, "Xuất Excel")),
      rkh("div", { style: { fontWeight: 700, fontSize: FZ(14), marginBottom: 8 } }, `${isR ? "Phiếu nhập liệu" : "Phiếu xuất thành phẩm"} (${list.length})`),
      list.length === 0 ? rkh(EmptyState, { icon: ClipboardList, title: rows.length === 0 ? (isR ? "Chưa có phiếu nhập liệu" : "Chưa có phiếu xuất thành phẩm") : "Không có phiếu phù hợp bộ lọc", hint: rows.length === 0 ? "Bấm nút thêm phía trên để lập phiếu đầu tiên. Hệ thống không tạo dữ liệu mẫu." : "Thử đổi từ khóa hoặc bộ lọc." })
        : rkh(TxTable, { columns: cols, rows: list, onRow: r => setViewId(r.id), resetKey: JSON.stringify(f) })),
    form && (isR ? rkh(ReceiptForm, { rec: form.rec, orders, staff, user, known: rows, onClose: () => setForm(null), onSaved: s => { setForm(null); note(`Đã lưu phiếu ${s.code || s.id}`); if (!form.rec) setViewId(s.id); } })
      : rkh(TransferForm, { rec: form.rec, orders, machines, staff, entries, transfers: rows, user, known: rows, onClose: () => setForm(null), onSaved: s => { setForm(null); note(`Đã lưu phiếu ${s.code || s.id}`); if (!form.rec) setViewId(s.id); } })),
    viewRec && rkh(TxDetail, { kind, rec: viewRec, orders, entries, transfers: isR ? transfers : rows, receipts: isR ? rows : receipts, auditLog, user, onClose: () => setViewId(null), onEdit: r => { setViewId(null); setForm({ rec: r }); } }));
}

/* ---------- Lịch sử luân chuyển (gộp hai luồng) ---------- */
function TxHistoryTab({ receipts, transfers, orders, entries, auditLog, user }) {
  useAmgTxStyle();
  const [f, setF] = useState({ q: "", from: "", to: "", flow: "", status: "" });
  const [open, setOpen] = useState(null);
  const set = (k, v) => setF(p => Object.assign({}, p, { [k]: v }));
  const all = useMemo(() => receipts.map(r => ({ id: r.id, flow: "receipt", rec: r, date: r.date, at: r.createdAt || r.date, code: r.code || r.id, order: r.orderId ? amgOrderLabel(r.orderId) : "Cấp chung", detail: `${AMG_TX_LABEL(AMG_TX_MATERIAL_TYPES, r.materialType)} · ${r.wireSpec || ""} · ${fmtNum(r.kg)} kg`, status: r.status }))
    .concat(transfers.map(t => ({ id: t.id, flow: "transfer", rec: t, date: t.date, at: t.createdAt || t.date, code: t.code || t.id, order: amgOrderLabel(t.orderId), detail: `${amgStageLabel(t.stageKey)} · đạt ${fmtNum(t.kgOk)} kg · NG ${fmtNum(t.kgNg || 0)} kg → ${AMG_TX_LABEL(AMG_TX_RECEIVE_AREAS, t.area)}`, status: t.status })))
    .sort((a, b) => String(b.at).localeCompare(String(a.at))), [receipts, transfers]);
  const tn = amgTxNorm(f.q);
  const list = all.filter(r => (!f.flow || r.flow === f.flow) && (!f.status || r.status === f.status) && amgTxInDateRange(r.date || "", f.from, f.to) && (!tn || [r.code, r.order, r.detail, r.rec.customer, r.rec.giver, r.rec.receiver].some(x => amgTxNorm(x).includes(tn))));
  const cols = [
    { key: "stt", label: "STT", render: (r, i) => i + 1 },
    { key: "flow", label: "Luồng", render: r => rkh(Badge, { color: r.flow === "receipt" ? "#2563EB" : "#0F9D58" }, r.flow === "receipt" ? "Nhập liệu" : "Xuất TP"), export: r => r.flow === "receipt" ? "Nhập liệu" : "Xuất thành phẩm" },
    { key: "code", label: "Mã phiếu", render: r => rkh("b", { className: "mes-mono" }, r.code) },
    { key: "date", label: "Ngày", render: r => amgFmtDate(r.date), export: r => amgFmtDate(r.date) },
    { key: "order", label: "Đơn hàng" }, { key: "customer", label: "Khách hàng", render: r => r.rec.customer || "—", export: r => r.rec.customer || "" },
    { key: "detail", label: "Nội dung" },
    { key: "by", label: "Người lập", render: r => r.rec.createdBy || "—", export: r => r.rec.createdBy || "" },
    { key: "status", label: "Trạng thái", render: r => rkh(StatusPill, { map: r.flow === "receipt" ? AMG_TX_RECEIPT_STATUS : AMG_TX_TRANSFER_STATUS, value: r.status }), export: r => (r.flow === "receipt" ? AMG_TX_RECEIPT_STATUS : AMG_TX_TRANSFER_STATUS)[r.status].label }
  ];
  const ops = (auditLog || []).filter(a => a.col === "productionMaterialReceipts" || a.col === "productionFinishedTransfers").slice(0, 40);
  const cur = open && all.find(x => x.id === open);
  return rkh("div", { className: "amg-tx" },
    rkh("div", { className: "mes-card", style: { padding: 14, marginBottom: 16 } },
      rkh("div", { className: "amg-tx-toolbar mes-no-print" },
        rkh("input", { className: "mes-input amg-tx-search", placeholder: "Tìm mã phiếu, đơn hàng, khách hàng...", "aria-label": "Tìm kiếm", value: f.q, onChange: e => set("q", e.target.value) }),
        rkh("input", { className: "mes-input", type: "date", "aria-label": "Từ ngày", value: f.from, onChange: e => set("from", e.target.value) }),
        rkh("input", { className: "mes-input", type: "date", "aria-label": "Đến ngày", value: f.to, onChange: e => set("to", e.target.value) }),
        rkh("select", { className: "mes-input", "aria-label": "Luồng", value: f.flow, onChange: e => set("flow", e.target.value) }, rkh("option", { value: "" }, "Luồng: tất cả"), rkh("option", { value: "receipt" }, "Nhập liệu"), rkh("option", { value: "transfer" }, "Xuất thành phẩm")),
        rkh("select", { className: "mes-input", "aria-label": "Trạng thái", value: f.status, onChange: e => set("status", e.target.value) }, rkh("option", { value: "" }, "Trạng thái: tất cả"), Object.keys(AMG_TX_RECEIPT_STATUS).map(k => rkh("option", { key: k, value: k }, AMG_TX_RECEIPT_STATUS[k].label))),
        rkh(Button, { variant: "ghost", className: "amg-tx-btn", disabled: list.length === 0, onClick: () => amgExportExcel("lich-su-luan-chuyen", cols.map(c => c.key === "stt" ? { label: "STT", export: r => list.indexOf(r) + 1 } : c), list, "Lịch sử luân chuyển") }, "Xuất Excel")),
      list.length === 0 ? rkh(EmptyState, { icon: ClipboardList, title: all.length === 0 ? "Chưa có phiếu luân chuyển" : "Không có phiếu phù hợp bộ lọc" }) : rkh(TxTable, { columns: cols, rows: list, onRow: r => setOpen(r.id), resetKey: JSON.stringify(f) })),
    rkh("div", { className: "mes-card", style: { padding: 14 } },
      rkh("div", { style: { fontWeight: 700, fontSize: FZ(14), marginBottom: 8 } }, "Nhật ký thao tác gần đây"),
      ops.length === 0 ? rkh("div", { style: { fontSize: FZ(13), color: COLORS.textDim } }, "Chưa có thao tác.") : ops.map(a => rkh("div", { key: a.id, style: { padding: "6px 0", borderBottom: `1px solid ${COLORS.border}`, fontSize: FZ(13) } }, rkh("div", null, a.detail), rkh("div", { style: { fontSize: FZ(12), color: COLORS.textFaint } }, `${a.user || ""} · ${amgFmtDateTime(a.ts && a.ts.toMillis ? a.ts.toMillis() : a.ts)}`)))),
    cur && rkh(TxDetail, { kind: cur.flow, rec: cur.rec, orders, entries, transfers, receipts, auditLog, user, onClose: () => setOpen(null), onEdit: () => setOpen(null) }));
}

/* ---------- Tổng hợp nguyên liệu + đối chiếu sản lượng ---------- */
function TxSummaryTab({ receipts, transfers, orders, entries, runs }) {
  useAmgTxStyle();
  const T = amgTxReceiptTotals(receipts);
  const io = amgTxInOut(receipts, transfers);
  const active = (orders || []).filter(amgIsActiveOrder).filter(o => (transfers || []).some(t => t.orderId === o.id && t.status !== "huy") || STAGES.some(s => amgStageDone(o, s.key) > 0));
  const rows = [];
  active.forEach(o => amgTxReconcile(o, entries, transfers).filter(r => r.produced > 0 || r.handedOk > 0 || r.handedNg > 0).forEach(r => rows.push(Object.assign({ id: o.id + ":" + r.stageKey, order: o }, r))));
  const cols = [
    { key: "order", label: "Đơn hàng", render: r => amgOrderLabel(r.order) }, { key: "stage", label: "Công đoạn", render: r => amgStageLabel(r.stageKey) },
    { key: "produced", label: "Sản lượng thực tế", align: "right", render: r => fmtNum(r.produced) },
    { key: "handed", label: "Đã bàn giao (đạt + NG)", align: "right", render: r => fmtNum(r.handedOk + r.handedNg) },
    { key: "waiting", label: "Phiếu chờ xác nhận", align: "right", render: r => fmtNum(r.waitingConfirm) },
    { key: "pending", label: "Còn chờ bàn giao", align: "right", render: r => rkh("b", { style: { color: r.pending > 0 ? COLORS.amber : COLORS.green } }, fmtNum(r.pending)) },
    { key: "note", label: "Ghi chú", render: r => r.over ? "⚠ Bàn giao vượt sản lượng ghi nhận" : "" }
  ];
  const byDay = {}; Object.keys(T.byDate).sort().slice(-14).forEach(k => { byDay[k.slice(5)] = T.byDate[k]; });
  return rkh("div", { className: "amg-tx" },
    rkh(KpiRow, { tiles: [
      { label: "Tổng kg nguyên liệu cấp vào (không tính hủy)", value: fmtNum(T.total), tone: "info" },
      { label: "Kg nguyên liệu đã xác nhận", value: fmtNum(io.inKg), tone: "info" },
      { label: "Kg thành phẩm đạt đã bàn giao", value: fmtNum(io.outKg), tone: "ok" },
      { label: "Tỷ lệ thành phẩm / nguyên liệu", value: io.hasBoth ? io.yield + "%" : "—", sub: io.hasBoth ? "so sánh toàn kỳ, tham khảo" : "chưa đủ dữ liệu", tone: "none" }] }),
    rkh("div", { style: { display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(300px,1fr))", gap: 12, marginBottom: 16 } },
      rkh(TxBars, { title: "Kg theo loại nguyên liệu", data: T.byType, color: "#2563EB" }),
      rkh(TxBars, { title: "Kg theo đường kính / quy cách dây", data: T.byDiameter, color: "#7C3AED" }),
      rkh(TxBars, { title: "Kg theo ngày (14 ngày gần nhất)", data: byDay, color: "#0D9488", sortByKey: true }),
      rkh(TxBars, { title: "Kg theo ca", data: T.byShift, color: "#EA580C" }),
      rkh(TxBars, { title: "Kg theo đơn hàng (8 đơn lớn nhất)", data: T.byOrder, color: "#C2652F", limit: 8 })),
    rkh("div", { className: "mes-card", style: { padding: 14 } },
      rkh("div", { style: { fontWeight: 700, fontSize: FZ(14), marginBottom: 4 } }, "Đối chiếu: sản lượng thực tế ↔ đã bàn giao ↔ còn chờ"),
      rkh("div", { style: { fontSize: FZ(12), color: COLORS.textDim, marginBottom: 10 } }, "Sản lượng thực tế lấy từ lượt ghi sản lượng của lệnh máy (không suy từ kế hoạch). Số bàn giao chỉ tính phiếu đã xác nhận."),
      rows.length === 0 ? rkh(EmptyState, { icon: ClipboardList, title: "Chưa có đơn nào có sản lượng hoặc phiếu bàn giao" }) : rkh(TxTable, { columns: cols, rows, pageSize: 15 })));
}

/* ---------- Trang chính ---------- */
function TransferPage({ extra, orders, machines, staff, runs, entries, auditLog, currentUser }) {
  useAmgTxStyle();
  const receipts = (extra && extra.productionMaterialReceipts) || [], transfers = (extra && extra.productionFinishedTransfers) || [];
  const common = { orders, machines, staff, runs, entries, auditLog, user: currentUser, receipts, transfers };
  const pending = receipts.filter(r => r.status === "cho_xn").length + transfers.filter(t => t.status === "cho_xn").length;
  return rkh(PageFrame, {
    eyebrow: "Luân chuyển", title: "Nhập liệu & Xuất TP", subtitle: "Nguyên liệu từ kho vào xưởng · thành phẩm bàn giao từ công đoạn sang kho / công đoạn kế tiếp", icon: Package,
    guide: ["Nhập liệu: ghi số kg nguyên liệu kho cấp vào xưởng (loại A, Osan, fi 1.6 / 2.6 / 3.1...), có thể gắn đơn hàng hoặc cấp chung kèm mục đích.", "Xuất thành phẩm: chọn đơn hàng và công đoạn, ghi số kg đạt / NG và nơi nhận. Phiếu chỉ được tính vào số đã bàn giao của đơn sau khi được xác nhận (mỗi phiếu đúng một lần).", "Phiếu đã xác nhận bị khóa: chỉ Admin/Quản đốc được sửa; muốn bỏ phiếu hãy Hủy phiếu để giữ lịch sử.", "Dữ liệu kho cũ (lô, nhập/xuất kho) vẫn còn nguyên ở tab “Kho cũ (lô)”."]
  }, rkh(SectionTabs, {
    sections: [
      { key: "in", label: "Nhập liệu", render: () => rkh(TxListPage, Object.assign({ kind: "receipt", rows: receipts }, common)) },
      { key: "out", label: "Xuất thành phẩm", render: () => rkh(TxListPage, Object.assign({ kind: "transfer", rows: transfers }, common)) },
      { key: "hist", label: pending ? `Lịch sử luân chuyển (${pending} chờ XN)` : "Lịch sử luân chuyển", render: () => rkh(TxHistoryTab, common) },
      { key: "sum", label: "Tổng hợp & đối chiếu", render: () => rkh(TxSummaryTab, common) },
      { key: "legacy", label: "Kho cũ (lô)", render: () => rkh(WarehousePage, { extra, orders, auditLog, currentUser }) }
    ]
  }));
}

/* ---------- Truy xuất NGƯỢC từ đơn hàng: phiếu bàn giao thành phẩm + phiếu nhập liệu nguyên liệu của đơn ---------- */
function TxOrderTrace({ order, transfers, receipts, entries }) {
  useAmgTxStyle();
  const tr = (transfers || []).filter(t => t.orderId === order.id).sort((a, b) => String(a.date || "").localeCompare(String(b.date || "")) || String(a.code).localeCompare(String(b.code)));
  const rc = (receipts || []).filter(r => r.orderId === order.id).sort((a, b) => String(a.date || "").localeCompare(String(b.date || "")));
  const H = amgTxOrderHandover(order, tr), rows = amgTxReconcile(order, entries || [], tr).filter(r => r.produced > 0 || r.handedOk > 0 || r.handedNg > 0);
  const u = amgOrderUnit(order);
  const head = t => rkh("div", { style: { fontWeight: 700, fontSize: FZ(13), margin: "14px 0 6px" } }, t);
  const th = hs => rkh("thead", null, rkh("tr", null, hs.map(h => rkh("th", { key: h, style: { whiteSpace: "nowrap" } }, h))));
  const tbl = (hs, body) => rkh("div", { className: "mes-scroll-x" }, rkh("table", { className: "mes-table", style: { fontSize: FZ(13) } }, th(hs), rkh("tbody", null, body)));
  return rkh("div", { className: "amg-tx" },
    rkh("div", { style: { fontSize: FZ(13), padding: "8px 10px", borderRadius: 8, background: COLORS.bgInset, border: `1px solid ${COLORS.border}`, color: COLORS.textDim } }, "Số liệu bàn giao chỉ tính các phiếu ĐÃ XÁC NHẬN, mỗi phiếu một lần; không làm thay đổi sản lượng công đoạn của đơn."),
    rkh("div", { style: { display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(170px,1fr))", gap: 8, margin: "10px 0" } },
      [["Bàn giao đạt (mọi công đoạn)", `${fmtNum(H.totalOk)} kg`], ["Bàn giao NG", `${fmtNum(H.totalNg)} kg`], ["Thành phẩm cuối đã bàn giao", `${fmtNum(H.handedFinal)} ${u}${H.pct !== null ? " · " + H.pct + "%" : ""}`], ["Còn thiếu so với đặt", H.short === null ? "—" : `${fmtNum(H.short)} ${u}`]]
        .map(([a, b]) => rkh("div", { key: a }, rkh("div", { style: { fontSize: FZ(12), color: COLORS.textFaint, fontWeight: 600 } }, a), rkh("div", { style: { fontSize: FZ(14), fontWeight: 700 } }, b)))),
    head(`Đối chiếu theo công đoạn`),
    rows.length === 0 ? rkh("div", { style: { fontSize: FZ(13), color: COLORS.textDim } }, "Chưa có sản lượng hoặc phiếu bàn giao.") : tbl(["Công đoạn", "Sản lượng thực tế", "Đã bàn giao (đạt+NG)", "Còn chờ bàn giao"], rows.map(r => rkh("tr", { key: r.stageKey }, rkh("td", null, amgStageLabel(r.stageKey)), rkh("td", { className: "mes-mono" }, fmtNum(r.produced)), rkh("td", { className: "mes-mono" }, fmtNum(r.handedOk + r.handedNg)), rkh("td", { className: "mes-mono" }, fmtNum(r.pending))))),
    head(`Phiếu xuất thành phẩm / bàn giao (${tr.length})`),
    tr.length === 0 ? rkh("div", { style: { fontSize: FZ(13), color: COLORS.textDim } }, "Chưa có phiếu bàn giao gắn với đơn này.") : tbl(["Mã phiếu", "Ngày", "Công đoạn", "Máy", "Kg đạt", "Kg NG", "Người giao → nhận", "Khu vực nhận", "Trạng thái"], tr.map(t => rkh("tr", { key: t.id }, rkh("td", { className: "mes-mono" }, t.code || t.id), rkh("td", null, amgFmtDate(t.date)), rkh("td", null, amgStageLabel(t.stageKey)), rkh("td", null, t.machineId || "—"), rkh("td", { className: "mes-mono" }, fmtNum(t.kgOk)), rkh("td", { className: "mes-mono" }, fmtNum(t.kgNg || 0)), rkh("td", null, `${t.giver || "—"} → ${t.receiver || "—"}`), rkh("td", null, AMG_TX_LABEL(AMG_TX_RECEIVE_AREAS, t.area)), rkh("td", null, rkh(StatusPill, { map: AMG_TX_TRANSFER_STATUS, value: t.status }))))),
    head(`Phiếu nhập liệu nguyên liệu gắn với đơn (${rc.length})`),
    rc.length === 0 ? rkh("div", { style: { fontSize: FZ(13), color: COLORS.textDim } }, "Chưa có phiếu nhập liệu gắn với đơn này.") : tbl(["Mã phiếu", "Ngày", "Loại", "Quy cách dây", "Số kg", "Người giao → nhận", "Trạng thái"], rc.map(r => rkh("tr", { key: r.id }, rkh("td", { className: "mes-mono" }, r.code || r.id), rkh("td", null, amgFmtDate(r.date)), rkh("td", null, AMG_TX_LABEL(AMG_TX_MATERIAL_TYPES, r.materialType)), rkh("td", null, r.wireSpec || "—"), rkh("td", { className: "mes-mono" }, fmtNum(r.kg)), rkh("td", null, `${r.giver || "—"} → ${r.receiver || "—"}`), rkh("td", null, rkh(StatusPill, { map: AMG_TX_RECEIPT_STATUS, value: r.status }))))));
}

/* ---------- Báo cáo nhập liệu / xuất thành phẩm (nhúng vào Báo cáo nâng cao) ---------- */
function TxReportSection({ extra, from, to }) {
  const [inBy, setInBy] = useState("day"), [outBy, setOutBy] = useState("stage");
  const rc = ((extra && extra.productionMaterialReceipts) || []).filter(r => r.status !== "huy" && amgTxInDateRange(r.date || "", from, to));
  const tr = ((extra && extra.productionFinishedTransfers) || []).filter(t => amgTxCounted(t) && amgTxInDateRange(t.date || "", from, to));
  const io = amgTxInOut(rc, tr);
  const bucket = (d, m) => m === "month" ? String(d || "").slice(0, 7) : d || "—";
  const inG = { day: ["Ngày", r => bucket(r.date, "day")], month: ["Tháng", r => bucket(r.date, "month")], type: ["Loại nguyên liệu", r => AMG_TX_LABEL(AMG_TX_MATERIAL_TYPES, r.materialType)], diameter: ["Đường kính / quy cách", r => r.diameter ? "fi " + r.diameter : r.wireSpec || "—"], order: ["Đơn hàng", r => r.orderId ? amgOrderLabel(r.orderId) : "Cấp chung"], customer: ["Khách hàng", r => r.customer || "Cấp chung"] };
  const outG = { stage: ["Công đoạn", t => amgStageLabel(t.stageKey)], machine: ["Máy", t => t.machineId || "—"], customer: ["Khách hàng", t => t.customer || "—"], order: ["Đơn hàng", t => amgOrderLabel(t.orderId)], day: ["Ngày", t => bucket(t.date, "day")], month: ["Tháng", t => bucket(t.date, "month")] };
  const group = (rows, fn, f) => { const m = {}; rows.forEach(r => { const k = fn(r); const o = m[k] = m[k] || { id: k, name: k, n: 0, kg: 0, ok: 0, ng: 0 }; o.n++; o.kg = amgTxR2(o.kg + (Number(r.kg) || 0)); o.ok = amgTxR2(o.ok + (Number(r.kgOk) || 0)); o.ng = amgTxR2(o.ng + (Number(r.kgNg) || 0)); }); return Object.keys(m).map(k => m[k]); };
  const sel = (val, set, G, label) => rkh("select", { className: "mes-input", style: { width: "auto" }, "aria-label": label, value: val, onChange: e => set(e.target.value) }, Object.keys(G).map(k => rkh("option", { key: k, value: k }, "Nhóm theo: " + G[k][0].toLowerCase())));
  return rkh("div", null,
    rkh(KpiRow, { tiles: [{ label: "Kg nguyên liệu nhập (không tính hủy)", value: fmtNum(amgTxR2(rc.reduce((s, r) => s + (Number(r.kg) || 0), 0))), tone: "info" }, { label: "Kg nguyên liệu đã cấp cho sản xuất", value: fmtNum(amgTxIssuedKg(rc)), tone: "info" }, { label: "Kg thành phẩm đạt đã bàn giao", value: fmtNum(io.outKg), tone: "ok" }, { label: "Kg NG khi bàn giao", value: fmtNum(amgTxR2(tr.reduce((s, t) => s + (Number(t.kgNg) || 0), 0))), tone: tr.some(t => Number(t.kgNg) > 0) ? "warn" : "none" }, { label: "Thành phẩm / nguyên liệu", value: io.hasBoth ? io.yield + "%" : "—", sub: io.hasBoth ? "tham khảo" : "chưa đủ dữ liệu" }] }),
    rkh("div", { className: "mes-no-print", style: { marginBottom: 10 } }, sel(inBy, setInBy, inG, "Nhóm nhập liệu theo")),
    rkh(RecordList, { title: "Nhập liệu nguyên liệu theo " + inG[inBy][0].toLowerCase(), rows: group(rc, inG[inBy][1]), searchKeys: ["name"], exportName: "bao-cao-nhap-lieu", defaultSort: { key: "kg", dir: "desc" }, emptyTitle: "Không có phiếu nhập liệu trong kỳ",
      columns: [{ key: "name", label: inG[inBy][0] }, { key: "n", label: "Số phiếu", align: "right" }, { key: "kg", label: "Số kg", align: "right", render: r => fmtNum(r.kg), export: r => r.kg }] }),
    rkh("div", { className: "mes-no-print", style: { margin: "6px 0 10px" } }, sel(outBy, setOutBy, outG, "Nhóm xuất thành phẩm theo")),
    rkh(RecordList, { title: "Xuất thành phẩm (đã xác nhận) theo " + outG[outBy][0].toLowerCase(), rows: group(tr, outG[outBy][1]), searchKeys: ["name"], exportName: "bao-cao-xuat-thanh-pham", defaultSort: { key: "ok", dir: "desc" }, emptyTitle: "Không có phiếu bàn giao đã xác nhận trong kỳ",
      columns: [{ key: "name", label: outG[outBy][0] }, { key: "n", label: "Số phiếu", align: "right" }, { key: "ok", label: "Kg đạt", align: "right", render: r => fmtNum(r.ok), export: r => r.ok }, { key: "ng", label: "Kg NG", align: "right", render: r => fmtNum(r.ng), export: r => r.ng }] }));
}
