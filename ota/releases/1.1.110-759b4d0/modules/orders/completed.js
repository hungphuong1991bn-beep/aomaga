/* ===================== ĐƠN HÀNG HOÀN THÀNH (v48) =====================
   Không có collection riêng: đơn hoàn thành vẫn nằm trong collection orders (order.status === "completed"); tab này chỉ là bộ lọc
   → không thể có bản ghi hoàn thành trùng, không xóa đơn/lệnh/sản lượng/BOM. Đơn hoàn thành giữ nguyên order.bom để tra cứu (chỉ đọc);
   mở lại đơn (quản lý + lý do) đưa đơn trở lại mọi danh sách đang hoạt động cùng toàn bộ dữ liệu cũ. */

// Gom toàn bộ dữ liệu lưu trữ của một đơn (dùng chung cho chi tiết, Excel, in báo cáo)
function amgBuildOrderArchive(order, runs, entries, extra, auditLog, nowMs) {
  const unit = amgOrderUnit(order);
  const rd = amgOrderReadiness(order);
  const route = amgOrderRoute(order);
  const myRuns = amgRunsOfOrder(runs, order.id).filter(r => r.productionStatus !== "cancelled").sort((a, b) => String(a.startedAt || a.assignedAt || "").localeCompare(String(b.startedAt || b.assignedAt || "")));
  const myEntries = (entries || []).filter(e => e.orderId === order.id).sort((a, b) => String(a.enteredAt || "").localeCompare(String(b.enteredAt || "")));
  const runRows = myRuns.map(r => { const t = amgRunTiming(r, nowMs, order); return { id: r.id, machine: r.machineId, stageKey: r.stageKey, stage: amgStageLabel(r.stageKey), operator: r.operator || "", shift: r.shift || "", start: r.startedAt || null, end: r.endedAt || null, elapsedMs: t.elapsedMs, pausedMs: t.pausedMs, netMs: t.netMs, planned: t.planned, produced: t.produced, rate: t.ratePerHour, unit: t.unit, status: amgRunStatusMeta(r.productionStatus).label }; });
  const stageRows = route.map(k => { const sc = (order.stageComplete || {})[k]; const rr = runRows.filter(r => r.stageKey === k); return { key: k, label: amgStageLabel(k), done: amgStageDone(order, k), unit, completedAt: sc ? sc.at : null, by: sc ? sc.by || "" : "", short: !!(sc && sc.short), reason: sc ? sc.reason || "" : "", netMs: rr.reduce((s, r) => s + r.netMs, 0), runs: rr.length }; });
  const bom = (order.bom || []).map(l => ({ material: l.material, norm: Number(l.norm) || 0, unit: l.unit || "", total: rd.qty !== null ? (Number(l.norm) || 0) * rd.qty : null, note: l.note || "" }));
  const lots = (extra && extra.lots) || [], moves = (extra && extra.stockMoves) || [];
  const byLot = {};
  moves.filter(m => m.type === "xuat" && m.orderId === order.id).forEach(m => { byLot[m.lotId] = (byLot[m.lotId] || 0) + (Number(m.qty) || 0); });
  const issued = Object.keys(byLot).map(id => { const l = lots.find(x => x.id === id) || {}; return { lot: l.lotNo || id, material: l.material || "", qty: byLot[id], unit: l.unit || "" }; });
  const sp = amgOrderProductionSpan(order, runs);
  const sums = amgSumTimings(myRuns, nowMs, order);
  // truy ngược từ đơn → phiếu nhập liệu nguyên liệu (tổng hợp suy ra, không ghi đè số liệu đơn)
  const receipts = ((extra && extra.productionMaterialReceipts) || []).filter(r => r.orderId === order.id).sort((a, b) => String(a.date || "").localeCompare(String(b.date || "")));
  // truy ngược từ đơn → phiếu xuất thành phẩm sang kho (v83)
  const fgExports = ((extra && extra.productionFinishedExports) || []).filter(v => v.orderId === order.id).sort((a, b) => String(a.date || "").localeCompare(String(b.date || "")));
  return { unit, rd, route, runRows, stageRows, entries: myEntries, bom, issued, receipts, fgExports, span: sp, sums,
    prodText: amgDurationText(sp.from, order.completedAt || sp.to), netText: amgHm(sums.netMs),
    machines: [...new Set(runRows.map(r => r.machine))] };
}
function amgCompletedStatusText(o) { return o.completedShort ? "Hoàn thành thiếu SL" : "Hoàn thành đủ SL"; }

// Báo cáo in một đơn hoàn thành
function amgOrderReportHtml(order, A) {
  const e = amgEsc, f = v => fmtNum(v);
  const kv = (l, v) => `<div><b>${e(l)}</b>${e(v)}</div>`;
  const tbl = (head, rows) => `<table><thead><tr>${head.map(h => `<th>${e(h)}</th>`).join("")}</tr></thead><tbody>${rows.length ? rows.map(r => `<tr>${r.map(c => `<td>${e(c)}</td>`).join("")}</tr>`).join("") : `<tr><td colspan="${head.length}">Không có dữ liệu</td></tr>`}</tbody></table>`;
  return `<h1>BÁO CÁO ĐƠN HÀNG HOÀN THÀNH — ${e(amgOrderLabel(order))}</h1><div>AOMAGA MES · In lúc ${e(amgFmtDateTime(new Date().toISOString()))}</div>
  <div class="kv">${kv("Khách hàng", order.customer || "—")}${kv("Nguyên liệu", order.materialCode || "—")}${kv("Quy cách", order.spec || "—")}${kv("Số lượng đặt", `${f(order.quantity)} ${A.unit}`)}${kv("Sản lượng thành phẩm", `${f(A.rd.finished)} ${A.unit}`)}${kv("Trạng thái", amgCompletedStatusText(order))}${kv("Ngày nhận", amgFmtDate(order.orderDate))}${kv("Ngày giao", order.deliveryDate ? amgFmtDate(order.deliveryDate) : "—")}${kv("Ngày hoàn thành", amgFmtDateTime(order.completedAt))}${kv("Người thực hiện hoàn thành đơn", `${order.completedBy || "—"}${order.completionSource === "plan" ? " (nút HOÀN THÀNH ĐƠN tại Kế hoạch)" : order.completionSource === "dieuhanh" ? " (nút HOÀN THÀNH ĐƠN tại Điều hành)" : ""}`)}${kv("Thời gian sản xuất (từ bắt đầu đến hoàn thành)", A.prodText)}${kv("Tổng thời gian máy chạy thực tế", A.netText)}</div>
  ${order.completedShort ? `<div class="warn">Hoàn thành thiếu số lượng. Lý do: ${e(order.completionNote || "—")}</div>` : ""}
  <h2>Quy trình đã thực hiện</h2>${tbl(["Công đoạn", `Sản lượng (${A.unit})`, "Hoàn thành lúc", "Người hoàn thành", "Ghi chú"], A.stageRows.map(s => [s.label, f(s.done), s.completedAt ? amgFmtDateTime(s.completedAt) : "—", s.by || "—", s.short ? "Thiếu SL: " + s.reason : ""]))}
  <h2>Lịch sử lệnh máy</h2>${tbl(["Máy", "Công đoạn", "Người vận hành", "Ca", "Bắt đầu", "Kết thúc", "Tổng chạy", "Tạm dừng", "Thực tế", "Đã chạy", "Năng suất/giờ"], A.runRows.map(r => [r.machine, r.stage, r.operator, r.shift, r.start ? amgFmtDateTime(r.start) : "—", r.end ? amgFmtDateTime(r.end) : "—", amgHm(r.elapsedMs), amgHm(r.pausedMs), amgHm(r.netMs), `${f(r.produced)} ${r.unit}`, r.rate === null ? "—" : `${f(r.rate)} ${r.unit}/giờ`]))}
  <h2>Lịch sử sản lượng</h2>${tbl(["Thời gian", "Công đoạn", "Máy", "Sản lượng", "Người ghi", "Ghi chú"], A.entries.filter(x => !x.voided).map(x => [amgFmtDateTime(x.enteredAt), amgStageLabel(x.stageKey), x.machineId, `${f(x.qty)} ${x.unit || A.unit}`, x.enteredBy || "", x.note || ""]))}
  <h2>BOM và định mức</h2>${tbl(["Vật tư", "Định mức", "Nhu cầu theo SL đặt", "Ghi chú"], A.bom.map(b => [b.material, `${f(b.norm)} ${b.unit}`, b.total === null ? "—" : `${f(b.total)} ${b.unit}`, b.note]))}
  <h2>Vật tư đã xuất cho đơn</h2>${tbl(["Lô", "Vật tư", "Số lượng"], A.issued.map(i => [i.lot, i.material, `${f(i.qty)} ${i.unit}`]))}
  <h2>Nguyên liệu cấp cho đơn (phiếu nhập liệu)</h2>${tbl(["Mã phiếu", "Ngày", "Loại", "Quy cách", "Số kg", "Trạng thái"], (A.receipts || []).map(r => [r.code || r.id, amgFmtDate(r.date), AMG_TX_MATERIALNAME(r), r.wireSpec || "", f(r.kg), AMG_TX_RECEIPT_STATUS[r.status].label]))}
  <h2>Thành phẩm xuất sang kho (phiếu xuất)</h2>${tbl(["Mã phiếu", "Ngày", `Số lượng (${A.unit})`, "Người giao", "Người nhận kho", "Trạng thái"], (A.fgExports || []).map(v => [v.code || v.id, amgFmtDate(v.date), f(v.kg), v.giver || "", v.receiver || "", AMG_FX_VOUCHER_STATUS[v.status].label]))}
  <div class="sig"><div>Người lập<br><br><br></div><div>Quản đốc<br><br><br></div><div>Giám đốc<br><br><br></div></div>`;
}

function CompleteOrderModal({ order, runs, onClose, onDone }) {
  const cs = amgOrderCompletionState(order, runs);
  const rd = cs.rd, unit = amgOrderUnit(order);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const short = cs.short;
  async function submit() {
    if (busy) return; setBusy(true); setError("");
    try { const r = await amgFlowCompleteOrder({ orderId: order.id, reason, knownRunIds: cs.open.map(x => x.id), source: "plan" }); onDone(r.duplicate ? `Đơn ${amgOrderLabel(order)} đã được hoàn thành trước đó (có thể người khác vừa thực hiện)` : `Đơn ${amgOrderLabel(order)} đã hoàn thành và chuyển sang tab Đơn hàng hoàn thành`, order.id); onClose(); } catch (e) { setError(e.message || String(e)); setBusy(false); }
  }
  return rkh(Modal, { title: `HOÀN THÀNH ĐƠN · ${amgOrderLabel(order)}`, onClose, width: 580 },
    rkh(AmgNotice, { tone: "info" }, "Thành phẩm chưa đủ số lượng đặt nên cần ghi lý do. Sau khi hoàn thành, đơn rời mọi danh sách đang hoạt động và chuyển sang Đơn hàng hoàn thành; BOM, lệnh máy và sản lượng được giữ nguyên để tra cứu."),
    amgSummaryRows(order, [["Thành phẩm", `${fmtNum(rd.finished)} / ${fmtNum(rd.qty)} ${unit}`], ["Quy trình", rd.route.map(amgStageLabel).join(" → ")]]),
    rd.closeShort && rkh(AmgNotice, { tone: "warn" }, "Công đoạn chưa xác nhận hoàn thành: " + rd.missing.map(amgStageLabel).join(", ") + ". Kết thúc đơn sẽ đóng đơn với sản lượng hiện có."),
    cs.legacy && rkh(AmgNotice, { tone: "info" }, "Đơn cũ chưa xác nhận quy trình: xác nhận theo sản lượng thành phẩm suy từ quy cách."),
    cs.blockers.map((b, i) => rkh(AmgNotice, { key: i, tone: "err" }, b)),
    short && cs.blockers.length === 0 && rkh(AmgNotice, { tone: "warn" }, `Thành phẩm ${fmtNum(rd.finished)} chưa đủ số lượng đặt ${fmtNum(rd.qty)} ${unit}. Cần quyền quản lý và ghi lý do rõ ràng (≥ 5 ký tự) để hoàn thành thiếu số lượng.`),
    short && rkh(AmgFieldBox, { label: "Lý do hoàn thành thiếu số lượng (bắt buộc)" }, rkh("input", { className: "mes-input", value: reason, onChange: e => setReason(e.target.value), style: { width: "100%" } })),
    !short && rkh(AmgFieldBox, { label: "Ghi chú (không bắt buộc)" }, rkh("input", { className: "mes-input", value: reason, onChange: e => setReason(e.target.value), style: { width: "100%" } })),
    error && rkh(AmgNotice, { tone: "err" }, error),
    rkh("div", { style: { display: "flex", gap: 10, justifyContent: "flex-end" } }, rkh(Button, { onClick: onClose }, "Hủy"),
      rkh(Button, { variant: "primary", disabled: busy || !cs.canConfirm || (short && reason.trim().length < 5), onClick: submit }, busy ? "Đang lưu..." : "HOÀN THÀNH ĐƠN")));
}

function ReopenOrderModal({ order, onClose, onDone }) {
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit() {
    if (busy) return; setBusy(true); setError("");
    try { await amgFlowReopenOrder({ orderId: order.id, reason }); onDone(`Đã mở lại đơn ${amgOrderLabel(order)} — đơn, BOM và dữ liệu liên quan đã trở lại danh sách đang hoạt động`); onClose(); } catch (e) { setError(e.message || String(e)); setBusy(false); }
  }
  return rkh(Modal, { title: `Mở lại đơn · ${amgOrderLabel(order)}`, onClose, width: 520 },
    rkh(AmgNotice, { tone: "warn" }, "Đơn quay lại các danh sách đang hoạt động (Đơn hàng, BOM, kế hoạch), công đoạn cuối được mở để tiếp tục. BOM, lệnh máy, sản lượng và lịch sử không bị đổi. Việc mở lại được ghi nhật ký kèm tên người thực hiện và lý do."),
    rkh(AmgFieldBox, { label: "Lý do mở lại (bắt buộc)" }, rkh("input", { className: "mes-input", autoFocus: true, value: reason, onChange: e => setReason(e.target.value), style: { width: "100%" } })),
    error && rkh(AmgNotice, { tone: "err" }, error),
    rkh("div", { style: { display: "flex", gap: 10, justifyContent: "flex-end" } }, rkh(Button, { onClick: onClose }, "Hủy"), rkh(Button, { variant: "primary", disabled: busy || reason.trim().length < 5, onClick: submit }, busy ? "Đang lưu..." : "Mở lại đơn")));
}

function CompletedDetailModal({ order, runs, entries, auditLog, extra, scrap, onClose }) {
  const [tab, setTab] = useState("stages");
  const A = useMemo(() => amgBuildOrderArchive(order, runs, entries, extra, auditLog, Date.now()), [order, runs, entries, extra, auditLog]);
  const u = A.unit;
  const logs = (auditLog || []).filter(a => a.targetId === order.id && a.type !== "production_entry").sort((a, b) => String(amgFmtDateTime(a.ts)).localeCompare(String(amgFmtDateTime(b.ts))));
  const legacyEntries = (auditLog || []).filter(a => a.type === "production_entry" && a.targetId === order.id && !a.runId);
  const insp = ((extra && extra.inspections) || []).filter(i => i.orderId === order.id);
  const ncr = ((extra && extra.ncr) || []).filter(n => n.orderId === order.id);
  const scrapMatch = (scrap || []).filter(s => s.customer === order.customer && s.spec === order.spec);
  const row = (a, b) => rkh("div", { key: a + String(b), style: { padding: "7px 0", borderBottom: `1px solid ${COLORS.border}`, fontSize: FZ(13), display: "flex", justifyContent: "space-between", gap: 12 } }, rkh("span", { style: { color: COLORS.textDim } }, a), rkh("b", { style: { textAlign: "right" } }, b));
  const empty = t => rkh("div", { style: { fontSize: FZ(13), color: COLORS.textDim, padding: "8px 0" } }, t);
  const th = hs => rkh("thead", null, rkh("tr", null, hs.map(h => rkh("th", { key: h }, h))));
  const tabs = [["stages", "Công đoạn"], ["runs", "Lịch sử máy"], ["log", "Lịch sử sản lượng"], ["bom", "BOM & định mức"], ["material", "Nguyên liệu"], ["quality", "Chất lượng"], ["ng", "NG / phế"], ["history", "Lịch sử đơn"]];
  const exportDetail = () => amgExportExcelMulti("don-hang-hoan-thanh", [
    { name: "Thông tin", columns: [{ label: "Chỉ tiêu", key: "k" }, { label: "Giá trị", key: "v" }], rows: [["Khách hàng", order.customer || ""], ["Nguyên liệu", order.materialCode || ""], ["Quy cách", order.spec || ""], ["Đơn vị", u], ["Số lượng đặt", order.quantity], ["Sản lượng thành phẩm", A.rd.finished], ["Ngày nhận", amgFmtDate(order.orderDate)], ["Ngày giao", order.deliveryDate ? amgFmtDate(order.deliveryDate) : ""], ["Ngày hoàn thành", amgFmtDateTime(order.completedAt)], ["Người xác nhận", order.completedBy || ""], ["Chế độ", order.completionMode || ""], ["Trạng thái", amgCompletedStatusText(order)], ["Lý do/ghi chú", order.completionNote || ""], ["Thời gian sản xuất", A.prodText], ["Thời gian máy chạy thực tế", A.netText]].map(([k, v]) => ({ k, v })) },
    { name: "Công đoạn", columns: [{ label: "Công đoạn", key: "label" }, { label: "Sản lượng (" + u + ")", key: "done" }, { label: "Hoàn thành lúc", export: s => s.completedAt ? amgFmtDateTime(s.completedAt) : "" }, { label: "Người hoàn thành", key: "by" }, { label: "Thiếu SL", export: s => s.short ? "Có" : "" }, { label: "Lý do", key: "reason" }], rows: A.stageRows },
    { name: "Lệnh máy", columns: [{ label: "Lệnh", key: "id" }, { label: "Máy", key: "machine" }, { label: "Công đoạn", key: "stage" }, { label: "Người vận hành", key: "operator" }, { label: "Ca", key: "shift" }, { label: "Bắt đầu", export: r => r.start ? amgFmtDateTime(r.start) : "" }, { label: "Kết thúc", export: r => r.end ? amgFmtDateTime(r.end) : "" }, { label: "Tổng chạy (phút)", export: r => Math.round(r.elapsedMs / 60000) }, { label: "Tạm dừng (phút)", export: r => Math.round(r.pausedMs / 60000) }, { label: "Thực tế (phút)", export: r => Math.round(r.netMs / 60000) }, { label: "Kế hoạch", key: "planned" }, { label: "Đã chạy", key: "produced" }, { label: "Đơn vị", key: "unit" }, { label: "Năng suất/giờ", export: r => r.rate === null ? "" : r.rate }], rows: A.runRows },
    { name: "Sản lượng", columns: [{ label: "Thời gian", export: e => amgFmtDateTime(e.enteredAt) }, { label: "Công đoạn", export: e => amgStageLabel(e.stageKey) }, { label: "Máy", key: "machineId" }, { label: "Sản lượng", key: "qty" }, { label: "Đơn vị", export: e => e.unit || u }, { label: "NG", export: e => e.ng || "" }, { label: "Người ghi", key: "enteredBy" }, { label: "Đã hủy", export: e => e.voided ? "Có" : "" }, { label: "Ghi chú", key: "note" }], rows: A.entries },
    { name: "BOM", columns: [{ label: "Vật tư", key: "material" }, { label: "Định mức", key: "norm" }, { label: "Đơn vị", key: "unit" }, { label: "Nhu cầu theo SL đặt", export: b => b.total === null ? "" : b.total }, { label: "Ghi chú", key: "note" }], rows: A.bom },
    { name: "Vật tư xuất", columns: [{ label: "Lô", key: "lot" }, { label: "Vật tư", key: "material" }, { label: "Số lượng", key: "qty" }, { label: "Đơn vị", key: "unit" }], rows: A.issued },
    { name: "Nhập liệu NL", columns: [{ label: "Mã phiếu", export: r => r.code || r.id }, { label: "Ngày", export: r => amgFmtDate(r.date) }, { label: "Loại", export: r => AMG_TX_MATERIALNAME(r) }, { label: "Quy cách", key: "wireSpec" }, { label: "Số kg", key: "kg" }, { label: "Người giao", key: "giver" }, { label: "Người nhận", key: "receiver" }, { label: "Trạng thái", export: r => AMG_TX_RECEIPT_STATUS[r.status].label }], rows: A.receipts },
    { name: "Xuất thành phẩm", columns: [{ label: "Mã phiếu", export: r => r.code || r.id }, { label: "Ngày", export: r => amgFmtDate(r.date) }, { label: "Số lượng", key: "kg" }, { label: "Người giao", key: "giver" }, { label: "Người nhận kho", key: "receiver" }, { label: "Trạng thái", export: r => AMG_FX_VOUCHER_STATUS[r.status].label }], rows: A.fgExports || [] }]);
  return rkh(Modal, { title: amgOrderLabel(order), onClose, width: 960 },
    rkh("div", { style: { display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(165px,1fr))", gap: 8, padding: 12, borderRadius: 10, background: COLORS.bgInset, border: `1px solid ${COLORS.border}`, marginBottom: 12 } },
      [["Nguyên liệu", order.materialCode || "—"], ["Số lượng đặt", `${fmtNum(order.quantity)} ${u}`], ["Thành phẩm", `${fmtNum(A.rd.finished)} ${u}`], ["Ngày nhận · giao", `${amgFmtDate(order.orderDate)} · ${order.deliveryDate ? amgFmtDate(order.deliveryDate) : "—"}`], ["Hoàn thành lúc", amgFmtDateTime(order.completedAt)], ["Thời gian sản xuất", A.prodText], ["Máy chạy thực tế", A.netText], ["Xác nhận bởi", `${order.completedBy || "—"}${order.completionMode === "manual" ? " (thủ công)" : " (tự động)"}`], ["Quy trình", A.route.map(amgStageLabel).join(" → ")]]
        .map(([a, b]) => rkh("div", { key: a }, rkh("div", { style: { fontSize: FZ(12), color: COLORS.textFaint, fontWeight: 600 } }, a), rkh("div", { style: { fontSize: FZ(14), fontWeight: 700 } }, b)))),
    order.completedShort && rkh(AmgNotice, { tone: "warn" }, "Hoàn thành thiếu số lượng. Lý do: " + (order.completionNote || "—")),
    rkh("div", { className: "mes-no-print", style: { display: "flex", gap: 8, justifyContent: "flex-end", marginBottom: 8 } },
      rkh(Button, { size: "sm", onClick: exportDetail }, rkh(Download, { size: 13 }), " Xuất Excel đơn"), rkh(Button, { size: "sm", onClick: () => amgPrintHtml("Báo cáo đơn " + amgOrderLabel(order), amgOrderReportHtml(order, A)) }, "In báo cáo")),
    rkh(DetailTabs, { tabs: tabs.map(([key, label]) => ({ key, label })), active: tab, onChange: setTab }),
    tab === "stages" && rkh("div", null, A.stageRows.map((s, i) => { const c = amgStageColor(s.key); return rkh("div", { key: s.key, style: { marginBottom: 12, borderLeft: `5px solid ${c}`, paddingLeft: 10 } },
      rkh("div", { style: { display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 6 } }, rkh("b", { style: { color: c } }, `${i + 1}. ${s.label}`), rkh("span", { className: "mes-mono", style: { fontSize: FZ(13) } }, `Sản lượng: ${fmtNum(s.done)} ${u} · ${s.runs} lệnh · máy chạy ${amgHm(s.netMs)}`)),
      s.completedAt ? rkh("div", { style: { fontSize: FZ(12), color: COLORS.textFaint } }, `Hoàn thành ${amgFmtDateTime(s.completedAt)} bởi ${s.by || "—"}${s.short ? " · thiếu SL: " + s.reason : ""}`) : rkh("div", { style: { fontSize: FZ(12), color: COLORS.textFaint } }, "Không có bản ghi xác nhận công đoạn (đơn cũ)")); })),
    tab === "runs" && (A.runRows.length === 0 ? empty("Đơn không có lệnh máy (số liệu nhập trực tiếp vào đơn).") : rkh("div", { style: { overflowX: "auto" } }, rkh("table", { className: "mes-table", style: { minWidth: 960, fontSize: FZ(13) } }, th(["Máy", "Công đoạn", "Người VH · ca", "Bắt đầu", "Kết thúc", "Tổng chạy", "Tạm dừng", "Thực tế", "Kế hoạch", "Đã chạy", "Năng suất/giờ"]),
      rkh("tbody", null, A.runRows.map(r => rkh("tr", { key: r.id }, rkh("td", { className: "mes-mono", style: { fontWeight: 700 } }, r.machine), rkh("td", null, r.stage), rkh("td", null, `${r.operator || "—"} · ${r.shift || "—"}`), rkh("td", null, r.start ? amgFmtDateTime(r.start) : "—"), rkh("td", null, r.end ? amgFmtDateTime(r.end) : "—"), rkh("td", { className: "mes-mono" }, amgHm(r.elapsedMs)), rkh("td", { className: "mes-mono" }, amgHm(r.pausedMs)), rkh("td", { className: "mes-mono", style: { fontWeight: 700 } }, amgHm(r.netMs)), rkh("td", { className: "mes-mono" }, `${fmtNum(r.planned)} ${r.unit}`), rkh("td", { className: "mes-mono" }, `${fmtNum(r.produced)} ${r.unit}`), rkh("td", { className: "mes-mono" }, r.rate === null ? "—" : `${fmtNum(r.rate)} ${r.unit}/giờ`))))))),
    tab === "log" && (A.entries.length + legacyEntries.length === 0 ? empty("Chưa có lượt ghi sản lượng.") : rkh("div", { style: { overflowX: "auto" } }, rkh("table", { className: "mes-table", style: { minWidth: 660, fontSize: FZ(13) } }, th(["Thời gian", "Công đoạn", "Máy", "Sản lượng", "Người vận hành", "Người ghi", "Ghi chú"]),
      rkh("tbody", null,
        A.entries.map(e => rkh("tr", { key: e.id, style: { opacity: e.voided ? 0.5 : 1, textDecoration: e.voided ? "line-through" : "none" } }, rkh("td", null, amgFmtDateTime(e.enteredAt)), rkh("td", null, amgStageLabel(e.stageKey)), rkh("td", { className: "mes-mono" }, e.machineId), rkh("td", { className: "mes-mono" }, `${fmtNum(e.qty)} ${e.unit || u}`), rkh("td", null, e.operator || "—"), rkh("td", null, e.enteredBy || "—"), rkh("td", null, e.note || ""))),
        legacyEntries.map(e => rkh("tr", { key: e.id }, rkh("td", null, amgFmtDate(e.date)), rkh("td", null, amgStageLabel(e.stageKey)), rkh("td", null, "—"), rkh("td", { className: "mes-mono" }, `${fmtNum(e.qty)} ${u}`), rkh("td", null, "—"), rkh("td", null, e.user || "—"), rkh("td", null, e.note || ""))))))),
    tab === "bom" && rkh("div", null,
      rkh("div", { style: { fontSize: FZ(13), padding: "8px 10px", borderRadius: 8, marginBottom: 8, background: COLORS.bgInset, border: `1px solid ${COLORS.border}`, color: COLORS.textDim } }, "🔒 Chỉ đọc — BOM và định mức được bảo toàn nguyên vẹn khi đơn hoàn thành. Muốn sửa phải mở lại đơn."),
      A.bom.length === 0 ? empty("Đơn không khai báo định mức vật tư.") : rkh("div", { style: { overflowX: "auto" } }, rkh("table", { className: "mes-table", style: { fontSize: FZ(13) } }, th(["Vật tư", "Định mức", "Nhu cầu theo SL đặt", "Ghi chú"]),
        rkh("tbody", null, A.bom.map((b, i) => rkh("tr", { key: i }, rkh("td", null, b.material), rkh("td", { className: "mes-mono" }, `${fmtNum(b.norm)} ${b.unit}`), rkh("td", { className: "mes-mono" }, b.total === null ? "—" : `${fmtNum(b.total)} ${b.unit}`), rkh("td", null, b.note)))))),
      rkh("div", { style: { margin: "12px 0 4px", fontSize: FZ(12), fontWeight: 800, color: COLORS.textDim } }, "LỊCH SỬ SỬ DỤNG VẬT TƯ (đã xuất cho đơn)"),
      A.issued.length === 0 ? empty("Chưa có phiếu xuất vật tư gắn với đơn này.") : A.issued.map(i => row(`${i.lot} – ${i.material}`, `${fmtNum(i.qty)} ${i.unit}`))),
    tab === "material" && rkh(TxOrderTrace, { order, receipts: A.receipts, exports: A.fgExports }),
    tab === "quality" && (insp.length + ncr.length === 0 ? empty("Chưa có phiếu kiểm tra hoặc phiếu NG gắn với đơn này.") : rkh("div", null, insp.map(i => row(`${i.id} · ${i.type || ""} · ${amgFmtDate(i.date)}`, i.result === "dat" ? "Đạt" : "NG")), ncr.map(n => row(`${n.id} · ${n.defect || ""}`, (typeof NCR_STATUS !== "undefined" && NCR_STATUS[n.status] ? NCR_STATUS[n.status].label : n.status))))),
    tab === "ng" && rkh("div", null,
      ncr.length === 0 ? empty("Không có phiếu NG gắn với đơn.") : ncr.map(n => row(`${n.id} · ${n.defect || ""} · máy ${n.machineId || "—"}`, amgFmtDate(n.openedDate))),
      A.entries.filter(e => Number(e.ng) > 0).map(e => row(`NG tại máy ${e.machineId} · ${amgStageLabel(e.stageKey)} · ${amgFmtDateTime(e.enteredAt)}`, fmtNum(e.ng))),
      scrapMatch.length > 0 && rkh("div", { style: { marginTop: 10, fontSize: FZ(12), color: COLORS.textFaint } }, "Phế liệu cùng khách hàng & quy cách (đối chiếu gần đúng, phiếu phế không gắn với đơn):"),
      scrapMatch.map(s => row(`${amgFmtDate(s.date)} · ${amgStageLabel(s.stage)} · ${s.reason || ""}`, `${fmtNum(s.qty)} ${s.unit || ""}`))),
    tab === "history" && rkh("div", null,
      (order.statusHistory || []).map((h, i) => row(`${amgFmtDateTime(h.at)} · ${h.action === "complete" ? "hoàn thành đơn" : h.action === "reopen" ? "mở lại" : "đổi trạng thái"} · ${h.by || ""}`, h.reason || (h.action === "complete" ? (h.short ? "thiếu SL" : "đủ SL") : ""))),
      logs.length === 0 && !(order.statusHistory || []).length ? empty("Chưa có nhật ký.") : logs.map(a => row(`${a.user || ""} · ${amgFmtDateTime(a.ts)}`, a.detail))),
    rkh("div", { className: "mes-no-print", style: { marginTop: 12, display: "flex", justifyContent: "flex-end" } }, rkh(Button, { onClick: onClose }, "Đóng")));
}

// Giao diện danh sách đơn hoàn thành: tự xếp lại theo bề rộng khung, không cuộn ngang
function amgCompletedCss() {
  const C = COLORS;
  return `
.dht-wrap{container-type:inline-size;min-width:0}
.dht-list{display:flex;flex-direction:column;gap:12px}
.dht-row{background:${C.bgPanel};border:1px solid ${C.border};border-left:4px solid;border-radius:10px;cursor:pointer;min-width:0;overflow-wrap:anywhere;color:${C.text}}
.dht-row:hover{border-top-color:${C.borderLight};border-right-color:${C.borderLight};border-bottom-color:${C.borderLight};box-shadow:0 4px 14px ${C.navy}1A}
.dht-head{display:flex;flex-wrap:wrap;align-items:flex-start;gap:8px 12px;padding:14px 16px 10px}
.dht-stt{min-width:28px;padding:2px 6px;border-radius:6px;background:${C.bgPanel2};color:${C.textDim};text-align:center;font-size:${FZ(12)};font-weight:700}
.dht-name{flex:1 1 220px;min-width:0}
.dht-name h3{margin:0;font-size:${FZ(17)};font-weight:700;line-height:1.3}
.dht-name p{display:flex;flex-wrap:wrap;gap:2px 18px;margin:4px 0 0;font-size:${FZ(13)};color:${C.textDim}}
.dht-name p b{color:${C.text};font-weight:600}
.dht-status>div{flex-direction:row!important;flex-wrap:wrap}
.dht-body{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,2.4fr);gap:20px;padding:10px 16px 14px;border-top:1px solid ${C.border}}
.dht-row dl,.dht-row dd,.dht-row dt{margin:0}
.dht-big{font-size:${FZ(13)};color:${C.textDim};font-variant-numeric:tabular-nums}
.dht-big b{font-size:${FZ(22)};font-weight:800}
.dht-bar{height:6px;margin:6px 0;border-radius:3px;background:${C.border};overflow:hidden}
.dht-bar i{display:block;height:100%}
.dht-qty small,.dht-fact dt,.dht-mach{font-size:${FZ(12)};color:${C.textFaint}}
.dht-facts{display:grid;grid-template-columns:repeat(auto-fit,minmax(125px,1fr));gap:12px 16px;align-content:center}
.dht-fact dd{margin-top:3px;font-size:${FZ(13.5)};font-weight:600;font-variant-numeric:tabular-nums}
.dht-foot{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:10px 16px;padding:10px 16px;background:${C.bgInset};border-top:1px solid ${C.border};border-radius:0 0 9px 0}
.dht-route{flex:1 1 260px;min-width:0}
.dht-chips{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-bottom:6px;color:${C.textFaint}}
.dht-chip{padding:2px 8px;font-size:${FZ(12)};font-weight:600;background:${C.bgPanel};border:1px solid ${C.border};border-bottom-width:3px;border-radius:5px}
.dht-mach b{color:${C.textDim}}
.dht-actions{display:flex;flex-wrap:wrap;gap:8px}
@container (max-width:640px){.dht-body{grid-template-columns:minmax(0,1fr);gap:14px}.dht-facts{grid-template-columns:repeat(2,minmax(0,1fr))}.dht-status{flex-basis:100%}}
`;
}

// v84: trạng thái ĐƠN đã hoàn thành (dấu tích) tách bạch với trạng thái XUẤT THÀNH PHẨM sang kho (chờ xuất / một phần / đủ / chờ kho nhận). Chỉ đọc dữ liệu phiếu thật.
function amgCompletedCell(o, extra) {
  const vs = ((extra && extra.productionFinishedExports) || []).filter(v => v.orderId === o.id && v.status !== "huy");
  const exported = vs.reduce((s, v) => s + (Number(v.qty != null ? v.qty : v.kg) || 0), 0);
  const fx = typeof amgFxEligible === "function" ? amgFxEligible(o) : { kg: 0 };
  const st = typeof amgFxStatusOf === "function" ? amgFxStatusOf(fx.kg, exported) : null;
  const pending = vs.some(v => v.status === "cho_nhan");
  const lm = o.completedShort ? "paused" : "completed";
  return rkh("div", { style: { display: "flex", flexDirection: "column", gap: 4, alignItems: "flex-start" }, "data-completed-cell": o.id },
    rkh(ProductionStatusBadge, { state: lm, label: amgCompletedStatusText(o), check: true, compact: true, pulse: false }),
    st ? rkh(ProductionStatusBadge, { state: st === "du" ? "completed" : st === "mot_phan" ? "assigned" : "unassigned", label: AMG_FX_ORDER_STATUS[st].label + (pending ? " · chờ kho nhận" : ""), compact: true, pulse: false }) : null);
}
function CompletedOrdersPage({ orders, runs, entries, auditLog, extra, scrap, currentUser, onForceDelete }) {
  const [q, setQ] = useState("");
  const [cust, setCust] = useState("all");
  const [stage, setStage] = useState("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [modal, setModal] = useState(() => { const f = amgTakeFocus("completed"); return f && f.orderId ? { kind: "detail", orderId: f.orderId } : null; });
  const [toast, setToast] = useState("");
  const [fMach, setFMach] = useState("all");
  const [fStat, setFStat] = useState("all");
  const machinesOf = o => [...new Set(amgRunsOfOrder(runs, o.id).map(r => r.machineId).filter(Boolean))];
  const manager = amgFlowCan(currentUser, "manager");
  const done = useMemo(() => orders.filter(o => o.status === "completed").sort((a, b) => String(b.completedAt || "").localeCompare(String(a.completedAt || ""))), [orders]);
  const customers = [...new Set(done.map(o => o.customer || "Chưa rõ"))].sort();
  const tn = amgSearchNorm(q);
  const list = done.filter(o => {
    if (cust !== "all" && (o.customer || "Chưa rõ") !== cust) return false;
    if (stage !== "all" && amgOrderRoute(o).indexOf(stage) < 0) return false;
    if (fMach !== "all" && machinesOf(o).indexOf(fMach) < 0) return false;
    if (fStat !== "all" && (fStat === "short") !== !!o.completedShort) return false;
    const d = String(o.completedAt || "").slice(0, 10);
    if (from && d < from) return false;
    if (to && d > to) return false;
    return !tn || [o.customer, o.spec, o.materialCode, o.completedBy, machinesOf(o).join(" ")].some(v => amgSearchNorm(v).includes(tn)); // không phân biệt hoa thường và dấu tiếng Việt
  });
  // KHÔNG cộng lẫn kg và m: tổng theo từng đơn vị
  const sumBy = fn => { const m = {}; list.forEach(o => { const u = amgOrderUnit(o); m[u] = (m[u] || 0) + fn(o); }); return Object.keys(m).sort().map(u => `${fmtNum(m[u])} ${u}`).join(" · ") || "—"; };
  const spans = list.map(o => { const sp = amgOrderProductionSpan(o, runs); const a = new Date(sp.from).getTime(), b = new Date(o.completedAt || sp.to).getTime(); return Number.isNaN(a) || Number.isNaN(b) ? null : b - a; }).filter(x => x !== null && x >= 0);
  const avgMs = spans.length ? spans.reduce((s, x) => s + x, 0) / spans.length : null;
  const cols = [
    { key: "customer", label: "Khách hàng" }, { key: "materialCode", label: "Nguyên liệu" }, { key: "spec", label: "Quy cách" },
    { key: "route", label: "Quy trình đã thực hiện", export: o => amgOrderRoute(o).map(amgStageLabel).join(" → ") },
    { key: "quantity", label: "Số lượng đặt" }, { key: "unit", label: "Đơn vị", export: o => amgOrderUnit(o) }, { key: "fin", label: "Sản lượng thành phẩm", export: o => amgOrderReadiness(o).finished }, { key: "pct", label: "Tỷ lệ hoàn thành (%)", export: o => { const r = amgOrderReadiness(o); return r.qty ? Math.round(r.finished / r.qty * 1000) / 10 : ""; } },
    { key: "orderDate", label: "Ngày nhận", export: o => amgFmtDate(o.orderDate) }, { key: "deliveryDate", label: "Ngày giao", export: o => o.deliveryDate ? amgFmtDate(o.deliveryDate) : "" },
    { key: "completedAt", label: "Ngày hoàn thành", export: o => amgFmtDateTime(o.completedAt) },
    { key: "dur", label: "Thời gian sản xuất", export: o => { const sp = amgOrderProductionSpan(o, runs); return amgDurationText(sp.from, o.completedAt || sp.to); } },
    { key: "net", label: "Máy chạy thực tế (phút)", export: o => Math.round(amgSumTimings(amgRunsOfOrder(runs, o.id), Date.now(), o).netMs / 60000) },
    { key: "by", label: "Người hoàn thành", export: o => o.completedBy || "" }, { key: "mode", label: "Cách hoàn thành", export: o => o.completionSource === "plan" ? "Nút HOÀN THÀNH ĐƠN tại Kế hoạch" : o.completionMode === "manual" ? "Thủ công (v48–v51)" : "Tự động" },
    { key: "st", label: "Trạng thái", export: o => amgCompletedStatusText(o) }, { key: "note", label: "Lý do/ghi chú", export: o => o.completionNote || "" },
    { key: "machines", label: "Máy đã chạy", export: o => [...new Set(amgRunsOfOrder(runs, o.id).map(r => r.machineId))].join(", ") }
  ];
  const printList = () => { const e = amgEsc; amgPrintHtml("Danh sách đơn hàng hoàn thành", `<h1>DANH SÁCH ĐƠN HÀNG HOÀN THÀNH</h1><div>${e(list.length)} đơn · tổng đặt ${e(sumBy(o => Number(o.quantity) || 0))} · thành phẩm ${e(sumBy(o => amgOrderReadiness(o).finished))}</div><table><thead><tr>${["Khách hàng", "Nguyên liệu", "Quy cách", "Quy trình", "SL đặt", "Thành phẩm", "Hoàn thành", "Người xác nhận", "Trạng thái"].map(h => `<th>${h}</th>`).join("")}</tr></thead><tbody>${list.map(o => `<tr><td>${e(o.customer)}</td><td>${e(o.materialCode)}</td><td>${e(o.spec)}</td><td>${e(amgOrderRoute(o).map(amgStageLabel).join(" → "))}</td><td>${e(fmtNum(o.quantity))} ${amgOrderUnit(o)}</td><td>${e(fmtNum(amgOrderReadiness(o).finished))} ${amgOrderUnit(o)}</td><td>${e(amgFmtDateTime(o.completedAt))}</td><td>${e(o.completedBy)}</td><td>${e(amgCompletedStatusText(o))}</td></tr>`).join("")}</tbody></table>`); };
  const ordObj = modal && orders.find(o => o.id === modal.orderId);
  const note = m => { setToast(m); setTimeout(() => setToast(""), 6000); };
  return rkh("div", null,
    rkh(SectionHeading, { eyebrow: `${done.length} đơn đã hoàn thành · kho lưu trữ`, title: "Đơn hàng hoàn thành", icon: CheckCircle2, iconColor: COLORS.violet,
      action: rkh("div", { style: { display: "flex", gap: 8, flexWrap: "wrap" } }, rkh(Button, { disabled: list.length === 0, onClick: printList }, "In danh sách"), rkh(Button, { disabled: list.length === 0, onClick: () => amgExportExcel("don-hang-hoan-thanh", cols, list, "Đơn hoàn thành") }, rkh(Download, { size: 14 }), " Xuất Excel")) }),
    rkh(GuideBox, { steps: ["Đây là kho lưu trữ: đơn xuất hiện ở đây NGAY khi người có quyền bấm HOÀN THÀNH ĐƠN tại Kế hoạch sản xuất (một bước, không cần xác nhận lần hai). Đơn rời hẳn tab Đơn hàng, BOM, kế hoạch và máy.", "Đơn hoàn thành mặc định chỉ đọc. Không có khung chờ xác nhận: đơn chưa hoàn thành vẫn nằm ở Kế hoạch sản xuất.", "Bấm vào đơn để xem công đoạn, lịch sử máy, lịch sử sản lượng, BOM & định mức (chỉ đọc), chất lượng, NG. Có Xuất Excel và In báo cáo.", "Cần sản xuất thêm: Mở lại đơn (quản lý, bắt buộc ghi lý do). Dữ liệu và BOM cũ được giữ nguyên, đơn quay lại danh sách hoạt động."] }),
    toast && rkh("div", { className: "mes-fade-in", style: { position: "fixed", top: 70, right: 24, zIndex: 4000, maxWidth: 420, padding: "12px 16px", borderRadius: 10, fontWeight: 600, color: "#fff", background: COLORS.green, boxShadow: "0 6px 20px rgba(0,0,0,.3)" } }, toast),
    rkh("div", { style: { display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(170px,1fr))", gap: 10, marginBottom: 14 } },
      amgKpiTile("Đơn hoàn thành", list.length, COLORS.violet), amgKpiTile("Tổng số lượng đặt", sumBy(o => Number(o.quantity) || 0), COLORS.blue), amgKpiTile("Tổng thành phẩm", sumBy(o => amgOrderReadiness(o).finished), COLORS.green),
      amgKpiTile("Thời gian SX trung bình", avgMs === null ? "—" : amgDurationText(0, avgMs), COLORS.amber)),
    rkh("div", { style: { display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 12 } },
      rkh("div", { style: { position: "relative", flex: 1, minWidth: 220 } }, rkh(Search, { size: 14, style: { position: "absolute", left: 10, top: 10, color: COLORS.textFaint } }), rkh("input", { className: "mes-input", style: { paddingLeft: 30 }, placeholder: "Tìm khách hàng, quy cách, nguyên liệu, máy, người hoàn thành...", value: q, onChange: e => setQ(e.target.value) })),
      rkh("select", { className: "mes-input", style: { width: "auto", minWidth: 170 }, value: cust, onChange: e => setCust(e.target.value) }, rkh("option", { value: "all" }, "Mọi khách hàng"), customers.map(c => rkh("option", { key: c, value: c }, c))),
      rkh("select", { className: "mes-input", style: { width: "auto", minWidth: 160 }, value: stage, onChange: e => setStage(e.target.value) }, rkh("option", { value: "all" }, "Mọi công đoạn"), STAGES.map(s => rkh("option", { key: s.key, value: s.key }, s.label))),
      rkh("select", { className: "mes-input", style: { width: "auto", minWidth: 130 }, value: fMach, onChange: e => setFMach(e.target.value), title: "Máy đã tham gia sản xuất" }, rkh("option", { value: "all" }, "Mọi máy"), [...new Set(done.flatMap(o => machinesOf(o)))].sort(amgNaturalCmp).map(m => rkh("option", { key: m, value: m }, m))),
      rkh("select", { className: "mes-input", style: { width: "auto", minWidth: 150 }, value: fStat, onChange: e => setFStat(e.target.value), title: "Trạng thái hoàn thành" }, rkh("option", { value: "all" }, "Mọi trạng thái"), rkh("option", { value: "full" }, "Hoàn thành đủ SL"), rkh("option", { value: "short" }, "Hoàn thành thiếu SL")),
      rkh("input", { className: "mes-input", type: "date", style: { width: "auto" }, value: from, onChange: e => setFrom(e.target.value), title: "Hoàn thành từ ngày" }),
      rkh("input", { className: "mes-input", type: "date", style: { width: "auto" }, value: to, onChange: e => setTo(e.target.value), title: "Hoàn thành đến ngày" })),
    rkh("style", null, amgCompletedCss()),
    rkh("div", { className: list.length ? "dht-wrap" : "mes-card" }, list.length === 0 ? rkh(EmptyState, { title: done.length === 0 ? "Chưa có đơn hoàn thành" : "Không có đơn phù hợp bộ lọc", hint: done.length === 0 ? "Đơn xuất hiện ngay khi người có quyền bấm HOÀN THÀNH ĐƠN tại Kế hoạch hoặc Điều hành sản xuất." : undefined }) :
      rkh("div", { className: "dht-list" }, list.map((o, i) => {
        const rd = amgOrderReadiness(o), sp = amgOrderProductionSpan(o, runs), un = amgOrderUnit(o), ms = machinesOf(o);
        const pct = rd.qty ? Math.round(rd.finished / rd.qty * 100) : null;
        const tone = o.completedShort ? COLORS.amber : COLORS.green;
        const open = () => setModal({ kind: "detail", orderId: o.id });
        const fact = (k, v) => rkh("div", { className: "dht-fact" }, rkh("dt", null, k), rkh("dd", null, v));
        return rkh("article", { key: o.id, className: "dht-row", "data-order": o.id, onClick: open, style: { borderLeftColor: tone } },
          rkh("div", { className: "dht-head" },
            rkh("span", { className: "dht-stt", title: "Số thứ tự" }, i + 1),
            rkh("div", { className: "dht-name" },
              rkh("h3", null, o.customer || "—"),
              rkh("p", null, rkh("span", null, "Nguyên liệu ", rkh("b", null, o.materialCode || "—")), rkh("span", null, "Quy cách ", rkh("b", null, o.spec || "—")))),
            rkh("div", { className: "dht-status" }, amgCompletedCell(o, extra))),
          rkh("div", { className: "dht-body" },
            rkh("section", { className: "dht-qty", "aria-label": "Sản lượng" },
              rkh("div", { className: "dht-big" }, rkh("b", { style: { color: tone } }, fmtNum(rd.finished)), rkh("span", null, ` / ${fmtNum(o.quantity)} ${un}`)),
              rkh("div", { className: "dht-bar" }, rkh("i", { style: { width: Math.min(100, pct || 0) + "%", background: tone } })),
              rkh("small", null, `Thành phẩm / SL đặt · tỷ lệ ${pct === null ? "—" : pct + "%"}`)),
            rkh("dl", { className: "dht-facts" },
              fact("Ngày nhận", amgFmtDate(o.orderDate)), fact("Ngày giao", o.deliveryDate ? amgFmtDate(o.deliveryDate) : "—"),
              fact("Hoàn thành", amgFmtDateTime(o.completedAt)), fact("Thời gian SX", amgDurationText(sp.from, o.completedAt || sp.to)),
              fact("Người hoàn thành", o.completedBy || "—"))),
          rkh("footer", { className: "dht-foot" },
            rkh("div", { className: "dht-route" },
              rkh("div", { className: "dht-chips", "aria-label": "Quy trình" }, amgOrderRoute(o).map((k, n) => rkh(React.Fragment, { key: k }, n > 0 && " → ", rkh("span", { className: "dht-chip", style: { borderBottomColor: amgStageColor(k) } }, amgStageLabel(k))))),
              rkh("div", { className: "dht-mach" }, "Máy: ", rkh("b", null, ms.join(", ") || "—"))),
            rkh("div", { className: "dht-actions mes-no-print", onClick: e => e.stopPropagation() },
              rkh(Button, { size: "sm", variant: "primary", onClick: open }, "Chi tiết"),
              manager && rkh(Button, { size: "sm", onClick: () => setModal({ kind: "reopen", orderId: o.id }) }, "Mở lại"),
              amgIsRoot(currentUser) && onForceDelete && rkh(Button, { size: "sm", variant: "danger", title: "Xóa đơn (chỉ Admin)", "aria-label": "Xóa đơn", "data-testid": "completed-del", onClick: () => setModal({ kind: "delete", orderId: o.id }) }, rkh(Trash2, { size: 13 })))));
      }))),
    modal && modal.kind === "detail" && ordObj && rkh(CompletedDetailModal, { order: ordObj, runs, entries, auditLog, extra, scrap, onClose: () => setModal(null) }),
    modal && modal.kind === "delete" && ordObj && rkh(OrderForceDeleteModal, { orders: [ordObj], runs, entries: entries || [], extra, onConfirm: onForceDelete, onClose: ok => { setModal(null); if (ok) note("Đã xóa đơn hoàn thành (kèm lệnh máy và sản lượng)."); } }),
    modal && modal.kind === "reopen" && ordObj && rkh(ReopenOrderModal, { order: ordObj, onClose: () => setModal(null), onDone: note }),
    modal && modal.kind === "complete" && ordObj && rkh(CompleteOrderModal, { order: ordObj, runs, onClose: () => setModal(null), onDone: note }));
}
