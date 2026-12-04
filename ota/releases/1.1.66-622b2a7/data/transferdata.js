/* ===================== GHI DỮ LIỆU PHIẾU NHẬP LIỆU / XUẤT THÀNH PHẨM (v74) =====================
   Mọi thao tác ghi đi qua amgFlowTx (một giao dịch, kiểm quyền bằng cổng ghi amgCheckWrite) và ghi nhật ký chung đúng MỘT lần.
   - Mã phiếu sinh tự động, KHÔNG trùng: id tài liệu = mã phiếu; nếu đã tồn tại thì tăng số thứ tự và thử lại.
   - Khóa phiên bản: sửa/chuyển trạng thái trên bản cũ → báo xung đột, không ghi đè.
   - Xác nhận / hủy là bước chuyển trạng thái có điều kiện đọc trạng thái hiện tại TRONG giao dịch → bấm hai lần không cộng trùng.
   - Không đụng order.stages / finishedDone, không đụng lots / stockMoves. */

function amgTxWho() { return amgWho(); }
function amgTxCanConfirm(user) { return !!user && (amgIsPower(user) || amgCan(user, "c", "kho")); }
function amgTxCanAdd(user) { return !!user && (amgIsPower(user) || amgCan(user, "t", "kho")); }
function amgTxCanEdit(user) { return !!user && (amgIsPower(user) || amgCan(user, "s", "kho")); }
function amgTxCanDelete(user) { return !!user && (amgIsPower(user) || amgCan(user, "x", "kho")); }
// Phiếu khóa: đã xác nhận / đã cấp / đã hủy. Chỉ Admin/Quản đốc mới sửa phiếu đã xác nhận; phiếu hủy không sửa được.
function amgTxEditable(user, rec) {
  if (!rec || !amgTxCanEdit(user)) return false;
  if (rec.status === "huy") return false;
  if (rec.status === "cho_xn") return true;
  return amgIsPower(user);
}

function amgTxAudit(ctx, col, action, rec, detail, extra) {
  const id = amgNewId("AL");
  ctx.set(FS.audit, id, Object.assign({ id, ts: new Date().toISOString(), type: "record_" + action, col, targetId: rec.id, user: amgTxWho(), detail, date: amgTodayKey() }, extra || {}));
}
const AMG_TX_PERSIST_FIELDS = {
  productionMaterialReceipts: ["date", "shift", "giver", "receiver", "materialType", "wireSpec", "diameter", "kg", "lotNo", "note", "orderId", "materialCode", "purpose", "stageKey"],
  productionFinishedTransfers: ["date", "shift", "orderId", "stageKey", "machineId", "productKind", "productName", "spec", "kgDone", "kgOk", "kgNg", "rolls", "note", "area", "areaNote", "giver", "receiver", "handoverAt"]
};
function amgTxPick(col, src) {
  const o = {};
  AMG_TX_PERSIST_FIELDS[col].forEach(k => { if (src[k] !== undefined && src[k] !== null) o[k] = src[k]; });
  ["kg", "kgDone", "kgOk", "kgNg", "rolls"].forEach(k => { if (k in o && o[k] !== "") o[k] = amgTxR2(amgTxKg(o[k])); });
  if ("diameter" in o && o.diameter !== "") o.diameter = amgTxR2(amgTxKg(o.diameter));
  if ("kgNg" in o && (o.kgNg === "" || Number.isNaN(o.kgNg))) o.kgNg = 0;
  return o;
}
// Gắn thông tin đơn hàng (ảnh chụp tại thời điểm lập phiếu, để tra cứu khi đơn bị xóa/đổi) — dữ liệu GỐC của đơn không bị sửa
function amgTxOrderSnap(order) {
  return order ? { customer: order.customer || "", orderSpec: order.spec || "", orderMaterial: order.materialCode || "", orderQty: typeof order.quantity === "number" ? order.quantity : null, orderUnit: order.unit === "m" ? "m" : "kg" } : {};
}

// rec: dữ liệu biểu mẫu; known: các phiếu đang thấy (để tính số thứ tự kế tiếp)
async function amgTxCreate(col, rec, known) {
  if (!AMG_TX_PREFIX[col]) throw new Error("Bộ dữ liệu không hợp lệ: " + col);
  const errs = col === "productionMaterialReceipts" ? amgTxValidateReceipt(rec) : amgTxValidateTransfer(rec);
  if (Object.keys(errs).length) throw new Error(Object.values(errs)[0]);
  const prefix = AMG_TX_PREFIX[col], date = rec.date || amgTodayKey();
  let seq = amgTxNextSeq(known, prefix, date);
  for (let attempt = 0; attempt < 12; attempt++, seq++) {
    const code = amgTxCode(prefix, date, seq);
    try {
      return await amgFlowTx(async ctx => {
        const [dup, order] = await ctx.getAll([[col, code], rec.orderId ? [FS.orders, rec.orderId] : null]);
        if (dup) { const e = new Error("Mã phiếu đã tồn tại: " + code); e.code = "dup-code"; throw e; }
        if (rec.orderId && !order) throw new Error("Không tìm thấy đơn hàng đã chọn (có thể đã bị xóa)");
        const now = new Date().toISOString();
        const doc = Object.assign(amgTxPick(col, rec), amgTxOrderSnap(order), {
          id: code, code, status: "cho_xn", version: 1, createdAt: now, createdBy: amgTxWho(), updatedAt: now, updatedBy: amgTxWho()
        });
        if (col === "productionMaterialReceipts" && order && !doc.materialCode) doc.materialCode = order.materialCode || "";
        if (col === "productionFinishedTransfers") {
          if (!doc.spec) doc.spec = order.spec || "";
          if (doc.kgNg === undefined) doc.kgNg = 0;
          if (!doc.handoverAt) doc.handoverAt = now;
        }
        ctx.set(col, code, doc);
        amgTxAudit(ctx, col, "create", doc, `Lập ${AMG_COLLECTIONS[col].label.toLowerCase()} ${code}${doc.kg ? " · " + fmtNum(doc.kg) + " kg" : ""}${doc.kgOk !== undefined ? " · đạt " + fmtNum(doc.kgOk) + " kg" : ""}`);
        return doc;
      });
    } catch (e) { if (!e || e.code !== "dup-code") throw e; }
  }
  throw new Error("Không sinh được mã phiếu duy nhất. Hãy thử lại.");
}

async function amgTxUpdate(col, id, patch, expectedVersion) {
  return amgFlowTx(async ctx => {
    const cur = await ctx.get(col, id);
    if (!cur) throw new Error("Không tìm thấy phiếu " + id);
    if ((cur.version || 0) !== (expectedVersion || 0)) { const e = new Error("Phiếu vừa được người khác cập nhật. Hãy đóng và mở lại để xem bản mới nhất."); e.code = "version-conflict"; throw e; }
    if (!amgTxEditable(window.__AMG_USER, cur)) throw new Error(cur.status === "huy" ? "Phiếu đã hủy, không sửa được" : "Phiếu đã khóa — chỉ Admin/Quản đốc được sửa phiếu đã xác nhận");
    const merged = Object.assign({}, cur, amgTxPick(col, patch));
    const errs = col === "productionMaterialReceipts" ? amgTxValidateReceipt(merged) : amgTxValidateTransfer(merged);
    if (Object.keys(errs).length) throw new Error(Object.values(errs)[0]);
    let order = null;
    if (merged.orderId) { order = await ctx.get(FS.orders, merged.orderId); if (!order) throw new Error("Không tìm thấy đơn hàng đã chọn"); }
    const next = Object.assign(merged, amgTxOrderSnap(order), { id, code: cur.code || id, status: cur.status, version: (cur.version || 0) + 1, updatedAt: new Date().toISOString(), updatedBy: amgTxWho() });
    ctx.set(col, id, next);
    amgTxAudit(ctx, col, "update", next, `Sửa ${AMG_COLLECTIONS[col].label.toLowerCase()} ${id}${cur.status !== "cho_xn" ? " (phiếu đã " + (cur.status === "da_cap" ? "cấp" : "xác nhận") + ")" : ""}`);
    return next;
  });
}

/* Chuyển trạng thái. to: "da_xn" | "da_cap" | "huy". p: { reason, confirmWarnings, knownOkKg } */
async function amgTxTransition(col, id, to, expectedVersion, p) {
  p = p || {};
  const user = window.__AMG_USER;
  if (to !== "huy" && !amgTxCanConfirm(user)) throw new Error("Bạn không có quyền xác nhận phiếu. Liên hệ quản đốc hoặc quản trị viên.");
  if (to === "huy" && !(amgTxCanEdit(user))) throw new Error("Bạn không có quyền hủy phiếu.");
  const reason = String(p.reason || "").trim();
  if (to === "huy" && reason.length < 3) throw new Error("Vui lòng ghi lý do hủy phiếu (≥ 3 ký tự)");
  return amgFlowTx(async ctx => {
    const cur = await ctx.get(col, id);
    if (!cur) throw new Error("Không tìm thấy phiếu " + id);
    if (cur.status === to) return { duplicate: true, doc: cur };            // đã được người khác/lần bấm trước thực hiện → không làm lại
    if ((cur.version || 0) !== (expectedVersion || 0)) { const e = new Error("Phiếu vừa được người khác cập nhật. Hãy đóng và mở lại để xem bản mới nhất."); e.code = "version-conflict"; throw e; }
    const okFrom = { da_xn: ["cho_xn"], da_cap: ["da_xn"], huy: ["cho_xn", "da_xn", "da_cap"] }[to] || [];
    if (okFrom.indexOf(cur.status) < 0) throw new Error(`Không thể chuyển phiếu từ "${(col === "productionMaterialReceipts" ? AMG_TX_RECEIPT_STATUS : AMG_TX_TRANSFER_STATUS)[cur.status].label}" sang trạng thái này`);
    if (to === "huy" && cur.status !== "cho_xn" && !amgIsPower(user)) throw new Error("Phiếu đã xác nhận: chỉ Admin/Quản đốc được hủy");
    const now = new Date().toISOString(), warnings = [];
    if (to === "da_xn" && col === "productionFinishedTransfers") {
      const order = await ctx.get(FS.orders, cur.orderId);
      if (!order) throw new Error("Đơn hàng của phiếu không còn tồn tại — không xác nhận được");
      const stageDone = Number(order.stages && order.stages[cur.stageKey] && order.stages[cur.stageKey].done) || 0;
      const already = Number(p.knownOkKg) || 0;
      if (amgTxR2(already + (Number(cur.kgOk) || 0) + (Number(cur.kgNg) || 0)) > amgTxR2(stageDone) + 0.005) warnings.push(`Tổng bàn giao ${fmtNum(amgTxR2(already + (Number(cur.kgOk) || 0) + (Number(cur.kgNg) || 0)))} kg vượt sản lượng đã ghi tại công đoạn ${STAGE_MAP[cur.stageKey].label} (${fmtNum(stageDone)} kg).`);
      if (warnings.length && !p.confirmWarnings) { const e = new Error(warnings.join("\n")); e.code = "needs-confirm"; throw e; }
    }
    const next = Object.assign({}, cur, { status: to, version: (cur.version || 0) + 1, updatedAt: now, updatedBy: amgTxWho() });
    if (to === "da_xn") Object.assign(next, { confirmedAt: now, confirmedBy: amgTxWho() });
    if (to === "da_cap") Object.assign(next, { issuedAt: now, issuedBy: amgTxWho() });
    if (to === "huy") Object.assign(next, { cancelledAt: now, cancelledBy: amgTxWho(), cancelReason: reason, statusBeforeCancel: cur.status });
    ctx.set(col, id, next);
    const act = to === "da_xn" ? "confirm" : to === "da_cap" ? "issue" : "cancel";
    amgTxAudit(ctx, col, act, next, `${to === "da_xn" ? "Xác nhận" : to === "da_cap" ? "Xác nhận đã cấp cho sản xuất" : "Hủy"} ${AMG_COLLECTIONS[col].label.toLowerCase()} ${id}${to === "huy" ? " — lý do: " + reason : ""}`, { from: cur.status, to });
    return { doc: next, warnings };
  });
}

/* Xóa phiếu: CHỈ phiếu đang chờ xác nhận hoặc đã hủy, người có quyền xóa. Phiếu đã xác nhận phải HỦY (giữ lịch sử). */
async function amgTxDelete(col, id) {
  if (!amgTxCanDelete(window.__AMG_USER)) throw new Error("Bạn không có quyền xóa phiếu.");
  return amgFlowTx(async ctx => {
    const cur = await ctx.get(col, id);
    if (!cur) return { duplicate: true };
    if (cur.status !== "cho_xn" && cur.status !== "huy") throw new Error("Phiếu đã xác nhận không được xóa — hãy hủy phiếu để giữ lịch sử");
    ctx.del(col, id);
    amgTxAudit(ctx, col, "delete", cur, `Xóa ${AMG_COLLECTIONS[col].label.toLowerCase()} ${id}`);
    return { deleted: true };
  });
}
