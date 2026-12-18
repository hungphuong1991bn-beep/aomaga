/* ===================== CHUYỂN DỮ LIỆU MẺ Ủ NHIỆT CŨ (v81) → PHÂN CÔNG THEO MÁY (v82) =====================
   Mỗi dòng mã hàng của một mẻ cũ → MỘT lệnh productionRuns có ID xác định (RUN-ANN-{mẻ}-{dòng}) nên chạy lại không tạo trùng.
   - Mẻ chờ xác nhận → lệnh "Chờ xử lý"; mẻ đang chạy → lệnh đang chạy/tạm dừng (giữ giờ bắt đầu + các lần tạm dừng);
     mẻ hoàn thành → lệnh hoàn thành (sản lượng thực tế từng mã). Bản nháp và mẻ đã hủy không giữ máy/đơn → không chuyển.
   - Lượt ghi sản lượng cũ (productionEntries, id ENT-ANN-...) được trỏ lại đúng lệnh mới; KHÔNG cộng lại vào order.stages (tránh nhân đôi).
   - Tài liệu annealBatches KHÔNG bị xóa; chỉ gắn dấu migratedToRuns. Chỉ Admin thực hiện. */
const AMG_ANN_LEGACY_COL = "annealBatches";
const amgAnnLegacyRunId = (b, it) => `RUN-ANN-${b.id}-${it.itemId}`.replace(/[^A-Za-z0-9_-]/g, "");
const amgAnnLegacyMigratable = b => !!b && !b.migratedToRuns && ["pending", "running", "completed"].indexOf(b.status) > -1 && Array.isArray(b.items) && b.items.length > 0;

async function amgAnnLegacyScan() {
  const snap = await window.__db.collection(AMG_ANN_LEGACY_COL).get();
  const list = snap.docs.map(d => Object.assign({ id: d.id }, d.data())).filter(amgAnnLegacyMigratable);
  return { pending: list.length, items: list.reduce((s, b) => s + b.items.length, 0) };
}

async function amgAnnLegacyMigrate() {
  if (!amgFlowCan(window.__AMG_USER, "force_delete")) throw new Error("Chỉ Admin được chuyển dữ liệu mẻ ủ cũ");
  const snap = await window.__db.collection(AMG_ANN_LEGACY_COL).get();
  const batches = snap.docs.map(d => Object.assign({ id: d.id }, d.data())).filter(amgAnnLegacyMigratable);
  let migratedBatches = 0, createdRuns = 0, skippedRuns = 0;
  for (const b0 of batches) {
    await amgFlowTx(async ctx => {
      const b = await ctx.get(AMG_ANN_LEGACY_COL, b0.id);
      if (!amgAnnLegacyMigratable(b)) return;
      const now = amgNowIso(), who = amgWho(), runIds = [];
      const machine = await ctx.get(FS.machines, b.machineId);
      let openIds = machine ? (machine.openRunIds || []).slice() : [];
      for (const it of b.items) {
        const runId = amgAnnLegacyRunId(b, it);
        runIds.push(runId);
        if (await ctx.get(AMG_FLOW_COLS.runs, runId)) { skippedRuns++; continue; }
        const order = it.orderId ? await ctx.get(FS.orders, it.orderId) : null;
        const paused = b.status === "running" && (b.pauses || []).some(p => !p.cancelled && !p.resumedAt);
        const status = b.status === "completed" ? "completed" : b.status === "running" ? (paused ? "paused" : "running") : "assigned";
        const done = status === "completed";
        const run = {
          id: runId, orderId: it.orderId, machineId: b.machineId, stageKey: AMG_ANNEAL_STAGE,
          plannedQuantity: Number(it.plannedQty) || 0, producedQuantity: done ? Number(it.actualQty) || 0 : 0, ngQuantity: done ? Number(it.ng) || 0 : 0, unit: "kg",
          assignedAt: it.addedAt || b.createdAt || now, assignedBy: it.addedBy || b.createdBy || who, productionStatus: status,
          shift: b.shift || "", operator: b.operator || "", team: amgTeamOfStage(AMG_ANNEAL_STAGE), note: it.note || b.note || "",
          startedAt: status === "assigned" ? null : (b.startedAt || null), endedAt: done ? (b.endedAt || now) : null,
          pauses: (b.pauses || []).filter(p => !p.cancelled).map(p => ({ at: p.at, reason: p.reason || "", by: p.by || "", resumedAt: p.resumedAt || null, resumedBy: p.resumedBy || "" })),
          version: 1, adjustments: [], migratedFrom: { batchId: b.id, batchCode: b.code || "", itemId: it.itemId, at: now, by: who }
        };
        if (done) { run.endedBy = b.endedBy || ""; run.closeNote = b.closeNote || ""; if (b.finalTiming) run.finalTiming = b.finalTiming; run.snapshot = { customer: it.customer || "", spec: it.spec || "", materialCode: it.materialCode || "", orderQuantity: it.orderQty ?? null, unit: "kg" }; }
        ctx.set(AMG_FLOW_COLS.runs, runId, run);
        createdRuns++;
        if (!done) {
          openIds = openIds.filter(x => x !== runId).concat([runId]);
          if (order) ctx.set(FS.orders, order.id, amgFlowBump(order, { openRunIds: (order.openRunIds || []).filter(x => x !== runId).concat([runId]), annealBatchIds: (order.annealBatchIds || []).filter(x => x !== b.id) }), true);
        } else {
          const entryId = `ENT-ANN-${b.id}-${it.itemId}`.replace(/[^A-Za-z0-9_-]/g, "");
          const ent = await ctx.get(AMG_FLOW_COLS.entries, entryId);
          if (ent) ctx.set(AMG_FLOW_COLS.entries, entryId, { runId }, true);
          if (order && (order.annealBatchIds || []).indexOf(b.id) > -1) ctx.set(FS.orders, order.id, amgFlowBump(order, { annealBatchIds: order.annealBatchIds.filter(x => x !== b.id) }), true);
        }
      }
      if (machine) ctx.set(FS.machines, machine.id, { openRunIds: openIds, activeBatchId: null }, true);
      ctx.set(AMG_ANN_LEGACY_COL, b.id, { migratedToRuns: { at: now, by: who, runIds } }, true);
      amgFlowAudit(ctx, "anneal_migrate", `Chuyển mẻ ủ cũ ${b.code || b.id} (máy ${b.machineId}, ${b.items.length} đơn) sang phân công theo máy`, b.id, { machineId: b.machineId });
      migratedBatches++;
    });
  }
  return { migratedBatches, createdRuns, skippedRuns };
}
