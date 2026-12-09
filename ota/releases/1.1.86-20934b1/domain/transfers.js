/* ===================== NHẬP LIỆU NGUYÊN LIỆU (v74) — NGHIỆP VỤ THUẦN =====================
   productionMaterialReceipts: nguyên liệu từ kho cấp vào xưởng (kg). Chỉ phiếu "đã xác nhận" trở lên mới được tính.
   v82: đã gỡ toàn bộ phiếu xuất / bàn giao thành phẩm (productionFinishedTransfers) và đối chiếu bàn giao; dữ liệu cũ vẫn nằm nguyên trong cơ sở dữ liệu. */

const AMG_TX_RECEIPT_STATUS = {
  cho_xn: { label: "Chờ xác nhận", get color() { return COLORS.amber; } },
  da_xn: { label: "Đã xác nhận", get color() { return COLORS.blue; } },
  da_cap: { label: "Đã cấp cho sản xuất", get color() { return COLORS.green; } },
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
const AMG_TX_LABEL = (list, v) => { const o = list.find(x => x.value === v); return o ? o.label : (v || "—"); };
const amgTxR2 = n => Math.round((Number(n) || 0) * 100) / 100;
const amgTxKg = v => { const n = typeof v === "number" ? v : parseFloat(String(v === undefined || v === null ? "" : v).replace(",", ".")); return Number.isFinite(n) ? n : NaN; };

/* ---------- Mã phiếu: NL-20261203-001 ---------- */
const AMG_TX_PREFIX = { productionMaterialReceipts: "NL" };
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
/* ---------- Trạng thái được tính vào sản lượng ---------- */
const amgTxReceiptCounted = r => !!r && (r.status === "da_xn" || r.status === "da_cap"); // phiếu nhập liệu đã xác nhận trở lên
const amgTxReceiptLive = r => !!r && r.status !== "huy";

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
