/* ===================== SẢN XUẤT GỐI ĐẦU NHIỀU CÔNG ĐOẠN (v75) — NGHIỆP VỤ THUẦN =====================
   Một đơn hàng chạy cuốn chiếu: công đoạn sau nhận từng phần bán thành phẩm từ công đoạn trước và chạy ngay,
   không chờ công đoạn trước xong toàn bộ số lượng.

   DỮ LIỆU: mỗi đơn có MỘT sổ bàn giao  stageHandovers/{orderId} = { orderId, version, mode?, base?, slips:[phiếu] }.
   Mọi thao tác trên phiếu ghi bằng MỘT lần ghi có điều kiện (casDoc/ETag) lên đúng tài liệu này → hai thiết bị cùng thao tác
   không thể cùng "lấy" một lượng khả dụng hai lần.

   NGUYÊN TẮC TOÀN VẸN (đồng nhất với v74)
   - Phiếu KHÔNG BAO GIỜ cộng vào order.stages[k].done: sản lượng chạy tại máy chỉ đến từ productionEntries.
     Mọi số "đã chuyển / đã nhận / còn lại" là SỐ SUY RA từ phiếu → sửa, xác nhận lại, đồng bộ lại không thể cộng trùng.
   - Năm số liệu luôn tách bạch:  (1) đã chạy tại máy  (2) đạt & còn khả dụng để chuyển  (3) đã lập phiếu
                                   (4) đã được công đoạn sau xác nhận nhận  (5) hoàn thành toàn bộ đơn (finishedDone).
   - Quy ước: order.stages[k].done = sản lượng ĐẠT đã ghi tại công đoạn k (NG tại máy ghi riêng ở lượt sản lượng, không nằm trong done).
     Khi bàn giao có thể phát hiện thêm NG (kgNg): lượng NG này TRỪ khỏi khả dụng nhưng không chuyển tiếp.
       khả dụng(k) = done(k) − [ tổng (kgOk + kgNg) của phiếu còn hiệu lực từ k ] − nền(k+1)
   - Phiếu còn hiệu lực (giữ chỗ) = chờ bàn giao, chờ xác nhận nhận, đã xác nhận. Từ chối / hủy → trả lại khả dụng.
   - Đơn "kiểm soát bàn giao" (mode): sản lượng công đoạn sau ≤ nền + tổng kgOk ĐÃ XÁC NHẬN nhận.
     Đơn cũ (chưa bật) giữ nguyên quy tắc cũ (so với sản lượng công đoạn trước) — không đổi dữ liệu cũ.
     Khi bật cho đơn đang chạy dở, "nền" ghi nhận phần đã có trước đó của từng công đoạn (coi như đã nhận) để không chặn oan. */

const AMG_HO_COL = "stageHandovers";
const AMG_HO_STATUS = {
  cho_ban_giao: { label: "Chờ bàn giao", color: "amber" },
  cho_xn: { label: "Chờ xác nhận nhận", color: "blue" },
  da_xn: { label: "Đã xác nhận", color: "green" },
  tu_choi: { label: "Từ chối nhận", color: "red" },
  huy: { label: "Đã hủy", color: "faint" }
};
const AMG_HO_LIVE = ["cho_ban_giao", "cho_xn", "da_xn"]; // còn hiệu lực = đang giữ chỗ sản lượng
const AMG_HO_EPS = 0.005;
const amgHoR2 = n => Math.round((Number(n) || 0) * 100) / 100;
const amgHoNum = v => { const n = typeof v === "number" ? v : parseFloat(String(v === undefined || v === null ? "" : v).replace(",", ".")); return Number.isFinite(n) ? n : NaN; };
function amgHoStatusMeta(key) { return AMG_HO_STATUS[key] || { label: key || "—", color: "faint" }; }
function amgHoIsLive(sl) { return !!sl && AMG_HO_LIVE.indexOf(sl.status) > -1; }
function amgHoSlips(ledger) { return (ledger && Array.isArray(ledger.slips)) ? ledger.slips : []; }
// Đơn có đang kiểm soát bàn giao bắt buộc không? Sổ có cờ tường minh (bật/tắt) thì theo sổ; không thì theo cờ trên đơn (đơn mới xác nhận quy trình).
function amgHoMode(order, ledger) {
  if (ledger && typeof ledger.mode === "boolean") return ledger.mode;
  return !!(order && order.handoverMode === true);
}
function amgHoBase(ledger, stageKey) { return amgHoR2(Number(ledger && ledger.base && ledger.base[stageKey]) || 0); }
function amgHoSum(slips, pred, field) { return amgHoR2(slips.filter(pred).reduce((s, x) => s + (Number(x[field]) || 0), 0)); }

/* Tổng hợp theo công đoạn. Trả mảng theo đúng thứ tự quy trình của đơn.
   runs: danh sách lệnh (để lấy máy, thời gian, trạng thái, NG tại máy). */
function amgPipelineStages(order, ledger, runs) {
  if (!order) return [];
  const route = amgOrderRoute(order);
  const slips = amgHoSlips(ledger);
  const mode = amgHoMode(order, ledger);
  const total = amgStageQty(order);
  const orderRuns = (runs || []).filter(r => r.orderId === order.id);
  const out = route.map((key, idx) => {
    const prevKey = idx > 0 ? route[idx - 1] : null;
    const nextKey = idx < route.length - 1 ? route[idx + 1] : null;
    const info = amgStageInfo(order, orderRuns, key);
    const produced = amgHoR2(info.done);
    const outs = slips.filter(s => s.fromStage === key);
    const ins = slips.filter(s => s.toStage === key);
    const base = prevKey ? amgHoBase(ledger, key) : 0;               // đã coi là nhận từ trước khi bật kiểm soát
    const baseOut = nextKey ? amgHoBase(ledger, nextKey) : 0;        // phần đã coi là chuyển đi từ trước khi bật
    const outPending = amgHoSum(outs, s => s.status === "cho_ban_giao", "kgOk");
    const outWaiting = amgHoSum(outs, s => s.status === "cho_xn", "kgOk");
    const outConfirmed = amgHoSum(outs, s => s.status === "da_xn", "kgOk");
    const ngSlip = amgHoSum(outs, amgHoIsLive, "kgNg");
    const reserved = amgHoR2(outPending + outWaiting + outConfirmed + ngSlip);
    const inConfirmed = amgHoSum(ins, s => s.status === "da_xn", "kgOk");
    const inWaiting = amgHoSum(ins, s => s.status === "cho_xn", "kgOk");
    const inPending = amgHoSum(ins, s => s.status === "cho_ban_giao", "kgOk");
    const received = prevKey ? amgHoR2(base + inConfirmed) : null;
    const available = amgHoR2(produced - baseOut - reserved);       // đạt còn khả dụng để lập phiếu (có thể âm = lệch, xem over)
    // Nguyên liệu đầu vào của công đoạn: công đoạn đầu = số lượng đặt; công đoạn sau = đã nhận (đơn kiểm soát) hoặc đã chạy của công đoạn trước (đơn cũ)
    let inputBase = null;
    if (!prevKey) inputBase = total;
    else if (mode) inputBase = received;
    else inputBase = amgStageDone(order, prevKey);
    const remainToRun = inputBase === null ? null : amgHoR2(Math.max(0, inputBase - produced));
    const rs = info.runs || [];
    const starts = rs.map(r => r.startedAt).filter(Boolean).sort();
    const ends = rs.map(r => r.endedAt).filter(Boolean).sort();
    const machines = [...new Set(rs.map(r => r.machineId).filter(Boolean))];
    const ngMachine = amgHoR2(rs.reduce((s, r) => s + (Number(r.ngQuantity) || 0), 0));
    const over = amgHoR2(baseOut + reserved) > produced + AMG_HO_EPS;
    const warnings = [];
    const running = info.state === "running" || info.state === "paused" || info.state === "assigned";
    if (prevKey && running && remainToRun !== null && remainToRun <= AMG_HO_EPS && !info.complete) {
      warnings.push({ code: "no_input", level: "warn", text: mode ? "Thiếu nguyên liệu đầu vào: đã dùng hết lượng nhận từ " + amgStageLabel(prevKey) + (inWaiting + inPending > 0 ? " — đang có phiếu chờ nhận" : " — cần lập phiếu bàn giao") : "Thiếu nguyên liệu đầu vào: đã chạy hết lượng của " + amgStageLabel(prevKey) });
    }
    if (over) warnings.push({ code: "over", level: "err", text: `Bàn giao vượt sản lượng: đã giữ ${amgHoR2(baseOut + reserved)} > đã chạy ${produced}` });
    if (inWaiting > AMG_HO_EPS) warnings.push({ code: "wait_receive", level: "info", text: `${inWaiting} chờ ${amgStageLabel(key)} xác nhận nhận` });
    return {
      key, idx, label: amgStageLabel(key), prev: prevKey, next: nextKey, isFirst: !prevKey, isLast: !nextKey,
      target: total, produced, ngMachine, ngSlip,
      outPending, outWaiting, outConfirmed, reserved, available,
      received, inConfirmed, inWaiting, inPending, inputBase, remainToRun,
      state: info.state, complete: info.complete, resumable: !!info.resumable, openRuns: info.openRuns || [], runs: rs, machines,
      startedAt: starts[0] || null, endedAt: info.complete && ends.length ? ends[ends.length - 1] : null,
      over, warnings, mode
    };
  });
  return out;
}

/* ---------- Kiểm tra dữ liệu phiếu (dùng chung ở giao diện và trong lần ghi có điều kiện) ----------
   input: { orderId, fromStage, kgOk, kgNg, fromMachineId, toMachineId, note, giver, receiver }
   Trả { errors:{field:msg}, ok, ng, total } */
function amgHoValidateInput(input, order, stages) {
  const errors = {};
  if (!order) { errors.orderId = "Không tìm thấy đơn hàng"; return { errors }; }
  if (order.status === "completed") errors.orderId = "Đơn đã hoàn thành — mở lại đơn nếu cần bàn giao thêm";
  if (!amgIsFlowOrder(order)) errors.orderId = "Đơn chưa xác nhận quy trình sản xuất";
  const st = (stages || []).find(s => s.key === input.fromStage);
  if (!st) errors.fromStage = "Công đoạn giao không nằm trong quy trình của đơn";
  else if (!st.next) errors.fromStage = "Đây là công đoạn cuối — thành phẩm bàn giao qua phiếu Xuất thành phẩm (Kho/Nhập liệu), không qua phiếu gối đầu";
  const ok = amgHoNum(input.kgOk === "" || input.kgOk === undefined ? 0 : input.kgOk);
  const ng = amgHoNum(input.kgNg === "" || input.kgNg === undefined ? 0 : input.kgNg);
  const dec = n => Math.abs(n * 100 - Math.round(n * 100)) < 1e-6;
  if (!Number.isFinite(ok) || ok < 0) errors.kgOk = "Kg đạt phải là số không âm";
  else if (!dec(ok)) errors.kgOk = "Tối đa 2 chữ số thập phân";
  if (!Number.isFinite(ng) || ng < 0) errors.kgNg = "Kg NG phải là số không âm";
  else if (!dec(ng)) errors.kgNg = "Tối đa 2 chữ số thập phân";
  const total = amgHoR2((Number.isFinite(ok) ? ok : 0) + (Number.isFinite(ng) ? ng : 0));
  if (!errors.kgOk && !errors.kgNg) {
    if (total <= 0) errors.kgOk = "Phải bàn giao lớn hơn 0 kg";
    else if (total > 1e7) errors.kgOk = "Số lượng quá lớn, vui lòng kiểm tra lại";
  }
  return { errors, ok: Number.isFinite(ok) ? amgHoR2(ok) : 0, ng: Number.isFinite(ng) ? amgHoR2(ng) : 0, total, stage: st || null };
}
// Phần khả dụng để lập/sửa phiếu. excludeId: bỏ phiếu đang sửa khỏi phần giữ chỗ.
function amgHoAvailableFor(order, ledger, runs, fromStage, excludeId) {
  const slips = amgHoSlips(ledger).filter(s => s.id !== excludeId);
  const lg = Object.assign({}, ledger || {}, { slips });
  const st = amgPipelineStages(order, lg, runs).find(s => s.key === fromStage);
  return st ? st.available : 0;
}

/* ---------- Giới hạn sản lượng công đoạn sau theo lượng đã nhận (chỉ đơn kiểm soát bàn giao) ----------
   Trả null nếu hợp lệ, hoặc chuỗi lỗi. afterQty = sản lượng công đoạn sau khi ghi thêm. */
function amgHoCheckOutput(order, ledger, stageKey, afterQty) {
  if (!amgHoMode(order, ledger)) return null;
  const route = amgOrderRoute(order);
  const i = route.indexOf(stageKey);
  if (i <= 0) return null;
  const prev = route[i - 1];
  const received = amgHoR2(amgHoBase(ledger, stageKey) + amgHoSum(amgHoSlips(ledger).filter(s => s.toStage === stageKey), s => s.status === "da_xn", "kgOk"));
  if (amgHoR2(afterQty) > received + AMG_HO_EPS) {
    return `Kiểm soát bàn giao: ${amgStageLabel(stageKey)} chỉ được chạy tối đa ${received} (đã xác nhận nhận từ ${amgStageLabel(prev)}); lần ghi này sẽ lên ${amgHoR2(afterQty)}. Hãy lập phiếu bàn giao và xác nhận nhận trước khi chạy tiếp.`;
  }
  return null;
}

/* ---------- Máy trạng thái của phiếu ----------
   Từ → Đến được phép. Mọi lần chuyển đều ghi history. */
const AMG_HO_TRANSITIONS = {
  cho_ban_giao: ["cho_xn", "huy"],
  cho_xn: ["da_xn", "tu_choi", "huy"],
  da_xn: ["huy"],
  tu_choi: [],
  huy: []
};
function amgHoCanMove(from, to) { return (AMG_HO_TRANSITIONS[from] || []).indexOf(to) > -1; }
function amgHoNewId() { return "GD-" + amgTodayKey().replace(/-/g, "") + "-" + Math.random().toString(36).slice(2, 6).toUpperCase() + Date.now().toString(36).slice(-2).toUpperCase(); }
function amgHoHistoryEntry(action, who, detail, extra) { return Object.assign({ at: new Date().toISOString(), by: who || "", action, detail: detail || "" }, extra || {}); }

/* ---------- Danh sách phiếu phẳng (cho bộ lọc/bảng) ---------- */
function amgHoFlatten(ledgers) {
  const rows = [];
  (ledgers || []).forEach(l => amgHoSlips(l).forEach(s => rows.push(Object.assign({}, s, { orderId: s.orderId || l.orderId }))));
  return rows.sort((a, b) => String(b.handoverAt || b.createdAt || "").localeCompare(String(a.handoverAt || a.createdAt || "")));
}

/* ===================== TRẠNG THÁI & TỔNG HỢP HIỂN THỊ (v77) =====================
   Các hàm THUẦN phục vụ giao diện "Gối đầu & bàn giao": suy ra từ kết quả amgPipelineStages, không đọc/ghi dữ liệu,
   không đổi công thức nghiệp vụ ở trên. Công đoạn trước và sau chạy ĐỒNG THỜI theo sản lượng đã bàn giao:
   một công đoạn đã chuyển một phần vẫn có thể đang chạy tiếp phần còn lại. */
const AMG_PL_STATUS = {
  chua_nhan: { label: "Chưa nhận", tone: "gray", hint: "Chưa nhận bán thành phẩm từ công đoạn trước" },
  chua_chay: { label: "Chưa chạy", tone: "gray", hint: "Chưa có sản lượng chạy tại công đoạn này" },
  cho_nhan: { label: "Chờ nhận", tone: "orange", hint: "Có phiếu bàn giao đang chờ công đoạn nhận xác nhận" },
  dang_sx: { label: "Đang sản xuất", tone: "blue", hint: "Có lệnh máy đang chạy" },
  chuyen_mot_phan: { label: "Đã chuyển một phần", tone: "lime", hint: "Đã chuyển một phần sang công đoạn sau, phần còn lại vẫn tại công đoạn này" },
  chuyen_du: { label: "Đã chuyển đủ", tone: "green", hint: "Toàn bộ sản lượng đã chạy đã được công đoạn sau xác nhận nhận" },
  hoan_thanh: { label: "Hoàn thành", tone: "green", hint: "Công đoạn cuối đã hoàn thành" },
  ket_thuc_luot: { label: "Đã kết thúc lượt chạy", tone: "orange", hint: "Đã kết thúc lượt chạy nhưng công đoạn CHƯA hoàn thành — còn sản lượng, có thể phân máy tiếp" },
  tam_dung: { label: "Tạm dừng", tone: "yellow", hint: "Lệnh máy đang tạm dừng" },
  sai_lech: { label: "Có sai lệch", tone: "red", hint: "Số liệu bàn giao vượt sản lượng đã chạy — cần kiểm tra" }
};
// Thứ tự ưu tiên: sai lệch > tạm dừng > đang chạy > đã chuyển đủ > hoàn thành > chờ nhận > chuyển một phần > chưa chạy/chưa nhận
function amgPipelineStageStatus(st) {
  if (!st) return "chua_nhan";
  const EPS = AMG_HO_EPS;
  if (st.over || (st.warnings || []).some(w => w.level === "err")) return "sai_lech";
  if (st.state === "paused") return "tam_dung";
  if (st.state === "running") return "dang_sx";
  const handled = (Number(st.outConfirmed) || 0) + (Number(st.ngSlip) || 0);
  if (st.produced > EPS && !st.isLast && handled + EPS >= st.produced && (st.complete || (st.remainToRun !== null && st.remainToRun <= EPS))) return "chuyen_du";
  if (st.isLast && st.complete) return "hoan_thanh";
  if ((st.outWaiting + st.outPending) > EPS || (st.inWaiting + st.inPending) > EPS) return "cho_nhan";
  if (st.outConfirmed > EPS) return "chuyen_mot_phan";
  if (!st.isFirst && !(st.received > EPS)) return "chua_nhan";
  if (st.resumable && !st.complete) return "ket_thuc_luot";   // v92: đã kết thúc lượt chạy, công đoạn chưa hoàn thành — KHÔNG hiện nhầm "Chưa chạy"/"Hoàn thành"
  return "chua_chay";
}
// Trạng thái chung của đơn (hiển thị ở đầu thẻ đơn)
function amgPipelineOrderStatus(stages) {
  const list = stages || [];
  const keys = list.map(amgPipelineStageStatus);
  if (keys.indexOf("sai_lech") > -1) return "sai_lech";
  if (list.some(s => s.state === "running")) return "dang_sx";
  if (list.some(s => s.state === "paused")) return "tam_dung";
  if (list.length && list.every(s => s.complete)) return "hoan_thanh";
  if (keys.indexOf("cho_nhan") > -1) return "cho_nhan";
  return list.some(s => s.produced > AMG_HO_EPS) ? "chuyen_mot_phan" : "chua_chay";
}
// Các đoạn của thanh tiến độ, tính theo % tổng khối lượng đơn (hoặc mốc lớn nhất nếu đơn không có số lượng)
function amgPipelineProgress(st) {
  const T = st.target || Math.max(st.produced, st.inputBase || 0, 1);
  const pc = n => Math.max(0, Math.min(100, (n / T) * 100));
  const atStage = Math.max(0, amgHoR2(st.produced - st.outConfirmed - st.outWaiting - st.outPending - st.ngSlip));
  return {
    target: T, atStage, pct: pc(st.produced),
    transferred: pc(st.outConfirmed), waiting: pc(st.outWaiting), pending: pc(st.outPending), atStagePct: pc(atStage)
  };
}
// Các chỉ số KPI. cards: [{ order, stages }]. Công thức giữ nguyên như bản v75.
function amgPipelineSummary(cards) {
  const list = cards || [];
  const running = list.reduce((n, c) => n + c.stages.filter(st => st.state === "running").length, 0);
  const parallelOrders = list.filter(c => c.stages.filter(st => st.state === "running").length >= 2).length;
  const waiting = list.reduce((n, c) => n + c.stages.reduce((m, st) => m + (st.inWaiting > AMG_HO_EPS ? 1 : 0), 0), 0);
  const warns = list.reduce((n, c) => n + c.stages.reduce((m, st) => m + st.warnings.filter(w => w.level !== "info").length, 0), 0);
  return { orders: list.length, running, parallelOrders, waiting, warns };
}
