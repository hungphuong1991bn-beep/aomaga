/* ===================== SỔ BÀN GIAO GỐI ĐẦU (v75) — LỚP GHI DỮ LIỆU =====================
   Mỗi đơn một tài liệu  stageHandovers/{orderId}  chứa toàn bộ phiếu của đơn đó.
   MỌI thao tác (lập / giao / xác nhận / từ chối / hủy / sửa / bật-tắt kiểm soát) là MỘT lần ghi có điều kiện (casDoc, so ETag) lên tài liệu này:
     - dữ liệu được đọc lại từ máy chủ ngay trước khi ghi; bị thiết bị khác ghi xen thì tự đọc lại, tính lại, ghi lại;
     - khả dụng được tính LẠI trong lần ghi → hai thiết bị cùng lập phiếu không thể cùng "lấy" một lượng;
     - phiếu có mã sinh một lần khi mở hộp thoại → bấm lại / gửi lại cùng mã trả về { duplicate:true }, không tạo phiếu mới;
     - chuyển trạng thái đọc trạng thái hiện tại trong lần ghi → xác nhận lại / hủy lại không cộng, không trừ lần hai.
   Phiếu không ghi vào order.stages (xem domain/pipeline.js) nên không thể cộng trùng vào sản lượng đã sản xuất. */

function amgHoWho() { const u = window.__AMG_USER; return (u && (u.fullName || u.username)) || ""; }
function amgHoUser() { return amgTrustedUser(window.__AMG_USER); }
// Quyền: t = lập, s = sửa/giao/hủy, c = xác nhận. Tổ trưởng còn bị giới hạn theo công đoạn.
function amgHoPerm(letter, label) {
  const u = amgHoUser();
  if (!u || u.__disabled || u.role === "none") throw new Error(`Bạn không có quyền ${label}.`);
  if (amgIsPower(u) || amgCan(u, letter, "dieuhanh")) return u;
  throw new Error(`Bạn không có quyền ${label}. Liên hệ quản đốc hoặc quản trị viên.`);
}
function amgHoScope(stageKey, label) {
  const u = amgHoUser();
  if (amgInStageScope(u, stageKey)) return;
  const mine = (amgLeaderStages(u) || []).map(k => amgStageLabel(k)).join(", ");
  throw new Error(`Tổ trưởng chỉ được ${label} ở công đoạn thuộc tổ được giao (${mine || "chưa được giao công đoạn nào"}). Công đoạn "${amgStageLabel(stageKey)}" nằm ngoài phạm vi.`);
}
function amgHoErr(msg, code) { const e = new Error(msg); if (code) e.code = code; return e; }

async function amgHoReadOrder(orderId) {
  const snap = await window.__db.collection(FS.orders).doc(orderId).get();
  const ex = typeof snap.exists === "function" ? snap.exists() : snap.exists;
  return ex ? Object.assign({ id: orderId }, snap.data()) : null;
}
function amgHoAudit(type, detail, orderId, extra) {
  try {
    const id = amgNewKey("AL");
    return window.__db.collection(FS.audit).doc(id).set(Object.assign({ id, type, detail, targetId: orderId || "", user: amgHoWho(), ts: firebase.firestore.FieldValue.serverTimestamp(), date: amgTodayKey() }, extra || {})).catch(() => {});
  } catch (e) { return Promise.resolve(); }
}

// Ghi có điều kiện lên sổ của một đơn. mutator(cur, order) → sổ mới | null (không đổi). Trả { doc, duplicate? }.
async function amgHoMutate(orderId, mutator) {
  const order = await amgHoReadOrder(orderId);
  if (!order) throw amgHoErr("Không tìm thấy đơn hàng " + orderId);
  const run = cur => {
    const base = cur || { id: orderId, orderId, version: 0, slips: [] };
    const res = mutator(base, order);
    if (!res) return null;
    const next = Object.assign({}, base, res.ledger, { id: orderId, orderId, updatedAt: new Date().toISOString(), updatedBy: amgHoWho() });
    next.version = (base.version || 0) + 1;
    run.meta = res.meta;
    return next;
  };
  const db = window.__db;
  if (typeof db.casDoc === "function") {
    try {
      const r = await db.casDoc(AMG_HO_COL, orderId, async cur => run(cur));
      if (!r.committed) return Object.assign({ doc: r.doc, duplicate: true }, run.meta || {});
      return Object.assign({ doc: r.doc }, run.meta || {});
    } catch (e) {
      if (!e || e.code !== "no-etag") throw e;
    }
  }
  // Không có ghi có điều kiện (máy chủ không công khai ETag): đọc → ghi tuần tự trong trình duyệt này
  return amgFlowSerial(async () => {
    const snap = await db.collection(AMG_HO_COL).doc(orderId).get();
    const ex = typeof snap.exists === "function" ? snap.exists() : snap.exists;
    const next = run(ex ? snap.data() : null);
    if (!next) return Object.assign({ doc: ex ? snap.data() : null, duplicate: true }, run.meta || {});
    await db.collection(AMG_HO_COL).doc(orderId).set(next);
    return Object.assign({ doc: next }, run.meta || {});
  });
}
function amgHoFindSlip(ledger, slipId) {
  const sl = amgHoSlips(ledger).find(s => s.id === slipId);
  if (!sl) throw amgHoErr("Không tìm thấy phiếu " + slipId);
  return sl;
}
function amgHoReplace(ledger, slip) { return amgHoSlips(ledger).map(s => (s.id === slip.id ? slip : s)); }
function amgHoNeedReason(reason, label) {
  const why = String(reason || "").trim();
  if (why.length < 3) throw amgHoErr("Vui lòng ghi lý do " + label);
  return why;
}
function amgHoCheckVersion(slip, expected) {
  if (expected !== undefined && expected !== null && (slip.version || 0) !== expected) throw amgHoErr("Phiếu vừa được người khác cập nhật. Hãy đóng và mở lại để xem bản mới nhất.", "version-conflict");
}

/* ---------- LẬP PHIẾU ---------- */
// p: { clientKey (mã phiếu, sinh khi mở hộp thoại), orderId, fromStage, kgOk, kgNg, fromMachineId, toMachineId, giver, receiver, note, handoverAt, release }
async function amgHoCreate(p) {
  amgHoPerm("t", "lập phiếu bàn giao");
  const orderId = String(p.orderId || "").trim();
  const id = String(p.clientKey || "").trim();
  if (!orderId) throw amgHoErr("Thiếu mã đơn hàng");
  if (!/^GD-[A-Z0-9-]{6,}$/.test(id)) throw amgHoErr("Thiếu mã phiếu — hãy mở lại hộp thoại lập phiếu");
  amgHoScope(p.fromStage, "lập phiếu bàn giao");
  const r = await amgHoMutate(orderId, (cur, order) => {
    if (amgHoSlips(cur).some(s => s.id === id)) return null; // đã ghi rồi: không tạo lần hai
    const stages = amgPipelineStages(order, cur, []);
    const v = amgHoValidateInput(p, order, stages);
    const first = Object.keys(v.errors)[0];
    if (first) throw amgHoErr(v.errors[first]);
    const st = v.stage;
    const avail = st.available;
    if (v.total > avail + AMG_HO_EPS) throw amgHoErr(`Không bàn giao vượt sản lượng đạt còn khả dụng: muốn giao ${v.total} kg, chỉ còn ${Math.max(0, avail)} kg đủ điều kiện của ${st.label}.`, "over-available");
    const now = new Date().toISOString(), who = amgHoWho();
    const seq = amgHoSlips(cur).reduce((m, s) => Math.max(m, Number(s.seq) || 0), 0) + 1;
    const status = p.release === false ? "cho_ban_giao" : "cho_xn";
    const slip = {
      id, seq, orderId, status, version: 1,
      customer: order.customer || "", product: order.product || order.materialCode || "", spec: order.spec || "", unit: amgOrderUnit(order),
      fromStage: st.key, toStage: st.next,
      fromMachineId: String(p.fromMachineId || ""), toMachineId: String(p.toMachineId || ""),
      kgOk: v.ok, kgNg: v.ng, kgTotal: v.total,
      handoverAt: p.handoverAt || now, giver: String(p.giver || who).trim(), receiver: String(p.receiver || "").trim(),
      note: String(p.note || "").trim(),
      createdAt: now, createdBy: who,
      history: [amgHoHistoryEntry("create", who, `Lập phiếu ${v.ok} kg đạt${v.ng ? " + " + v.ng + " kg NG" : ""}: ${amgStageLabel(st.key)} → ${amgStageLabel(st.next)}`, { to: status })]
    };
    return { ledger: { slips: amgHoSlips(cur).concat([slip]) }, meta: { slip } };
  });
  if (!r.duplicate) amgHoAudit("handover_create", `Lập phiếu gối đầu ${id}: ${amgStageLabel(r.slip.fromStage)} → ${amgStageLabel(r.slip.toStage)}, ${r.slip.kgOk} kg đạt${r.slip.kgNg ? " + " + r.slip.kgNg + " kg NG" : ""} (đơn ${amgOrderLabelById(orderId)})`, orderId, { slipId: id, stageKey: r.slip.fromStage });
  return r;
}

/* ---------- CHUYỂN TRẠNG THÁI: giao (cho_xn), xác nhận (da_xn), từ chối (tu_choi), hủy (huy) ---------- */
// o: { reason, expectedVersion, receiver }
async function amgHoTransition(orderId, slipId, to, o) {
  o = o || {};
  const labels = { cho_xn: "bàn giao phiếu", da_xn: "xác nhận nhận bán thành phẩm", tu_choi: "từ chối nhận", huy: "hủy phiếu" };
  if (!labels[to]) throw amgHoErr("Trạng thái đích không hợp lệ");
  const r = await amgHoMutate(orderId, (cur, order) => {
    const sl = amgHoFindSlip(cur, slipId);
    if (sl.status === to) return null;                       // đã ở trạng thái này: không làm lần hai
    amgHoCheckVersion(sl, o.expectedVersion);
    if (!amgHoCanMove(sl.status, to)) throw amgHoErr(`Phiếu đang ở trạng thái "${amgHoStatusMeta(sl.status).label}" — không thể ${labels[to]}.`);
    const who = amgHoWho(), now = new Date().toISOString();
    const patch = { status: to, version: (sl.version || 0) + 1 };
    let detail = "";
    if (to === "cho_xn") {
      amgHoPerm("s", labels[to]); amgHoScope(sl.fromStage, labels[to]);
      patch.releasedAt = now; patch.releasedBy = who; detail = "Giao phiếu, chờ công đoạn nhận xác nhận";
    } else if (to === "da_xn") {
      amgHoPerm("c", labels[to]); amgHoScope(sl.toStage, labels[to]);
      // Sản lượng công đoạn giao có thể đã bị sửa giảm sau khi lập phiếu → không xác nhận phiếu không còn đủ cơ sở
      const st = amgPipelineStages(order, cur, []).find(s => s.key === sl.fromStage);
      if (st && st.over) throw amgHoErr(`Sản lượng của ${amgStageLabel(sl.fromStage)} (${st.produced} kg) đã nhỏ hơn tổng các phiếu đang giữ chỗ (${amgHoR2(st.reserved + amgHoBase(cur, sl.toStage))} kg). Hãy sửa/hủy bớt phiếu trước khi xác nhận.`, "over-available");
      patch.confirmedAt = now; patch.confirmedBy = who; patch.receiver = String(o.receiver || sl.receiver || who).trim(); detail = "Công đoạn nhận xác nhận đã nhận " + sl.kgOk + " kg";
    } else if (to === "tu_choi") {
      amgHoPerm("c", labels[to]); amgHoScope(sl.toStage, labels[to]);
      patch.rejectReason = amgHoNeedReason(o.reason, "từ chối nhận"); patch.rejectedAt = now; patch.rejectedBy = who; detail = "Từ chối nhận: " + patch.rejectReason;
    } else {
      amgHoPerm("s", labels[to]);
      if (sl.status === "da_xn") {
        const u = amgHoUser();
        if (!amgIsPower(u)) throw amgHoErr("Phiếu đã được công đoạn nhận xác nhận — chỉ Admin/Quản đốc được hủy (kèm lý do, có nhật ký).", "forbidden");
        // đơn kiểm soát bàn giao: hủy phiếu đã nhận không được làm lượng nhận thấp hơn lượng công đoạn nhận đã chạy
        if (amgHoMode(order, cur)) {
          const toSt = amgPipelineStages(order, cur, []).find(s => s.key === sl.toStage);
          if (toSt && amgHoR2(toSt.received - sl.kgOk) < toSt.produced - AMG_HO_EPS) throw amgHoErr(`Không hủy được: ${amgStageLabel(sl.toStage)} đã chạy ${toSt.produced} kg dựa trên lượng đã nhận; sau khi hủy chỉ còn ${amgHoR2(toSt.received - sl.kgOk)} kg.`, "in-use");
        }
      } else { amgHoScope(sl.fromStage, labels[to]); }
      patch.cancelReason = amgHoNeedReason(o.reason, "hủy phiếu"); patch.cancelledAt = now; patch.cancelledBy = who; patch.statusBeforeCancel = sl.status; detail = "Hủy phiếu (" + amgHoStatusMeta(sl.status).label + "): " + patch.cancelReason;
    }
    const nsl = Object.assign({}, sl, patch, { history: (sl.history || []).concat([amgHoHistoryEntry("status", who, detail, { from: sl.status, to })]).slice(-40) });
    return { ledger: { slips: amgHoReplace(cur, nsl) }, meta: { slip: nsl, from: sl.status } };
  });
  if (!r.duplicate) amgHoAudit("handover_" + to, `Phiếu gối đầu ${slipId}: ${amgHoStatusMeta(r.from).label} → ${amgHoStatusMeta(to).label}${o.reason ? " — " + o.reason : ""}`, orderId, { slipId, fromStatus: r.from, toStatus: to, stageKey: r.slip && r.slip.fromStage });
  return r;
}

/* ---------- SỬA PHIẾU ---------- */
// patch: { kgOk, kgNg, fromMachineId, toMachineId, note, receiver, giver, handoverAt }; o: { reason, expectedVersion }
async function amgHoEdit(orderId, slipId, patch, o) {
  o = o || {};
  const r = await amgHoMutate(orderId, (cur, order) => {
    const sl = amgHoFindSlip(cur, slipId);
    amgHoCheckVersion(sl, o.expectedVersion);
    if (sl.status === "tu_choi" || sl.status === "huy") throw amgHoErr("Phiếu đã " + (sl.status === "huy" ? "hủy" : "bị từ chối") + " — không sửa được.");
    const u = amgHoUser();
    amgHoPerm("s", "sửa phiếu bàn giao"); amgHoScope(sl.fromStage, "sửa phiếu bàn giao");
    let why = "";
    if (sl.status === "da_xn") {
      if (!amgIsPower(u)) throw amgHoErr("Phiếu đã được công đoạn nhận xác nhận — chỉ Admin/Quản đốc được sửa (kèm lý do, có nhật ký).", "forbidden");
      why = amgHoNeedReason(o.reason, "sửa phiếu đã xác nhận");
    }
    const next = Object.assign({}, sl);
    const changed = [];
    ["fromMachineId", "toMachineId", "note", "receiver", "giver"].forEach(k => { if (patch[k] !== undefined && String(patch[k]).trim() !== String(sl[k] || "")) { next[k] = String(patch[k]).trim(); changed.push(`${k}: "${sl[k] || ""}" → "${next[k]}"`); } });
    if (patch.handoverAt && patch.handoverAt !== sl.handoverAt) { next.handoverAt = patch.handoverAt; changed.push("thời điểm bàn giao"); }
    const qtyChanged = (patch.kgOk !== undefined && amgHoR2(amgHoNum(patch.kgOk)) !== sl.kgOk) || (patch.kgNg !== undefined && amgHoR2(amgHoNum(patch.kgNg === "" ? 0 : patch.kgNg)) !== sl.kgNg);
    if (qtyChanged) {
      const stages = amgPipelineStages(order, Object.assign({}, cur, { slips: amgHoSlips(cur).filter(s => s.id !== sl.id) }), []);
      const v = amgHoValidateInput({ fromStage: sl.fromStage, kgOk: patch.kgOk !== undefined ? patch.kgOk : sl.kgOk, kgNg: patch.kgNg !== undefined ? patch.kgNg : sl.kgNg }, order, stages);
      const first = Object.keys(v.errors)[0];
      if (first) throw amgHoErr(v.errors[first]);
      if (v.total > v.stage.available + AMG_HO_EPS) throw amgHoErr(`Không bàn giao vượt sản lượng đạt còn khả dụng: muốn ${v.total} kg, chỉ còn ${Math.max(0, v.stage.available)} kg.`, "over-available");
      if (sl.status === "da_xn" && amgHoMode(order, cur)) {
        const toSt = amgPipelineStages(order, cur, []).find(s => s.key === sl.toStage);
        if (toSt && amgHoR2(toSt.received - sl.kgOk + v.ok) < toSt.produced - AMG_HO_EPS) throw amgHoErr(`Không giảm được: ${amgStageLabel(sl.toStage)} đã chạy ${toSt.produced} kg dựa trên lượng đã nhận.`, "in-use");
      }
      changed.push(`kg đạt ${sl.kgOk} → ${v.ok}, kg NG ${sl.kgNg} → ${v.ng}`);
      next.kgOk = v.ok; next.kgNg = v.ng; next.kgTotal = v.total;
    }
    if (!changed.length) return null; // không có gì đổi
    const who = amgHoWho();
    next.version = (sl.version || 0) + 1; next.updatedAt = new Date().toISOString(); next.updatedBy = who;
    next.history = (sl.history || []).concat([amgHoHistoryEntry("edit", who, (why ? "Lý do: " + why + ". " : "") + changed.join("; "), { before: { kgOk: sl.kgOk, kgNg: sl.kgNg } })]).slice(-40);
    return { ledger: { slips: amgHoReplace(cur, next) }, meta: { slip: next, changed } };
  });
  if (!r.duplicate) amgHoAudit("handover_edit", `Sửa phiếu gối đầu ${slipId}: ${(r.changed || []).join("; ")}${o.reason ? " — " + o.reason : ""}`, orderId, { slipId });
  return r;
}

/* ---------- BẬT / TẮT KIỂM SOÁT BÀN GIAO CỦA ĐƠN (chỉ Admin/Quản đốc) ---------- */
async function amgHoSetMode(orderId, on, reason) {
  const u = amgHoUser();
  if (!amgIsPower(u)) throw amgHoErr("Chỉ Admin/Quản đốc được bật/tắt kiểm soát bàn giao của đơn.", "forbidden");
  const why = on ? String(reason || "").trim() : amgHoNeedReason(reason, "tắt kiểm soát bàn giao");
  const r = await amgHoMutate(orderId, (cur, order) => {
    if (amgHoMode(order, cur) === !!on && (!on || cur.base)) return null;
    if (!amgIsFlowOrder(order)) throw amgHoErr("Đơn chưa xác nhận quy trình sản xuất");
    const next = { mode: !!on };
    if (on) {
      // Nền: phần các công đoạn sau ĐÃ có trước khi bật (và chưa có phiếu xác nhận) được coi là đã nhận — không chặn oan đơn đang chạy dở
      const stages = amgPipelineStages(order, Object.assign({}, cur, { base: {} }), []);
      const base = {};
      stages.forEach(st => {
        if (st.isFirst) return;
        const need = amgHoR2(Math.max(0, st.produced - st.inConfirmed));
        const prev = stages[st.idx - 1];
        const room = amgHoR2(Math.max(0, prev.produced - prev.reserved));
        base[st.key] = amgHoR2(Math.min(need, room));
      });
      next.base = base; next.baseAt = new Date().toISOString(); next.baseBy = amgHoWho();
    }
    const who = amgHoWho();
    next.modeHistory = (cur.modeHistory || []).concat([{ at: new Date().toISOString(), by: who, on: !!on, reason: why }]).slice(-20);
    return { ledger: next, meta: { on: !!on } };
  });
  if (!r.duplicate) amgHoAudit("handover_mode", `${on ? "Bật" : "Tắt"} kiểm soát bàn giao gối đầu cho đơn ${amgOrderLabelById(orderId)}${why ? ": " + why : ""}`, orderId);
  return r;
}

/* ---------- Đọc sổ của đơn (dùng trong giao dịch ghi sản lượng) ---------- */
async function amgHoReadLedger(ctx, orderId) {
  try {
    if (ctx && typeof ctx.get === "function") return await ctx.get(AMG_HO_COL, orderId);
    const snap = await window.__db.collection(AMG_HO_COL).doc(orderId).get(); // không có ngữ cảnh giao dịch: đọc trực tiếp
    const ex = typeof snap.exists === "function" ? snap.exists() : snap.exists;
    return ex ? snap.data() : null;
  } catch (e) { return null; }
}
