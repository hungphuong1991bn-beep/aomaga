/* ===================== GHI DỮ LIỆU PHIẾU XUẤT THÀNH PHẨM SANG KHO (v83) =====================
   Mọi thao tác đi qua amgFlowTx (MỘT giao dịch, kiểm quyền bằng cổng ghi amgCheckWrite) và ghi nhật ký chung đúng MỘT lần.
   - Chống xuất vượt khi nhiều thiết bị cùng thao tác: giao dịch đọc ĐƠN HÀNG (sản lượng thực tế mới nhất) + SỔ CÁI của đơn
     (productionFinishedLedger/{orderId}: các phiếu còn hiệu lực) rồi mới ghi phiếu + sổ cái cùng lúc.
   - Chống ghi trùng phiếu: mỗi lần mở biểu mẫu có một clientKey; bấm lưu hai lần / mạng chập chờn thử lại → trả về phiếu đã có, không tạo phiếu thứ hai.
   - Phiếu đã hủy KHÔNG bị xóa (giữ lịch sử); không có thao tác xóa cứng → tổng hợp không bao giờ lệch vì xóa phiếu.
   - KHÔNG đụng order.stages / finishedDone / sản lượng công đoạn; KHÔNG đụng lots / stockMoves. */

function amgFxCanAdd(user) { return amgTxCanAdd(user); }
function amgFxCanConfirm(user) { return amgTxCanConfirm(user); }
function amgFxCanEdit(user) { return amgTxCanEdit(user); }
// Phiếu chờ kho nhận: người có quyền sửa. Phiếu đã bàn giao: chỉ Admin/Quản đốc.
function amgFxEditable(user, rec) {
  if (!rec || !amgFxCanEdit(user)) return false;
  if (rec.status === "huy") return false;
  if (rec.status === "cho_nhan") return true;
  return amgIsPower(user);
}
function amgFxNewKey() { return "K" + Date.now().toString(36).toUpperCase() + Math.random().toString(36).slice(2, 8).toUpperCase(); }
const amgFxSafeKey = k => String(k || "").replace(/[^A-Za-z0-9_-]/g, "").slice(0, 60);

// Ảnh chụp thông tin đơn tại thời điểm lập phiếu (dữ liệu GỐC của đơn không bị sửa)
function amgFxOrderSnap(order, eligible) {
  return {
    customer: order.customer || "", orderSpec: order.spec || "", productName: order.productName || order.spec || "", productCode: order.productCode || "",
    materialCode: order.materialCode || "", orderQty: typeof order.quantity === "number" ? order.quantity : null, orderUnit: eligible.unit, stageKey: eligible.stageKey
  };
}
const amgFxLedgerSum = led => amgFxR2(Object.keys((led && led.vouchers) || {}).reduce((s, k) => s + (Number(led.vouchers[k]) || 0), 0));
function amgFxLedgerOf(orderId, led, known) {
  if (led) return { id: orderId, orderId, vouchers: Object.assign({}, led.vouchers || {}), keys: Object.assign({}, led.keys || {}), version: led.version || 0 };
  // Chưa có sổ cái (VD khôi phục từ sao lưu thiếu sổ): dựng lại từ các phiếu đang thấy của đơn — để không bao giờ "quên" số đã xuất
  const vouchers = {}, keys = {};
  (known || []).filter(v => v.orderId === orderId && amgFxLive(v)).forEach(v => { vouchers[v.id] = amgFxR2(v.kg); if (v.clientKey) keys[amgFxSafeKey(v.clientKey)] = v.id; });
  return { id: orderId, orderId, vouchers, keys, version: 0 };
}
function amgFxPick(src) {
  const o = {};
  ["date", "shift", "orderId", "giver", "receiver", "note", "kg"].forEach(k => { if (src[k] !== undefined && src[k] !== null) o[k] = src[k]; });
  if ("kg" in o) o.kg = amgFxR2(amgTxKg(o.kg));
  return o;
}
const amgFxLedgerDoc = (led, now) => ({ id: led.id, orderId: led.orderId, vouchers: led.vouchers, keys: led.keys, exportedKg: amgFxLedgerSum(led), version: (led.version || 0) + 1, updatedAt: now, updatedBy: amgTxWho() });

/* Lập phiếu xuất. rec: { orderId, date, shift, kg, giver, receiver, note, clientKey }. known: các phiếu đang thấy (tính số thứ tự mã). */
async function amgFxCreate(rec, known) {
  if (!amgFxCanAdd(window.__AMG_USER)) throw new Error("Bạn không có quyền lập phiếu xuất thành phẩm.");
  const pre = amgFxValidate(rec);
  if (Object.keys(pre).length) throw new Error(Object.values(pre)[0]);
  const date = rec.date || amgTodayKey(), key = amgFxSafeKey(rec.clientKey) || amgFxNewKey();
  let seq = amgFxNextSeq(known, date);
  for (let attempt = 0; attempt < 12; attempt++, seq++) {
    const code = amgFxCode(date, seq);
    try {
      return await amgFlowTx(async ctx => {
        const [order, ledRaw, dup] = await ctx.getAll([[FS.orders, rec.orderId], [AMG_FX_LEDGER, rec.orderId], [AMG_FX_COL, code]]);
        if (!order) throw new Error("Không tìm thấy đơn hàng (có thể đã bị xóa)");
        const led = amgFxLedgerOf(rec.orderId, ledRaw, known);
        if (led.keys[key]) { // đã ghi nhận lần bấm này rồi → không tạo phiếu thứ hai
          const exist = await ctx.get(AMG_FX_COL, led.keys[key]);
          if (exist) return { duplicate: true, doc: exist };
        }
        if (dup) { const e = new Error("Mã phiếu đã tồn tại: " + code); e.code = "dup-code"; throw e; }
        const el = amgFxEligible(order), exported = amgFxLedgerSum(led), remaining = amgFxR2(el.kg - exported);
        if (!(el.kg > 0)) throw new Error("Đơn chưa có thành phẩm hoàn thành ở công đoạn cuối — chưa đủ điều kiện xuất kho");
        const errs = amgFxValidate(rec, remaining);
        if (Object.keys(errs).length) throw new Error(Object.values(errs)[0]);
        const now = new Date().toISOString(), kg = amgFxR2(amgTxKg(rec.kg));
        const doc = Object.assign(amgFxPick(rec), amgFxOrderSnap(order, el), {
          id: code, code, status: "cho_nhan", version: 1, clientKey: key, eligibleKgAtCreate: el.kg, exportedKgBefore: exported, adjustments: [],
          createdAt: now, createdBy: amgTxWho(), updatedAt: now, updatedBy: amgTxWho()
        });
        led.vouchers[code] = kg; led.keys[key] = code;
        ctx.set(AMG_FX_COL, code, doc);
        ctx.set(AMG_FX_LEDGER, led.id, amgFxLedgerDoc(led, now));
        amgTxAudit(ctx, AMG_FX_COL, "create", doc, `Lập phiếu xuất thành phẩm ${code} · ${fmtNum(kg)} ${el.unit} · ${amgOrderLabel(order)}`, { orderId: order.id });
        return doc;
      });
    } catch (e) { if (!e || e.code !== "dup-code") throw e; }
  }
  throw new Error("Không sinh được mã phiếu duy nhất. Hãy thử lại.");
}

/* Điều chỉnh phiếu (số lượng / người giao / người nhận / ngày / ghi chú). Bắt buộc lý do; ghi lịch sử điều chỉnh trên phiếu + nhật ký. */
async function amgFxAdjust(id, patch, reason, expectedVersion, known) {
  const why = String(reason || "").trim();
  if (why.length < 3) throw new Error("Vui lòng ghi lý do điều chỉnh (≥ 3 ký tự)");
  return amgFlowTx(async ctx => {
    const cur = await ctx.get(AMG_FX_COL, id);
    if (!cur) throw new Error("Không tìm thấy phiếu " + id);
    if ((cur.version || 0) !== (expectedVersion || 0)) { const e = new Error("Phiếu vừa được người khác cập nhật. Hãy đóng và mở lại để xem bản mới nhất."); e.code = "version-conflict"; throw e; }
    if (!amgFxEditable(window.__AMG_USER, cur)) throw new Error(cur.status === "huy" ? "Phiếu đã hủy, không điều chỉnh được" : "Phiếu đã bàn giao — chỉ Admin/Quản đốc được điều chỉnh");
    const [order, ledRaw] = await ctx.getAll([[FS.orders, cur.orderId], [AMG_FX_LEDGER, cur.orderId]]);
    const led = amgFxLedgerOf(cur.orderId, ledRaw, known);
    const merged = Object.assign({}, cur, amgFxPick(Object.assign({}, patch, { orderId: cur.orderId })));
    const el = order ? amgFxEligible(order) : { kg: cur.eligibleKgAtCreate || 0, unit: cur.orderUnit || "kg", stageKey: cur.stageKey };
    const exportedOthers = amgFxR2(amgFxLedgerSum(led) - (Number(led.vouchers[id]) || 0));
    const errs = amgFxValidate(merged, amgFxR2(el.kg - exportedOthers));
    if (Object.keys(errs).length) throw new Error(Object.values(errs)[0]);
    const now = new Date().toISOString(), adj = (cur.adjustments || []).concat([{ at: now, by: amgTxWho(), fromKg: cur.kg, toKg: merged.kg, reason: why }]);
    const next = Object.assign(merged, { id, code: cur.code || id, status: cur.status, adjustments: adj, version: (cur.version || 0) + 1, updatedAt: now, updatedBy: amgTxWho() });
    led.vouchers[id] = next.kg;
    ctx.set(AMG_FX_COL, id, next);
    ctx.set(AMG_FX_LEDGER, led.id, amgFxLedgerDoc(led, now));
    amgTxAudit(ctx, AMG_FX_COL, "update", next, `Điều chỉnh phiếu xuất ${id}: ${fmtNum(cur.kg)} → ${fmtNum(next.kg)} ${el.unit} — lý do: ${why}`, { orderId: cur.orderId });
    return next;
  });
}

/* Kho xác nhận đã nhận bàn giao: cho_nhan → da_nhan (bấm hai lần không làm lại) */
async function amgFxConfirmReceive(id, expectedVersion) {
  if (!amgFxCanConfirm(window.__AMG_USER)) throw new Error("Bạn không có quyền xác nhận bàn giao. Liên hệ quản đốc hoặc quản trị viên.");
  return amgFlowTx(async ctx => {
    const cur = await ctx.get(AMG_FX_COL, id);
    if (!cur) throw new Error("Không tìm thấy phiếu " + id);
    if (cur.status === "da_nhan") return { duplicate: true, doc: cur };
    if ((cur.version || 0) !== (expectedVersion || 0)) { const e = new Error("Phiếu vừa được người khác cập nhật. Hãy đóng và mở lại để xem bản mới nhất."); e.code = "version-conflict"; throw e; }
    if (cur.status !== "cho_nhan") throw new Error("Chỉ xác nhận được phiếu đang chờ kho nhận");
    const now = new Date().toISOString();
    const next = Object.assign({}, cur, { status: "da_nhan", receivedAt: now, receivedBy: amgTxWho(), version: (cur.version || 0) + 1, updatedAt: now, updatedBy: amgTxWho() });
    ctx.set(AMG_FX_COL, id, next);
    amgTxAudit(ctx, AMG_FX_COL, "confirm", next, `Kho xác nhận đã nhận bàn giao phiếu ${id} · ${fmtNum(cur.kg)} ${cur.orderUnit || "kg"}`, { from: cur.status, to: "da_nhan", orderId: cur.orderId });
    return { doc: next };
  });
}

/* Hủy phiếu: bắt buộc lý do; số lượng trả lại "còn chờ xuất"; phiếu vẫn được giữ để truy vết. */
async function amgFxCancel(id, reason, expectedVersion, known) {
  const why = String(reason || "").trim();
  if (why.length < 3) throw new Error("Vui lòng ghi lý do hủy phiếu (≥ 3 ký tự)");
  return amgFlowTx(async ctx => {
    const cur = await ctx.get(AMG_FX_COL, id);
    if (!cur) throw new Error("Không tìm thấy phiếu " + id);
    if (cur.status === "huy") return { duplicate: true, doc: cur };
    if ((cur.version || 0) !== (expectedVersion || 0)) { const e = new Error("Phiếu vừa được người khác cập nhật. Hãy đóng và mở lại để xem bản mới nhất."); e.code = "version-conflict"; throw e; }
    if (!amgFxEditable(window.__AMG_USER, cur)) throw new Error(cur.status === "da_nhan" ? "Phiếu đã bàn giao — chỉ Admin/Quản đốc được hủy" : "Bạn không có quyền hủy phiếu.");
    const ledRaw = await ctx.get(AMG_FX_LEDGER, cur.orderId);
    const led = amgFxLedgerOf(cur.orderId, ledRaw, known);
    delete led.vouchers[id];
    const now = new Date().toISOString();
    const next = Object.assign({}, cur, { status: "huy", statusBeforeCancel: cur.status, cancelReason: why, cancelledAt: now, cancelledBy: amgTxWho(), version: (cur.version || 0) + 1, updatedAt: now, updatedBy: amgTxWho() });
    ctx.set(AMG_FX_COL, id, next);
    ctx.set(AMG_FX_LEDGER, led.id, amgFxLedgerDoc(led, now));
    amgTxAudit(ctx, AMG_FX_COL, "cancel", next, `Hủy phiếu xuất ${id} (${fmtNum(cur.kg)} ${cur.orderUnit || "kg"}) — lý do: ${why}`, { from: cur.status, to: "huy", orderId: cur.orderId });
    return { doc: next };
  });
}
