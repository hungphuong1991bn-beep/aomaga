/* ===================== NHIỀU MÁY / NHIỀU MÃ HÀNG (v81) =====================
   Hàm thuần túy (không ghi dữ liệu). Hai mô hình:
     1) Kéo tinh, Kéo siêu tinh: MỘT mã hàng/đơn → NHIỀU máy chạy song song. Mỗi máy = một lệnh (productionRuns) có ID riêng.
     2) Ủ nhiệt: MỘT máy → NHIỀU mã hàng trong MỘT mẻ (annealBatches, mỗi mã là một dòng chi tiết gắn đúng đơn gốc).
   Bốn loại sản lượng luôn tách bạch:
     A. Đặt hàng   = order.quantity
     B. Phân công  = tổng kế hoạch của các máy / dòng mẻ chưa hủy
     C. Thực tế    = order.stages[công đoạn].done (NGUỒN DUY NHẤT; không cộng lại từ lệnh để khỏi nhân đôi)
     D. Vượt đơn   = MAX(0, C − A)
   Sản lượng đặt hàng KHÔNG phải trần của sản lượng thực tế. */

const AMG_ANN_COL = "annealBatches";
const AMG_ANN_STAGE = "u_nhiet";
const AMG_ANN_DEFAULT_MAX_ITEMS = 4;               // mặc định tối đa 4 mã/mẻ; máy có thể cấu hình riêng (machine.maxBatchItems)
const AMG_ANN_LIVE = ["pending", "running"];       // mẻ đang giữ máy/đơn (bản nháp không giữ)
const AMG_ANN_OPEN = ["draft", "pending", "running"];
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

// Tổng hợp MỘT công đoạn của MỘT đơn (dùng cho bảng phân máy, báo cáo, TV). batches chỉ dùng cho Ủ nhiệt.
function amgStageOutputSummary(order, runs, stageKey, batches) {
  const ordered = typeof (order && order.quantity) === "number" ? order.quantity : null;
  const actual = amgMmR2((order && order.stages && order.stages[stageKey] && order.stages[stageKey].done) || 0);
  const rs = (runs || []).filter(r => r && r.orderId === (order && order.id) && r.stageKey === stageKey && r.productionStatus !== "cancelled" && amgRunHasRefs(r));
  let assigned = rs.reduce((s, r) => s + (Number(r.plannedQuantity) || 0), 0);
  let viaRuns = rs.reduce((s, r) => s + (Number(r.producedQuantity) || 0), 0);
  let viaBatches = 0, batchLines = [];
  if (stageKey === AMG_ANN_STAGE) {
    (batches || []).forEach(b => {
      if (!b || b.status === "cancelled") return;
      (b.items || []).forEach(it => {
        if (it.orderId !== (order && order.id)) return;
        batchLines.push({ batchId: b.id, code: b.code, machineId: b.machineId, status: b.status, item: it });
        if (b.status !== "draft") assigned += Number(it.plannedQty) || 0;
        if (b.status === "completed") viaBatches += Number(it.actualQty) || 0;
      });
    });
  }
  assigned = amgMmR2(assigned);
  const recorded = amgMmR2(viaRuns + viaBatches);
  return {
    ordered, assigned, actual,
    over: ordered === null ? 0 : amgOverOrderQty(ordered, actual),
    assignedOver: ordered === null ? 0 : Math.max(0, amgMmR2(assigned - ordered)),
    remainPlan: Math.max(0, amgMmR2(assigned - actual)),
    machineCount: new Set(rs.map(r => r.machineId)).size,
    runs: rs, batchLines,
    unlinked: amgMmR2(actual - recorded)   // phần ghi trực tiếp vào đơn (Nhập liệu cũ), không qua lệnh máy/mẻ — chỉ để đối chiếu
  };
}

/* ---------- Máy Ủ nhiệt: cấu hình + trạng thái ---------- */
function amgAnnMaxItems(machine) {
  const n = Math.floor(Number(machine && machine.maxBatchItems));
  return Number.isFinite(n) && n >= 1 ? n : AMG_ANN_DEFAULT_MAX_ITEMS;
}
// Chỉ trả số khi máy CÓ cấu hình tải trọng; không tự bịa tải trọng.
function amgAnnMaxLoad(machine) {
  const n = Number(machine && machine.maxLoadKg);
  return Number.isFinite(n) && n > 0 ? n : null;
}
const AMG_ANN_STATUS = {
  draft: ["Bản nháp", "textFaint"], pending: ["Chờ xác nhận", "amber"], running: ["Đang thực hiện", "green"],
  completed: ["Hoàn thành", "violet"], cancelled: ["Đã hủy", "red"]
};
function amgAnnStatusMeta(key) {
  const m = AMG_ANN_STATUS[key] || [key || "—", "textFaint"];
  return { label: m[0], color: (typeof COLORS !== "undefined" && COLORS[m[1]]) || "#888" };
}
const AMG_ANN_MACHINE_STATE = {
  idle: ["Đang trống", "textFaint"], planned: ["Đã lập mẻ", "blue"], annealing: ["Đang ủ", "green"], waiting: ["Chờ xử lý", "orange"],
  done: ["Hoàn thành", "violet"], maintenance: ["Đang bảo trì", "violet"], stopped: ["Đang dừng", "red"]
};
function amgAnnMachineStateMeta(key) {
  const m = AMG_ANN_MACHINE_STATE[key] || AMG_ANN_MACHINE_STATE.idle;
  return { label: m[0], color: (typeof COLORS !== "undefined" && COLORS[m[1]]) || "#888" };
}
const amgAnnNorm = b => (b && typeof b === "object" ? Object.assign({ items: [], pauses: [], history: [] }, b, { items: Array.isArray(b.items) ? b.items : [], pauses: Array.isArray(b.pauses) ? b.pauses : [], history: Array.isArray(b.history) ? b.history : [] }) : b);
function amgAnnBatchesOf(batches, machineId) { return (batches || []).filter(b => b && b.machineId === machineId).map(amgAnnNorm); }
function amgAnnOpenBatchOf(batches, machineId) {
  const rank = { running: 0, pending: 1, draft: 2 };
  return amgAnnBatchesOf(batches, machineId).filter(b => AMG_ANN_OPEN.indexOf(b.status) > -1)
    .sort((a, b) => (rank[a.status] - rank[b.status]) || String(b.createdAt || "").localeCompare(String(a.createdAt || "")))[0] || null;
}
function amgAnnLiveBatchOf(batches, machineId) { return amgAnnBatchesOf(batches, machineId).find(b => b.status === "running") || null; }
// Trạng thái MÁY (khác trạng thái MẺ). nowMs dùng để nhận ra mẻ quá giờ dự kiến → "Chờ xử lý".
function amgAnnMachineState(machine, batches, nowMs) {
  if (machine && machine.status === "maintenance") return "maintenance";
  if (machine && machine.status === "broken") return "stopped";
  const open = amgAnnOpenBatchOf(batches, machine && machine.id);
  if (open) {
    if (open.status === "running") {
      const paused = (open.pauses || []).some(p => !p.cancelled && !p.resumedAt);
      if (paused) return "stopped";
      const end = Date.parse(open.plannedEnd || "");
      if (Number.isFinite(end) && (nowMs || Date.now()) > end) return "waiting";
      return "annealing";
    }
    return "planned";
  }
  const last = amgAnnBatchesOf(batches, machine && machine.id).filter(b => b.status === "completed").sort((a, b) => String(b.endedAt || "").localeCompare(String(a.endedAt || "")))[0];
  if (last && String(last.endedAt || "").slice(0, 10) === amgTodayKey()) return "done";
  return "idle";
}

/* ---------- Tổng mẻ + kiểm tra năng lực ---------- */
function amgAnnTotals(batch) {
  const items = (batch && batch.items) || [];
  const planned = amgMmR2(items.reduce((s, it) => s + (Number(it.plannedQty) || 0), 0));
  const hasActual = items.some(it => it.actualQty !== null && it.actualQty !== undefined && it.actualQty !== "");
  const actual = amgMmR2(items.reduce((s, it) => s + (Number(it.actualQty) || 0), 0));
  return { count: items.length, planned, actual: hasActual ? actual : null };
}
// { overItems, overLoad, maxItems, maxLoad, planned, hardErrors:[], warnings:[] }
function amgAnnCapacityCheck(machine, items) {
  const maxItems = amgAnnMaxItems(machine), maxLoad = amgAnnMaxLoad(machine);
  const planned = amgMmR2((items || []).reduce((s, it) => s + (Number(it.plannedQty) || 0), 0));
  const r = { maxItems, maxLoad, planned, count: (items || []).length, overItems: (items || []).length > maxItems, overLoad: maxLoad !== null && planned > maxLoad + 1e-9, hardErrors: [], warnings: [] };
  if (r.overItems) r.hardErrors.push(`Máy ${machine ? machine.id : ""} chỉ nhận tối đa ${maxItems} mã hàng/mẻ (đang có ${r.count}).`);
  if (r.overLoad) r.hardErrors.push(`Tổng mẻ ${fmtNum(planned)} kg vượt tải trọng tối đa ${fmtNum(maxLoad)} kg của máy ${machine ? machine.id : ""} (vượt ${fmtNum(amgMmR2(planned - maxLoad))} kg).`);
  else if (maxLoad !== null && planned > maxLoad * 0.9) r.warnings.push(`Tổng mẻ ${fmtNum(planned)} kg đã dùng ${Math.round(planned / maxLoad * 100)}% tải trọng (${fmtNum(maxLoad)} kg).`);
  if (maxLoad === null) r.warnings.push("Máy chưa cấu hình tải trọng tối đa — hệ thống không kiểm tra giới hạn kỹ thuật theo kg.");
  return r;
}

/* ---------- Đơn đủ điều kiện vào mẻ Ủ nhiệt: theo routing & quy trình hiện có (amgStageAssignable) + đơn vị kg ---------- */
function amgAnnOrderEligibility(order) {
  if (!order) return { ok: false, reason: "Không tìm thấy đơn hàng" };
  const ck = amgStageAssignable(order, AMG_ANN_STAGE);
  if (!ck.ok) return ck;
  if (amgOrderUnit(order) !== "kg") return { ok: false, code: "unit", reason: "Đơn tính bằng mét — mẻ ủ tính tổng theo kg, không cộng lẫn kg và mét" };
  return { ok: true, code: "ok" };
}
// Đơn đang nằm trong mẻ KHÁC còn sống (chờ xác nhận/đang thực hiện) của công đoạn này?
function amgAnnOrderInOtherBatch(batches, orderId, exceptBatchId) {
  return (batches || []).find(b => b && b.id !== exceptBatchId && AMG_ANN_LIVE.indexOf(b.status) > -1 && (b.items || []).some(it => it.orderId === orderId)) || null;
}
function amgAnnEligibleOrders(orders, batches, batch) {
  const have = new Set(((batch && batch.items) || []).map(it => it.orderId));
  const ok = [], blocked = [];
  (orders || []).forEach(o => {
    if (!amgIsActiveOrder(o) || !amgIsFlowOrder(o) || amgOrderRoute(o).indexOf(AMG_ANN_STAGE) < 0) return;
    if (have.has(o.id)) return;
    const ck = amgAnnOrderEligibility(o);
    if (!ck.ok) { if (ck.code === "prev") blocked.push({ order: o, reason: ck.reason }); return; }
    const other = amgAnnOrderInOtherBatch(batches, o.id, batch && batch.id);
    if (other) { blocked.push({ order: o, reason: `đang nằm trong mẻ ${other.code || other.id} (máy ${other.machineId})` }); return; }
    ok.push(o);
  });
  const cmp = (a, b) => String(a.deliveryDate || "9999").localeCompare(String(b.deliveryDate || "9999")) || String(a.spec || "").localeCompare(String(b.spec || ""), "vi", { numeric: true });
  ok.sort(cmp);
  return { eligible: ok, blocked };
}
// Dòng của mẻ vượt đơn hàng? (cộng với phần đã làm trước đó ở công đoạn)
function amgAnnItemOverInfo(order, item, actualQty) {
  const done = amgMmR2((order && order.stages && order.stages[AMG_ANN_STAGE] && order.stages[AMG_ANN_STAGE].done) || 0);
  const after = amgMmR2(done + (Number(actualQty) || 0));
  const qty = typeof (order && order.quantity) === "number" ? order.quantity : null;
  return { doneBefore: done, after, ordered: qty, over: qty === null ? 0 : amgOverOrderQty(qty, after) };
}

// Mẻ → "lệnh giả" để Theo dõi thời gian dừng máy đọc được lần dừng của mẻ (chỉ ĐỌC, không ghi vào productionRuns)
function amgAnnBatchAsRun(b) {
  b = amgAnnNorm(b);
  if (!b || !b.id) return null;
  const first = (b.items || [])[0];
  const tot = amgAnnTotals(b);
  const st = b.status === "running" ? ((b.pauses || []).some(p => !p.cancelled && !p.resumedAt) ? "paused" : "running") : b.status === "completed" ? "completed" : b.status === "cancelled" ? "cancelled" : "assigned";
  return {
    id: b.id, orderId: (first && first.orderId) || b.id, machineId: b.machineId, stageKey: AMG_ANN_STAGE, productionStatus: st,
    plannedQuantity: tot.planned, producedQuantity: tot.actual || 0, unit: "kg", operator: b.operator || "", shift: b.shift || "",
    startedAt: b.startedAt || null, endedAt: b.endedAt || null, pauses: b.pauses || [], assignedAt: b.createdAt || null, _batch: true
  };
}
function amgAnnBatchesAsRuns(batches) { return (batches || []).filter(b => b && b.status !== "draft" && b.startedAt).map(amgAnnBatchAsRun).filter(Boolean); }

// Quy tắc cũ được GIỮ NGUYÊN: sản lượng công đoạn sau không vượt công đoạn trước quá 1% (chỉ đơn có quy trình đã xác nhận).
// Đây là ràng buộc giữa HAI CÔNG ĐOẠN, không phải ràng buộc theo số lượng đặt hàng.
function amgPrevStageViolation(order, stageKey, after) {
  if (!amgIsFlowOrder(order)) return "";
  const prev = amgPrevStage(order, stageKey);
  if (!prev) return "";
  const prevDone = amgStageDone(order, prev);
  return after > prevDone * AMG_PREV_TOL + 1e-9 ? `Sản lượng ${amgStageLabel(stageKey)} (${fmtNum(after)}) không thể vượt công đoạn trước ${amgStageLabel(prev)} (${fmtNum(prevDone)})` : "";
}
