/* ===================== XUẤT THÀNH PHẨM SANG KHO (v83) — NGHIỆP VỤ THUẦN =====================
   Ghi nhận thành phẩm THỰC TẾ đã hoàn thành ở sản xuất và bàn giao cho kho. KHÔNG phải quản lý kho (WMS).
   - Nguồn thành phẩm "đủ điều kiện xuất kho" = sản lượng thực tế của CÔNG ĐOẠN CUỐI trong quy trình của đơn (order.stages[cuối].done).
     Tuyệt đối không lấy nguyên liệu đầu vào hay bán thành phẩm ở công đoạn trung gian.
   - Một đơn xuất NHIỀU lần: mỗi lần là một phiếu riêng (productionFinishedExports). Tổng đã xuất = tổng các phiếu KHÔNG hủy.
   - Còn chờ xuất = đủ điều kiện − đã xuất. Phiếu mới không được vượt số còn chờ xuất.
   - Sổ cái theo đơn (productionFinishedLedger, id = id đơn) chỉ dùng làm "khóa" trong giao dịch để hai máy cùng xuất không vượt số lượng.
   Ghi dữ liệu: data/finishedexportdata.js · giao diện: modules/records/pages_fgexport.js */

const AMG_FX_COL = "productionFinishedExports";
const AMG_FX_LEDGER = "productionFinishedLedger";
const AMG_FX_EPS = 0.005; // dung sai làm tròn 2 chữ số thập phân (kg)

// Trạng thái BÀN GIAO của từng phiếu xuất
const AMG_FX_VOUCHER_STATUS = {
  cho_nhan: { label: "Chờ kho nhận", get color() { return COLORS.amber; } },
  da_nhan: { label: "Đã bàn giao", get color() { return COLORS.green; } },
  huy: { label: "Đã hủy", get color() { return COLORS.textFaint; } }
};
// Trạng thái xuất kho của ĐƠN HÀNG (tính tự động)
const AMG_FX_ORDER_STATUS = {
  cho_xuat: { label: "Chờ xuất", get color() { return COLORS.amber; } },
  mot_phan: { label: "Đã xuất một phần", get color() { return COLORS.blue; } },
  du: { label: "Đã xuất đủ", get color() { return COLORS.green; } }
};

const amgFxR2 = n => Math.round((Number(n) || 0) * 100) / 100;
const amgFxLive = v => !!v && v.status !== "huy";

/* ---------- Thành phẩm đủ điều kiện xuất kho của một đơn ---------- */
function amgFxEligible(order) {
  if (!order) return { stageKey: "", kg: 0, unit: "kg" };
  const route = typeof amgOrderRoute === "function" ? amgOrderRoute(order) : [];
  const last = route.length ? route[route.length - 1] : "";
  return { stageKey: last, kg: last ? amgFxR2(amgStageDone(order, last)) : 0, unit: typeof amgOrderUnit === "function" ? amgOrderUnit(order) : "kg" };
}
function amgFxStatusOf(eligibleKg, exportedKg) {
  if (!(exportedKg > AMG_FX_EPS)) return "cho_xuat";
  return exportedKg + AMG_FX_EPS >= eligibleKg ? "du" : "mot_phan";
}
// Ngày hoàn thành gần nhất = ngày ghi sản lượng gần nhất của công đoạn cuối (nếu có), nếu không thì ngày hoàn thành đơn
function amgFxLastOutputDate(order, stageKey, entries) {
  let best = "";
  (entries || []).forEach(e => {
    if (e.orderId === order.id && !e.voided && e.stageKey === stageKey && e.enteredAt) {
      const d = typeof amgTodayKey === "function" ? amgTodayKey(new Date(e.enteredAt)) : String(e.enteredAt).slice(0, 10);
      if (d > best) best = d;
    }
  });
  if (best) return best;
  const fb = order.completedAt || order.updatedAt || "";
  return fb ? (typeof amgTodayKey === "function" ? amgTodayKey(new Date(fb)) : String(fb).slice(0, 10)) : "";
}

/* ---------- Bảng theo dõi: mỗi đơn một dòng ----------
   Chỉ liệt kê đơn ĐÃ có thành phẩm thực tế (> 0) hoặc đã có phiếu xuất. Không tự tạo phiếu. */
function amgFxOrderRows(orders, vouchers, entries) {
  const byOrder = {};
  (vouchers || []).forEach(v => { if (v && v.orderId) (byOrder[v.orderId] = byOrder[v.orderId] || []).push(v); });
  const rows = [];
  (orders || []).forEach(o => {
    const el = amgFxEligible(o);
    const vs = (byOrder[o.id] || []).slice().sort((a, b) => String(a.createdAt || a.date || "").localeCompare(String(b.createdAt || b.date || "")));
    if (!(el.kg > 0) && !vs.length) return;
    const exported = amgFxR2(vs.filter(amgFxLive).reduce((s, v) => s + (Number(v.kg) || 0), 0));
    const remaining = Math.max(0, amgFxR2(el.kg - exported));
    rows.push({
      id: o.id, order: o, customer: o.customer || "", spec: o.spec || "", productName: o.productName || o.spec || "", materialCode: o.materialCode || "",
      unit: el.unit, stageKey: el.stageKey, eligibleKg: el.kg, exportedKg: exported, remainingKg: remaining,
      over: exported > el.kg + AMG_FX_EPS, // phát sinh khi sản lượng bị điều chỉnh giảm sau khi đã xuất → cần kiểm tra
      status: amgFxStatusOf(el.kg, exported), vouchers: vs, voucherCount: vs.filter(amgFxLive).length,
      finishedDate: amgFxLastOutputDate(o, el.stageKey, entries), orderQty: typeof o.quantity === "number" ? o.quantity : null, orderStatus: o.status || ""
    });
  });
  return rows;
}

/* ---------- Mã phiếu: XTP-20261210-001 (số thứ tự kế tiếp tính cả phiếu hủy, không dùng lại mã) ---------- */
const AMG_FX_PREFIX = "XTP";
function amgFxCode(dateKey, seq) { return `${AMG_FX_PREFIX}-${String(dateKey || "").replace(/-/g, "").slice(0, 8)}-${String(seq).padStart(3, "0")}`; }
function amgFxNextSeq(rows, dateKey) {
  const head = `${AMG_FX_PREFIX}-${String(dateKey || "").replace(/-/g, "").slice(0, 8)}-`;
  let max = 0;
  (rows || []).forEach(r => { const c = String((r && (r.code || r.id)) || ""); if (c.indexOf(head) === 0) { const n = parseInt(c.slice(head.length), 10); if (n > max) max = n; } });
  return max + 1;
}

/* ---------- Kiểm tra dữ liệu phiếu (dùng ở giao diện và lặp lại trong giao dịch) ---------- */
function amgFxValidate(rec, remainingKg) {
  const e = {};
  const kg = typeof amgTxKg === "function" ? amgTxKg(rec.kg) : Number(rec.kg);
  if (!rec.orderId) e.orderId = "Chọn đơn hàng cần xuất thành phẩm";
  if (!rec.date) e.date = "Chọn ngày xuất";
  if (!String(rec.giver || "").trim()) e.giver = "Nhập người giao";
  if (!String(rec.receiver || "").trim()) e.receiver = "Nhập người nhận kho";
  if (!Number.isFinite(kg) || kg <= 0) e.kg = "Số lượng xuất phải là số lớn hơn 0";
  else if (kg > 1000000) e.kg = "Số lượng quá lớn, kiểm tra lại";
  else if (typeof remainingKg === "number" && kg > remainingKg + AMG_FX_EPS) e.kg = `Vượt số còn chờ xuất (${amgFxR2(remainingKg)} kg)`;
  return e;
}

/* ---------- Tổng hợp theo kỳ cho KPI / báo cáo ---------- */
function amgFxTotals(vouchers) {
  const live = (vouchers || []).filter(amgFxLive);
  const orders = new Set(live.map(v => v.orderId).filter(Boolean));
  return { kg: amgFxR2(live.reduce((s, v) => s + (Number(v.kg) || 0), 0)), count: live.length, orders: orders.size };
}
