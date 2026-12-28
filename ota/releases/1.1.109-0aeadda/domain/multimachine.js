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

/* ---------- v86: TỰ CHIA SẢN LƯỢNG THEO TỔNG (Kéo tinh, Kéo siêu tinh) ----------
   Người dùng chỉ nhập TỔNG sản lượng của mã hàng một lần. Hệ thống tự chia đều cho mọi máy được chọn, chính xác đến 0,01 kg:
   tính bằng SỐ NGUYÊN "xu" (1 xu = 0,01 kg) nên không có sai số số thực; phần dư (mỗi máy 1 xu) dồn vào các máy ĐẦU theo thứ tự mã máy tự nhiên
   (K2 < K10) — kết quả không phụ thuộc thứ tự bấm chọn. Tổng các máy luôn bằng đúng tổng đã nhập.
   Ví dụ: 3.850 kg / 6 máy → 4 máy đầu 641,67 + 2 máy cuối 641,66 = 3.850,00.
   Tất cả là hàm thuần túy (không ghi dữ liệu) — giao diện dùng để xem trước, lớp dữ liệu (data/flowdata.js) dùng lại để ghi, nên hai bên luôn cùng một kết quả. */
const AMG_SPLIT_MODE_EVEN = "even";
const amgFmtQty2 = n => (n === null || n === undefined || !Number.isFinite(Number(n)) ? "—" : Number(n).toLocaleString("vi-VN", { minimumFractionDigits: 0, maximumFractionDigits: 2 }));
// Đọc ô nhập tổng theo thói quen Việt Nam: "3.850" = 3850 (dấu chấm ngăn nghìn), "3.850,5" = 3850,5, "3850,25" và "3850.25" = thập phân. Sai định dạng → NaN.
function amgParseTotalInput(raw) {
  if (typeof raw === "number") return Number.isFinite(raw) ? raw : NaN;
  if (raw === null || raw === undefined) return NaN;
  const s = String(raw).trim().replace(/\s/g, "");
  if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(s)) return Number(s.replace(/\./g, "").replace(",", "."));
  return amgParseQty(s);
}
// Tổng hợp lệ: số > 0, tối đa 2 chữ số thập phân.
function amgSplitTotalCheck(totalRaw) {
  const t = amgParseTotalInput(totalRaw);
  if (!Number.isFinite(t) || t <= 0) return { ok: false, error: "Nhập tổng sản lượng lớn hơn 0 (tối đa 2 chữ số thập phân)" };
  const c = t * 100;
  if (Math.abs(c - Math.round(c)) > 1e-6) return { ok: false, error: "Tổng sản lượng chỉ được có tối đa 2 chữ số thập phân (0,01 kg)" };
  if (typeof AMG_QTY_MAX !== "undefined" && t > AMG_QTY_MAX) return { ok: false, error: "Tổng sản lượng quá lớn, vui lòng kiểm tra lại" };
  return { ok: true, total: Math.round(c) / 100, cents: Math.round(c) };
}
// Chia số nguyên xu: n phần, phần dư dồn vào các phần đầu.
function amgSplitCents(cents, n) {
  const k = Math.max(0, Math.floor(Number(n) || 0));
  if (k === 0) return [];
  const base = Math.floor(cents / k), rem = cents - base * k;
  return Array.from({ length: k }, (_, i) => base + (i < rem ? 1 : 0));
}
const amgCents = v => Math.round((Number(v) || 0) * 100);
// Chia tổng cho danh sách mã máy. Trả { ok, error, rows:[{machineId, qty, cents}], cents }.
function amgSplitPlan(totalRaw, machineIds) {
  const chk = amgSplitTotalCheck(totalRaw);
  const ids = Array.from(new Set((machineIds || []).map(amgMmClean).filter(Boolean))).sort(amgNaturalCmp);
  if (!ids.length) return { ok: false, error: "Chọn ít nhất một máy", rows: [], cents: chk.ok ? chk.cents : 0 };
  if (!chk.ok) return { ok: false, error: chk.error, rows: ids.map(machineId => ({ machineId, qty: 0, cents: 0 })), cents: 0 };
  if (chk.cents < ids.length) return { ok: false, error: `Tổng ${amgFmtQty2(chk.total)} kg quá nhỏ để chia cho ${ids.length} máy (mỗi máy tối thiểu 0,01)`, rows: ids.map(machineId => ({ machineId, qty: 0, cents: 0 })), cents: chk.cents };
  const parts = amgSplitCents(chk.cents, ids.length);
  return { ok: true, error: "", cents: chk.cents, total: chk.total, rows: ids.map((machineId, i) => ({ machineId, qty: parts[i] / 100, cents: parts[i] })) };
}
// Mô tả phần dư cho người đọc: "4 máy đầu 641,67 · 2 máy cuối 641,66" (hoặc "mỗi máy 1.000" khi chia hết).
function amgSplitDescribe(rows) {
  if (!rows || !rows.length) return "";
  const hi = rows[0].cents, nHi = rows.filter(r => r.cents === hi).length;
  if (nHi === rows.length) return `Mỗi máy ${amgFmtQty2(hi / 100)}`;
  return `${nHi} máy đầu ${amgFmtQty2(hi / 100)} · ${rows.length - nHi} máy cuối ${amgFmtQty2(rows[rows.length - 1].cents / 100)}`;
}

/* ---------- v86: NHÓM MÁY CỦA MỘT CÔNG ĐOẠN (tính lại khi thêm/bỏ máy hoặc đổi tổng) ----------
   Nhóm = mọi lệnh KHÔNG hủy của (đơn, công đoạn). Lệnh đã hoàn thành giữ nguyên kế hoạch (cố định); các lệnh còn mở chia đều phần còn lại.
   Tổng phân công của nhóm (cố định + các lệnh mở) luôn bằng đúng tổng nhập. */
const amgGroupRuns = (runs, orderId, stageKey) => (runs || []).filter(r => r && r.orderId === orderId && r.stageKey === stageKey && r.productionStatus !== "cancelled" && amgRunHasRefs(r));
/* v92: SẢN LƯỢNG ĐÃ CHỐT của một lệnh.
   - Lệnh còn mở: kế hoạch (plannedQuantity).
   - Lệnh đã kết thúc: nếu chạy ĐỦ hoặc VƯỢT kế hoạch → giữ kế hoạch (như trước đây); nếu KẾT THÚC SỚM (đã chạy ít hơn kế hoạch) → chỉ chốt phần ĐÃ CHẠY.
     Phần kế hoạch chưa chạy của lượt đó được giải phóng để phân cho máy khác / chạy tiếp, KHÔNG bị tính là đã phân công.
   plannedQuantity gốc của lệnh KHÔNG bị sửa (giữ nguyên lịch sử). */
function amgRunCommittedQty(run) {
  const planned = Number(run && run.plannedQuantity) || 0;
  if (!run || run.productionStatus !== "completed") return planned;
  const produced = Number(run.producedQuantity) || 0;
  return produced < planned ? amgMmR2(produced) : planned;
}
const amgGroupTotal = groupRuns => amgMmR2((groupRuns || []).reduce((s, r) => s + amgRunCommittedQty(r), 0));
// Chữ ký nhóm: chỉ gồm các yếu tố ảnh hưởng tới việc chia (mã lệnh, kế hoạch, còn mở hay đã xong) — ghi sản lượng/tạm dừng KHÔNG làm đổi chữ ký.
function amgGroupSignature(groupRuns) {
  return (groupRuns || []).filter(r => r && r.productionStatus !== "cancelled").map(r => `${r.id}:${amgCents(r.plannedQuantity)}:${r.productionStatus === "completed" ? "x" + amgCents(amgRunCommittedQty(r)) : "o"}`)   /* v92: lượt đã kết thúc kèm sản lượng đã chốt → thiết bị đọc dữ liệu cũ bị báo xung đột, không chốt sai phần cố định */.sort().join("|");
}
/* p: { groupRuns (không hủy; mở + hoàn thành), total, removeRunIds, addMachineIds }
   Trả { ok, error, rows:[{machineId, runId|null (máy mới), before|null, qty, cents, isNew}], fixedCents, totalCents, groupTotal } */
function amgGroupRebalancePlan(p) {
  const chk = amgSplitTotalCheck(p.total);
  if (!chk.ok) return { ok: false, error: chk.error, rows: [], fixedCents: 0, totalCents: 0 };
  const rm = new Set(p.removeRunIds || []);
  const all = (p.groupRuns || []).filter(r => r && r.productionStatus !== "cancelled");
  const fixed = all.filter(r => r.productionStatus === "completed");
  const live = all.filter(r => r.productionStatus !== "completed" && !rm.has(r.id));
  const liveMachines = new Set(live.map(r => r.machineId));
  const adds = Array.from(new Set((p.addMachineIds || []).map(amgMmClean).filter(Boolean))).filter(m => !liveMachines.has(m));
  const members = live.map(r => ({ machineId: r.machineId, runId: r.id, before: Number(r.plannedQuantity) || 0, isNew: false }))
    .concat(adds.map(m => ({ machineId: m, runId: null, before: null, isNew: true })))
    .sort((a, b) => amgNaturalCmp(a.machineId, b.machineId));
  const fixedCents = fixed.reduce((s, r) => s + amgCents(amgRunCommittedQty(r)), 0);   // v92: lệnh kết thúc sớm chỉ chốt phần đã chạy
  if (!members.length) return { ok: false, error: "Chọn ít nhất một máy", rows: [], fixedCents, totalCents: chk.cents };
  const remain = chk.cents - fixedCents;
  if (remain < members.length) return { ok: false, error: fixedCents ? `Tổng ${amgFmtQty2(chk.total)} kg không đủ: ${amgFmtQty2(fixedCents / 100)} kg đã thuộc các máy đã hoàn thành, phần còn lại không chia nổi cho ${members.length} máy` : `Tổng ${amgFmtQty2(chk.total)} kg quá nhỏ để chia cho ${members.length} máy (mỗi máy tối thiểu 0,01)`, rows: [], fixedCents, totalCents: chk.cents };
  const parts = amgSplitCents(remain, members.length);
  return { ok: true, error: "", fixedCents, totalCents: chk.cents, groupTotal: chk.total, rows: members.map((m, i) => Object.assign({}, m, { qty: parts[i] / 100, cents: parts[i] })) };
}

// Tổng hợp MỘT công đoạn của MỘT đơn (dùng cho bảng phân máy, báo cáo, TV). Tham số thứ tư giữ lại cho tương thích mã cũ, không còn dùng.
function amgStageOutputSummary(order, runs, stageKey) {
  const ordered = typeof (order && order.quantity) === "number" ? order.quantity : null;
  const actual = amgMmR2((order && order.stages && order.stages[stageKey] && order.stages[stageKey].done) || 0);
  const rs = (runs || []).filter(r => r && r.orderId === (order && order.id) && r.stageKey === stageKey && r.productionStatus !== "cancelled" && amgRunHasRefs(r));
  const assigned = amgMmR2(rs.reduce((s, r) => s + amgRunCommittedQty(r), 0));   // v92: lượt đã kết thúc sớm chỉ tính phần đã chạy → "còn lại theo kế hoạch" không bị lệch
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
