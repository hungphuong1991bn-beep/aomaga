/* ===================== NHIỀU MÁY / NHIỀU MÃ HÀNG (v81) =====================
   Hàm thuần túy (không ghi dữ liệu). Hai mô hình:
     1) Kéo tinh, Kéo siêu tinh: MỘT mã hàng/đơn → NHIỀU máy chạy song song. Mỗi máy = một lệnh (productionRuns) có ID riêng.
     2) Ủ nhiệt (v82): MỘT máy → NHIỀU lệnh (productionRuns) → NHIỀU đơn độc lập. Không còn "mẻ ủ" (annealBatches đã gỡ bỏ).
   Bốn loại sản lượng luôn tách bạch:
     A. Đặt hàng   = order.quantity
     B. Phân công  = tổng kế hoạch của các máy / dòng mẻ chưa hủy
     C. Thực tế    = order.stages[công đoạn].done (NGUỒN DUY NHẤT; không cộng lại từ lệnh để khỏi nhân đôi)
     D. Vượt đơn   = MAX(0, C − A)
   Sản lượng đặt hàng KHÔNG phải trần của sản lượng thực tế. */

const AMG_MULTI_STAGES = ["keo_tinh", "keo_sieu_tinh"]; // công đoạn chạy một mã trên nhiều máy

const amgMmR2 = n => Math.round((Number(n) || 0) * 100) / 100;
const amgMmClean = v => (typeof v === "string" ? v.trim() : v == null ? "" : String(v).trim());

/* ---------- Công thức sản lượng ---------- */
function amgOverOrderQty(ordered, actual) {
  const o = Number(ordered), a = Number(actual) || 0;
  if (!Number.isFinite(o) || o <= 0) return 0;
  return Math.max(0, amgMmR2(a - o));
}
function amgRunRemainPlan(run) { return Math.max(0, amgMmR2((Number(run && run.plannedQuantity) || 0) - (Number(run && run.producedQuantity) || 0))); }
function amgRunOverPlan(run) { return Math.max(0, amgMmR2((Number(run && run.producedQuantity) || 0) - (Number(run && run.plannedQuantity) || 0))); }

// Chia đều total cho n phần (2 chữ số thập phân); phần dư dồn vào các máy đầu để tổng luôn đúng tuyệt đối.
function amgSplitEven(total, n) {
  const t = Math.round((Number(total) || 0) * 100), k = Math.max(0, Math.floor(Number(n) || 0));
  if (k === 0 || t <= 0) return Array(k).fill(0);
  const base = Math.floor(t / k), rem = t - base * k;
  return Array.from({ length: k }, (_, i) => (base + (i < rem ? 1 : 0)) / 100);
}

// Tổng hợp MỘT công đoạn của MỘT đơn (dùng cho bảng phân máy, báo cáo, TV). Tham số thứ tư giữ lại cho tương thích mã cũ, không còn dùng.
function amgStageOutputSummary(order, runs, stageKey) {
  const ordered = typeof (order && order.quantity) === "number" ? order.quantity : null;
  const actual = amgMmR2((order && order.stages && order.stages[stageKey] && order.stages[stageKey].done) || 0);
  const rs = (runs || []).filter(r => r && r.orderId === (order && order.id) && r.stageKey === stageKey && r.productionStatus !== "cancelled" && amgRunHasRefs(r));
  const assigned = amgMmR2(rs.reduce((s, r) => s + (Number(r.plannedQuantity) || 0), 0));
  const recorded = amgMmR2(rs.reduce((s, r) => s + (Number(r.producedQuantity) || 0), 0));
  return {
    ordered, assigned, actual,
    over: ordered === null ? 0 : amgOverOrderQty(ordered, actual),
    assignedOver: ordered === null ? 0 : Math.max(0, amgMmR2(assigned - ordered)),
    remainPlan: Math.max(0, amgMmR2(assigned - actual)),
    machineCount: new Set(rs.map(r => r.machineId)).size,
    runs: rs, batchLines: [],
    unlinked: amgMmR2(actual - recorded)   // phần ghi trực tiếp vào đơn (Nhập liệu cũ), không qua lệnh máy — chỉ để đối chiếu
  };
}

/* ---------- v82: MÁY Ủ NHIỆT — MỘT MÁY · NHIỀU BẢN GHI PHÂN CÔNG · NHIỀU ĐƠN ĐỘC LẬP ----------
   Mỗi đơn trên máy là MỘT lệnh productionRuns (ID riêng, trạng thái/thời gian/sản lượng riêng). Máy không còn "mẻ" hay giới hạn mã/tải trọng.
   Các hàm dưới đây chỉ ĐỌC danh sách lệnh đã chuẩn hóa (không ghi dữ liệu). */
const AMG_ANN_RUN_GROUPS = [
  { key: "running", label: "Đang chạy", color: "green", match: r => r.productionStatus === "running" },
  { key: "paused", label: "Tạm dừng", color: "amber", match: r => r.productionStatus === "paused" },
  { key: "assigned", label: "Chờ xử lý", color: "blue", match: r => r.productionStatus === "assigned" },
  { key: "completed", label: "Đã hoàn thành", color: "violet", match: r => r.productionStatus === "completed" }
];
// Lệnh của MỘT máy theo nhóm trạng thái (đã hủy không hiển thị). completedLimit: số lệnh hoàn thành gần nhất giữ lại (mới → cũ).
function amgAnnealMachineRuns(runs, machineId, completedLimit) {
  const mine = (runs || []).filter(r => r && r.machineId === machineId && amgRunHasRefs(r) && r.stageKey === AMG_ANNEAL_STAGE && r.productionStatus !== "cancelled");
  const open = amgSortOpenRuns(mine.filter(amgIsOpenRun));
  const done = mine.filter(r => r.productionStatus === "completed").sort((a, b) => String(b.endedAt || "").localeCompare(String(a.endedAt || "")));
  const out = { running: [], paused: [], assigned: [], completed: done.slice(0, completedLimit == null ? 20 : completedLimit), completedTotal: done.length, open };
  open.forEach(r => { (out[r.productionStatus] || out.assigned).push(r); });
  return out;
}
// Tổng hợp máy: số đơn mở, tổng kế hoạch / thực tế của các lệnh mở (kg)
function amgAnnealMachineTotals(runs, machineId) {
  const g = amgAnnealMachineRuns(runs, machineId, 0);
  return {
    openCount: g.open.length, runningCount: g.running.length, pausedCount: g.paused.length, waitingCount: g.assigned.length,
    planned: amgMmR2(g.open.reduce((s, r) => s + (Number(r.plannedQuantity) || 0), 0)),
    produced: amgMmR2(g.open.reduce((s, r) => s + (Number(r.producedQuantity) || 0), 0))
  };
}
// Tiến độ một lệnh: % thực tế / kế hoạch (null khi chưa có kế hoạch)
function amgRunProgressPct(run) {
  const p = Number(run && run.plannedQuantity) || 0;
  return p > 0 ? Math.min(999, Math.round((Number(run.producedQuantity) || 0) / p * 1000) / 10) : null;
}
// Đơn nào còn có thể thêm vào máy Ủ nhiệt: routing đã xác nhận có Ủ nhiệt, công đoạn trước đã có sản lượng, chưa hoàn thành Ủ nhiệt.
// Đơn đã nằm trên máy này (lệnh mở) bị loại để không phân trùng; đơn đang chạy ở máy KHÁC vẫn được liệt kê (có thể chia sản lượng sang nhiều máy).
function amgAnnealEligibleOrders(orders, runs, machineId) {
  const onMachine = new Set((runs || []).filter(r => r && r.machineId === machineId && r.stageKey === AMG_ANNEAL_STAGE && amgIsOpenRun(r)).map(r => r.orderId));
  const base = amgOrdersForStage(orders, runs, AMG_ANNEAL_STAGE);
  return { eligible: base.eligible.filter(o => !onMachine.has(o.id)), waiting: base.waiting.filter(w => !onMachine.has(w.order.id)), onMachine };
}

// Quy tắc cũ được GIỮ NGUYÊN: sản lượng công đoạn sau không vượt công đoạn trước quá 1% (chỉ đơn có quy trình đã xác nhận).
// Đây là ràng buộc giữa HAI CÔNG ĐOẠN, không phải ràng buộc theo số lượng đặt hàng.
function amgPrevStageViolation(order, stageKey, after) {
  if (!amgIsFlowOrder(order)) return "";
  const prev = amgPrevStage(order, stageKey);
  if (!prev) return "";
  const prevDone = amgStageDone(order, prev);
  return after > prevDone * AMG_PREV_TOL + 1e-9 ? `Sản lượng ${amgStageLabel(stageKey)} (${fmtNum(after)}) không thể vượt công đoạn trước ${amgStageLabel(prev)} (${fmtNum(prevDone)})` : "";
}
