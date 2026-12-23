/* ===================== LỚP GHI DỮ LIỆU: MẺ Ủ NHIỆT (v81) =====================
   Một máy Ủ nhiệt → MỘT MẺ → nhiều mã hàng (mỗi mã là một dòng chi tiết gắn đúng đơn gốc, sản lượng riêng).
   - Mẻ là MỘT tài liệu annealBatches/{id}; items[] là các dòng chi tiết. Không tạo "máy giả", không gộp mã.
   - Mọi thao tác là MỘT giao dịch (amgFlowTx): đọc lại dữ liệu mới nhất, kiểm tra rồi ghi; có expectedVersion để báo xung đột
     thay vì ghi đè; khóa chống ghi trùng (id sinh một lần khi mở hộp thoại; id dòng/lượt ghi xác định theo mẻ + dòng).
   - Sản lượng thực tế của từng mã được ghi lúc KẾT THÚC MẺ: cộng vào order.stages.u_nhiet.done (nguồn duy nhất của đơn),
     đồng thời ghi productionEntries + auditLog (type "production_entry") cùng id → Báo cáo/Tổng quan/Chi tiết đơn đọc đúng, không cộng trùng.
   - Sản lượng thực tế ĐƯỢC PHÉP vượt số lượng đặt hàng và vượt kế hoạch của dòng: chỉ cảnh báo (cần xác nhận), không chặn, không cắt, không đánh NG.
   - Giới hạn kỹ thuật (tối đa mã/mẻ, tải trọng) chỉ áp dụng khi máy có cấu hình; mặc định tối đa 4 mã/mẻ. */

const amgAnnDay = () => amgTodayKey().replace(/-/g, "");
function amgAnnHist(batch, action, before, after, reason, extra) {
  return (batch.history || []).concat([Object.assign({ at: amgNowIso(), by: amgWho(), action, before: before === undefined ? null : before, after: after === undefined ? null : after, reason: reason || "" }, extra || {})]).slice(-120);
}
function amgAnnConflict(batch, expected) {
  if (expected !== undefined && expected !== null && (batch.version || 0) !== expected) throw new Error(`Mẻ ${batch.code || batch.id} vừa được người khác thay đổi (phiên bản ${batch.version || 0}). Làm mới rồi thao tác lại để không ghi đè dữ liệu của họ.`);
}
function amgAnnSave(ctx, batch, patch) {
  const next = Object.assign({}, batch, patch, { version: (batch.version || 0) + 1, updatedAt: amgNowIso(), updatedBy: amgWho() });
  next.totals = amgAnnTotals(next);
  ctx.set(AMG_ANN_COL, next.id, next); // ghi trọn tài liệu (mảng items thay nguyên khối, không trộn dở)
  return next;
}
async function amgAnnGet(ctx, batchId) {
  const b = await ctx.get(AMG_ANN_COL, batchId);
  if (!b) throw new Error("Không tìm thấy mẻ ủ " + batchId);
  return amgAnnNorm(b);
}
function amgAnnRequireEditable(b) {
  if (b.status !== "draft" && b.status !== "pending") throw new Error(`Mẻ ${b.code || b.id} đang ở trạng thái "${amgAnnStatusMeta(b.status).label}" — chỉ thêm/xóa/sửa mã hàng khi mẻ còn là Bản nháp hoặc Chờ xác nhận`);
}
function amgAnnNum(raw, label) {
  const q = typeof raw === "number" ? raw : amgParseQty(raw);
  if (!Number.isFinite(q) || q <= 0) throw new Error(`${label} phải là số lớn hơn 0 (tối đa 2 chữ số thập phân)`);
  if (q > AMG_QTY_MAX) throw new Error(`${label} quá lớn, vui lòng kiểm tra lại`);
  return q;
}
function amgAnnItemFrom(order, plannedQty, itemId) {
  return { itemId, orderId: order.id, customer: order.customer || "", spec: order.spec || "", materialCode: order.materialCode || "", orderQty: typeof order.quantity === "number" ? order.quantity : null, unit: "kg", plannedQty, actualQty: null, ng: 0, note: "", addedAt: amgNowIso(), addedBy: amgWho() };
}

/* ---------- Cấu hình máy: tối đa mã/mẻ, tải trọng tối đa (chỉ Admin/Quản đốc) ---------- */
async function amgAnnSetMachineConfig(machineId, cfg) {
  if (!amgIsPower(amgTrustedUser(window.__AMG_USER))) throw new Error("Chỉ Admin hoặc Quản đốc được cấu hình tải trọng và số mã tối đa của máy");
  const items = cfg.maxBatchItems === "" || cfg.maxBatchItems == null ? null : Math.floor(Number(cfg.maxBatchItems));
  const load = cfg.maxLoadKg === "" || cfg.maxLoadKg == null ? null : Number(cfg.maxLoadKg);
  if (items !== null && (!Number.isFinite(items) || items < 1 || items > 20)) throw new Error("Số mã tối đa mỗi mẻ phải từ 1 đến 20");
  if (load !== null && (!Number.isFinite(load) || load <= 0)) throw new Error("Tải trọng tối đa phải là số lớn hơn 0 (để trống nếu không giới hạn)");
  return amgFlowTx(async ctx => {
    const m = await ctx.get(FS.machines, machineId);
    if (!m) throw new Error("Không tìm thấy máy " + machineId);
    if (amgMachineStage(m) !== AMG_ANN_STAGE) throw new Error(`Máy ${machineId} không thuộc công đoạn Ủ nhiệt`);
    ctx.set(FS.machines, machineId, { maxBatchItems: items, maxLoadKg: load }, true);
    amgFlowAudit(ctx, "anneal_machine_config", `Cấu hình máy ủ ${machineId}: tối đa ${items === null ? "mặc định " + AMG_ANN_DEFAULT_MAX_ITEMS : items} mã/mẻ, tải trọng ${load === null ? "không giới hạn" : fmtNum(load) + " kg"} (trước: ${m.maxBatchItems ?? "mặc định"} mã, ${m.maxLoadKg ?? "không giới hạn"} kg)`, machineId, { machineId, before: `${m.maxBatchItems ?? ""}/${m.maxLoadKg ?? ""}`, after: `${items ?? ""}/${load ?? ""}` });
    return { maxBatchItems: items, maxLoadKg: load };
  });
}

/* ---------- Lập mẻ (Bản nháp) ---------- */
// p: { batchId (khóa chống trùng), machineId, plannedStart, plannedEnd, operator, shift, note }
async function amgAnnCreate(p) {
  amgFlowRequire("plan", "lập mẻ ủ");
  amgFlowScope(AMG_ANN_STAGE, "lập mẻ ủ");
  const machineId = String(p.machineId || "").trim();
  if (!machineId) throw new Error("Chọn máy Ủ nhiệt");
  const batchId = p.batchId || amgNewKey("ANN");
  return amgFlowTx(async ctx => {
    const [dup, machine] = await ctx.getAll([[AMG_ANN_COL, batchId], [FS.machines, machineId]]);
    if (dup) return { duplicate: true, batch: amgAnnNorm(dup) };
    if (!machine) throw new Error("Không tìm thấy máy " + machineId);
    if (amgMachineStage(machine) !== AMG_ANN_STAGE) throw new Error(`Máy ${machine.id} không thuộc công đoạn Ủ nhiệt`);
    const now = amgNowIso(), who = amgWho();
    const batch = {
      id: batchId, code: `UN-${amgAnnDay()}-${batchId.slice(-4).toUpperCase()}`, machineId: machine.id, stageKey: AMG_ANN_STAGE, status: "draft",
      plannedStart: p.plannedStart || null, plannedEnd: p.plannedEnd || null, startedAt: null, endedAt: null,
      operator: String(p.operator || "").trim(), shift: p.shift || "", note: p.note || "", items: [], pauses: [],
      history: [{ at: now, by: who, action: "create", before: null, after: "draft", reason: "" }],
      createdAt: now, createdBy: who, version: 1, updatedAt: now, updatedBy: who, totals: { count: 0, planned: 0, actual: null }
    };
    ctx.set(AMG_ANN_COL, batchId, batch);
    amgFlowAudit(ctx, "anneal_create", `Lập mẻ ủ ${batch.code} trên máy ${machine.id}`, batchId, { machineId: machine.id, stageKey: AMG_ANN_STAGE, toStatus: "draft" });
    return { batch };
  });
}

async function amgAnnUpdateHeader(p) {
  amgFlowRequire("plan", "sửa mẻ ủ");
  return amgFlowTx(async ctx => {
    const b = await amgAnnGet(ctx, p.batchId);
    amgAnnConflict(b, p.expectedVersion);
    if (b.status === "completed" || b.status === "cancelled") throw new Error("Mẻ đã kết thúc/hủy, không sửa được");
    const patch = {}, ch = [];
    ["operator", "shift", "note", "plannedStart", "plannedEnd"].forEach(k => { if (p[k] !== undefined && (p[k] || "") !== (b[k] || "")) { ch.push([k, b[k] || "", p[k] || ""]); patch[k] = p[k] || ""; } });
    if (b.status === "running" && patch.hasOwnProperty("plannedStart")) throw new Error("Mẻ đã chạy — không đổi giờ dự kiến bắt đầu");
    if (!ch.length) return { batch: b, unchanged: true };
    patch.history = amgAnnHist(b, "header", ch.map(c => c[0] + "=" + c[1]).join("; "), ch.map(c => c[0] + "=" + c[2]).join("; "), p.reason);
    const next = amgAnnSave(ctx, b, patch);
    amgFlowAudit(ctx, "anneal_update", `Sửa thông tin mẻ ${b.code}: ${ch.map(c => `${c[0]} "${c[1]}" → "${c[2]}"`).join("; ")}`, b.id, { machineId: b.machineId });
    return { batch: next };
  });
}

/* ---------- Thêm / sửa / xóa mã hàng trong mẻ (trước khi bắt đầu) ---------- */
// p: { batchId, orderId, plannedQty, itemKey (khóa chống trùng), expectedVersion }
async function amgAnnAddItem(p) {
  amgFlowRequire("plan", "thêm mã hàng vào mẻ ủ");
  const planned = amgAnnNum(p.plannedQty, "Sản lượng của mã hàng");
  const itemId = p.itemKey || amgNewKey("IT");
  return amgFlowTx(async ctx => {
    const b = await amgAnnGet(ctx, p.batchId);
    amgAnnRequireEditable(b);
    amgAnnConflict(b, p.expectedVersion);
    if (b.items.some(it => it.itemId === itemId)) return { duplicate: true, batch: b };
    const [order, machine] = await ctx.getAll([[FS.orders, p.orderId], [FS.machines, b.machineId]]);
    const ck = amgAnnOrderEligibility(order);
    if (!ck.ok) throw new Error(ck.reason);
    if (b.items.some(it => it.orderId === order.id)) throw new Error(`Đơn ${amgOrderLabel(order)} đã có trong mẻ này — sửa sản lượng của dòng đó thay vì thêm lần nữa (tránh cộng trùng)`);
    const max = amgAnnMaxItems(machine);
    if (b.items.length >= max) throw new Error(`Máy ${b.machineId} chỉ nhận tối đa ${max} mã hàng/mẻ — không thể thêm mã thứ ${b.items.length + 1}`);
    const item = amgAnnItemFrom(order, planned, itemId);
    const next = amgAnnSave(ctx, b, { items: b.items.concat([item]), history: amgAnnHist(b, "item_add", null, `${order.spec || ""} · ${order.customer || ""} · ${planned} kg`, p.reason, { itemId, orderId: order.id }) });
    amgFlowAudit(ctx, "anneal_item_add", `Thêm mã ${order.spec || ""} (${order.customer || ""}) ${fmtNum(planned)} kg vào mẻ ${b.code}`, order.id, { machineId: b.machineId, stageKey: AMG_ANN_STAGE, after: String(planned) });
    return { batch: next, item };
  });
}
async function amgAnnUpdateItem(p) {
  amgFlowRequire("plan", "sửa mã hàng trong mẻ ủ");
  const planned = amgAnnNum(p.plannedQty, "Sản lượng của mã hàng");
  return amgFlowTx(async ctx => {
    const b = await amgAnnGet(ctx, p.batchId);
    amgAnnRequireEditable(b);
    amgAnnConflict(b, p.expectedVersion);
    const it = b.items.find(x => x.itemId === p.itemId);
    if (!it) throw new Error("Không tìm thấy dòng mã hàng (có thể người khác vừa xóa)");
    if (Number(it.plannedQty) === planned) return { batch: b, unchanged: true };
    const items = b.items.map(x => (x.itemId === p.itemId ? Object.assign({}, x, { plannedQty: planned }) : x));
    const next = amgAnnSave(ctx, b, { items, history: amgAnnHist(b, "item_qty", it.plannedQty, planned, p.reason, { itemId: it.itemId, orderId: it.orderId }) });
    amgFlowAudit(ctx, "anneal_item_update", `Sửa sản lượng mã ${it.spec} trong mẻ ${b.code}: ${fmtNum(it.plannedQty)} → ${fmtNum(planned)} kg${p.reason ? " — " + p.reason : ""}`, it.orderId, { machineId: b.machineId, before: String(it.plannedQty), after: String(planned), reason: p.reason || "" });
    return { batch: next };
  });
}
async function amgAnnRemoveItem(p) {
  amgFlowRequire("plan", "xóa mã hàng khỏi mẻ ủ");
  return amgFlowTx(async ctx => {
    const b = await amgAnnGet(ctx, p.batchId);
    amgAnnRequireEditable(b);
    amgAnnConflict(b, p.expectedVersion);
    const it = b.items.find(x => x.itemId === p.itemId);
    if (!it) return { duplicate: true, batch: b };
    const next = amgAnnSave(ctx, b, { items: b.items.filter(x => x.itemId !== p.itemId), history: amgAnnHist(b, "item_remove", `${it.spec} · ${it.customer} · ${it.plannedQty} kg`, null, p.reason, { itemId: it.itemId, orderId: it.orderId }) });
    amgFlowAudit(ctx, "anneal_item_remove", `Bỏ mã ${it.spec} (${it.customer}) ${fmtNum(it.plannedQty)} kg khỏi mẻ ${b.code}${p.reason ? " — " + p.reason : ""}`, it.orderId, { machineId: b.machineId, before: String(it.plannedQty), reason: p.reason || "" });
    return { batch: next };
  });
}

/* ---------- Giữ đơn: một đơn chỉ nằm trong MỘT mẻ còn sống (chờ xác nhận / đang thực hiện) ---------- */
async function amgAnnClaimOrders(ctx, b, orders) {
  for (const o of orders) {
    const ck = amgAnnOrderEligibility(o);
    if (!ck.ok) throw new Error(`Mã ${o.spec || ""} (${o.customer || ""}): ${ck.reason}`);
    for (const id of (o.annealBatchIds || [])) {
      if (id === b.id) continue;
      const other = await ctx.get(AMG_ANN_COL, id);
      if (other && AMG_ANN_LIVE.indexOf(other.status) > -1) throw new Error(`Mã ${o.spec || ""} (${o.customer || ""}) đang nằm trong mẻ ${other.code || other.id} trên máy ${other.machineId} — không thể đưa vào hai mẻ cùng lúc`);
    }
  }
  orders.forEach(o => ctx.set(FS.orders, o.id, amgFlowBump(o, { annealBatchIds: (o.annealBatchIds || []).filter(x => x !== b.id).concat([b.id]) }), true));
}
async function amgAnnReleaseOrders(ctx, b, orders) {
  orders.forEach(o => ctx.set(FS.orders, o.id, amgFlowBump(o, { annealBatchIds: (o.annealBatchIds || []).filter(x => x !== b.id) }), true));
}
// Kiểm tra trước khi gửi xác nhận / bắt đầu: có mã, năng lực máy, trạng thái máy
async function amgAnnPrecheck(ctx, b, forStart) {
  if (!b.items.length) throw new Error("Mẻ chưa có mã hàng nào");
  const machine = await ctx.get(FS.machines, b.machineId);
  if (!machine) throw new Error("Không tìm thấy máy " + b.machineId);
  if (machine.status === "broken") throw new Error(`Máy ${machine.id} đang HỎNG/DỪNG`);
  if (machine.status === "maintenance") throw new Error(`Máy ${machine.id} đang BẢO TRÌ`);
  const cap = amgAnnCapacityCheck(machine, b.items);
  if (cap.hardErrors.length) throw new Error(cap.hardErrors.join("\n")); // vượt giới hạn kỹ thuật đã cấu hình → chặn xác nhận
  const orders = [];
  for (const it of b.items) { const o = await ctx.get(FS.orders, it.orderId); if (!o) throw new Error(`Không tìm thấy đơn của mã ${it.spec}`); orders.push(o); }
  if (forStart) {
    if (machine.activeBatchId && machine.activeBatchId !== b.id) { const o = await ctx.get(AMG_ANN_COL, machine.activeBatchId); if (o && o.status === "running") throw new Error(`Máy ${machine.id} đang ủ mẻ ${o.code || o.id}. Kết thúc mẻ đó trước`); }
    if (machine.activeRunId) { const r = await ctx.get(AMG_FLOW_COLS.runs, machine.activeRunId); if (r && amgRunIsLive(r) && r.machineId === machine.id) throw new Error(`Máy ${machine.id} đang giữ lệnh ${r.id}. Kết thúc lệnh trước khi ủ mẻ`); }
  }
  return { machine, orders, cap };
}
async function amgAnnSubmit(p) {
  amgFlowRequire("plan", "gửi xác nhận mẻ ủ");
  return amgFlowTx(async ctx => {
    const b = await amgAnnGet(ctx, p.batchId);
    if (b.status === "pending") return { duplicate: true, batch: b };
    if (b.status !== "draft") throw new Error("Chỉ gửi xác nhận được mẻ ở trạng thái Bản nháp");
    amgAnnConflict(b, p.expectedVersion);
    const pre = await amgAnnPrecheck(ctx, b, false);
    await amgAnnClaimOrders(ctx, b, pre.orders);
    const next = amgAnnSave(ctx, b, { status: "pending", history: amgAnnHist(b, "status", "draft", "pending", "") });
    amgFlowAudit(ctx, "anneal_submit", `Mẻ ${b.code} (máy ${b.machineId}, ${b.items.length} mã, ${fmtNum(amgAnnTotals(b).planned)} kg) chuyển Chờ xác nhận`, b.id, { machineId: b.machineId, fromStatus: "draft", toStatus: "pending" });
    return { batch: next };
  });
}
async function amgAnnBackToDraft(p) {
  amgFlowRequire("plan", "đưa mẻ ủ về bản nháp");
  return amgFlowTx(async ctx => {
    const b = await amgAnnGet(ctx, p.batchId);
    if (b.status === "draft") return { duplicate: true, batch: b };
    if (b.status !== "pending") throw new Error("Chỉ đưa về bản nháp được mẻ đang Chờ xác nhận");
    amgAnnConflict(b, p.expectedVersion);
    const orders = []; for (const it of b.items) { const o = await ctx.get(FS.orders, it.orderId); if (o) orders.push(o); }
    await amgAnnReleaseOrders(ctx, b, orders);
    const next = amgAnnSave(ctx, b, { status: "draft", history: amgAnnHist(b, "status", "pending", "draft", p.reason) });
    amgFlowAudit(ctx, "anneal_unsubmit", `Mẻ ${b.code} quay về Bản nháp`, b.id, { machineId: b.machineId, fromStatus: "pending", toStatus: "draft" });
    return { batch: next };
  });
}

/* ---------- Xác nhận bắt đầu mẻ ---------- */
async function amgAnnStart(p) {
  amgFlowRequire("plan", "bắt đầu mẻ ủ");
  return amgFlowTx(async ctx => {
    const b = await amgAnnGet(ctx, p.batchId);
    if (b.status === "running") return { duplicate: true, batch: b };
    if (b.status !== "draft" && b.status !== "pending") throw new Error(`Mẻ đang ở trạng thái "${amgAnnStatusMeta(b.status).label}" — không bắt đầu được`);
    amgAnnConflict(b, p.expectedVersion);
    if (!String(b.operator || "").trim() && !String(p.operator || "").trim()) throw new Error("Vui lòng nhập người phụ trách mẻ");
    const pre = await amgAnnPrecheck(ctx, b, true);
    await amgAnnClaimOrders(ctx, b, pre.orders);
    const now = amgNowIso();
    const next = amgAnnSave(ctx, b, { status: "running", startedAt: now, operator: String(p.operator || b.operator).trim(), maxItemsAtStart: pre.cap.maxItems, maxLoadAtStart: pre.cap.maxLoad, history: amgAnnHist(b, "status", b.status, "running", "") });
    ctx.set(FS.machines, pre.machine.id, { activeBatchId: b.id }, true);
    pre.orders.forEach(o => { if (!o.productionStartedAt) ctx.set(FS.orders, o.id, amgFlowBump(o, { productionStartedAt: now }), true); });
    amgFlowAudit(ctx, "anneal_start", `Bắt đầu mẻ ủ ${b.code} máy ${b.machineId}: ${b.items.length} mã, tổng ${fmtNum(amgAnnTotals(b).planned)} kg`, b.id, { machineId: b.machineId, stageKey: AMG_ANN_STAGE, fromStatus: b.status, toStatus: "running" });
    return { batch: next };
  });
}

/* ---------- Tạm dừng / tiếp tục mẻ (đồng bộ sang Theo dõi thời gian dừng máy) ---------- */
async function amgAnnPause(p) {
  amgFlowRequire("plan", "tạm dừng mẻ ủ");
  const why = String(p.reason || "").trim();
  if (why.length < 3) throw new Error("Vui lòng ghi lý do tạm dừng");
  return amgFlowTx(async ctx => {
    const b = await amgAnnGet(ctx, p.batchId);
    if (b.status !== "running") throw new Error("Chỉ tạm dừng được mẻ đang thực hiện");
    if (b.pauses.some(x => !x.cancelled && !x.resumedAt)) return { duplicate: true, batch: b };
    amgAnnConflict(b, p.expectedVersion);
    const pauses = b.pauses.concat([{ at: amgNowIso(), reason: why, by: amgWho(), resumedAt: null }]);
    const next = amgAnnSave(ctx, b, { pauses, history: amgAnnHist(b, "pause", "running", "paused", why) });
    const pseudo = Object.assign({}, amgAnnBatchAsRun(next), { pauses });
    const o0 = pseudo.orderId ? await ctx.get(FS.orders, pseudo.orderId) : null;
    await amgDtLedgerWrite(ctx, pseudo, o0, pauses.length - 1, "create", null, amgDtPauseView(pauses[pauses.length - 1]));
    amgFlowAudit(ctx, "anneal_pause", `Tạm dừng mẻ ủ ${b.code} (máy ${b.machineId}): ${why}`, b.id, { machineId: b.machineId, fromStatus: "running", toStatus: "paused" });
    return { batch: next };
  });
}
async function amgAnnResume(p) {
  amgFlowRequire("plan", "tiếp tục mẻ ủ");
  return amgFlowTx(async ctx => {
    const b = await amgAnnGet(ctx, p.batchId);
    if (b.status !== "running") throw new Error("Chỉ tiếp tục được mẻ đang thực hiện");
    const li = b.pauses.length - 1;
    if (li < 0 || b.pauses[li].resumedAt || b.pauses[li].cancelled) return { duplicate: true, batch: b };
    const machine = await ctx.get(FS.machines, b.machineId);
    if (machine && (machine.status === "broken" || machine.status === "maintenance")) throw new Error(`Máy ${machine.id} đang ${machine.status === "broken" ? "hỏng" : "bảo trì"} — chưa thể tiếp tục`);
    const pauses = b.pauses.map((x, i) => (i === li ? Object.assign({}, x, { resumedAt: amgNowIso(), resumedBy: amgWho() }) : x));
    const next = amgAnnSave(ctx, b, { pauses, history: amgAnnHist(b, "resume", "paused", "running", "") });
    const pseudo = Object.assign({}, amgAnnBatchAsRun(next), { pauses });
    const o0 = pseudo.orderId ? await ctx.get(FS.orders, pseudo.orderId) : null;
    await amgDtLedgerWrite(ctx, pseudo, o0, li, "resume", amgDtPauseView(b.pauses[li]), amgDtPauseView(pauses[li]));
    amgFlowAudit(ctx, "anneal_resume", `Tiếp tục mẻ ủ ${b.code} (máy ${b.machineId})`, b.id, { machineId: b.machineId, fromStatus: "paused", toStatus: "running" });
    return { batch: next };
  });
}

/* ---------- Kiểm tra kết quả kết thúc mẻ (dùng ở giao diện và lặp lại trong giao dịch) ---------- */
// results: [{ itemId, actualQty, ng, note }]; orders: { [orderId]: order }. Trả { errors, warnings, rows }.
function amgAnnValidateFinish(batch, results, orders) {
  const errors = [], warnings = [], rows = [];
  (batch.items || []).forEach(it => {
    const r = (results || []).find(x => x.itemId === it.itemId);
    const raw = r ? r.actualQty : "";
    const label = `${it.spec || "?"} (${it.customer || "?"})`;
    if (raw === "" || raw === null || raw === undefined) { errors.push(`Mã ${label}: chưa nhập sản lượng thực tế (nhập 0 nếu mã này không ra sản phẩm)`); return; }
    const q = typeof raw === "number" ? raw : amgParseQty(raw);
    if (!Number.isFinite(q) || q < 0) { errors.push(`Mã ${label}: sản lượng thực tế phải là số không âm (tối đa 2 chữ số thập phân)`); return; }
    if (q > AMG_QTY_MAX) { errors.push(`Mã ${label}: sản lượng quá lớn, vui lòng kiểm tra lại`); return; }
    const ngRaw = r && r.ng !== undefined && r.ng !== "" && r.ng !== null ? (typeof r.ng === "number" ? r.ng : amgParseQty(r.ng)) : 0;
    if (!Number.isFinite(ngRaw) || ngRaw < 0) { errors.push(`Mã ${label}: NG phải là số không âm`); return; }
    const order = orders && orders[it.orderId];
    if (!order) { errors.push(`Mã ${label}: không tìm thấy đơn hàng gốc`); return; }
    if (order.status === "completed") { errors.push(`Mã ${label}: đơn đã hoàn thành — mở lại đơn trước khi ghi sản lượng`); return; }
    const oi = amgAnnItemOverInfo(order, it, q);
    const prevErr = q > 0 ? amgPrevStageViolation(order, AMG_ANN_STAGE, oi.after) : "";
    if (prevErr) { errors.push(`Mã ${label}: ${prevErr}`); return; }
    if (oi.over > 0) warnings.push(`Mã ${label}: tổng Ủ nhiệt sẽ là ${fmtNum(oi.after)} kg, VƯỢT số lượng đặt ${fmtNum(oi.ordered)} kg là ${fmtNum(oi.over)} kg (số thực tế vẫn được lưu đầy đủ).`);
    if (q > (Number(it.plannedQty) || 0) + 1e-9) warnings.push(`Mã ${label}: thực tế ${fmtNum(q)} kg lớn hơn kế hoạch ${fmtNum(it.plannedQty)} kg trong mẻ.`);
    rows.push({ item: it, order, qty: q, ng: ngRaw, note: (r && r.note) || "", after: oi.after, over: oi.over });
  });
  return { errors, warnings, rows };
}

/* ---------- Kết thúc mẻ: ghi sản lượng thực tế RIÊNG TỪNG MÃ, giải phóng máy ---------- */
// p: { batchId, results:[{itemId, actualQty, ng, note}], confirmWarnings, note, expectedVersion }
async function amgAnnFinish(p) {
  amgFlowRequire("plan", "kết thúc mẻ ủ");
  amgFlowRequire("output", "ghi sản lượng mẻ ủ");
  return amgFlowTx(async ctx => {
    const b = await amgAnnGet(ctx, p.batchId);
    if (b.status === "completed") return { duplicate: true, batch: b };
    if (b.status !== "running") throw new Error(`Chỉ kết thúc được mẻ đang thực hiện (mẻ đang là "${amgAnnStatusMeta(b.status).label}")`);
    amgAnnConflict(b, p.expectedVersion);
    const orderMap = {};
    for (const it of b.items) { if (!orderMap[it.orderId]) orderMap[it.orderId] = await ctx.get(FS.orders, it.orderId); }
    const v = amgAnnValidateFinish(b, p.results, orderMap);
    if (v.errors.length) throw new Error(v.errors.join("\n"));
    if (v.warnings.length && !p.confirmWarnings) { const e = new Error(v.warnings.join("\n")); e.code = "needs-confirm"; throw e; }
    const now = amgNowIso(), who = amgWho();
    // Kiểm soát bàn giao gối đầu hiện có (không đổi quy tắc): đơn bật kiểm soát chỉ chạy tối đa lượng đã nhận
    for (const r of v.rows) {
      const hoErr = amgHoCheckOutput(r.order, await amgHoReadLedger(ctx, r.order.id), AMG_ANN_STAGE, r.after);
      if (hoErr) throw new Error(`Mã ${r.item.spec}: ${hoErr}`);
    }
    // Đóng lần tạm dừng còn mở
    const pauses = b.pauses.map(x => (x.resumedAt || x.cancelled ? x : Object.assign({}, x, { resumedAt: now, closedByFinish: true, resumedBy: who })));
    const pseudo = Object.assign({}, amgAnnBatchAsRun(b), { pauses });
    for (let i = 0; i < pauses.length; i++) {
      if (!(b.pauses[i].resumedAt || b.pauses[i].cancelled)) { const o0 = pseudo.orderId ? await ctx.get(FS.orders, pseudo.orderId) : null; await amgDtLedgerWrite(ctx, pseudo, o0, i, "close", amgDtPauseView(b.pauses[i]), amgDtPauseView(pauses[i]), { note: "Đóng khi kết thúc mẻ" }); }
    }
    const items = b.items.map(it => {
      const r = v.rows.find(x => x.item.itemId === it.itemId);
      return Object.assign({}, it, { actualQty: r.qty, ng: r.ng, note: r.note || it.note || "", resultAt: now, resultBy: who, overOrder: r.over, orderStageDoneAfter: r.after });
    });
    // Mỗi mã: đơn + lượt ghi + nhật ký cùng id xác định theo mẻ/dòng → bấm lại hoặc hai thiết bị cùng lưu không cộng trùng
    for (const r of v.rows) {
      const it = r.item, o = r.order;
      const entryId = `ENT-ANN-${b.id}-${it.itemId}`.replace(/[^A-Za-z0-9_-]/g, "");
      const st = (o.stages && o.stages[AMG_ANN_STAGE]) || { done: 0 };
      const newDone = amgR2((st.done || 0) + r.qty);
      const updated = normalizeOrderStages(Object.assign({}, o, { stages: Object.assign({}, o.stages, { [AMG_ANN_STAGE]: { done: newDone, remain: computeStageRemain(o.quantity, newDone) ?? 0 } }) }));
      if (r.qty > 0) {
        ctx.set(AMG_FLOW_COLS.entries, entryId, { id: entryId, clientKey: entryId, runId: b.id, batchId: b.id, batchItemId: it.itemId, orderId: o.id, machineId: b.machineId, stageKey: AMG_ANN_STAGE, qty: r.qty, ng: r.ng, unit: "kg", shift: b.shift || "", operator: b.operator || "", enteredBy: who, enteredAt: now, note: r.note || "", stageDoneAfter: newDone, voided: false, orderQtyAtEntry: typeof o.quantity === "number" ? o.quantity : null, overOrderAfter: amgOverOrderQty(o.quantity, newDone) });
        ctx.set(FS.audit, entryId, { id: entryId, type: "production_entry", stageKey: AMG_ANN_STAGE, qty: r.qty, materialCode: o.materialCode || "Khác", customer: o.customer || "", spec: o.spec || "", date: amgTodayKey(), note: r.note || "", targetId: o.id, runId: b.id, batchId: b.id, machineId: b.machineId, shift: b.shift || "", operator: b.operator || "", ng: r.ng, unit: "kg", overOrderAfter: amgOverOrderQty(o.quantity, newDone), orderQtyAtEntry: typeof o.quantity === "number" ? o.quantity : null, detail: `Mẻ ủ ${b.code}: nhập ${fmtNum(r.qty)} cho công đoạn "Ủ nhiệt" — máy ${b.machineId} — đơn ${o.customer || ""} / ${o.spec || ""}${r.note ? " · " + r.note : ""}`, user: who, ts: firebase.firestore.FieldValue.serverTimestamp() });
      }
      ctx.set(FS.orders, o.id, amgFlowBump(o, { stages: updated.stages, finishedDone: updated.finishedDone, finishedShort: updated.finishedShort, annealBatchIds: (o.annealBatchIds || []).filter(x => x !== b.id) }), true);
    }
    const tm = amgRunTiming(Object.assign({}, pseudo, { endedAt: now, productionStatus: "completed" }), Date.parse(now), null);
    const next = amgAnnSave(ctx, b, { status: "completed", endedAt: now, endedBy: who, closeNote: p.note || "", items, pauses, finalTiming: { elapsedMs: tm.elapsedMs, pausedMs: tm.pausedMs, netMs: tm.netMs }, history: amgAnnHist(b, "status", "running", "completed", p.note || "", { results: items.map(i => `${i.spec}=${i.actualQty}`).join("; ") }) });
    ctx.set(FS.machines, b.machineId, { activeBatchId: null, lastBatchId: b.id }, true);
    const tot = amgAnnTotals(next), over = items.filter(i => i.overOrder > 0);
    amgFlowAudit(ctx, "anneal_finish", `Kết thúc mẻ ủ ${b.code} máy ${b.machineId}: ${items.length} mã, thực tế ${fmtNum(tot.actual)} kg / kế hoạch ${fmtNum(tot.planned)} kg${over.length ? " — VƯỢT ĐƠN: " + over.map(i => `${i.spec} +${fmtNum(i.overOrder)} kg`).join(", ") : ""}`, b.id, { machineId: b.machineId, stageKey: AMG_ANN_STAGE, fromStatus: "running", toStatus: "completed" });
    return { batch: next, warnings: v.warnings };
  });
}

/* ---------- Hủy mẻ (chưa hoàn thành). Không xóa — mẻ vẫn nằm trong lịch sử ---------- */
async function amgAnnCancel(p) {
  amgFlowRequire("cancel", "hủy mẻ ủ");
  const why = String(p.reason || "").trim();
  if (why.length < 3) throw new Error("Vui lòng ghi lý do hủy mẻ");
  return amgFlowTx(async ctx => {
    const b = await amgAnnGet(ctx, p.batchId);
    if (b.status === "cancelled") return { duplicate: true, batch: b };
    if (b.status === "completed") throw new Error("Mẻ đã hoàn thành và đã ghi sản lượng — không hủy được");
    amgAnnConflict(b, p.expectedVersion);
    const orders = []; for (const it of b.items) { const o = await ctx.get(FS.orders, it.orderId); if (o) orders.push(o); }
    await amgAnnReleaseOrders(ctx, b, orders);
    const now = amgNowIso(), who = amgWho();
    const pauses = b.pauses.map(x => (x.resumedAt || x.cancelled ? x : Object.assign({}, x, { resumedAt: now, closedByFinish: true, resumedBy: who })));
    const pseudo = Object.assign({}, amgAnnBatchAsRun(b), { pauses });
    for (let i = 0; i < pauses.length; i++) {
      if (!(b.pauses[i].resumedAt || b.pauses[i].cancelled)) { const o0 = pseudo.orderId ? await ctx.get(FS.orders, pseudo.orderId) : null; await amgDtLedgerWrite(ctx, pseudo, o0, i, "close", amgDtPauseView(b.pauses[i]), amgDtPauseView(pauses[i]), { note: "Đóng khi hủy mẻ" }); }
    }
    const next = amgAnnSave(ctx, b, { status: "cancelled", cancelledAt: now, cancelledBy: who, cancelReason: why, endedAt: b.startedAt ? now : null, pauses, history: amgAnnHist(b, "status", b.status, "cancelled", why) });
    if (b.status === "running") ctx.set(FS.machines, b.machineId, { activeBatchId: null, lastBatchId: b.id }, true);
    amgFlowAudit(ctx, "anneal_cancel", `Hủy mẻ ủ ${b.code} (máy ${b.machineId}): ${why}`, b.id, { machineId: b.machineId, fromStatus: b.status, toStatus: "cancelled", reason: why });
    return { batch: next };
  });
}

/* ---------- Đối chiếu khóa máy ↔ mẻ (chỉ Admin/Quản đốc): giải phóng khóa mồ côi ---------- */
async function amgAnnRelockMachine(machineId) {
  amgFlowRequire("relock", "đồng bộ khóa máy ủ");
  return amgFlowTx(async ctx => {
    const m = await ctx.get(FS.machines, machineId);
    if (!m) throw new Error("Không tìm thấy máy " + machineId);
    if (!m.activeBatchId) return { unchanged: true };
    const b = await ctx.get(AMG_ANN_COL, m.activeBatchId);
    if (b && b.status === "running" && b.machineId === machineId) return { unchanged: true };
    ctx.set(FS.machines, machineId, { activeBatchId: null }, true);
    amgFlowAudit(ctx, "machine_relock", `Giải phóng khóa mẻ ủ của máy ${machineId}: ${m.activeBatchId} → trống`, machineId, { machineId, fromStatus: m.activeBatchId, toStatus: "" });
    return { released: m.activeBatchId };
  });
}
