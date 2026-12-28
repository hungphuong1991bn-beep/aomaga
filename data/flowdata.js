/* ===================== LỚP GHI DỮ LIỆU CỦA LUỒNG SẢN XUẤT (v46) =====================
   Nguyên tắc:
   1) Mọi thay đổi đa tài liệu (đơn + máy + lệnh + lượt sản lượng) nằm trong MỘT giao dịch Firestore
      → hai người thao tác cùng lúc không thể làm trùng lệnh hoặc trùng sản lượng.
   2) Dữ liệu được ĐỌC LẠI trong giao dịch rồi mới kiểm tra/ghi — không tin dữ liệu đang hiện trên màn hình.
   3) Mỗi lượt ghi có khóa chống trùng (id do giao diện sinh một lần khi mở hộp thoại): nhấn Lưu nhiều lần
      chỉ ghi nhận một lần.
   4) Bản offline (localStorage, không có runTransaction): các thao tác được xếp hàng tuần tự trong trình duyệt.
   Sản lượng nằm duy nhất ở order.stages[key].done (cùng nguồn với toàn hệ thống); lượt ghi chi tiết nằm ở
   productionEntries; mỗi lượt cũng được ghi vào auditLog (type "production_entry") với CÙNG id để các báo cáo
   hiện có (Tổng quan, Báo cáo, Chi tiết đơn) tiếp tục đọc đúng. */

const AMG_FLOW_COLS = { runs: "productionRuns", entries: "productionEntries" };
let AMG_FLOW_QUEUE = Promise.resolve();
function amgFlowSerial(fn) {
  const p = AMG_FLOW_QUEUE.then(fn, fn);
  AMG_FLOW_QUEUE = p.catch(() => {});
  return p;
}
const amgR2 = n => Math.round(n * 100) / 100;
const amgNowIso = () => new Date().toISOString();
function amgWho() {
  const u = window.__AMG_USER;
  return (u && (u.fullName || u.username)) || "";
}

// Lệnh còn "sống" theo trạng thái (kể cả lệnh thiếu khóa liên kết — để người có quyền dọn được)
const amgRunIsLive = run => !!run && AMG_RUN_OPEN.indexOf(run.productionStatus) > -1;

/* ---------- Quyền theo chức vụ (dùng chung cho giao diện và giao dịch) ---------- */
function amgFlowCan(user, what) {
  user = amgTrustedUser(user); // v75: vai trò/phạm vi luôn lấy lại từ tài khoản thật, không tin đối tượng người dùng có thể bị sửa trong trình duyệt
  if (!user || user.__disabled || user.role === "none") return false;
  if (what === "correct_output") return amgIsPower(user) || (amgIsLeader(user) && amgCan(user, "t", "dieuhanh")); // v88: sửa/hủy lượt sản lượng ghi nhầm — Admin, Quản đốc, Tổ trưởng
  if (what === "force_delete") return amgIsRoot(user);       // xóa đơn đang sản xuất / đã có lệnh & sản lượng: CHỈ Admin (không gồm Quản đốc)
  if (amgIsPower(user)) return true;                       // Admin, Quản đốc: toàn quyền
  if ((what === "cancel" || what === "relock") && amgIsLeader(user)) return false; // v75: Tổ trưởng không hủy lệnh / sửa khóa máy (thao tác quản trị dữ liệu)
  if (what === "cancel" || what === "relock") return amgCan(user, "s", "dieuhanh");
  if (what === "plan") return amgCan(user, "s", "dieuhanh");   // Nhân viên: phân máy, bắt đầu/tạm dừng/kết thúc lệnh
  if (what === "output") return amgCan(user, "t", "dieuhanh"); // Nhân viên: ghi sản lượng
  return false;                                              // xác nhận/mở lại đơn ("manager"): chỉ Admin, Quản đốc
}
function amgFlowRequire(what, label) {
  if (!amgFlowCan(window.__AMG_USER, what)) throw new Error(`Bạn không có quyền ${label}. Liên hệ quản đốc hoặc quản trị viên.`);
}
// v75 — Tổ trưởng chỉ thao tác công đoạn thuộc tổ được giao (Admin/Quản đốc/Nhân viên: không giới hạn thêm). Kiểm tra lại TRONG giao dịch sau khi đọc lệnh/đơn thật.
function amgFlowScope(stageKey, label) {
  const u = amgTrustedUser(window.__AMG_USER);
  if (amgInStageScope(u, stageKey)) return;
  const mine = (amgLeaderStages(u) || []).map(k => amgStageLabel(k)).join(", ");
  throw new Error(`Tổ trưởng chỉ được ${label} ở công đoạn thuộc tổ được giao (${mine || "chưa được giao công đoạn nào"}). Công đoạn "${amgStageLabel(stageKey)}" nằm ngoài phạm vi — liên hệ Admin nếu cần cấp thêm.`);
}

/* ---------- Giao dịch đa tài liệu ---------- */
async function amgFlowTx(fn) {
  const dbx = window.__db;
  const user = window.__AMG_USER;
  const exists = s => (typeof s.exists === "function" ? s.exists() : s.exists);
  const useTx = typeof dbx.runTransaction === "function";
  const body = async tx => {
    const writes = [], cache = {};
    const ctx = {
      get: async (col, id) => {
        const k = col + "/" + id;
        if (k in cache) return cache[k];
        const ref = dbx.collection(col).doc(id);
        const snap = tx ? await tx.get(ref) : await ref.get();
        cache[k] = exists(snap) ? Object.assign({ id }, snap.data()) : null;
        if (cache[k] && col === AMG_FLOW_COLS.runs) cache[k] = amgNormalizeRun(cache[k]); // bản ghi lệnh cũ thiếu trường vẫn đọc đúng
        return cache[k];
      },
      getAll: pairs => Promise.all(pairs.map(pr => (pr ? ctx.get(pr[0], pr[1]) : Promise.resolve(null)))),
      set: (col, id, data, merge) => { writes.push({ op: "set", col, id, data, merge: !!merge }); },
      del: (col, id, meta) => { writes.push({ op: "delete", col, id, meta }); }
    };
    const result = await fn(ctx);
    // v86: cổng khóa theo tài liệu đơn (chỉ các thao tác nhóm máy tự chia đặt ctx.gate). Realtime Database không có giao dịch đa tài liệu thật, nên hai thiết bị
    // cùng đổi một nhóm máy phải qua ghi có điều kiện (casDoc/ETag) trên đơn: chỉ một bên thắng, bên kia nhận báo xung đột — TRƯỚC khi ghi bất kỳ lệnh/máy nào.
    if (ctx.gate && !tx) await ctx.gate();
    writes.forEach(w => {
      const r = amgCheckWrite(user, w.col, w.op === "set" ? "set" : "delete", w.id, w.data);
      if (!r.ok) throw new Error("Bạn không có quyền thực hiện thao tác này: " + r.reason);
    });
    if (tx) {
      writes.forEach(w => {
        const ref = dbx.collection(w.col).doc(w.id);
        if (w.op === "delete") tx.delete(ref);
        else if (w.merge) tx.set(ref, w.data, { merge: true });
        else tx.set(ref, w.data);
      });
    } else {
      const b = dbx.batch();
      writes.forEach(w => {
        const ref = dbx.collection(w.col).doc(w.id);
        if (w.op === "delete") b.delete(ref, w.meta);
        else if (w.merge) b.set(ref, w.data, { merge: true });
        else b.set(ref, w.data);
      });
      await b.commit();
    }
    return result;
  };
  const run = () => (useTx ? dbx.runTransaction(tx => body(tx)) : body(null));
  // Giao dịch cần kết nối máy chủ. Nếu quá 25 giây chưa xong thì báo lỗi rõ ràng để người dùng thử lại, và không làm kẹt các thao tác sau.
  return amgFlowSerial(() => Promise.race([run().catch(e => { throw amgIsQuotaError(e) ? new Error(AMG_QUOTA_MSG) : e; }), new Promise((_, rej) => setTimeout(() => rej(new Error("Mạng chậm hoặc mất kết nối — chưa lưu được (hệ thống không ghi dở). Kiểm tra mạng rồi bấm lưu lại; nếu đã có lệnh/sản lượng thì sẽ không bị ghi trùng.")), 25000))]));
}
/* v86: cổng khóa nhóm máy theo (đơn, công đoạn). Bộ đếm nằm ở tài liệu RIÊNG meta/splitgate_<đơn>__<công đoạn> (không ghi vào tài liệu đơn, vì Tổ trưởng
   không được sửa tài liệu đơn — cổng ghi quyền chặn). Thao tác đọc số hiện tại (expectedRev) lúc tính; cổng đọc lại TỪ MÁY CHỦ bằng ETag và chỉ cho qua khi số vẫn khớp
   rồi tăng lên (nguyên tử). Không có casDoc / ETag / mạng → bỏ qua (đúng như các thao tác phân máy trước đây; xung đột khi đồng bộ lại vẫn được lớp đồng bộ báo). */
const AMG_GROUP_CONFLICT_MSG = "Danh sách máy hoặc sản lượng phân công của công đoạn này vừa được người khác thay đổi. Làm mới trang rồi thực hiện lại để không ghi đè.";
const amgGateId = (orderId, stageKey) => "splitgate_" + String(orderId).replace(/[.#$\[\]\/]/g, "_") + "__" + stageKey;
async function amgFlowGroupGate(orderId, stageKey, expectedRev) {
  const dbx = window.__db;
  if (!dbx || typeof dbx.casDoc !== "function") return;
  try {
    await dbx.casDoc(FS.meta, amgGateId(orderId, stageKey), cur => {
      const rv = (cur && Number(cur.rev)) || 0;
      if (rv !== expectedRev) { const e = new Error(AMG_GROUP_CONFLICT_MSG); e.code = "group-conflict"; throw e; }
      return { id: amgGateId(orderId, stageKey), kind: "splitgate", orderId, stageKey, rev: rv + 1, at: amgNowIso(), by: amgWho() };
    });
  } catch (e) {
    if (e && (e.code === "network" || e.code === "no-etag" || e.code === "network-write")) return;
    throw e;
  }
}
// Số hiện tại của bộ đếm (đọc từ bộ nhớ thiết bị, đã đồng bộ); thiếu → 0
async function amgGroupRevRead(ctx, orderId, stageKey) {
  const d = await ctx.get(FS.meta, amgGateId(orderId, stageKey));
  return (d && Number(d.rev)) || 0;
}
// Nhật ký: thời gian (ts), người thao tác (user), nội dung (detail) + máy/lệnh/công đoạn + trạng thái trước → sau
function amgFlowAudit(ctx, type, detail, targetId, extra) {
  const id = amgNewKey("AL");
  ctx.set(FS.audit, id, Object.assign({ id, type, detail, targetId: targetId || "", user: amgWho(), ts: firebase.firestore.FieldValue.serverTimestamp(), date: amgTodayKey() }, extra || {}));
}
function amgFlowBump(order, patch) {
  return Object.assign({}, patch, { version: (order.version || 0) + 1, updatedAt: firebase.firestore.FieldValue.serverTimestamp(), updatedBy: amgWho() });
}

/* ---------- v82: giữ chỗ trên máy khi phân lệnh ----------
   - Máy thường (Kéo, Dệt…): MỘT lệnh mở; khóa machines/{id}.activeRunId.
   - Máy Ủ nhiệt (AMG_MULTI_RUN_STAGES): NHIỀU lệnh mở, mỗi lệnh một đơn hàng; danh sách lệnh mở nằm ở machines/{id}.openRunIds và được
     ĐỌC LẠI + GHI trong cùng giao dịch → hai thiết bị cùng thêm đơn vào một máy chỉ tuần tự hóa, không ghi đè/mất lệnh của nhau.
   Trả { dup } nếu cùng đơn + cùng công đoạn đã có lệnh mở trên máy (bấm lại / đồng bộ lại → không tạo trùng),
   hoặc { patch } cần ghi vào máy. Máy thường đang giữ lệnh của đơn khác → ném lỗi. */
async function amgMachineClaim(ctx, machine, stageKey, order, runId, knownIds) {
  const multi = amgIsMultiRunStage(stageKey);
  const cand = [];
  const add = id => { if (id && cand.indexOf(id) < 0) cand.push(id); };
  if (multi) (machine.openRunIds || []).forEach(add); else add(machine.activeRunId);
  (knownIds || []).forEach(add);
  const curs = await ctx.getAll(cand.map(id => [AMG_FLOW_COLS.runs, id]));
  const live = [];
  for (const cur of curs) {
    if (!cur || !amgRunIsLive(cur) || cur.machineId !== machine.id) continue;
    if (cur.orderId === order.id && cur.stageKey === stageKey) return { dup: cur };
    if (!multi) throw new Error(`Máy ${machine.id} vừa được phân lệnh ${cur.id} (đơn ${amgOrderLabelById(cur.orderId)}). Làm mới trang rồi chọn máy khác hoặc kết thúc lệnh đó`);
    live.push(cur.id);
  }
  return { patch: multi ? { openRunIds: live.filter(id => id !== runId).concat([runId]) } : { activeRunId: runId } };
}
// Gỡ lệnh khỏi khóa/danh sách lệnh mở của máy khi kết thúc/hủy/xóa lệnh (đọc máy mới nhất trong giao dịch)
function amgMachineRelease(ctx, machine, runId, extra) {
  if (!machine) return;
  const patch = Object.assign({}, extra || {});
  let touch = !!extra;
  if (machine.activeRunId === runId) { patch.activeRunId = null; touch = true; }
  if (Array.isArray(machine.openRunIds) && machine.openRunIds.indexOf(runId) > -1) { patch.openRunIds = machine.openRunIds.filter(id => id !== runId); touch = true; }
  if (touch) ctx.set(FS.machines, machine.id, patch, true);
}

/* ---------- Phân máy: tạo lệnh sản xuất ---------- */
// p: { runId (khóa chống trùng), orderId, machineId, stageKey, plannedQuantity, shift, operator, team, note, startNow,
//      knownMachineRunIds (các lệnh đang thấy trên màn hình của máy này — được ĐỌC LẠI trong giao dịch để chặn phân trùng
//      kể cả khi khóa máy bị lệch) }
// Dữ liệu ghi thật vào productionRuns (orderId + machineId + stageKey) và khóa machines/{id}.activeRunId trong CÙNG giao dịch.
async function amgFlowAssign(p) {
  amgFlowRequire("plan", "phân máy");
  const orderId = String(p.orderId || "").trim(), machineId = String(p.machineId || "").trim(), stageKey = String(p.stageKey || "").trim();
  if (!orderId || !machineId || !stageKey) throw new Error("Thiếu thông tin: phải có đủ đơn hàng, máy và công đoạn mới tạo được lệnh");
  amgFlowScope(stageKey, "phân máy");
  const planned = amgParseQty(p.plannedQuantity);
  if (!Number.isFinite(planned) || planned <= 0) throw new Error("Số lượng kế hoạch phải là số lớn hơn 0");
  if (!p.shift) throw new Error("Vui lòng chọn ca");
  if (!String(p.operator || "").trim()) throw new Error("Vui lòng nhập người vận hành");
  const runId = p.runId || amgNewKey("RUN");
  return amgFlowTx(async ctx => {
    const [dup, order, machine] = await ctx.getAll([[AMG_FLOW_COLS.runs, runId], [FS.orders, orderId], [FS.machines, machineId]]);
    if (dup) return { duplicate: true, run: dup };
    if (!order) throw new Error("Không tìm thấy đơn hàng " + orderId);
    if (!machine) throw new Error("Không tìm thấy máy " + machineId);
    const okStage = amgStageAssignable(order, stageKey);
    if (!okStage.ok) throw new Error(okStage.reason);
    if (amgMachineStage(machine) !== stageKey) throw new Error(`Máy ${machine.id} không thuộc công đoạn ${amgStageLabel(stageKey)}`);
    if (machine.status === "broken") throw new Error(`Máy ${machine.id} đang HỎNG/DỪNG — không nhận lệnh mới`);
    if (machine.status === "maintenance") throw new Error(`Máy ${machine.id} đang BẢO TRÌ — không nhận lệnh mới`);
    const claim = await amgMachineClaim(ctx, machine, stageKey, order, runId, p.knownMachineRunIds);
    if (claim.dup) return { duplicate: true, run: claim.dup };
    const now = amgNowIso(), who = amgWho();
    const run = {
      id: runId, orderId: order.id, machineId: machine.id, stageKey,
      plannedQuantity: planned, producedQuantity: 0, ngQuantity: 0, unit: amgOrderUnit(order),
      assignedAt: now, assignedBy: who,
      productionStatus: p.startNow ? "running" : "assigned",
      shift: p.shift, operator: String(p.operator).trim(), team: p.team || "",
      note: p.note || "", startedAt: p.startNow ? now : null, endedAt: null, pauses: [], version: 1
    };
    ctx.set(AMG_FLOW_COLS.runs, runId, run);
    ctx.set(FS.machines, machine.id, claim.patch, true);
    // Luôn ghi đơn: duy trì danh sách lệnh mở (openRunIds) và tạo xung đột giao dịch với "Hoàn thành đơn" chạy cùng lúc
    const orderPatch = { openRunIds: (order.openRunIds || []).filter(x => x !== runId).concat([runId]) };
    if (p.startNow && !order.productionStartedAt) orderPatch.productionStartedAt = now;
    ctx.set(FS.orders, order.id, amgFlowBump(order, orderPatch), true);
    amgFlowAudit(ctx, "plan_assign", `Phân đơn ${order.customer || ""} / ${order.spec || ""} vào máy ${machine.id} — công đoạn ${amgStageLabel(stageKey)}, KH ${fmtNum(planned)}`, order.id, { machineId: machine.id, stageKey, runId, fromStatus: "unassigned", toStatus: run.productionStatus });
    return { run };
  });
}

/* ---------- v81: PHÂN MỘT MÃ HÀNG CHO NHIỀU MÁY (Kéo tinh, Kéo siêu tinh) ----------
   p: { orderId, stageKey, shift, team, note, startNow, items: [{ runId (khóa chống trùng, sinh khi mở hộp thoại), machineId, plannedQuantity, operator }] }
   MỘT giao dịch cho toàn bộ máy: hoặc tất cả được phân, hoặc không máy nào (không phân dở). Mỗi máy = một lệnh productionRuns có ID riêng,
   mã hàng KHÔNG phải khóa của lệnh; cùng mã/đơn được phân cho nhiều máy không bị báo trùng. KHÔNG tạo đơn mới.
   Tổng kế hoạch các máy được phép khác số lượng đặt (phân không đều / dự phòng) — chỉ cảnh báo ở giao diện. */
async function amgFlowAssignMulti(p) {
  amgFlowRequire("plan", "phân máy");
  const orderId = String(p.orderId || "").trim(), stageKey = String(p.stageKey || "").trim();
  if (!orderId || !stageKey) throw new Error("Thiếu đơn hàng hoặc công đoạn");
  amgFlowScope(stageKey, "phân máy");
  let items = (p.items || []).map(it => ({ runId: it.runId || amgNewKey("RUN"), machineId: String(it.machineId || "").trim(), planned: amgParseQty(it.plannedQuantity), operator: String(it.operator || p.operator || "").trim(), knownRunIds: it.knownMachineRunIds || [] }));
  if (!items.length) throw new Error("Chưa chọn máy nào");
  if (new Set(items.map(i => i.machineId)).size !== items.length) throw new Error("Một máy chỉ được chọn một lần trong cùng lượt phân");
  // v86: TỰ CHIA — chỉ nhận TỔNG; sản lượng từng máy do hệ thống tính (không tin số do giao diện gửi lên). Phần dư 0,01 dồn vào các máy đầu theo mã máy tự nhiên.
  let autoPlan = null;
  if (p.autoSplit) {
    autoPlan = amgSplitPlan(p.total, items.map(i => i.machineId));
    if (!autoPlan.ok) throw new Error(autoPlan.error);
    const byM = {}; autoPlan.rows.forEach(r => { byM[r.machineId] = r.qty; });
    items = items.map(it => Object.assign({}, it, { planned: byM[it.machineId] }));
    if (amgR2(items.reduce((s, i) => s + i.planned, 0)) !== autoPlan.total) throw new Error("Lỗi nội bộ: tổng chia không khớp tổng nhập — không ghi dữ liệu");
  }
  items.forEach(it => {
    if (!it.machineId) throw new Error("Có dòng chưa chọn máy");
    if (!Number.isFinite(it.planned) || it.planned <= 0) throw new Error(`Máy ${it.machineId}: số lượng phân công phải là số lớn hơn 0`);
    if (!it.operator) throw new Error(`Máy ${it.machineId}: vui lòng nhập người vận hành`);
  });
  if (!p.shift) throw new Error("Vui lòng chọn ca");
  return amgFlowTx(async ctx => {
    const order = await ctx.get(FS.orders, orderId);
    if (!order) throw new Error("Không tìm thấy đơn hàng " + orderId);
    const okStage = amgStageAssignable(order, stageKey);
    if (!okStage.ok) throw new Error(okStage.reason);
    const created = [], dups = [];
    const now = amgNowIso(), who = amgWho();
    let openIds = (order.openRunIds || []).slice();
    if (autoPlan) {
      // Nhóm chia đều là DUY NHẤT cho mỗi (đơn, công đoạn): nếu người khác vừa lập nhóm thì dùng "Thêm máy / đổi tổng" (tính lại), không tạo nhóm thứ hai làm lệch tổng.
      const ids = openIds.filter(id => !items.some(i => i.runId === id));
      const cur = await ctx.getAll(ids.map(id => [AMG_FLOW_COLS.runs, id]));
      const clash = cur.find(r => r && r.stageKey === stageKey && r.orderId === order.id && amgRunIsLive(r));
      const mine = await ctx.getAll(items.map(i => [AMG_FLOW_COLS.runs, i.runId]));
      if (clash && !mine.some(Boolean)) throw new Error(`Công đoạn ${amgStageLabel(stageKey)} của đơn này vừa được phân máy bởi người khác (máy ${clash.machineId}…). Làm mới trang rồi dùng "Thêm máy / đổi tổng" để hệ thống tự chia lại.`);
      if (!mine.some(Boolean)) { const rev0 = await amgGroupRevRead(ctx, order.id, stageKey); ctx.gate = () => amgFlowGroupGate(order.id, stageKey, rev0); }
    }
    for (const it of items) {
      const [dup, machine] = await ctx.getAll([[AMG_FLOW_COLS.runs, it.runId], [FS.machines, it.machineId]]);
      if (dup) { dups.push(dup); continue; }
      if (!machine) throw new Error("Không tìm thấy máy " + it.machineId);
      if (amgMachineStage(machine) !== stageKey) throw new Error(`Máy ${machine.id} không thuộc công đoạn ${amgStageLabel(stageKey)}`);
      if (machine.status === "broken") throw new Error(`Máy ${machine.id} đang HỎNG/DỪNG — không nhận lệnh mới`);
      if (machine.status === "maintenance") throw new Error(`Máy ${machine.id} đang BẢO TRÌ — không nhận lệnh mới`);
      const claim = await amgMachineClaim(ctx, machine, stageKey, order, it.runId, it.knownRunIds);
      if (claim.dup) { dups.push(claim.dup); continue; }
      const run = {
        id: it.runId, orderId: order.id, machineId: machine.id, stageKey,
        plannedQuantity: it.planned, producedQuantity: 0, ngQuantity: 0, unit: amgOrderUnit(order),
        assignedAt: now, assignedBy: who, productionStatus: p.startNow ? "running" : "assigned",
        shift: p.shift, operator: it.operator, team: p.team || "", note: p.note || "",
        startedAt: p.startNow ? now : null, endedAt: null, pauses: [], version: 1, splitGroup: p.splitGroup || null, adjustments: []
      };
      if (autoPlan) Object.assign(run, { splitMode: AMG_SPLIT_MODE_EVEN, groupTotal: autoPlan.total, groupSize: items.length });
      ctx.set(AMG_FLOW_COLS.runs, it.runId, run);
      ctx.set(FS.machines, machine.id, claim.patch, true);
      openIds = openIds.filter(x => x !== it.runId).concat([it.runId]);
      created.push(run);
      amgFlowAudit(ctx, "plan_assign", `Phân đơn ${order.customer || ""} / ${order.spec || ""} vào máy ${machine.id} — công đoạn ${amgStageLabel(stageKey)}, KH ${fmtNum(it.planned)} (phân nhiều máy)`, order.id, { machineId: machine.id, stageKey, runId: it.runId, fromStatus: "unassigned", toStatus: run.productionStatus, after: String(it.planned) });
    }
    const orderPatch = { openRunIds: openIds };
    if (p.startNow && created.length && !order.productionStartedAt) orderPatch.productionStartedAt = now;
    ctx.set(FS.orders, order.id, amgFlowBump(order, orderPatch), true);
    return { runs: created, duplicates: dups, duplicate: created.length === 0 && dups.length > 0, split: autoPlan ? autoPlan.rows : null };
  });
}

/* ---------- v86: THÊM MÁY / BỎ MÁY / ĐỔI TỔNG — hệ thống tự chia lại ----------
   p: { orderId, stageKey, total, addItems:[{runId, machineId, operator, knownMachineRunIds}], removeRunIds:[], knownRunIds:[] (mọi lệnh nhóm đang thấy, gồm cả lệnh đã xong),
        expectedSig (chữ ký nhóm trên màn hình — chống ghi đè khi hai thiết bị cùng sửa), shift, team, note, startNow, operator, reason }
   MỘT giao dịch: đọc lại nhóm trong giao dịch → tính lại bằng CÙNG hàm với giao diện (amgGroupRebalancePlan) → cập nhật kế hoạch các lệnh còn mở,
   tạo lệnh cho máy mới, hủy lệnh máy bỏ (chỉ máy chưa có sản lượng). Lệnh đã hoàn thành giữ nguyên. Mỗi máy vẫn một productionRun ID riêng; ID/trạng thái/
   người vận hành/ca/sản lượng thực tế của máy cũ KHÔNG đổi (chỉ kế hoạch + lịch sử điều chỉnh). Không tự hoàn thành đơn, không động tới sản lượng thực tế. */
async function amgFlowRebalanceGroup(p) {
  amgFlowRequire("plan", "phân máy");
  const orderId = String(p.orderId || "").trim(), stageKey = String(p.stageKey || "").trim();
  if (!orderId || !stageKey) throw new Error("Thiếu đơn hàng hoặc công đoạn");
  if (AMG_MULTI_STAGES.indexOf(stageKey) < 0) throw new Error("Chỉ áp dụng cho Kéo tinh và Kéo siêu tinh");
  amgFlowScope(stageKey, "phân máy");
  const chk = amgSplitTotalCheck(p.total);
  if (!chk.ok) throw new Error(chk.error);
  const adds = (p.addItems || []).map(it => ({ runId: it.runId || amgNewKey("RUN"), machineId: String(it.machineId || "").trim(), operator: String(it.operator || p.operator || "").trim(), knownRunIds: it.knownMachineRunIds || [] }));
  if (new Set(adds.map(a => a.machineId)).size !== adds.length) throw new Error("Một máy chỉ được chọn một lần");
  adds.forEach(a => { if (!a.machineId) throw new Error("Có dòng chưa chọn máy"); if (!a.operator) throw new Error(`Máy ${a.machineId}: vui lòng nhập người vận hành`); });
  if (adds.length && !p.shift) throw new Error("Vui lòng chọn ca");
  const removeIds = Array.from(new Set(p.removeRunIds || []));
  if (removeIds.length) amgFlowRequire("cancel", "hủy lệnh sản xuất (bỏ máy)"); // bỏ máy = hủy lệnh: giữ đúng phân quyền hiện hành
  return amgFlowTx(async ctx => {
    const order = await ctx.get(FS.orders, orderId);
    if (!order) throw new Error("Không tìm thấy đơn hàng " + orderId);
    if (order.status === "completed") throw new Error("Đơn đã hoàn thành. Hãy mở lại đơn nếu cần sản xuất thêm");
    if (adds.length) { const ok = amgStageAssignable(order, stageKey); if (!ok.ok) throw new Error(ok.reason); }
    const now = amgNowIso(), who = amgWho();
    // Nhóm hiện tại: đọc lại các lệnh mở của đơn + các lệnh giao diện đang biết (để thấy cả lệnh đã hoàn thành)
    const ids = Array.from(new Set((order.openRunIds || []).concat(p.knownRunIds || [])));
    const cur = (await ctx.getAll(ids.map(id => [AMG_FLOW_COLS.runs, id]))).filter(r => r && r.orderId === orderId && r.stageKey === stageKey && r.productionStatus !== "cancelled" && amgRunHasRefs(r));
    // Chống trùng khi bấm lại: máy mới đã có lệnh (cùng runId) → thao tác này đã được ghi
    if (adds.length && adds.every(a => cur.some(r => r.id === a.runId))) return { duplicate: true, runs: [], updated: [], removed: [] };
    const sigNow = amgGroupSignature(cur);
    if (p.expectedSig !== undefined && p.expectedSig !== null && p.expectedSig !== sigNow) {
      // Nếu trạng thái hiện tại ĐÃ đúng như kết quả mong muốn (thiết bị này vừa bấm lại) thì coi là đã ghi nhận
      const pl0 = amgGroupRebalancePlan({ groupRuns: cur, total: chk.total, removeRunIds: [], addMachineIds: [] });
      const same = pl0.ok && !adds.length && !removeIds.some(id => cur.some(r => r.id === id && r.productionStatus !== "completed")) && pl0.rows.every(r => amgCents(r.before) === r.cents);
      if (same) return { duplicate: true, runs: [], updated: [], removed: [] };
      throw new Error(AMG_GROUP_CONFLICT_MSG);
    }
    const live = cur.filter(r => r.productionStatus !== "completed");
    const rev0 = await amgGroupRevRead(ctx, order.id, stageKey);
    ctx.gate = () => amgFlowGroupGate(order.id, stageKey, rev0);
    removeIds.forEach(id => {
      const r = live.find(x => x.id === id);
      if (!r) throw new Error("Máy cần bỏ không còn là lệnh đang mở (có thể đã kết thúc/hủy). Làm mới trang rồi thử lại");
      if ((r.producedQuantity || 0) > 0) throw new Error(`Máy ${r.machineId} đã có sản lượng ghi nhận — không bỏ được. Hãy Kết thúc lệnh của máy đó để giữ dữ liệu sản xuất`);
    });
    const plan = amgGroupRebalancePlan({ groupRuns: cur, total: chk.total, removeRunIds: removeIds, addMachineIds: adds.map(a => a.machineId) });
    if (!plan.ok) throw new Error(plan.error);
    if (plan.rows.some(r => r.isNew && adds.findIndex(a => a.machineId === r.machineId) < 0)) throw new Error("Lỗi nội bộ: máy mới không khớp — không ghi dữ liệu");
    // Kiểm tra tổng cuối cùng bằng số nguyên xu
    const sumC = plan.rows.reduce((s, r) => s + r.cents, 0) + plan.fixedCents;
    if (sumC !== chk.cents) throw new Error("Lỗi nội bộ: tổng chia không khớp tổng nhập — không ghi dữ liệu");
    let openIds = (order.openRunIds || []).slice();
    const created = [], updated = [], removed = [];
    // 1) Bỏ máy chưa sản xuất (giải phóng máy, giữ lệnh ở trạng thái "đã hủy" + lý do — không xóa dữ liệu)
    for (const id of removeIds) {
      const r = live.find(x => x.id === id);
      const machine = await ctx.get(FS.machines, r.machineId);
      ctx.set(AMG_FLOW_COLS.runs, id, { productionStatus: "cancelled", endedAt: now, endedBy: who, closeNote: String(p.reason || "").trim() || "Bỏ máy — hệ thống tự chia lại sản lượng", version: (r.version || 0) + 1 }, true);
      if (machine) amgMachineRelease(ctx, machine, id);
      openIds = openIds.filter(x => x !== id);
      removed.push(id);
      amgFlowAudit(ctx, "run_cancel", `Bỏ máy ${r.machineId} khỏi nhóm ${amgStageLabel(stageKey)} (lệnh ${id}) — hệ thống tự chia lại tổng ${amgFmtQty2(chk.total)}`, order.id, { machineId: r.machineId, runId: id, fromStatus: r.productionStatus, toStatus: "cancelled" });
    }
    // 2) Cập nhật kế hoạch các lệnh còn mở (chỉ kế hoạch + nhãn nhóm; mọi trường khác giữ nguyên)
    for (const row of plan.rows) {
      if (row.isNew) continue;
      const r = live.find(x => x.id === row.runId);
      const patch = { splitMode: AMG_SPLIT_MODE_EVEN, groupTotal: chk.total, groupSize: plan.rows.length };
      const changed = amgCents(r.plannedQuantity) !== row.cents;
      if (changed) {
        patch.plannedQuantity = row.qty;
        patch.adjustments = (r.adjustments || []).concat([{ at: now, by: who, auto: true, changes: [{ field: "plannedQuantity", before: r.plannedQuantity === undefined ? null : r.plannedQuantity, after: row.qty }], reason: String(p.reason || "").trim() || `Tự chia lại: tổng ${amgFmtQty2(chk.total)} / ${plan.rows.length} máy` }]).slice(-60);
      }
      if (changed || r.splitMode !== AMG_SPLIT_MODE_EVEN || r.groupTotal !== chk.total || r.groupSize !== plan.rows.length) {
        patch.version = (r.version || 0) + 1;
        ctx.set(AMG_FLOW_COLS.runs, r.id, patch, true);
        updated.push({ runId: r.id, machineId: r.machineId, before: r.plannedQuantity, after: row.qty });
      }
    }
    // 3) Tạo lệnh cho máy mới (cùng quy tắc kiểm tra như phân nhiều máy)
    for (const a of adds) {
      const row = plan.rows.find(x => x.machineId === a.machineId);
      if (!row || !row.isNew) continue; // máy đã có lệnh mở trong nhóm → bỏ qua (không tạo trùng)
      const machine = await ctx.get(FS.machines, a.machineId);
      if (!machine) throw new Error("Không tìm thấy máy " + a.machineId);
      if (amgMachineStage(machine) !== stageKey) throw new Error(`Máy ${machine.id} không thuộc công đoạn ${amgStageLabel(stageKey)}`);
      if (machine.status === "broken") throw new Error(`Máy ${machine.id} đang HỎNG/DỪNG — không nhận lệnh mới`);
      if (machine.status === "maintenance") throw new Error(`Máy ${machine.id} đang BẢO TRÌ — không nhận lệnh mới`);
      const claim = await amgMachineClaim(ctx, machine, stageKey, order, a.runId, a.knownRunIds);
      if (claim.dup) continue;
      const first = live[0] || cur[0] || {};
      const run = {
        id: a.runId, orderId: order.id, machineId: machine.id, stageKey,
        plannedQuantity: row.qty, producedQuantity: 0, ngQuantity: 0, unit: amgOrderUnit(order),
        assignedAt: now, assignedBy: who, productionStatus: p.startNow ? "running" : "assigned",
        shift: p.shift, operator: a.operator, team: p.team || first.team || "", note: p.note || "",
        startedAt: p.startNow ? now : null, endedAt: null, pauses: [], version: 1, splitGroup: first.splitGroup || p.splitGroup || null, adjustments: [],
        splitMode: AMG_SPLIT_MODE_EVEN, groupTotal: chk.total, groupSize: plan.rows.length
      };
      ctx.set(AMG_FLOW_COLS.runs, a.runId, run);
      ctx.set(FS.machines, machine.id, claim.patch, true);
      openIds = openIds.filter(x => x !== a.runId).concat([a.runId]);
      created.push(run);
      amgFlowAudit(ctx, "plan_assign", `Thêm máy ${machine.id} vào nhóm ${amgStageLabel(stageKey)} — KH ${amgFmtQty2(row.qty)} (tự chia lại tổng ${amgFmtQty2(chk.total)} / ${plan.rows.length} máy)`, order.id, { machineId: machine.id, stageKey, runId: a.runId, fromStatus: "unassigned", toStatus: run.productionStatus, after: String(row.qty) });
    }
    const orderPatch = { openRunIds: openIds };
    if (p.startNow && created.length && !order.productionStartedAt) orderPatch.productionStartedAt = now;
    ctx.set(FS.orders, order.id, amgFlowBump(order, orderPatch), true);
    amgFlowAudit(ctx, "plan_rebalance", `Tự chia lại ${amgStageLabel(stageKey)}: tổng ${amgFmtQty2(chk.total)} / ${plan.rows.length} máy (${plan.rows.map(r => r.machineId + "=" + amgFmtQty2(r.qty)).join(", ")})${plan.fixedCents ? `; cố định ${amgFmtQty2(plan.fixedCents / 100)} ở máy đã hoàn thành` : ""}`, order.id, { stageKey, after: String(chk.total) });
    return { runs: created, updated, removed, rows: plan.rows, total: chk.total, duplicate: false };
  });
}

/* ---------- Bắt đầu / tạm dừng / tiếp tục ---------- */
async function amgFlowStart(runId) {
  amgFlowRequire("plan", "bắt đầu lệnh sản xuất");
  return amgFlowTx(async ctx => {
    const run = await ctx.get(AMG_FLOW_COLS.runs, runId);
    if (!run) throw new Error("Không tìm thấy lệnh " + runId);
    amgFlowScope(run.stageKey, "bắt đầu lệnh");
    if (run.productionStatus === "running") return { duplicate: true, run };
    if (!amgRunHasRefs(run)) throw new Error("Lệnh thiếu thông tin đơn/máy/công đoạn — không bắt đầu được");
    if (run.productionStatus !== "assigned") throw new Error("Chỉ bắt đầu được lệnh ở trạng thái Đã phân máy");
    const [machine, order] = await ctx.getAll([[FS.machines, run.machineId], [FS.orders, run.orderId]]);
    if (!order || order.status === "completed") throw new Error("Đơn hàng không còn ở trạng thái sản xuất");
    if (machine && (machine.status === "broken" || machine.status === "maintenance")) throw new Error(`Máy ${machine.id} đang ${machine.status === "broken" ? "hỏng" : "bảo trì"} — không thể bắt đầu`);
    // Một máy thường chỉ chạy MỘT lệnh: nếu khóa máy đang thuộc lệnh mở khác thì không cho bắt đầu.
    // v82: máy Ủ nhiệt chạy nhiều lệnh cùng lúc — không có khóa một-lệnh; bắt đầu lệnh này không đụng tới các lệnh khác của máy.
    const multi = amgIsMultiRunStage(run.stageKey);
    if (!multi && machine && machine.activeRunId && machine.activeRunId !== run.id) {
      const other = await ctx.get(AMG_FLOW_COLS.runs, machine.activeRunId);
      if (other && amgRunIsLive(other) && other.machineId === machine.id) throw new Error(`Máy ${machine.id} đang giữ lệnh ${other.id} (${amgRunStatusMeta(other.productionStatus).label}). Kết thúc lệnh đó trước`);
    }
    const now = amgNowIso();
    ctx.set(AMG_FLOW_COLS.runs, runId, { productionStatus: "running", startedAt: now, version: (run.version || 0) + 1 }, true);
    if (!multi && machine && machine.activeRunId !== run.id) ctx.set(FS.machines, machine.id, { activeRunId: run.id }, true);
    if (multi && machine && (machine.openRunIds || []).indexOf(run.id) < 0) ctx.set(FS.machines, machine.id, { openRunIds: (machine.openRunIds || []).concat([run.id]) }, true); // tự chữa danh sách lệnh mở (lệnh tạo trước v82)
    if (!order.productionStartedAt) ctx.set(FS.orders, order.id, amgFlowBump(order, { productionStartedAt: now }), true);
    amgFlowAudit(ctx, "run_start", `Bắt đầu chạy lệnh ${runId}: đơn ${amgOrderLabelById(run.orderId)} trên máy ${run.machineId}`, run.orderId, { machineId: run.machineId, stageKey: run.stageKey, runId, fromStatus: "assigned", toStatus: "running" });
    return { run: Object.assign({}, run, { productionStatus: "running", startedAt: now }) };
  });
}
async function amgFlowPause(runId, reason) {
  amgFlowRequire("plan", "tạm dừng lệnh");
  const why = String(reason || "").trim();
  if (why.length < 3) throw new Error("Vui lòng ghi lý do tạm dừng");
  return amgFlowTx(async ctx => {
    const run = await ctx.get(AMG_FLOW_COLS.runs, runId);
    if (!run) throw new Error("Không tìm thấy lệnh " + runId);
    amgFlowScope(run.stageKey, "tạm dừng lệnh");
    if (run.productionStatus === "paused") return { duplicate: true, run };
    if (run.productionStatus !== "running") throw new Error("Chỉ tạm dừng được lệnh đang chạy");
    const pauses = (run.pauses || []).concat([{ at: amgNowIso(), reason: why, by: amgWho(), resumedAt: null }]);
    ctx.set(AMG_FLOW_COLS.runs, runId, { productionStatus: "paused", pauses, version: (run.version || 0) + 1 }, true);
    // v55: sổ lịch sử dừng máy — ghi trong CÙNG giao dịch; mã sự kiện xác định theo lệnh + số thứ tự nên bấm lại không tạo trùng
    const ordP = run.orderId ? await ctx.get(FS.orders, run.orderId) : null;
    await amgDtLedgerWrite(ctx, Object.assign({}, run, { pauses }), ordP, pauses.length - 1, "create", null, amgDtPauseView(pauses[pauses.length - 1]));
    amgFlowAudit(ctx, "run_pause", `Tạm dừng lệnh ${runId} (máy ${run.machineId}): ${why}`, run.orderId, { machineId: run.machineId, stageKey: run.stageKey, runId, fromStatus: "running", toStatus: "paused" });
    return { run };
  });
}
async function amgFlowResume(runId) {
  amgFlowRequire("plan", "tiếp tục lệnh");
  return amgFlowTx(async ctx => {
    const run = await ctx.get(AMG_FLOW_COLS.runs, runId);
    if (!run) throw new Error("Không tìm thấy lệnh " + runId);
    amgFlowScope(run.stageKey, "tiếp tục lệnh");
    if (run.productionStatus === "running") return { duplicate: true, run };
    if (run.productionStatus !== "paused") throw new Error("Chỉ tiếp tục được lệnh đang tạm dừng");
    const machine = await ctx.get(FS.machines, run.machineId);
    if (machine && (machine.status === "broken" || machine.status === "maintenance")) throw new Error(`Máy ${machine.id} đang ${machine.status === "broken" ? "hỏng" : "bảo trì"} — chưa thể tiếp tục`);
    const pauses = (run.pauses || []).map((x, i, a) => (i === a.length - 1 && !x.resumedAt ? Object.assign({}, x, { resumedAt: amgNowIso(), resumedBy: amgWho() }) : x));
    ctx.set(AMG_FLOW_COLS.runs, runId, { productionStatus: "running", pauses, version: (run.version || 0) + 1 }, true);
    const li = pauses.length - 1;
    if (li >= 0 && (run.pauses || [])[li] && !(run.pauses[li].resumedAt)) {
      const ordR = run.orderId ? await ctx.get(FS.orders, run.orderId) : null;
      await amgDtLedgerWrite(ctx, Object.assign({}, run, { pauses }), ordR, li, "resume", amgDtPauseView(run.pauses[li]), amgDtPauseView(pauses[li]));
    }
    amgFlowAudit(ctx, "run_resume", `Tiếp tục chạy lệnh ${runId} (máy ${run.machineId})`, run.orderId, { machineId: run.machineId, stageKey: run.stageKey, runId, fromStatus: "paused", toStatus: "running" });
    return { run };
  });
}
// Đổi người vận hành / ca / số lượng kế hoạch / ghi chú của lệnh đang mở
async function amgFlowUpdateRun(runId, patch) {
  amgFlowRequire("plan", "sửa lệnh sản xuất");
  return amgFlowTx(async ctx => {
    const run = await ctx.get(AMG_FLOW_COLS.runs, runId);
    if (!run) throw new Error("Không tìm thấy lệnh " + runId);
    amgFlowScope(run.stageKey, "sửa lệnh");
    if (!amgRunIsLive(run)) throw new Error("Lệnh đã kết thúc, không sửa được");
    // v81: hai người cùng sửa một máy → người sau nhận báo xung đột, không ghi đè lặng lẽ
    if (patch.expectedVersion !== undefined && patch.expectedVersion !== null && (run.version || 0) !== patch.expectedVersion) throw new Error(`Lệnh máy ${run.machineId} vừa được người khác thay đổi (phiên bản ${run.version || 0}). Làm mới rồi sửa lại để không ghi đè.`);
    const next = {};
    if (patch.operator !== undefined) { if (!String(patch.operator).trim()) throw new Error("Người vận hành không được để trống"); next.operator = String(patch.operator).trim(); }
    if (patch.shift !== undefined) next.shift = patch.shift;
    if (patch.team !== undefined) next.team = patch.team;
    if (patch.note !== undefined) next.note = patch.note;
    if (patch.plannedQuantity !== undefined) {
      const q = amgParseQty(patch.plannedQuantity);
      if (!Number.isFinite(q) || q <= 0) throw new Error("Số lượng kế hoạch phải lớn hơn 0");
      // v86: máy thuộc nhóm TỰ CHIA ĐỀU không sửa tay sản lượng từng máy — sửa tổng ở "Thêm máy / đổi tổng" để hệ thống chia lại và giữ tổng luôn khớp
      if (run.splitMode === AMG_SPLIT_MODE_EVEN && amgCents(q) !== amgCents(run.plannedQuantity)) throw new Error(`Máy ${run.machineId} thuộc nhóm tự chia đều — không sửa tay sản lượng từng máy. Hãy dùng "Thêm máy / đổi tổng" để hệ thống tự chia lại.`);
      next.plannedQuantity = q;
    }
    next.version = (run.version || 0) + 1;
    // v81: lịch sử điều chỉnh — người, thời gian, giá trị trước/sau, lý do (không xóa lịch sử cũ)
    const adj = [];
    ["plannedQuantity", "operator", "shift", "note"].forEach(k => { if (next[k] !== undefined && next[k] !== run[k]) adj.push({ field: k, before: run[k] === undefined ? null : run[k], after: next[k] }); });
    if (adj.length) next.adjustments = (run.adjustments || []).concat([{ at: amgNowIso(), by: amgWho(), changes: adj, reason: String(patch.reason || "").trim() }]).slice(-60);
    ctx.set(AMG_FLOW_COLS.runs, runId, next, true);
    amgFlowAudit(ctx, "run_update", `Cập nhật lệnh ${runId} (máy ${run.machineId})${adj.map(a => `; ${a.field}: ${a.before} → ${a.after}`).join("")}${patch.reason ? " — " + patch.reason : ""}`, run.orderId, { machineId: run.machineId, runId, before: adj.map(a => a.field + "=" + a.before).join("; "), after: adj.map(a => a.field + "=" + a.after).join("; "), reason: String(patch.reason || "") });
    return { run: Object.assign({}, run, next) };
  });
}

/* ---------- Ghi sản lượng (đồng bộ đơn hàng + thẻ máy + kế hoạch) ---------- */
// p: { clientKey (khóa chống trùng, sinh khi mở hộp thoại), runId, orderId, machineId, stageKey, qty, ng, note, confirmWarnings }
async function amgFlowRecordOutput(p) {
  amgFlowRequire("output", "ghi sản lượng");
  if (!p.clientKey) throw new Error("Thiếu khóa chống ghi trùng");
  const qty = typeof p.qty === "number" ? p.qty : amgParseQty(p.qty);
  const ng = p.ng === undefined || p.ng === "" || p.ng === null ? 0 : amgParseQty(p.ng);
  if (!Number.isFinite(ng) || ng < 0) throw new Error("Số lượng NG phải là số không âm");
  const entryId = "ENT-" + String(p.clientKey).replace(/[^A-Za-z0-9_-]/g, "");
  return amgFlowTx(async ctx => {
    // Đọc song song các tài liệu sẽ dùng (lượt trùng, lệnh, đơn, máy) — ctx.get dùng lại kết quả đã đọc
    const [dup] = await ctx.getAll([[AMG_FLOW_COLS.entries, entryId], [AMG_FLOW_COLS.runs, p.runId], p.orderId ? [FS.orders, p.orderId] : null, p.machineId ? [FS.machines, p.machineId] : null]);
    if (dup) return { duplicate: true, entry: dup };
    const run = await ctx.get(AMG_FLOW_COLS.runs, p.runId);
    if (run) amgFlowScope(run.stageKey, "ghi sản lượng");
    if (run && !amgRunHasRefs(run)) throw new Error("Lệnh thiếu thông tin đơn/máy/công đoạn — không ghi sản lượng được. Nhờ quản trị xử lý ở bảng Kiểm tra dữ liệu lệnh");
    const order = run ? await ctx.get(FS.orders, run.orderId) : null;
    const machine = run ? await ctx.get(FS.machines, run.machineId) : null;
    const v = amgValidateOutput({ order, run, machine, qty, orderId: p.orderId, machineId: p.machineId, stageKey: p.stageKey });
    if (v.errors.length) throw new Error(v.errors.join("\n"));
    if (v.warnings.length && !p.confirmWarnings) { const e = new Error(v.warnings.join("\n")); e.code = "needs-confirm"; throw e; }
    const st = (order.stages && order.stages[run.stageKey]) || { done: 0, remain: 0 };
    const newDone = amgR2((st.done || 0) + qty);
    const updated = normalizeOrderStages(Object.assign({}, order, { stages: Object.assign({}, order.stages, { [run.stageKey]: { done: newDone, remain: computeStageRemain(order.quantity, newDone) ?? 0 } }) }));
    const now = amgNowIso();
    const entry = {
      id: entryId, clientKey: p.clientKey, runId: run.id, orderId: order.id, machineId: run.machineId, stageKey: run.stageKey,
      qty, ng, unit: run.unit || amgOrderUnit(order), shift: run.shift || "", operator: run.operator || "", enteredBy: amgWho(), enteredAt: now,
      note: p.note || "", stageDoneAfter: newDone, voided: false,
      // v81: sản lượng thực tế được phép vượt số lượng đặt — lưu lại mốc để báo cáo/lịch sử giữ nguyên số vượt (không bị cắt)
      orderQtyAtEntry: typeof order.quantity === "number" ? order.quantity : null, overOrderAfter: amgOverOrderQty(order.quantity, newDone), overPlanAfter: Math.max(0, amgR2((run.producedQuantity || 0) + qty - (run.plannedQuantity || 0)))
    };
    ctx.set(AMG_FLOW_COLS.entries, entryId, entry);
    ctx.set(AMG_FLOW_COLS.runs, run.id, { producedQuantity: amgR2((run.producedQuantity || 0) + qty), ngQuantity: amgR2((run.ngQuantity || 0) + ng), version: (run.version || 0) + 1 }, true);
    ctx.set(FS.orders, order.id, amgFlowBump(order, { stages: updated.stages, finishedDone: updated.finishedDone, finishedShort: updated.finishedShort }), true);
    // Cùng id với lượt ghi → báo cáo/lịch sử cũ đọc được và việc sửa/xóa đồng bộ về lệnh
    ctx.set(FS.audit, entryId, {
      id: entryId, type: "production_entry", stageKey: run.stageKey, qty, materialCode: order.materialCode || "Khác",
      customer: order.customer || "", spec: order.spec || "", date: amgTodayKey(), note: p.note || "", targetId: order.id,
      runId: run.id, machineId: run.machineId, shift: run.shift || "", operator: run.operator || "", ng, unit: run.unit || amgOrderUnit(order),
      overOrderAfter: entry.overOrderAfter, orderQtyAtEntry: entry.orderQtyAtEntry,
      detail: `Nhập ${fmtNum(qty)} cho công đoạn "${amgStageLabel(run.stageKey)}" — máy ${run.machineId} — đơn ${order.customer || ""} / ${order.spec || ""}${p.note ? " · " + p.note : ""}`,
      user: amgWho(), ts: firebase.firestore.FieldValue.serverTimestamp()
    });
    return { entry, stageDone: newDone, warnings: v.warnings };
  });
}

/* ---------- Kết thúc lệnh (giải phóng máy) ± hoàn thành công đoạn ± hoàn thành đơn ---------- */
// p: { runId, completeStage (bool), shortReason, note, knownSiblingRunIds }
// Ba việc TÁCH BẠCH:
//   A. Kết thúc lệnh máy      : giải phóng máy, lưu thời gian kết thúc, đóng lần tạm dừng còn mở. Không đụng trạng thái đơn.
//   B. Hoàn thành công đoạn   : (tùy chọn) ghi stageComplete[key]; yêu cầu không còn lệnh mở khác của cùng công đoạn.
//   C. Hoàn thành đơn         : KHÔNG làm ở đây. Hàm chỉ báo readyToComplete; người có quyền bấm HOÀN THÀNH ĐƠN (amgFlowCompleteOrder).
async function amgFlowFinishRun(p) {
  amgFlowRequire("plan", "kết thúc lệnh sản xuất");
  return amgFlowTx(async ctx => {
    const run = await ctx.get(AMG_FLOW_COLS.runs, p.runId);
    if (!run) throw new Error("Không tìm thấy lệnh " + p.runId);
    amgFlowScope(run.stageKey, "kết thúc lệnh");
    if (run.productionStatus === "completed") return { duplicate: true, run };
    if (!amgRunIsLive(run)) throw new Error("Lệnh đã bị hủy hoặc đã kết thúc");
    const order = run.orderId ? await ctx.get(FS.orders, run.orderId) : null;
    const machine = run.machineId ? await ctx.get(FS.machines, run.machineId) : null;
    if (!order && p.completeStage) throw new Error("Không tìm thấy đơn hàng của lệnh — chỉ kết thúc lệnh (bỏ chọn Hoàn thành công đoạn) để giải phóng máy");
    // Các lệnh mở khác của đơn (đọc lại trong giao dịch): từ openRunIds + các lệnh giao diện đang thấy
    const otherLive = [];
    if (order) {
      const ids = [];
      (order.openRunIds || []).concat(p.knownSiblingRunIds || []).forEach(id => { if (id && id !== run.id && ids.indexOf(id) < 0) ids.push(id); });
      for (const id of ids) { const r = await ctx.get(AMG_FLOW_COLS.runs, id); if (r && amgRunIsLive(r) && r.orderId === order.id) otherLive.push(r); }
    }
    if (p.completeStage && otherLive.some(r => r.stageKey === run.stageKey)) {
      throw new Error(`Công đoạn ${amgStageLabel(run.stageKey)} còn lệnh đang mở trên máy ${otherLive.filter(r => r.stageKey === run.stageKey).map(r => r.machineId).join(", ")}. Kết thúc các lệnh đó trước hoặc bỏ chọn Hoàn thành công đoạn`);
    }
    const now = amgNowIso(), who = amgWho();
    // Đóng lần tạm dừng đang mở (nếu kết thúc khi đang tạm dừng) để thời gian tạm dừng/thực tế luôn chính xác
    const pauses = (run.pauses || []).map(x => (x.resumedAt ? x : Object.assign({}, x, { resumedAt: now, closedByFinish: true, resumedBy: who })));
    for (let i = 0; i < pauses.length; i++) {
      if (!(run.pauses[i] && run.pauses[i].resumedAt)) await amgDtLedgerWrite(ctx, Object.assign({}, run, { pauses }), order, i, "close", amgDtPauseView(run.pauses[i]), amgDtPauseView(pauses[i]), { note: "Đóng khi kết thúc lệnh" });
    }
    const tm = amgRunTiming(Object.assign({}, run, { pauses, endedAt: now, productionStatus: "completed" }), Date.parse(now), order);
    // v92: KẾT THÚC LƯỢT CHẠY ≠ HOÀN THÀNH CÔNG ĐOẠN. Ghi rõ lượt này kết thúc sớm hay không (kế hoạch gốc plannedQuantity KHÔNG bị sửa; sản lượng đã chạy giữ nguyên).
    const planAtClose = Number(run.plannedQuantity) || 0, prodAtClose = Number(run.producedQuantity) || 0;
    const patch = {
      endedEarly: !p.completeStage && prodAtClose < planAtClose, plannedAtClose: planAtClose, producedAtClose: prodAtClose, stageCompletedAtClose: !!p.completeStage,
      productionStatus: "completed", endedAt: now, endedBy: who, closeNote: p.note || "", version: (run.version || 0) + 1, pauses,
      finalTiming: { elapsedMs: tm.elapsedMs, pausedMs: tm.pausedMs, netMs: tm.netMs, ratePerHour: tm.ratePerHour },
      snapshot: order ? { customer: order.customer || "", spec: order.spec || "", materialCode: order.materialCode || "", orderQuantity: order.quantity ?? null, unit: amgOrderUnit(order), stageDoneAtClose: amgStageDone(order, run.stageKey) } : (run.snapshot || {})
    };
    ctx.set(AMG_FLOW_COLS.runs, run.id, patch, true);
    if (machine) amgMachineRelease(ctx, machine, run.id, machine.activeRunId === run.id || (machine.openRunIds || []).indexOf(run.id) > -1 ? { lastRunId: run.id } : null);
    let stageCompleted = false, readyToComplete = false, stageRemain = null;
    if (order) {
      const orderPatch = { openRunIds: (order.openRunIds || []).filter(id => id !== run.id) };
      let probe = order;
      if (p.completeStage) {
        const q = amgStageQty(order), done = amgStageDone(order, run.stageKey);
        const short = q !== null && done < q * AMG_STAGE_SHORT_TOL;
        if (short && String(p.shortReason || "").trim().length < 3) throw new Error(`Sản lượng ${amgStageLabel(run.stageKey)} (${fmtNum(done)}) chưa đủ số lượng đặt (${fmtNum(q)}). Ghi lý do nếu vẫn hoàn thành công đoạn`);
        orderPatch.stageComplete = Object.assign({}, order.stageComplete || {}, { [run.stageKey]: { at: now, by: who, runId: run.id, short, reason: short ? String(p.shortReason).trim() : "", doneAtClose: done } });
        probe = Object.assign({}, order, { stageComplete: orderPatch.stageComplete });
        stageCompleted = true;
      }
      const rd = amgOrderReadiness(probe);
      readyToComplete = order.status !== "completed" && amgIsFlowOrder(order) && rd.allStages && otherLive.length === 0;
      const q2 = amgStageQty(order), d2 = amgStageDone(order, run.stageKey);
      stageRemain = q2 === null ? null : Math.max(0, Math.round((q2 - d2) * 100) / 100);
      ctx.set(FS.orders, order.id, amgFlowBump(order, orderPatch), true);
    }
    const resumable = !!order && !stageCompleted && order.status !== "completed" && amgIsFlowOrder(order);
    amgFlowAudit(ctx, "run_finish", `${stageCompleted ? "Kết thúc lệnh" : "Kết thúc lượt chạy"} ${run.id} (máy ${run.machineId}, ${amgStageLabel(run.stageKey)}, đã chạy ${fmtNum(run.producedQuantity || 0)} ${run.unit || "kg"})${stageCompleted ? " — hoàn thành công đoạn" : resumable ? ` — công đoạn CHƯA hoàn thành${stageRemain === null ? "" : ", còn " + fmtNum(stageRemain) + " " + (run.unit || "kg")}, có thể phân máy tiếp` : ""}${readyToComplete ? " — đơn đủ điều kiện, chờ xác nhận hoàn thành" : ""}`, run.orderId, { machineId: run.machineId, stageKey: run.stageKey, runId: run.id, fromStatus: run.productionStatus, toStatus: "completed" });
    return { run: Object.assign({}, run, patch), stageCompleted, readyToComplete, orderCompleted: false, resumable, stageRemain };
  });
}
/* ---------- v93: XÁC NHẬN HOÀN THÀNH CÔNG ĐOẠN (độc lập với việc kết thúc lượt chạy) ----------
   Trước đây cờ stageComplete chỉ ghi được từ hộp thoại Kết thúc lượt chạy → lượt đã kết thúc thì không còn cách xác nhận.
   Quyền giống ô "Hoàn thành công đoạn" (plan + đúng tổ). Đọc lại đơn và lệnh; cổng khóa (đơn, công đoạn) để hai thiết bị chỉ ghi MỘT lần.
   Không đụng lệnh, máy, sản lượng. Không hoàn thành đơn (vẫn là bước HOÀN THÀNH ĐƠN riêng). */
async function amgFlowConfirmStage({ orderId, stageKey }) {
  amgFlowRequire("plan", "xác nhận hoàn thành công đoạn");
  amgFlowScope(stageKey, "xác nhận hoàn thành công đoạn");
  // Kiểm tra trên đơn + danh sách lệnh mới nhất, trả về phần cần ghi (null = đã xác nhận trước đó)
  const build = (order, runs) => {
    if (order.status !== "completed" && order.stageComplete && order.stageComplete[stageKey]) return null;
    const st = amgStageConfirmState(order, runs, stageKey);
    if (!st.ok) throw new Error(st.reason);
    const last = runs.filter(r => r.orderId === order.id && r.stageKey === stageKey && r.productionStatus === "completed")
      .sort((a, b) => String(b.endedAt || "").localeCompare(String(a.endedAt || "")))[0];
    const rec = { at: amgNowIso(), by: amgWho(), runId: last ? last.id : "", short: false, reason: "", doneAtClose: st.done };
    return amgFlowBump(order, { stageComplete: Object.assign({}, order.stageComplete || {}, { [stageKey]: rec }) });
  };
  const log = (ctx, order) => amgFlowAudit(ctx, "stage_complete", `Xác nhận hoàn thành công đoạn ${amgStageLabel(stageKey)} của đơn ${order.customer || ""} / ${order.spec || ""} — đã chạy ${fmtNum(amgStageDone(order, stageKey))} / ${fmtNum(order.quantity)} ${amgOrderUnit(order)}`, order.id, { stageKey });
  // Chỉ ghi các trường của cờ công đoạn (merge) để Tổ trưởng qua được cổng ghi; ctx.gate (ghi có điều kiện) chặn hai thiết bị cùng ghi.
  return amgFlowTx(async ctx => {
    const order = await ctx.get(FS.orders, orderId);
    if (!order) throw new Error("Không tìm thấy đơn hàng");
    const rev = await amgGroupRevRead(ctx, orderId, stageKey);
    const snap = await window.__db.collection(AMG_FLOW_COLS.runs).get();
    const patch = build(order, snap.docs.map(d => amgNormalizeRun(Object.assign({ id: d.id }, d.data()))));
    if (!patch) return { duplicate: true, order };
    ctx.gate = () => amgFlowGroupGate(orderId, stageKey, rev);
    ctx.set(FS.orders, order.id, patch, true);
    log(ctx, order);
    return { duplicate: false, order: Object.assign({}, order, patch) };
  });
}
/* ---------- v92: MỞ LẠI CÔNG ĐOẠN (đã bị xác nhận hoàn thành thiếu số lượng) ----------
   Dùng cho đơn đã lỡ bị đóng công đoạn (stageComplete[key]) khi thực tế còn sản lượng cần chạy. CHỈ Admin/Quản đốc (quyền "manager"), BẮT BUỘC lý do.
   Chỉ gỡ cờ hoàn thành của ĐÚNG công đoạn đó; không xóa lệnh, sản lượng, lịch sử. Bản ghi cờ cũ được lưu vào order.stageReopenHistory (nhật ký + audit).
   Không mở lại được nếu đơn đã hoàn thành (phải dùng Mở lại đơn). Bấm nhiều lần / hai thiết bị: lần sau thấy công đoạn đã mở → trả duplicate, không ghi thêm. */
async function amgFlowReopenStage({ orderId, stageKey, reason }) {
  amgFlowRequire("manager", "mở lại công đoạn");
  const why = String(reason || "").trim();
  if (why.length < 5) throw new Error("Bắt buộc ghi lý do mở lại công đoạn (tối thiểu 5 ký tự)");
  return amgFlowTx(async ctx => {
    const order = await ctx.get(FS.orders, orderId);
    if (!order) throw new Error("Không tìm thấy đơn hàng");
    if (order.status === "completed") throw new Error("Đơn đã hoàn thành — hãy dùng Mở lại đơn ở tab Đơn hàng hoàn thành");
    if (!order.stageComplete || !order.stageComplete[stageKey]) return { duplicate: true, order };
    const prev = order.stageComplete[stageKey];
    const sc = Object.assign({}, order.stageComplete); delete sc[stageKey];
    const hist = (order.stageReopenHistory || []).concat([{ at: amgNowIso(), by: amgWho(), stageKey, reason: why, previous: prev }]).slice(-50);
    ctx.set(FS.orders, order.id, amgFlowBump(order, { stageComplete: sc, stageReopenHistory: hist }), true);
    amgFlowAudit(ctx, "stage_reopen", `Mở lại công đoạn ${amgStageLabel(stageKey)} của đơn ${order.customer || ""} / ${order.spec || ""} (đã chạy ${fmtNum(amgStageDone(order, stageKey))}). Lý do: ${why}`, order.id, { stageKey, reason: why });
    return { order: Object.assign({}, order, { stageComplete: sc }), duplicate: false };
  });
}
async function amgFlowCancelRun(runId, reason) {
  amgFlowRequire("cancel", "hủy lệnh sản xuất");
  const why = String(reason || "").trim();
  if (why.length < 3) throw new Error("Vui lòng ghi lý do hủy lệnh");
  return amgFlowTx(async ctx => {
    const run = await ctx.get(AMG_FLOW_COLS.runs, runId);
    if (!run) throw new Error("Không tìm thấy lệnh " + runId);
    if (run.productionStatus === "cancelled") return { duplicate: true, run };
    if (!amgRunIsLive(run)) throw new Error("Lệnh đã kết thúc, không hủy được");
    if ((run.producedQuantity || 0) > 0) throw new Error("Lệnh đã có sản lượng ghi nhận — hãy Kết thúc lệnh thay vì Hủy để giữ dữ liệu sản xuất");
    const machine = run.machineId ? await ctx.get(FS.machines, run.machineId) : null;
    const ord = run.orderId ? await ctx.get(FS.orders, run.orderId) : null;
    if (ord) ctx.set(FS.orders, ord.id, amgFlowBump(ord, { openRunIds: (ord.openRunIds || []).filter(id => id !== runId) }), true);
    ctx.set(AMG_FLOW_COLS.runs, runId, { productionStatus: "cancelled", endedAt: amgNowIso(), endedBy: amgWho(), closeNote: why, version: (run.version || 0) + 1 }, true);
    if (machine) amgMachineRelease(ctx, machine, runId);
    // v86: bỏ một máy của nhóm TỰ CHIA ĐỀU → phần kế hoạch của máy đó được chia lại đều cho các máy còn mở của nhóm (tổng không đổi, không thất thoát)
    if (run.splitMode === AMG_SPLIT_MODE_EVEN && ord) {
      const sibIds = (ord.openRunIds || []).filter(id => id !== runId);
      const sibs = (await ctx.getAll(sibIds.map(id => [AMG_FLOW_COLS.runs, id]))).filter(r => r && r.orderId === run.orderId && r.stageKey === run.stageKey && r.splitMode === AMG_SPLIT_MODE_EVEN && amgRunIsLive(r) && r.productionStatus !== "completed");
      if (sibs.length) {
        const revC = await amgGroupRevRead(ctx, ord.id, run.stageKey); ctx.gate = () => amgFlowGroupGate(ord.id, run.stageKey, revC);
        const poolCents = amgCents(run.plannedQuantity) + sibs.reduce((s, r) => s + amgCents(r.plannedQuantity), 0);
        const ordered = sibs.slice().sort((a, b) => amgNaturalCmp(a.machineId, b.machineId));
        const parts = amgSplitCents(poolCents, ordered.length);
        ordered.forEach((r, i) => {
          if (amgCents(r.plannedQuantity) === parts[i]) return;
          ctx.set(AMG_FLOW_COLS.runs, r.id, { plannedQuantity: parts[i] / 100, groupSize: ordered.length, version: (r.version || 0) + 1,
            adjustments: (r.adjustments || []).concat([{ at: amgNowIso(), by: amgWho(), auto: true, changes: [{ field: "plannedQuantity", before: r.plannedQuantity, after: parts[i] / 100 }], reason: `Tự chia lại vì bỏ máy ${run.machineId}` }]).slice(-60) }, true);
        });
      }
    }
    amgFlowAudit(ctx, "run_cancel", `Hủy lệnh ${runId} (máy ${run.machineId || "?"}, đơn ${run.orderId || "?"}): ${why}`, run.orderId, { machineId: run.machineId, runId, fromStatus: run.productionStatus, toStatus: "cancelled" });
    return { run };
  });
}

/* ---------- Đồng bộ lại khóa máy (activeRunId) từ lệnh thật ----------
   Không tạo/xóa/sửa lệnh. Chỉ đặt machines/{id}.activeRunId = lệnh mở hợp lệ duy nhất của máy (ưu tiên đang chạy > tạm dừng > đã phân),
   hoặc null nếu máy không còn lệnh mở. candidateRunIds = các lệnh đang thấy trên màn hình; được đọc lại trong giao dịch. */
async function amgFlowRelockMachine(machineId, candidateRunIds) {
  amgFlowRequire("relock", "đồng bộ khóa máy");
  return amgFlowTx(async ctx => {
    const machine = await ctx.get(FS.machines, machineId);
    if (!machine) throw new Error("Không tìm thấy máy " + machineId);
    const multiM = amgIsMultiRunStage(amgMachineStage(machine));
    const ids = []; (candidateRunIds || []).concat(machine.activeRunId ? [machine.activeRunId] : [], multiM ? (machine.openRunIds || []) : []).forEach(id => { if (id && ids.indexOf(id) < 0) ids.push(id); });
    const live = [];
    for (const id of ids) { const r = await ctx.get(AMG_FLOW_COLS.runs, id); if (r && amgIsOpenRun(r) && r.machineId === machineId) live.push(r); }
    if (multiM) { // v82: máy nhiều lệnh — danh sách lệnh mở = TẤT CẢ lệnh mở hợp lệ của máy
      const nextIds = amgSortOpenRuns(live).map(r => r.id).sort();
      const curIds = (machine.openRunIds || []).slice().sort();
      if (JSON.stringify(nextIds) === JSON.stringify(curIds) && !machine.activeRunId) return { unchanged: true, openRunIds: nextIds };
      ctx.set(FS.machines, machineId, { openRunIds: nextIds, activeRunId: null }, true);
      amgFlowAudit(ctx, "machine_relock", `Đồng bộ danh sách lệnh mở của máy ${machineId}: ${curIds.length} → ${nextIds.length} lệnh`, machineId, { machineId, fromStatus: String(curIds.length), toStatus: String(nextIds.length) });
      return { openRunIds: nextIds };
    }
    const keep = amgSortOpenRuns(live)[0] || null;
    const next = keep ? keep.id : null;
    if ((machine.activeRunId || null) === next) return { unchanged: true, activeRunId: next };
    ctx.set(FS.machines, machineId, { activeRunId: next }, true);
    amgFlowAudit(ctx, "machine_relock", `Đồng bộ khóa máy ${machineId}: ${machine.activeRunId || "trống"} → ${next || "trống"}`, machineId, { machineId, runId: next || "", fromStatus: machine.activeRunId || "", toStatus: next || "" });
    return { activeRunId: next };
  });
}

/* ---------- HOÀN THÀNH ĐƠN / MỞ LẠI ĐƠN (v52) ----------
   Một thao tác duy nhất: người có quyền bấm HOÀN THÀNH ĐƠN ở Kế hoạch/Điều hành → kiểm tra điều kiện → đơn chuyển status = "completed"
   NGAY, không có trạng thái trung gian "chờ xác nhận", không có hộp xác nhận lần hai.
   Chỉ MỘT tài liệu đơn được đổi (orders/{id}) bằng ghi có điều kiện (casDoc, so ETag) nên:
     - bấm nhiều lần / hai thiết bị cùng bấm: chỉ một lần thắng, lần còn lại nhận { duplicate: true } và KHÔNG ghi đè completedAt/completedBy;
     - dữ liệu đọc lại từ máy chủ ngay trước khi ghi, không tin màn hình.
   KHÔNG xóa đơn, lệnh, sản lượng, BOM, lịch sử. Kết thúc lệnh máy ≠ hoàn thành công đoạn ≠ hoàn thành đơn: không bao giờ tự gọi hàm này. */
function amgOrderCompletionRuns(allRuns, orderId) { return (allRuns || []).map(amgNormalizeRun).filter(r => r.orderId === orderId); }
async function amgFlowCompleteOrderCas({ orderId, reason, knownRunIds, source }) {
  amgFlowRequire("manager", "hoàn thành đơn hàng");
  const dbx = window.__db;
  if (!dbx || typeof dbx.casDoc !== "function") return amgFlowCompleteOrderTx({ orderId, reason, knownRunIds });
  const user = window.__AMG_USER;
  const why = String(reason || "").trim();
  return amgFlowSerial(async () => {
    const snapRuns = await dbx.collection(AMG_FLOW_COLS.runs).get();
    const allRuns = snapRuns.docs.map(d => Object.assign({ id: d.id }, d.data()));
    let outcome = null;
    const res = await dbx.casDoc(FS.orders, orderId, async cur => {
      outcome = null;
      if (!cur) throw new Error("Không tìm thấy đơn hàng");
      const order = Object.assign({ id: orderId }, cur);
      if (order.status === "completed") { outcome = { duplicate: true, order }; return null; }
      const mine = amgOrderCompletionRuns(allRuns, order.id);
      const live = mine.filter(r => amgRunIsLive(r));
      (order.openRunIds || []).concat(knownRunIds || []).forEach(id => { if (id && !mine.some(r => r.id === id)) { const r = allRuns.find(x => x.id === id); if (r && r.orderId === order.id && amgRunIsLive(amgNormalizeRun(r)) && !live.some(x => x.id === id)) live.push(amgNormalizeRun(r)); } });
      if (live.length) throw new Error(`Đơn còn lệnh sản xuất đang mở trên máy ${live.map(r => r.machineId).join(", ")}. Kết thúc lệnh trước khi hoàn thành đơn`);
      const rd = amgOrderReadiness(order);
      const legacy = !amgIsFlowOrder(order);
      if (!legacy && !rd.allStages && !rd.closeShort) throw new Error("Chưa hoàn thành các công đoạn bắt buộc: " + rd.missing.map(amgStageLabel).join(", "));
      const short = !rd.qtyMet;
      if (short && why.length < 5) throw new Error(`Thành phẩm (${fmtNum(rd.finished)}) chưa đủ số lượng đặt (${fmtNum(rd.qty)}). Ghi lý do (ít nhất 5 ký tự) để hoàn thành thiếu số lượng`);
      const now = amgNowIso(), who = amgWho();
      const machinesUsed = []; mine.forEach(r => { if (r.machineId && machinesUsed.indexOf(r.machineId) < 0) machinesUsed.push(r.machineId); });
      const summary = { finished: rd.finished, qty: rd.qty, unit: amgOrderUnit(order), short, route: rd.route, machines: machinesUsed, runCount: mine.length };
      const history = (order.statusHistory || []).concat([{ at: now, by: who, action: "complete", mode: "manual", source: source || "plan", reason: why, short, finished: rd.finished, qty: rd.qty }]);
      const patch = amgFlowBump(order, { status: "completed", completedAt: now, completedBy: who, completionMode: "manual", completionSource: source || "plan", completionNote: why, completedShort: short, completionSummary: summary, openRunIds: [], statusHistory: history });
      const next = Object.assign({}, cur, patch);
      const chk = amgCheckWrite(user, FS.orders, "set", order.id, next);
      if (!chk.ok) throw new Error("Bạn không có quyền thực hiện thao tác này: " + chk.reason);
      outcome = { order: next, short, rd, summary };
      return next;
    });
    if (outcome && outcome.duplicate) return { duplicate: true, order: outcome.order };
    if (!res.committed || !outcome) throw new Error("Không hoàn thành được đơn — hãy tải lại rồi thử lại");
    // Nhật ký (ghi sau khi đơn đã chuyển trạng thái; mất nhật ký không làm sai trạng thái đơn)
    const o = outcome.order, rd = outcome.rd;
    const pend = []; const ctx = { set: (c, i, d) => pend.push([c, i, d]) };
    amgFlowAudit(ctx, "order_complete", `Hoàn thành đơn ${o.customer || ""} / ${o.spec || ""} — thành phẩm ${fmtNum(rd.finished)}/${fmtNum(rd.qty)} ${amgOrderUnit(o)}${outcome.short ? " — THIẾU SỐ LƯỢNG: " + (o.completionNote || "") : ""}`, o.id, { mode: "manual", source: source || "plan" });
    const b = dbx.batch(); pend.forEach(([c, i, d]) => b.set(dbx.collection(c).doc(i), d)); await b.commit();
    return { order: o, retries: res.retries };
  });
}
// Lớp bọc: ưu tiên ghi có điều kiện (ETag). Nếu máy chủ/trình duyệt không cung cấp ETag (CORS không công khai header) thì tự lùi về
// đường giao dịch cũ MỘT lần và nhớ lại — nghiệp vụ vẫn chạy, chỉ yếu hơn về chống ghi đồng thời giữa các thiết bị (xem tài liệu).
async function amgCasOrFallback(cas, fallback) {
  if (window.__amgNoCas) return fallback();
  try { return await cas(); }
  catch (e) { if (e && e.code === "no-etag") { window.__amgNoCas = true; try { console.warn("[AMG] Không có ETag — dùng đường giao dịch dự phòng"); } catch (x) {} return fallback(); } throw e; }
}
function amgFlowCompleteOrder(p) { return amgCasOrFallback(() => amgFlowCompleteOrderCas(p), () => amgFlowCompleteOrderTx({ orderId: p.orderId, reason: p.reason, knownRunIds: p.knownRunIds })); }
function amgFlowReopenOrder(p) { return amgCasOrFallback(() => amgFlowReopenOrderCas(p), () => amgFlowReopenOrderTx({ orderId: p.orderId, reason: p.reason })); }
// Hoàn thành đơn MỘT BƯỚC dùng chung cho Kế hoạch sản xuất và Điều hành sản xuất (giao diện chỉ việc hiển thị kết quả):
//   blocked → còn lệnh mở / thiếu công đoạn (kèm lý do) · need_reason → thiếu số lượng, cần ghi lý do · done / duplicate → đã chuyển sang Đơn hàng hoàn thành.
async function amgCompleteOrderOneStep(order, runs, opts) {
  const cs = amgOrderCompletionState(order, runs);
  if (cs.blockers.length) return { status: "blocked", blockers: cs.blockers };
  if (cs.short) return { status: "need_reason", cs };
  const r = await amgFlowCompleteOrder({ orderId: order.id, knownRunIds: cs.open.map(x => x.id), source: (opts && opts.source) || "plan" });
  return { status: r.duplicate ? "duplicate" : "done", result: r };
}
async function amgFlowReopenOrderCas({ orderId, reason }) {
  amgFlowRequire("manager", "mở lại đơn hàng");
  const why = String(reason || "").trim();
  if (why.length < 5) throw new Error("Bắt buộc ghi lý do mở lại đơn (tối thiểu 5 ký tự)");
  const dbx = window.__db;
  if (!dbx || typeof dbx.casDoc !== "function") return amgFlowReopenOrderTx({ orderId, reason });
  const user = window.__AMG_USER;
  return amgFlowSerial(async () => {
    let outcome = null;
    const res = await dbx.casDoc(FS.orders, orderId, async cur => {
      if (!cur) throw new Error("Không tìm thấy đơn hàng");
      const order = Object.assign({ id: orderId }, cur);
      if (order.status !== "completed") throw new Error("Đơn này chưa ở trạng thái hoàn thành (có thể đã được người khác mở lại)");
      const now = amgNowIso();
      const route = amgOrderRoute(order);
      const last = route[route.length - 1];
      const sc = Object.assign({}, order.stageComplete || {});
      if (last) delete sc[last];
      // BOM, định mức, lệnh, sản lượng KHÔNG bị đụng tới: đơn quay lại các danh sách đang hoạt động cùng toàn bộ dữ liệu cũ
      const history = (order.statusHistory || []).concat([{ at: now, by: amgWho(), action: "reopen", reason: why, completedAt: order.completedAt || null, completedBy: order.completedBy || null, completionMode: order.completionMode || null, completionNote: order.completionNote || "" }]);
      const patch = amgFlowBump(order, { status: "reopened", lastCompletedAt: order.completedAt || null, lastCompletedBy: order.completedBy || null, lastCompletionSummary: order.completionSummary || null, completedAt: null, completedBy: null, completionMode: null, completionSource: null, completionNote: "", completedShort: false, completionSummary: null, stageComplete: sc, statusHistory: history });
      const next = Object.assign({}, cur, patch);
      const chk = amgCheckWrite(user, FS.orders, "set", order.id, next);
      if (!chk.ok) throw new Error("Bạn không có quyền thực hiện thao tác này: " + chk.reason);
      outcome = next;
      return next;
    });
    const o = outcome;
    const pend = []; const ctx = { set: (c, i, d) => pend.push([c, i, d]) };
    amgFlowAudit(ctx, "order_reopen", `Mở lại đơn ${o.customer || ""} / ${o.spec || ""}. Lý do: ${why}`, o.id, { reason: why });
    const b = dbx.batch(); pend.forEach(([c, i, d]) => b.set(dbx.collection(c).doc(i), d)); await b.commit();
    return { order: o, retries: res.retries };
  });
}

/* ---------- (Dự phòng) bản giao dịch nhiều tài liệu — chỉ dùng khi lớp dữ liệu KHÔNG có casDoc ----------
   Hoàn thành đơn chỉ đổi order.status (+ metadata) trong MỘT giao dịch trên đúng một tài liệu đơn. KHÔNG xóa đơn, lệnh, sản lượng, BOM.
   Các tab đang hoạt động lọc theo status; tab Đơn hàng hoàn thành đọc cùng collection orders → không có bản sao để trùng lặp. */
async function amgFlowCompleteOrderTx({ orderId, reason, knownRunIds }) {
  amgFlowRequire("manager", "xác nhận hoàn thành đơn");
  return amgFlowTx(async ctx => {
    const order = await ctx.get(FS.orders, orderId);
    if (!order) throw new Error("Không tìm thấy đơn hàng");
    if (order.status === "completed") return { duplicate: true, order };
    // Không hoàn thành khi còn lệnh mở: đọc lại từng lệnh trong giao dịch
    const ids = [];
    (order.openRunIds || []).concat(knownRunIds || []).forEach(id => { if (id && ids.indexOf(id) < 0) ids.push(id); });
    const live = [];
    for (const id of ids) { const r = await ctx.get(AMG_FLOW_COLS.runs, id); if (r && amgRunIsLive(r) && r.orderId === order.id) live.push(r); }
    if (live.length) throw new Error(`Đơn còn lệnh sản xuất đang mở trên máy ${live.map(r => r.machineId).join(", ")}. Kết thúc lệnh trước khi hoàn thành đơn`);
    const rd = amgOrderReadiness(order);
    const legacy = !amgIsFlowOrder(order);
    if (!legacy && !rd.allStages && !rd.closeShort) throw new Error("Chưa hoàn thành các công đoạn bắt buộc: " + rd.missing.map(amgStageLabel).join(", "));
    const why = String(reason || "").trim();
    const short = !rd.qtyMet;
    if (short && why.length < 5) throw new Error(`Thành phẩm (${fmtNum(rd.finished)}) chưa đủ số lượng đặt (${fmtNum(rd.qty)}). Ghi lý do (ít nhất 5 ký tự) để xác nhận hoàn thành thiếu số lượng`);
    const now = amgNowIso(), who = amgWho();
    const summary = { finished: rd.finished, qty: rd.qty, unit: amgOrderUnit(order), short, route: rd.route };
    const history = (order.statusHistory || []).concat([{ at: now, by: who, action: "complete", mode: "manual", reason: why, short, finished: rd.finished, qty: rd.qty }]);
    ctx.set(FS.orders, order.id, amgFlowBump(order, { status: "completed", completedAt: now, completedBy: who, completionMode: "manual", completionNote: why, completedShort: short, completionSummary: summary, openRunIds: [], statusHistory: history }), true);
    amgFlowAudit(ctx, "order_complete", `Xác nhận hoàn thành đơn ${order.customer || ""} / ${order.spec || ""} — thành phẩm ${fmtNum(rd.finished)}/${fmtNum(rd.qty)} ${amgOrderUnit(order)}${short ? " — THIẾU SỐ LƯỢNG: " + why : ""}`, order.id, { mode: "manual" });
    return { order };
  });
}
async function amgFlowReopenOrderTx({ orderId, reason }) {
  amgFlowRequire("manager", "mở lại đơn hàng");
  const why = String(reason || "").trim();
  if (why.length < 5) throw new Error("Bắt buộc ghi lý do mở lại đơn (tối thiểu 5 ký tự)");
  return amgFlowTx(async ctx => {
    const order = await ctx.get(FS.orders, orderId);
    if (!order) throw new Error("Không tìm thấy đơn hàng");
    if (order.status !== "completed") throw new Error("Đơn này chưa ở trạng thái hoàn thành");
    const now = amgNowIso();
    const route = amgOrderRoute(order);
    const last = route[route.length - 1];
    const sc = Object.assign({}, order.stageComplete || {});
    if (last) delete sc[last];
    // BOM, định mức, lệnh, sản lượng KHÔNG bị đụng tới: đơn quay lại các danh sách đang hoạt động cùng toàn bộ dữ liệu cũ
    const history = (order.statusHistory || []).concat([{ at: now, by: amgWho(), action: "reopen", reason: why, completedAt: order.completedAt || null, completedBy: order.completedBy || null, completionMode: order.completionMode || null, completionNote: order.completionNote || "" }]);
    ctx.set(FS.orders, order.id, amgFlowBump(order, { status: "reopened", lastCompletedAt: order.completedAt || null, lastCompletedBy: order.completedBy || null, lastCompletionSummary: order.completionSummary || null, completedAt: null, completedBy: null, completionMode: null, completionNote: "", completedShort: false, completionSummary: null, stageComplete: sc, statusHistory: history }), true);
    amgFlowAudit(ctx, "order_reopen", `Mở lại đơn ${order.customer || ""} / ${order.spec || ""}. Lý do: ${why}`, order.id, { reason: why });
    return { order };
  });
}

/* ---------- Sửa / hủy lượt sản lượng của lệnh (Báo cáo, Chi tiết đơn, Chi tiết lệnh ở Kế hoạch SX — Admin/Quản đốc/Tổ trưởng) ---------- */
async function amgFlowCorrectEntry({ entryId, newQty, mode, reason }) {
  const u = amgTrustedUser(window.__AMG_USER);
  if (!amgFlowCan(u, "correct_output")) throw new Error("Bạn không có quyền sửa/hủy lượt sản lượng. Liên hệ Quản đốc hoặc Admin.");
  const leader = amgIsLeader(u); // v88: Tổ trưởng phải ghi lý do để Quản đốc truy vết
  if (leader && String(reason || "").trim().length < 3) throw new Error("Vui lòng ghi lý do sửa/hủy (VD: ghi nhầm số, nhập trùng)");
  return amgFlowTx(async ctx => {
    const entry = await ctx.get(AMG_FLOW_COLS.entries, entryId);
    if (!entry) throw new Error("Không tìm thấy lượt sản lượng " + entryId);
    if (entry.voided) return { duplicate: true };
    if (leader) amgFlowScope(entry.stageKey, "sửa/hủy sản lượng");
    const order = await ctx.get(FS.orders, entry.orderId);
    const run = await ctx.get(AMG_FLOW_COLS.runs, entry.runId);
    if (!order) throw new Error("Không tìm thấy đơn hàng");
    if (order.status === "completed") throw new Error("Đơn đã hoàn thành — mở lại đơn trước khi sửa sản lượng");
    const oldQ = Number(entry.qty) || 0;
    const nq = mode === "void" ? 0 : amgParseQty(newQty);
    if (mode !== "void" && (!Number.isFinite(nq) || nq <= 0)) throw new Error("Sản lượng mới phải lớn hơn 0");
    const delta = amgR2(nq - oldQ);
    const st = (order.stages && order.stages[entry.stageKey]) || { done: 0 };
    const nd = Math.max(0, amgR2((st.done || 0) + delta));
    const updated = normalizeOrderStages(Object.assign({}, order, { stages: Object.assign({}, order.stages, { [entry.stageKey]: { done: nd, remain: computeStageRemain(order.quantity, nd) ?? 0 } }) }));
    ctx.set(FS.orders, order.id, amgFlowBump(order, { stages: updated.stages, finishedDone: updated.finishedDone, finishedShort: updated.finishedShort }), true);
    if (run) ctx.set(AMG_FLOW_COLS.runs, run.id, { producedQuantity: Math.max(0, amgR2((run.producedQuantity || 0) + delta)), version: (run.version || 0) + 1 }, true);
    const edits = (entry.edits || []).concat([{ at: amgNowIso(), by: amgWho(), from: oldQ, to: nq, mode: mode || "edit", reason: reason || "" }]);
    if (mode === "void") {
      ctx.set(AMG_FLOW_COLS.entries, entryId, { voided: true, voidedAt: amgNowIso(), voidedBy: amgWho(), voidReason: reason || "", edits }, true);
      ctx.del(FS.audit, entryId);
      amgFlowAudit(ctx, "production_entry_delete", `Hủy lượt sản lượng ${entryId}: ${fmtNum(oldQ)} tại "${amgStageLabel(entry.stageKey)}" máy ${entry.machineId}${reason ? " — " + reason : ""}`, entry.orderId, {});
    } else {
      ctx.set(AMG_FLOW_COLS.entries, entryId, { qty: nq, edits }, true);
      ctx.set(FS.audit, entryId, { qty: nq, detail: `Nhập ${fmtNum(nq)} cho công đoạn "${amgStageLabel(entry.stageKey)}" — máy ${entry.machineId} (đã chỉnh sửa)` }, true);
      amgFlowAudit(ctx, "production_entry_edit", `Chỉnh lượt sản lượng ${entryId}: ${fmtNum(oldQ)} → ${fmtNum(nq)}${reason ? " — " + reason : ""}`, entry.orderId, {});
    }
    return { stageDone: nd };
  });
}

/* ---------- Ghi trực tiếp vào đơn (Tổng quan & Nhập liệu cũ) nhưng AN TOÀN khi nhiều người cùng ghi ---------- */
// Thay thế cách ghi cũ (ghi đè cả danh sách đơn từ dữ liệu đang hiện trên màn hình) bằng một giao dịch trên đúng một đơn.
async function amgFlowAddStageQty({ orderId, stageKey, qty, wireFinishPatch }) {
  amgFlowScope(stageKey, "ghi sản lượng");
  return amgFlowTx(async ctx => {
    const order = await ctx.get(FS.orders, orderId);
    if (!order) throw new Error("Không tìm thấy đơn hàng");
    if (order.status === "completed") throw new Error("Đơn đã hoàn thành — mở lại đơn trước khi ghi thêm sản lượng");
    const st = (order.stages && order.stages[stageKey]) || { done: 0, remain: 0 };
    const nd = amgR2((st.done || 0) + qty);
    let next = Object.assign({}, order, { stages: Object.assign({}, order.stages, { [stageKey]: { done: nd, remain: computeStageRemain(order.quantity, nd) ?? 0 } }) }, wireFinishPatch || {});
    next = normalizeOrderStages(next);
    const patch = { stages: next.stages, finishedDone: next.finishedDone, finishedShort: next.finishedShort };
    if (wireFinishPatch && wireFinishPatch.wireFinish) patch.wireFinish = wireFinishPatch.wireFinish;
    ctx.set(FS.orders, order.id, amgFlowBump(order, patch), true);
    return { order: next };
  });
}

/* ---------- Hook: theo dõi lệnh sản xuất và lượt sản lượng ----------
   - Mọi màn hình dùng CHUNG một danh sách lệnh đã chuẩn hóa (amgNormalizeRun) → trạng thái luôn thống nhất.
   - Lỗi đọc (ví dụ Security Rules chặn productionRuns) KHÔNG còn bị nuốt im lặng: trả về error để giao diện báo rõ,
     tránh tình trạng "đã phân máy nhưng mọi nơi vẫn hiện chưa phân". */
/* ---------- XÓA ĐƠN KỂ CẢ ĐANG SẢN XUẤT (v53, chỉ Admin) ----------
   Dùng khi đơn đã có lệnh máy / sản lượng (đường xóa thường bị chặn để bảo toàn dữ liệu). MỘT lượt ghi nguyên tử (cùng cơ chế amgFlowTx):
     1. Xóa đơn orders/{id}.
     2. Xóa MỌI lệnh productionRuns của đơn (đang chạy, tạm dừng, đã phân, đã kết thúc, đã hủy).
     3. Giải phóng khóa máy: machines/{id}.activeRunId của các lệnh bị xóa → chuyển sang lệnh mở kế tiếp của máy (đơn khác) hoặc để trống.
     4. Xóa các lượt sản lượng productionEntries của đơn và bản sao cùng id trong auditLog (để báo cáo/Tổng quan không còn cộng sản lượng của đơn đã xóa).
     5. Ghi nhật ký "order_force_delete" (ai, lúc nào, lý do, ảnh chụp tóm tắt đơn/lệnh/sản lượng) — dòng nhật ký này KHÔNG bao giờ bị xóa theo.
   KHÔNG đụng: phiếu kho, phiếu kiểm tra, phiếu NG, kế hoạch ngày... (bản ghi của phân hệ khác; bảng Kiểm tra dữ liệu sẽ nhắc tham chiếu mồ côi).
   Đơn đã hoàn thành (kho lưu trữ) vẫn không xóa được ở đây: phải mở lại đơn trước. */
async function amgFlowForceDeleteOrder({ orderId, reason, allRuns }) {
  amgFlowRequire("force_delete", "xóa đơn đang sản xuất (chỉ Admin)");
  const why = String(reason || "").trim();
  if (why.length < 3) throw new Error("Vui lòng ghi lý do xóa đơn");
  if (!orderId) throw new Error("Thiếu đơn cần xóa");
  const dbx = window.__db;
  const res = await amgFlowTx(async ctx => {
    const order = await ctx.get(FS.orders, orderId);
    if (!order) return { missing: true, orderId };
    // v54: Admin được xóa cả đơn đã hoàn thành (hộp xác nhận mạnh + lý do + nhật ký ở giao diện)
    // Quét lại từ kho dữ liệu (không tin danh sách trên màn hình): mọi lệnh và lượt sản lượng của đơn
    const rcol = await dbx.collection(AMG_FLOW_COLS.runs).get();
    const runs = rcol.docs.map(d => amgNormalizeRun(Object.assign({ id: d.id }, d.data()))).filter(r => r.orderId === orderId);
    (order.openRunIds || []).forEach(id => { if (id && !runs.some(r => r.id === id)) runs.push({ id, orderId, machineId: "", productionStatus: "unknown" }); });
    const runIds = new Set(runs.map(r => r.id));
    const ecol = await dbx.collection(AMG_FLOW_COLS.entries).get();
    const entries = ecol.docs.map(d => Object.assign({ id: d.id }, d.data())).filter(e => e.orderId === orderId || runIds.has(e.runId));
    const acol = await dbx.collection(FS.audit).get();
    const auditIds = new Set(); // bản sao sản lượng trong nhật ký (cùng id lượt ghi) + dòng sản lượng cũ chỉ có ở nhật ký
    acol.docs.forEach(d => { const a = d.data(); if (a && a.type === "production_entry" && a.targetId === orderId) auditIds.add(d.id); });
    entries.forEach(e => auditIds.add(e.id));
    // Máy bị khóa bởi các lệnh sắp xóa → trả về lệnh mở kế tiếp của máy (đơn khác) hoặc trống
    const machineIds = [...new Set(runs.map(r => r.machineId).filter(Boolean))];
    const released = [];
    for (const mid of machineIds) {
      const m = await ctx.get(FS.machines, mid);
      const multiM = !!m && Array.isArray(m.openRunIds) && m.openRunIds.some(id => runIds.has(id));
      if (multiM) { ctx.set(FS.machines, mid, { openRunIds: m.openRunIds.filter(id => !runIds.has(id)) }, true); released.push(mid); }
      if (!m || !runIds.has(m.activeRunId)) continue;
      const cand = [];
      for (const r of (allRuns || [])) if (r && r.machineId === mid && r.orderId !== orderId && cand.indexOf(r.id) < 0) cand.push(r.id);
      const live = [];
      for (const id of cand) { const r = await ctx.get(AMG_FLOW_COLS.runs, id); if (r && amgIsOpenRun(r) && r.machineId === mid && r.orderId !== orderId) live.push(r); }
      const keep = amgSortOpenRuns(live)[0] || null;
      ctx.set(FS.machines, mid, { activeRunId: keep ? keep.id : null }, true);
      if (released.indexOf(mid) < 0) released.push(mid);
    }
    // v55: lưu lại lịch sử dừng máy của các lệnh bị xóa (đánh dấu "nguồn đã xóa") để vẫn truy xuất được
    for (const r of runs) {
      for (let i = 0; i < (r.pauses || []).length; i++) {
        await amgDtLedgerWrite(ctx, r, order, i, "removed", amgDtPauseView(r.pauses[i]), null, { note: "Đơn bị Admin xóa: " + why, fields: { cancelReason: "Đơn bị xóa: " + why, cancelledAt: amgNowIso(), cancelledBy: amgWho() } });
      }
    }
    runs.forEach(r => ctx.del(AMG_FLOW_COLS.runs, r.id));
    entries.forEach(e => ctx.del(AMG_FLOW_COLS.entries, e.id));
    auditIds.forEach(id => ctx.del(FS.audit, id));
    ctx.del(FS.orders, orderId, { reason: why, kind: "force_delete" }); // v60: dấu xóa mang lý do + người xóa
    const prog = typeof orderProgress === "function" ? orderProgress(normalizeOrderStages(order)) : null;
    const liveRuns = runs.filter(amgRunIsLive).length;
    amgFlowAudit(ctx, "order_force_delete",
      `Admin xóa đơn ${order.customer || orderId} / ${order.spec || ""} — lý do: ${why}. Đã xóa: ${runs.length} lệnh máy (${liveRuns} đang mở), ${entries.length} lượt sản lượng${prog ? `, thành phẩm ${fmtNum(prog.completedQty)}/${fmtNum(order.quantity)} ${amgOrderUnit(order)}` : ""}${released.length ? `; giải phóng máy ${released.join(", ")}` : ""}.`,
      orderId, { reason: why, runCount: runs.length, liveRunCount: liveRuns, entryCount: entries.length, machineIds: released, customer: order.customer || "", spec: order.spec || "", quantity: Number(order.quantity) || 0, completedQty: prog ? prog.completedQty : 0 });
    return { deleted: true, orderId, runs: runs.length, liveRuns, entries: entries.length, machines: released };
  });
  // v60: chỉ báo "đã xóa" khi MÁY CHỦ xác nhận (đơn biến mất + có dấu xóa); lỗi → ném ra để giao diện báo đúng thực tế
  if (res && res.deleted && typeof dbx.confirmDeleted === "function") await dbx.confirmDeleted(FS.orders, [orderId]);
  return res;
}

function useFlowData(enabled) {
  const [runs, setRuns] = useState([]);
  const [entries, setEntries] = useState([]);
  const [error, setError] = useState("");
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    if (!enabled) return;
    const subs = [];
    const fail = col => e => setError(amgIsQuotaError(e) ? AMG_QUOTA_MSG : `Không đọc được "${col}": ${(e && (e.code || e.message)) || e}. Kế hoạch/Thẻ máy có thể hiển thị thiếu — kiểm tra Rules của Realtime Database.`);
    try { subs.push(amgSnapDedup(window.__db.collection(AMG_FLOW_COLS.runs), s => { setRuns(s.docs.map(d => amgNormalizeRun(Object.assign({ id: d.id }, d.data())))); setLoaded(true); setError(""); }, fail(AMG_FLOW_COLS.runs))); } catch (e) { fail(AMG_FLOW_COLS.runs)(e); }
    try { subs.push(amgSnapDedup((window.__isOfflineDb ? window.__db.collection(AMG_FLOW_COLS.entries) : window.__db.collection(AMG_FLOW_COLS.entries).where("enteredAt", ">=", amgWindowStart().toISOString())), s => setEntries(s.docs.map(d => Object.assign({ id: d.id }, d.data()))), fail(AMG_FLOW_COLS.entries))); } catch (e) { fail(AMG_FLOW_COLS.entries)(e); }
    return () => subs.forEach(u => { try { u && u(); } catch (e) {} });
  }, [enabled]);
  return { runs, entries, error, loaded };
}
