/* ===================== NHẬP LIỆU & XUẤT THÀNH PHẨM (v74) — NGHIỆP VỤ THUẦN =====================
   Hai luồng luân chuyển TRONG nhà máy (không phải WMS):
   1) productionMaterialReceipts  : nguyên liệu từ kho cấp vào xưởng (kg).
   2) productionFinishedTransfers : thành phẩm / bán thành phẩm bàn giao từ công đoạn sang kho TP hoặc công đoạn kế tiếp.
   NGUYÊN TẮC TOÀN VẸN
   - Sản lượng công đoạn đã được ghi bởi productionEntries (order.stages[k].done). Phiếu bàn giao KHÔNG cộng thêm vào
     order.stages / finishedDone (sẽ cộng trùng). Số liệu "đã bàn giao" luôn là SỐ TỔNG HỢP SUY RA từ các phiếu đã xác nhận,
     mỗi phiếu đúng một lần → sửa/xác nhận lại không thể cộng lặp.
   - Chỉ phiếu "đã xác nhận" mới được tính. Phiếu hủy / chờ xác nhận không tính. */

const AMG_TX_RECEIPT_STATUS = {
  cho_xn: { label: "Chờ xác nhận", get color() { return COLORS.amber; } },
  da_xn: { label: "Đã xác nhận", get color() { return COLORS.blue; } },
  da_cap: { label: "Đã cấp cho sản xuất", get color() { return COLORS.green; } },
  huy: { label: "Đã hủy", get color() { return COLORS.textFaint; } }
};
const AMG_TX_TRANSFER_STATUS = {
  cho_xn: { label: "Chờ xác nhận", get color() { return COLORS.amber; } },
  da_xn: { label: "Đã xác nhận", get color() { return COLORS.green; } },
  huy: { label: "Đã hủy", get color() { return COLORS.textFaint; } }
};
const AMG_TX_MATERIAL_TYPES = [
  { value: "loai_a", label: "Loại A" },
  { value: "osan", label: "Osan" },
  { value: "khac", label: "Loại khác" }
];
// Quy cách dây gợi ý (cho phép nhập đường kính khác trong ô đường kính)
const AMG_TX_WIRE_SPECS = [
  { value: "fi 1.6", label: "fi 1.6", dia: 1.6 },
  { value: "fi 2.6", label: "fi 2.6", dia: 2.6 },
  { value: "fi 3.1", label: "fi 3.1", dia: 3.1 }
];
const AMG_TX_RECEIVE_AREAS = [
  { value: "kho_tp", label: "Kho thành phẩm" },
  { value: "cong_doan_tiep", label: "Khu vực chờ công đoạn tiếp theo" },
  { value: "khac", label: "Khu vực khác" }
];
const AMG_TX_PRODUCT_KINDS = [
  { value: "cong_doan", label: "Thành phẩm hoàn thành một công đoạn" },
  { value: "ban_thanh_pham", label: "Bán thành phẩm chuyển công đoạn kế" },
  { value: "toan_don", label: "Thành phẩm hoàn thành toàn bộ đơn hàng" },
  { value: "cho_xuat", label: "Thành phẩm bàn giao kho chờ xuất hàng" }
];
const AMG_TX_LABEL = (list, v) => { const o = list.find(x => x.value === v); return o ? o.label : (v || "—"); };
const amgTxR2 = n => Math.round((Number(n) || 0) * 100) / 100;
const amgTxKg = v => { const n = typeof v === "number" ? v : parseFloat(String(v === undefined || v === null ? "" : v).replace(",", ".")); return Number.isFinite(n) ? n : NaN; };

/* ---------- Mã phiếu: NL-20261203-001 / TP-20261203-001 ---------- */
const AMG_TX_PREFIX = { productionMaterialReceipts: "NL", productionFinishedTransfers: "TP" };
function amgTxDateCompact(dateKey) { return String(dateKey || "").replace(/-/g, "").slice(0, 8); }
function amgTxCode(prefix, dateKey, seq) { return `${prefix}-${amgTxDateCompact(dateKey)}-${String(seq).padStart(3, "0")}`; }
// Số thứ tự kế tiếp trong ngày = lớn nhất đã có + 1 (tính cả phiếu đã hủy để không tái sử dụng mã)
function amgTxNextSeq(rows, prefix, dateKey) {
  const head = `${prefix}-${amgTxDateCompact(dateKey)}-`;
  let max = 0;
  (rows || []).forEach(r => { const c = String((r && (r.code || r.id)) || ""); if (c.indexOf(head) === 0) { const n = parseInt(c.slice(head.length), 10); if (n > max) max = n; } });
  return max + 1;
}

/* ---------- Kiểm tra dữ liệu ---------- */
function amgTxValidateReceipt(rec) {
  const e = {};
  const kg = amgTxKg(rec.kg);
  if (!rec.date) e.date = "Chọn ngày nhập liệu";
  if (!rec.shift) e.shift = "Chọn ca sản xuất";
  if (!String(rec.giver || "").trim()) e.giver = "Nhập người giao";
  if (!String(rec.receiver || "").trim()) e.receiver = "Nhập người nhận";
  if (!rec.materialType) e.materialType = "Chọn loại nguyên liệu";
  if (!String(rec.wireSpec || "").trim() && !String(rec.diameter || "").trim()) e.wireSpec = "Chọn quy cách dây hoặc nhập đường kính";
  if (!Number.isFinite(kg) || kg <= 0) e.kg = "Số kg phải là số lớn hơn 0";
  else if (kg > 1000000) e.kg = "Số kg quá lớn, kiểm tra lại";
  if (rec.diameter !== undefined && rec.diameter !== "" && rec.diameter !== null) { const d = amgTxKg(rec.diameter); if (!Number.isFinite(d) || d <= 0 || d > 50) e.diameter = "Đường kính không hợp lệ (mm)"; }
  if (!rec.orderId && !String(rec.purpose || "").trim()) e.purpose = "Không chọn đơn hàng thì phải ghi mục đích cấp nguyên liệu";
  return e;
}
function amgTxValidateTransfer(rec) {
  const e = {};
  const done = amgTxKg(rec.kgDone), ok = amgTxKg(rec.kgOk), ng = rec.kgNg === "" || rec.kgNg === undefined || rec.kgNg === null ? 0 : amgTxKg(rec.kgNg);
  if (!rec.date) e.date = "Chọn ngày xuất";
  if (!rec.shift) e.shift = "Chọn ca sản xuất";
  if (!rec.orderId) e.orderId = "Chọn đơn hàng";
  if (!rec.stageKey || !STAGE_MAP[rec.stageKey]) e.stageKey = "Chọn công đoạn";
  if (!String(rec.giver || "").trim()) e.giver = "Nhập người bàn giao";
  if (!String(rec.receiver || "").trim()) e.receiver = "Nhập người nhận";
  if (!rec.area) e.area = "Chọn khu vực nhận";
  if (!Number.isFinite(done) || done <= 0) e.kgDone = "Số kg hoàn thành phải lớn hơn 0";
  if (!Number.isFinite(ok) || ok < 0) e.kgOk = "Số kg đạt phải là số không âm";
  if (!Number.isFinite(ng) || ng < 0) e.kgNg = "Số kg NG phải là số không âm";
  if (!e.kgDone && !e.kgOk && !e.kgNg && amgTxR2(ok + ng) > amgTxR2(done) + 0.005) e.kgOk = "Kg đạt + kg NG vượt quá số kg hoàn thành";
  if (!e.kgDone && !e.kgOk && !e.kgNg && !(ok > 0 || ng > 0)) e.kgOk = "Nhập số kg đạt hoặc số kg NG";
  return e;
}

/* ---------- Trạng thái được tính vào sản lượng ---------- */
const amgTxCounted = t => !!t && t.status === "da_xn";                    // phiếu bàn giao
const amgTxReceiptCounted = r => !!r && (r.status === "da_xn" || r.status === "da_cap"); // phiếu nhập liệu đã xác nhận trở lên
const amgTxReceiptLive = r => !!r && r.status !== "huy";

/* ---------- Tổng hợp bàn giao theo đơn / công đoạn (SUY RA, không lưu) ---------- */
function amgTxHandoverByOrder(transfers) {
  const m = {};
  (transfers || []).filter(amgTxCounted).forEach(t => {
    const o = m[t.orderId] = m[t.orderId] || { orderId: t.orderId, okKg: 0, ngKg: 0, count: 0, byStage: {}, ids: [] };
    const s = o.byStage[t.stageKey] = o.byStage[t.stageKey] || { okKg: 0, ngKg: 0, count: 0, toWarehouse: 0 };
    const ok = Number(t.kgOk) || 0, ng = Number(t.kgNg) || 0;
    o.okKg = amgTxR2(o.okKg + ok); o.ngKg = amgTxR2(o.ngKg + ng); o.count++; o.ids.push(t.id);
    s.okKg = amgTxR2(s.okKg + ok); s.ngKg = amgTxR2(s.ngKg + ng); s.count++;
    if (t.area === "kho_tp") s.toWarehouse = amgTxR2(s.toWarehouse + ok);
  });
  return m;
}
// Sản lượng thực tế của một công đoạn trong đơn, tính từ productionEntries (không void). Dự phòng order.stages[k].done cho đơn cũ nhập thẳng.
function amgTxStageProduced(order, entries, stageKey) {
  const list = (entries || []).filter(e => e && e.orderId === order.id && e.stageKey === stageKey && !e.voided);
  if (list.length) return amgTxR2(list.reduce((s, e) => s + (Number(e.qty) || 0), 0));
  return amgTxR2(Number(order && order.stages && order.stages[stageKey] && order.stages[stageKey].done) || 0);
}
// Đối chiếu: sản lượng thực tế (công đoạn) ↔ đã lập phiếu bàn giao ↔ còn chờ bàn giao
function amgTxReconcile(order, entries, transfers) {
  const H = amgTxHandoverByOrder(transfers)[order.id] || { byStage: {}, okKg: 0, ngKg: 0, count: 0 };
  const route = typeof amgOrderRoute === "function" ? amgOrderRoute(order) : Object.keys(STAGE_MAP);
  const pendingConfirm = (transfers || []).filter(t => t.orderId === order.id && t.status === "cho_xn");
  return route.map(k => {
    const produced = amgTxStageProduced(order, entries, k);
    const s = H.byStage[k] || { okKg: 0, ngKg: 0, count: 0, toWarehouse: 0 };
    const waiting = pendingConfirm.filter(t => t.stageKey === k).reduce((a, t) => a + (Number(t.kgOk) || 0), 0);
    return { stageKey: k, produced, handedOk: s.okKg, handedNg: s.ngKg, slips: s.count, waitingConfirm: amgTxR2(waiting), pending: amgTxR2(Math.max(0, produced - s.okKg - s.ngKg)), over: amgTxR2(s.okKg + s.ngKg) > produced + 0.005 };
  });
}
// Tiến độ bàn giao thành phẩm cuối của đơn: kg đạt đã bàn giao ở công đoạn cuối quy trình so với số lượng đặt (không đổi trạng thái đơn)
function amgTxOrderHandover(order, transfers) {
  const H = amgTxHandoverByOrder(transfers)[order.id];
  const route = typeof amgOrderRoute === "function" ? amgOrderRoute(order) : [];
  const last = route[route.length - 1];
  const final = H && last && H.byStage[last] ? H.byStage[last].okKg : 0;
  const qty = typeof order.quantity === "number" && order.quantity > 0 ? order.quantity : null;
  return { finalStage: last || null, handedFinal: final, short: qty === null ? null : amgTxR2(Math.max(0, qty - final)), pct: qty ? Math.min(100, Math.round(final / qty * 100)) : null, totalOk: H ? H.okKg : 0, totalNg: H ? H.ngKg : 0, count: H ? H.count : 0 };
}

/* ---------- Tổng hợp nguyên liệu ---------- */
function amgTxReceiptTotals(receipts) {
  const live = (receipts || []).filter(amgTxReceiptLive);
  const sum = (keyFn) => { const m = {}; live.forEach(r => { const k = keyFn(r) || "(chưa ghi)"; m[k] = amgTxR2((m[k] || 0) + (Number(r.kg) || 0)); }); return m; };
  return {
    total: amgTxR2(live.reduce((s, r) => s + (Number(r.kg) || 0), 0)),
    byType: sum(r => AMG_TX_LABEL(AMG_TX_MATERIAL_TYPES, r.materialType)),
    byDiameter: sum(r => r.diameter ? "fi " + String(r.diameter).replace(/^fi\s*/i, "") : r.wireSpec),
    byDate: sum(r => r.date),
    byShift: sum(r => (AMG_SHIFT_LABEL && AMG_SHIFT_LABEL[r.shift]) || r.shift),
    byOrder: sum(r => r.orderId ? amgOrderLabel(r.orderId) : "Cấp chung")
  };
}
function amgTxIssuedKg(receipts, filter) {
  return amgTxR2((receipts || []).filter(r => r.status === "da_cap" && (!filter || filter(r))).reduce((s, r) => s + (Number(r.kg) || 0), 0));
}
const amgTxMonthKey = d => String(d || "").slice(0, 7);
// So sánh nguyên liệu cấp vào với thành phẩm đạt ra (chỉ khi cả hai đều có số liệu)
function amgTxInOut(receipts, transfers, filter) {
  const inKg = amgTxR2((receipts || []).filter(r => amgTxReceiptCounted(r) && (!filter || filter(r))).reduce((s, r) => s + (Number(r.kg) || 0), 0));
  const outKg = amgTxR2((transfers || []).filter(t => amgTxCounted(t) && (!filter || filter(t))).reduce((s, t) => s + (Number(t.kgOk) || 0), 0));
  return { inKg, outKg, hasBoth: inKg > 0 && outKg > 0, yield: inKg > 0 && outKg > 0 ? Math.round(outKg / inKg * 1000) / 10 : null };
}
