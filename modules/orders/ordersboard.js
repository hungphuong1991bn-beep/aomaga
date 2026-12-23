/* ===================== TAB ĐƠN HÀNG (v46) =====================
   Giao diện mới của tab Đơn hàng. Dữ liệu vẫn là collection orders; công đoạn lưu bằng stage key chuẩn (STAGES)
   trong order.routing và được getApplicableStages/normalizeOrderStages/orderProgress đọc như bình thường. */

const AMG_ORDER_PROTECTED = ["id", "stages", "finishedDone", "finishedShort", "status", "completedAt", "completedBy", "completionMode", "completionNote", "completedShort", "stageComplete", "stageReopenHistory", "statusHistory", "productionStartedAt", "lastCompletedAt", "lastCompletedBy", "lastCompletionSummary", "completionSummary", "openRunIds", "handoverMode", "version", "createdAt", "createdBy", "updatedAt", "updatedBy"];
// v59: các trường người dùng sửa trong biểu mẫu đơn (nhãn dùng khi báo xung đột). Chỉ những trường THỰC SỰ bị sửa so với lúc mở biểu mẫu mới được ghi lên đơn.
const AMG_ORDER_EDIT_LABELS = { processBranch: "Nhánh sản xuất", customer: "Khách hàng", materialCode: "Vật liệu", spec: "Quy cách", quantity: "Số lượng", unit: "Đơn vị", note: "Ghi chú", orderDate: "Ngày nhận", deliveryDate: "Ngày giao", priority: "Ưu tiên", inventory: "Tồn kho", routing: "Quy trình" };

function amgStageMachineText(stageKey, machines) {
  const types = amgStageMachineTypes(stageKey);
  return types.map(t => {
    const list = (machines || []).filter(m => m.typeKey === t.key).map(m => m.id).sort(amgNaturalCmp);
    const range = list.length ? (list.length > 1 ? `${list[0]} … ${list[list.length - 1]}` : list[0]) : `${t.prefix} (chưa có máy)`;
    return types.length > 1 ? `${t.label.replace("Máy ", "")}: ${range}` : range;
  }).join(" · ");
}

/* Trường ghi vào đơn từ biểu mẫu (dùng chung tab Đơn hàng và tab Kế hoạch khi xác nhận quy trình cho đơn cũ) */
function amgOrderBaseFromEditor(f, routing, user) {
  const base = { customer: f.customer.trim(), materialCode: f.materialCode.trim(), spec: f.spec.trim(), quantity: Number(f.quantity), unit: f.unit === "m" ? "m" : "kg", note: f.note.trim(), orderDate: f.orderDate || null, deliveryDate: f.deliveryDate || "", priority: f.priority, inventory: Number(f.inventory) || 0, routing, routingConfirmed: true, routingConfirmedAt: new Date().toISOString(), routingConfirmedBy: (user && user.fullName) || "" };
  // Tương thích mã cũ: đơn chỉ Kéo trung = dây ủ mềm (thành phẩm tại Kéo trung); đơn có Kéo trung + công đoạn khác = dây cứng
  base.processBranch = amgBranchOfRoute(routing);
  if (routing.length === 1 && routing[0] === "keo_trung") base.wireFinish = "mềm"; else if (routing.indexOf("keo_trung") > -1) base.wireFinish = "cứng";
  return base;
}

// v59: dạng "như biểu mẫu thấy" của một đơn (cùng cách chuẩn hóa với OrderEditor) — dùng để so bản mới nhất trên máy chủ với bản lúc mở biểu mẫu.
function amgOrderEditorShape(order, user) {
  const route = amgIsFlowOrder(order) ? amgOrderRoute(order) : [];
  return amgOrderBaseFromEditor({ customer: order.customer || "", materialCode: order.materialCode || "", spec: order.spec || "", quantity: order.quantity ?? "", unit: amgOrderUnit(order), note: order.note || "", orderDate: order.orderDate || "", deliveryDate: order.deliveryDate || "", priority: order.priority || "normal", inventory: order.inventory || 0 }, route, user);
}
// v59: ghép bản sửa từ biểu mẫu lên bản MỚI NHẤT của đơn. `baseEditor` = bản chụp lúc mở biểu mẫu (cùng dạng với `updated`).
// Trường người dùng không sửa → giữ bản mới nhất; trường người dùng sửa mà người khác cũng đã sửa khác đi → ném lỗi xung đột (không ghi đè âm thầm).
function amgMergeOrderEdit(cur, updated, baseEditor, user) {
  const merged = Object.assign({}, cur), same = (a, b) => JSON.stringify(a) === JSON.stringify(b), clash = [];
  const curShape = baseEditor ? amgOrderEditorShape(cur, user) : null;
  Object.keys(updated).forEach(k => {
    if (AMG_ORDER_PROTECTED.indexOf(k) >= 0) return;
    if (baseEditor && AMG_ORDER_EDIT_LABELS[k] && Object.prototype.hasOwnProperty.call(baseEditor, k)) {
      if (same(baseEditor[k], updated[k])) return; // người dùng không sửa trường này
      if (!same(curShape[k], baseEditor[k]) && !same(curShape[k], updated[k])) { clash.push(AMG_ORDER_EDIT_LABELS[k]); return; }
    }
    merged[k] = updated[k];
  });
  if (clash.length) { const e = new Error("Đơn này vừa được người khác sửa các trường: " + clash.join(", ") + ". Chưa có gì bị ghi đè. Hãy đóng biểu mẫu, mở lại để xem bản mới nhất rồi nhập lại thay đổi của bạn."); e.code = "version-conflict"; throw e; }
  return merged;
}
/* ---------- Ghi nhớ tên khách hàng (v70) ----------
   Gợi ý lấy từ: (1) mọi đơn đã có (đang mở và đã hoàn thành), (2) danh sách ghi nhớ trên thiết bị (vẫn còn dù đơn đã bị xóa).
   Gõ không dấu vẫn tìm được ("hoa an" → "HÒA AN"). Chọn gợi ý hoặc gõ tên có sẵn → dùng đúng cách viết đã lưu, tránh trùng "Hòa An"/"HÒA AN". */
const AMG_CUST_KEY = "amg_customers_v1";
const amgCustNorm = v => String(v || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/gi, "d").replace(/\s+/g, " ").trim().toLowerCase();
const amgCustMemory = {
  get() { try { const a = JSON.parse(localStorage.getItem(AMG_CUST_KEY) || "[]"); return Array.isArray(a) ? a.filter(x => typeof x === "string" && x.trim()) : []; } catch (e) { return []; } },
  add(name) { const n = String(name || "").trim(); if (!n) return; try { const k = amgCustNorm(n), list = amgCustMemory.get().filter(x => amgCustNorm(x) !== k); list.unshift(n); localStorage.setItem(AMG_CUST_KEY, JSON.stringify(list.slice(0, 500))); } catch (e) { /* chế độ riêng tư: bỏ qua */ } }
};
function amgCustomerOptions(orders) { // [{name, count}] — dùng nhiều nhất lên đầu, cùng tần suất thì theo vần
  const map = new Map();
  (orders || []).forEach(o => { const n = String((o && o.customer) || "").trim(); if (!n) return; const k = amgCustNorm(n), e = map.get(k); if (e) e.count++; else map.set(k, { name: n, count: 1 }); });
  amgCustMemory.get().forEach(n => { const k = amgCustNorm(n); if (!map.has(k)) map.set(k, { name: n, count: 0 }); });
  return [...map.values()].sort((a, b) => (b.count - a.count) || a.name.localeCompare(b.name, "vi"));
}
function CustomerInput({ value, onChange, options, error, placeholder }) {
  const [open, setOpen] = useState(false), [hi, setHi] = useState(0);
  const boxRef = React.useRef(null);
  const q = amgCustNorm(value);
  const list = useMemo(() => (q ? options.filter(o => amgCustNorm(o.name).includes(q)) : options).slice(0, 8), [options, q]);
  const exact = options.find(o => amgCustNorm(o.name) === q);
  useEffect(() => { setHi(0); }, [q]);
  useEffect(() => { if (!open) return undefined; const f = e => { if (boxRef.current && !boxRef.current.contains(e.target)) setOpen(false); }; document.addEventListener("mousedown", f); return () => document.removeEventListener("mousedown", f); }, [open]);
  const pick = o => { onChange(o.name); setOpen(false); };
  const onKey = e => {
    if (e.key === "ArrowDown") { e.preventDefault(); setOpen(true); setHi(i => Math.min(list.length - 1, i + 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setHi(i => Math.max(0, i - 1)); }
    else if (e.key === "Enter" && open && list[hi] && q) { e.preventDefault(); pick(list[hi]); }
    else if (e.key === "Escape" && open) { e.stopPropagation(); setOpen(false); }
  };
  return rkh("div", { className: "cust-box", ref: boxRef },
    rkh("input", { className: "mes-input", value, placeholder, autoComplete: "off", role: "combobox", "aria-expanded": open && list.length > 0, "aria-autocomplete": "list", "data-testid": "order-customer",
      style: { width: "100%", borderColor: error ? COLORS.red : undefined },
      onFocus: () => setOpen(true), onChange: e => { onChange(e.target.value); setOpen(true); }, onKeyDown: onKey,
      onBlur: () => { if (exact && exact.name !== value) onChange(exact.name); } }), // gõ trùng tên đã lưu → dùng đúng cách viết đã lưu
    open && list.length > 0 && rkh("ul", { className: "cust-list", role: "listbox" },
      !q && rkh("li", { className: "cust-head" }, "Khách hàng đã dùng"),
      list.map((o, i) => rkh("li", { key: o.name, role: "option", "aria-selected": i === hi, className: "cust-opt" + (i === hi ? " is-hi" : ""), onMouseDown: e => { e.preventDefault(); pick(o); }, onMouseEnter: () => setHi(i) },
        rkh("span", { className: "cust-name" }, o.name), o.count > 0 && rkh("span", { className: "cust-cnt" }, o.count + " đơn")))),
    open && q && !exact && rkh("div", { className: "cust-new" }, "Khách hàng mới — sẽ được ghi nhớ khi lưu đơn"));
}
/* ---------- Biểu mẫu thêm / sửa đơn ---------- */
function OrderEditor({ mode, order, orders, runs, machines, onSave, onClose }) {
  const { askConfirm } = useDialog();
  const isNew = mode === "add";
  const remoteChange = useRemoteDocNotice("orders", isNew ? null : order.id, !isNew); // v61: báo khi thiết bị khác đổi/xóa đơn đang sửa
  const myRuns = isNew ? [] : amgRunsOfOrder(runs, order.id);
  const openRuns = myRuns.filter(amgIsOpenRun);
  const hasOutput = !isNew && STAGES.some(s => amgStageDone(order, s.key) > 0);
  const lockedStages = new Set();
  if (!isNew) { STAGES.forEach(s => { if (amgStageDone(order, s.key) > 0 || myRuns.some(r => r.stageKey === s.key && r.productionStatus !== "cancelled")) lockedStages.add(s.key); }); }
  // Đơn chưa xác nhận quy trình: KHÔNG tích sẵn công đoạn suy từ quy cách — người dùng tự chọn (có thể bấm "Dùng gợi ý")
  const confirmedBefore = !isNew && amgIsFlowOrder(order);
  const suggestion = !isNew && !confirmedBefore ? amgOrderRoute(order) : [];
  const initialRoute = confirmedBefore ? amgOrderRoute(order) : [];
  const [f, setF] = useState(() => isNew ? { customer: "", code: "", materialCode: "", spec: "", quantity: "", unit: "kg", note: "", orderDate: amgTodayKey(), deliveryDate: "", priority: "normal", inventory: 0 }
    : { customer: order.customer || "", code: order.id, materialCode: order.materialCode || "", spec: order.spec || "", quantity: order.quantity ?? "", unit: amgOrderUnit(order), note: order.note || "", orderDate: order.orderDate || "", deliveryDate: order.deliveryDate || "", priority: order.priority || "normal", inventory: order.inventory || 0 });
  const [f0] = useState(() => Object.assign({}, f)); // v59: bản gốc lúc MỞ biểu mẫu — để chỉ ghi các trường thật sự bị sửa
  const [routing, setRouting] = useState(initialRoute);
  const [customOrder, setCustomOrder] = useState(!isNew && initialRoute.join() !== STAGES.map(s => s.key).filter(k => initialRoute.includes(k)).join());
  const [step, setStep] = useState(1);
  const [errs, setErrs] = useState({});
  const [busy, setBusy] = useState(false);
  const set = (k, v) => setF(p => Object.assign({}, p, { [k]: v }));
  const custOptions = useMemo(() => amgCustomerOptions(orders), [orders]);
  const canon = list => STAGES.map(s => s.key).filter(k => list.includes(k));
  function toggle(k) {
    if (lockedStages.has(k) && routing.includes(k)) return;
    const other = k === "keo_tinh" ? "keo_sieu_tinh" : k === "keo_sieu_tinh" ? "keo_tinh" : null;
    if (other && !routing.includes(k) && routing.includes(other)) return pickBranch(k === "keo_tinh" ? "tinh" : "sieu_tinh");
    setRouting(r => { const has = r.includes(k); const n = has ? r.filter(x => x !== k) : r.concat([k]); return customOrder ? n : canon(n); });
  }
  // Đổi nhánh: được bỏ công đoạn nhánh kia kể cả đã chạy (lịch sử giữ nguyên; quyền + lịch sử kiểm tra khi lưu).
  function pickBranch(b) {
    const spec = f.spec.trim().toUpperCase();
    setRouting(r => {
      const drop = b === "tinh" ? ["keo_sieu_tinh"] : ["keo_tinh", "u_nhiet", "ma_thiec", "ben"].filter(k => !lockedStages.has(k));
      const n = r.filter(k => !drop.includes(k));
      const add = [AMG_BRANCH_STAGE[b]];
      if (b === "tinh" && !n.includes("u_nhiet") && !n.includes("ma_thiec")) add.push(/TC$/.test(spec) ? "ma_thiec" : "u_nhiet");
      if (b === "tinh" && spec.includes("/")) add.push("ben");
      return canon(n.concat(add));
    });
  }
  function move(k, d) {
    setRouting(r => { const i = r.indexOf(k), j = i + d; if (i < 0 || j < 0 || j >= r.length) return r; const n = r.slice(); [n[i], n[j]] = [n[j], n[i]]; return n; });
    setCustomOrder(true);
  }
  function validate() {
    const e = {};
    if (!f.customer.trim()) e.customer = "Nhập tên khách hàng";
    if (!f.spec.trim()) e.spec = "Nhập quy cách";
    const q = Number(f.quantity);
    if (f.quantity === "" || !Number.isFinite(q) || q <= 0) e.quantity = "Số lượng phải lớn hơn 0";
    if (f.orderDate && f.deliveryDate && f.deliveryDate < f.orderDate) e.deliveryDate = "Ngày giao không được trước ngày nhận";
    if (routing.length === 0) e.routing = "Chọn ít nhất một công đoạn";
    else if (routing.includes("keo_tinh") && routing.includes("keo_sieu_tinh") && (isNew || routing.join() !== initialRoute.join())) e.routing = "Chỉ chọn một nhánh: Kéo tinh hoặc Kéo siêu tinh";
    else if (!isNew) { const lost = [...lockedStages].filter(k => routing.indexOf(k) < 0 && !(amgBranchOfRoute(routing) && (k === "keo_tinh" || k === "keo_sieu_tinh"))); if (lost.length) e.routing = `Công đoạn ${lost.map(amgStageLabel).join(", ")} đã có sản lượng/lệnh nên phải nằm trong quy trình`; }
    if (!isNew && order.status === "completed") e._all = "Đơn đã hoàn thành — mở lại đơn trước khi sửa";
    setErrs(e);
    return Object.keys(e).length === 0;
  }
  function next() { if (validate()) setStep(2); }
  async function save() {
    if (busy) return;
    if (!isNew) {
      const warns = [];
      if ([...lockedStages].some(k => (k === "keo_tinh" || k === "keo_sieu_tinh") && !routing.includes(k))) warns.push("ĐỔI NHÁNH SẢN XUẤT khi đã phát sinh lệnh/sản lượng. Lịch sử công đoạn đã chạy được giữ nguyên; thay đổi được ghi lại.");
      if (openRuns.length) warns.push(`Đơn đang có ${openRuns.length} lệnh đang mở trên máy ${openRuns.map(r => r.machineId).join(", ")}.`);
      if (hasOutput) warns.push("Đơn đã có sản lượng — sản lượng đã ghi nhận được giữ nguyên, chỉ số liệu còn lại được tính lại.");
      if (hasOutput && routing[routing.length - 1] !== initialRoute[initialRoute.length - 1]) warns.push("Công đoạn cuối thay đổi nên SẢN LƯỢNG THÀNH PHẨM sẽ tính theo công đoạn cuối mới.");
      if (warns.length && !(await askConfirm(warns.join("\n\n") + "\n\nTiếp tục lưu thay đổi?", { title: "Cảnh báo khi sửa đơn", confirmLabel: "Vẫn lưu" }))) return;
    }
    setBusy(true);
    try { await onSave({ f, routing, isNew, base0: isNew ? null : { f: f0, routing: initialRoute } }); amgCustMemory.add(f.customer); onClose(); } catch (e) { setErrs({ _all: e.message || String(e) }); setBusy(false); }
  }
  const fieldErr = k => errs[k] && rkh("div", { style: { color: COLORS.red, fontSize: FZ(12), marginTop: 3 } }, errs[k]);
  const fld = (label, k, props, hint) => rkh("div", { style: { marginBottom: 12 } },
    rkh("div", { style: { fontSize: FZ(12), fontWeight: 700, color: COLORS.textDim, marginBottom: 5 } }, label),
    rkh("input", Object.assign({ className: "mes-input", value: f[k], onChange: e => set(k, e.target.value), style: { width: "100%", borderColor: errs[k] ? COLORS.red : undefined } }, props || {})),
    hint && rkh("div", { style: { fontSize: FZ(12), color: COLORS.textFaint, marginTop: 3 } }, hint), fieldErr(k));
  const sectionTitle = t => rkh("div", { style: { fontSize: FZ(13), fontWeight: 800, color: COLORS.copper, margin: "6px 0 10px", paddingBottom: 6, borderBottom: `2px solid ${COLORS.border}` } }, t);

  if (step === 2) {
    const last = routing[routing.length - 1];
    return rkh(Modal, { title: "Xác nhận quy trình sản xuất", onClose, width: 640 },
      rkh(AmgNotice, { tone: "info" }, "Kiểm tra lại quy trình. Sau khi xác nhận, đơn xuất hiện ở tab Kế hoạch sản xuất để phân máy. Chưa cần chọn máy cụ thể ở bước này."),
      rkh("div", { style: { marginBottom: 12, fontSize: FZ(13) } }, rkh("b", null, f.customer), ` · ${f.spec}${f.materialCode ? " · NL " + f.materialCode : ""} · SL ${fmtNum(Number(f.quantity))}`),
      routing.map((k, i) => rkh("div", { key: k, style: { display: "flex", alignItems: "center", gap: 10, padding: "9px 10px", marginBottom: 6, borderRadius: 10, border: `1px solid ${amgStageColor(k)}`, background: `${amgStageColor(k)}12` } },
        rkh("div", { className: "mes-mono", style: { width: 26, height: 26, borderRadius: 999, background: amgStageColor(k), color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 800 } }, i + 1),
        rkh("div", { style: { flex: 1, minWidth: 0 } }, rkh("div", { style: { fontWeight: 800, color: amgStageColor(k) } }, amgStageLabel(k), k === last && rkh("span", { style: { fontSize: FZ(12), marginLeft: 8, color: COLORS.green } }, "● công đoạn cuối — tính ĐÃ SẢN XUẤT")),
          rkh("div", { style: { fontSize: FZ(12), color: COLORS.textDim } }, "Nhóm máy: " + amgStageMachineText(k, machines))),
        rkh("div", { style: { display: "flex", gap: 4 } }, rkh(Button, { size: "sm", disabled: i === 0, onClick: () => move(k, -1) }, "↑"), rkh(Button, { size: "sm", disabled: i === routing.length - 1, onClick: () => move(k, 1) }, "↓")))),
      errs._all && rkh(AmgNotice, { tone: "err" }, errs._all),
      rkh("div", { style: { display: "flex", gap: 10, justifyContent: "space-between", marginTop: 12 } },
        rkh(Button, { onClick: () => setStep(1) }, "← Quay lại"),
        rkh(Button, { variant: "primary", disabled: busy, onClick: save }, busy ? "Đang lưu..." : "Xác nhận quy trình & lưu đơn")));
  }
  return rkh(Modal, { title: isNew ? "Thêm đơn hàng mới" : `Sửa đơn ${amgOrderLabel(order)}`, onClose, width: 760 },
    !isNew && (openRuns.length > 0 || hasOutput) && rkh(AmgNotice, { tone: "warn" }, `⚠ ${openRuns.length > 0 ? `Đơn đang được phân máy (${myRuns.filter(r => r.productionStatus !== "cancelled").length} lệnh)` : ""}${openRuns.length > 0 && hasOutput ? " và " : ""}${hasOutput ? "đã có sản lượng" : ""}. Dữ liệu sản xuất đã ghi nhận không bị xóa; công đoạn đã chạy bị khóa không cho bỏ chọn.`),
    !isNew && remoteChange && rkh(AmgNotice, { tone: remoteChange.deleted ? "err" : "warn" }, remoteChange.deleted ? "⚠ Đơn này vừa bị xóa từ thiết bị khác. Nội dung bạn nhập được giữ nguyên nhưng không thể lưu vào đơn đã xóa." : `⚠ Đơn này vừa được cập nhật từ thiết bị khác${remoteChange.by ? " (" + remoteChange.by + ")" : ""}. Nội dung bạn đang nhập được GIỮ NGUYÊN, không bị ghi đè. Khi lưu, hệ thống ghép từng trường và báo nếu trùng với thay đổi của người kia.`),
    !isNew && order.status === "completed" && rkh(AmgNotice, { tone: "err" }, "Đơn đã hoàn thành. Mở lại đơn ở tab Đơn hàng hoàn thành trước khi đổi quy trình."),
    sectionTitle("1. Thông tin đơn hàng"),
    rkh("div", { style: { display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))", gap: "0 14px" } },
      rkh("div", { style: { marginBottom: 12 } }, rkh("div", { style: { fontSize: FZ(12), fontWeight: 700, color: COLORS.textDim, marginBottom: 5 } }, "Khách hàng *"),
        rkh(CustomerInput, { value: f.customer, onChange: v => set("customer", v), options: custOptions, error: errs.customer, placeholder: "ví dụ: HÒA AN" }), fieldErr("customer")),
      fld("Nguyên liệu (mã liệu)", "materialCode", { placeholder: "A / B / C ..." }),
      fld("Quy cách *", "spec", { placeholder: "ví dụ: 0.254BC" }),
      fld(`Số lượng (${f.unit}) *`, "quantity", { type: "number", min: 0, step: "any" }),
      rkh("div", { style: { marginBottom: 12 } }, rkh("div", { style: { fontSize: FZ(12), fontWeight: 700, color: COLORS.textDim, marginBottom: 5 } }, "Đơn vị sản lượng *"),
        rkh("select", { className: "mes-input", value: f.unit, disabled: hasOutput, onChange: e => set("unit", e.target.value) }, AMG_UNITS.map(u => rkh("option", { key: u, value: u }, u === "kg" ? "kg (khối lượng)" : "m (chiều dài)"))),
        rkh("div", { style: { fontSize: FZ(12), color: COLORS.textFaint, marginTop: 3 } }, hasOutput ? "Đơn đã có sản lượng — không đổi được đơn vị" : "Một đơn dùng một đơn vị, không cộng lẫn kg và mét")),
      fld("Tồn kho", "inventory", { type: "number", min: 0, step: "any" }),
      fld("Ngày nhận", "orderDate", { type: "date" }),
      fld("Ngày giao", "deliveryDate", { type: "date" }),
      rkh("div", { style: { marginBottom: 12 } }, rkh("div", { style: { fontSize: FZ(12), fontWeight: 700, color: COLORS.textDim, marginBottom: 5 } }, "Ưu tiên"),
        rkh("select", { className: "mes-input", value: f.priority, onChange: e => set("priority", e.target.value) }, AMG_PRIORITY_KEYS.map(k => rkh("option", { key: k, value: k }, amgPriorityMeta(k).label)))),
      rkh("div", { style: { marginBottom: 12, gridColumn: "1 / -1" } }, rkh("div", { style: { fontSize: FZ(12), fontWeight: 700, color: COLORS.textDim, marginBottom: 5 } }, "Ghi chú"), rkh("input", { className: "mes-input", style: { width: "100%" }, value: f.note, onChange: e => set("note", e.target.value) }))),
    sectionTitle("2. Công đoạn sản xuất — tích những công đoạn cần thực hiện"),
    !isNew && !confirmedBefore && order.status !== "completed" && rkh(AmgNotice, { tone: "warn" }, "Đơn này CHƯA xác nhận quy trình nên chưa được phân lệnh. Hệ thống không tự suy công đoạn: hãy tích đúng các công đoạn cần làm rồi xác nhận." + (suggestion.length && routing.length === 0 ? `\nGợi ý theo quy cách (chưa áp dụng): ${suggestion.map(amgStageLabel).join(" → ")}` : ""),
      suggestion.length > 0 && routing.length === 0 && rkh("div", { style: { marginTop: 6 } }, rkh(Button, { size: "sm", onClick: () => setRouting(suggestion) }, "Dùng gợi ý này (vẫn cần xác nhận ở bước sau)"))),
    rkh("div", { style: { display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginBottom: 8 } },
      rkh("b", null, "Nhánh sản xuất:"),
      ["tinh", "sieu_tinh"].map(b => rkh(Button, { key: b, size: "sm", "data-testid": "branch-" + b, variant: amgBranchOfRoute(routing) === b ? "primary" : undefined, onClick: () => pickBranch(b) }, AMG_BRANCH_LABEL[b]))),
    rkh("div", { style: { display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(230px,1fr))", gap: 8, marginBottom: 6 } }, STAGES.map(s => {
      const on = routing.includes(s.key), locked = lockedStages.has(s.key) && on;
      return rkh("label", { key: s.key, title: locked ? "Công đoạn đã có lệnh/sản lượng — không thể bỏ chọn" : "", style: { display: "flex", gap: 9, alignItems: "flex-start", padding: "10px 12px", borderRadius: 10, cursor: locked ? "not-allowed" : "pointer", border: `2px solid ${on ? s.color : COLORS.border}`, background: on ? `${s.color}16` : COLORS.bgPanel2 } },
        rkh("input", { type: "checkbox", checked: on, disabled: locked, onChange: () => toggle(s.key), style: { width: 18, height: 18, marginTop: 2, accentColor: s.color } }),
        rkh("div", { style: { minWidth: 0 } }, rkh("div", { style: { fontWeight: 800, color: s.color, fontSize: FZ(14) } }, s.label, locked && " 🔒"), rkh("div", { style: { fontSize: FZ(12), color: COLORS.textDim, marginTop: 2 } }, amgStageMachineText(s.key, machines))));
    })),
    fieldErr("routing"),
    routing.length > 1 && rkh("div", { style: { marginTop: 8, fontSize: FZ(13), color: COLORS.textDim } }, "Thứ tự: ", routing.map(amgStageLabel).join(" → "), " · chỉnh thứ tự ở bước xác nhận."),
    errs._all && rkh(AmgNotice, { tone: "err" }, errs._all),
    rkh("div", { style: { display: "flex", gap: 10, justifyContent: "flex-end", marginTop: 16 } }, rkh(Button, { onClick: onClose }, "Hủy"),
      rkh(Button, { variant: "primary", disabled: !isNew && order.status === "completed", onClick: next }, "Tiếp tục: xác nhận quy trình →")));
}

/* ---------- Dòng đơn hàng (v63): lưới cột khi đủ rộng, thẻ dòng gọn khi hẹp (không bao giờ cuộn ngang) ----------
   v66: còn 13 cột (bỏ "Công đoạn hiện tại" và "Máy đang SX" — đã có trong chi tiết đơn; thao tác gom vào menu ⋮). Tổng bề rộng tối thiểu ≈ 1100px + khoảng cách → bảng chỉ dùng khi vùng nội dung ≥ AMG_ORDER_WIDE_MIN; hẹp hơn tự chuyển sang thẻ (đủ mọi thông tin). */
const AMG_ORDER_COLS = "30px minmax(0,1.6fr) minmax(0,1.1fr) minmax(0,.8fr) minmax(0,1.3fr) minmax(0,1.15fr) minmax(0,1.1fr) 36px";
const AMG_ORDER_WIDE_MIN = 900;
const AMG_ORDER_HEAD = [[["STT", ""]], [["Khách hàng", "customer"], ["Quy trình", ""]], [["Quy cách", "spec"], ["Vật liệu", "mat"]], [["SL đặt", "qty"]], [["Đã sản xuất", "done"], ["Còn lại", "remain"]], [["Ngày nhận", "od"], ["Ngày giao", "dd"]], [["Ưu tiên", "prio"], ["Trạng thái", "st"]], [["", ""]]];
// Dải quy trình một hàng: chấm trạng thái + tên công đoạn, chiếm trọn bề ngang của đơn.
function OrderSteps({ order, runs }) {
  return rkh("ol", { className: "od-steps", "aria-label": "Quy trình" }, amgOrderRoute(order).map(k => {
    const st = amgStageInfo(order, runs, k), key = st.state === "complete" ? "completed" : st.state, lm = amgLiveMeta(key);
    return rkh("li", { key: k, "data-stage": k, "data-stage-state": key, className: "od-step" + (key === "unassigned" ? "" : " od-step--on"), style: { "--st": lm.color }, title: `${amgStageLabel(k)} — ${amgResumeLabel(st, amgOrderUnit(order)) || lm.title} · ${fmtNum(st.done)}${st.qty ? " / " + fmtNum(st.qty) : ""}` },
      rkh("i", { "aria-hidden": true }, key === "completed" ? "✓" : ""), amgStageLabel(k));
  }));
}
function amgOrderTimeOf(o) { // giờ nhận đơn (từ thời điểm tạo) — chỉ hiện khi có dữ liệu hợp lệ
  const t = o && o.createdAt ? new Date(o.createdAt) : null;
  if (!t || Number.isNaN(t.getTime())) return "";
  return String(t.getHours()).padStart(2, "0") + ":" + String(t.getMinutes()).padStart(2, "0");
}
function amgDueChip(life) { // "Còn 3 ngày" / "Giao hôm nay" / "Trễ 2 ngày"
  const d = life && life.days;
  if (d === null || d === undefined) return null;
  if (d < 0) return { text: "Trễ " + (-d) + " ngày", cls: " od-chip--over" };
  if (d === 0) return { text: "Giao hôm nay", cls: " od-chip--soon" };
  return { text: "Còn " + d + " ngày", cls: life.dueSoon ? " od-chip--soon" : "" };
}
function OrderRow({ r, no, wide, runs, isAdmin, manage, picked, onView, onEdit, onDel, onPick }) {
  const o = r.o, sm = amgOrderStatusMeta(r.life.key), pm = amgPriorityMeta(o.priority);
  const edge = r.life.overdue ? COLORS.red : r.life.dueSoon ? COLORS.amber : r.life.key === "producing" ? COLORS.green : "transparent";
  const dueColor = r.life.overdue ? COLORS.red : COLORS.text;
  const unit = amgOrderUnit(o), due = amgDueChip(r.life), tm = amgOrderTimeOf(o);
  const prio = rkh("span", { className: "od-prio", style: { background: pm.color + "17", color: pm.color, borderColor: pm.color + "40" } }, rkh(FlagIcon, { size: 12 }), pm.label);
  // v84: trạng thái theo LỆNH THẬT của đơn (đang chạy / tạm dừng) + máy và công đoạn đang phụ trách
  const openRuns = amgRunsOfOrder(runs, o.id).filter(amgIsOpenRun);
  const liveSt = openRuns.some(x => x.productionStatus === "running") ? "running" : openRuns.some(x => x.productionStatus === "paused") ? "paused" : null;
  const baseSt = { new: "pending", waiting: "assigned", producing: "running", completed: "completed" }[r.life.key] || "pending";
  const stState = r.life.key === "completed" ? "completed" : (liveSt || (r.life.key === "producing" ? "assigned" : baseSt));
  const stLabel = liveSt === "paused" ? "Tạm dừng" : sm.label;
  const stat = rkh("div", { className: "od-flags" }, rkh("span", { className: "od-st", "data-order-live": liveSt || "", style: { display: "inline-flex" } }, rkh(ProductionStatusBadge, { state: stState, label: stLabel, compact: true })), r.life.overdue && rkh("span", { className: "od-chip od-chip--over" }, "Quá hạn"), r.life.dueSoon && !r.life.overdue && rkh("span", { className: "od-chip od-chip--soon" }, "Sắp giao"));
  const prog = rkh("div", { className: "od-done" }, rkh("b", null, fmtNum(r.prog.completedQty), rkh("em", null, r.prog.pct === null ? "" : Math.round(r.prog.pct) + "%")), rkh(ProgressBar, { pct: r.prog.pct }));
  const pickable = manage && isAdmin;
  const acts = rkh("div", { className: "od-act", onClick: e => e.stopPropagation() },
    pickable ? rkh("button", { type: "button", className: "amg-pick" + (picked ? " amg-pick--on" : ""), onClick: onPick, "aria-pressed": picked, title: picked ? "Bỏ chọn đơn này" : "Chọn đơn này" }, rkh(CheckCircleIcon, { size: 20 })) :
      rkh(KebabMenu, { label: "Thao tác với đơn " + (o.customer || ""), items: [{ label: "Xem chi tiết", icon: Eye, onClick: onView }, { label: "Sửa đơn", icon: Pencil, onClick: onEdit, hidden: !isAdmin }, { sep: true, hidden: !isAdmin }, { label: "Xóa đơn", icon: Trash2, onClick: onDel, danger: true, hidden: !isAdmin }] }));
  const cust = rkh("div", { style: { minWidth: 0 } }, rkh(Clamp, { text: o.customer || "—", lines: 2, className: "od-cust" }), wide && o.note ? rkh("div", { className: "od-note", title: o.note }, o.note) : null);
  const curStages = [...new Set(openRuns.map(x => x.stageKey))];
  const chips = rkh("div", { className: "od-flow" }, rkh(OrderSteps, { order: o, runs }),
    openRuns.length > 0 && rkh("div", { className: "od-sub od-machines", "data-order-machines": o.id }, rkh("span", null, "Đang ở: " + curStages.map(amgStageLabel).join(", ")), rkh(RunChips, { openRuns })), !amgIsFlowOrder(o) && rkh("span", { className: "od-sub" }, "quy trình suy từ quy cách"));
  const dateOf = (v, color, sub) => rkh("div", { className: "od-date" }, rkh("b", { style: color ? { color } : undefined }, v ? amgFmtDate(v) : "—"), sub);
  const orderDate = dateOf(o.orderDate, null, tm ? rkh("span", { className: "od-time" }, rkh(ClockIcon, { size: 12 }), tm) : null);
  const delivery = dateOf(o.deliveryDate, dueColor, due ? rkh("span", { className: "od-chip" + due.cls }, due.text) : null);
  const qty = rkh("div", { className: "od-qty" }, rkh("b", null, fmtNum(o.quantity), rkh("i", null, unit)));
  const rowStyle = { borderLeftColor: edge };
  const cls = "amg-row od-row" + (picked ? " amg-row--sel" : "");
  const click = manage && isAdmin ? onPick : onView;
  if (wide) {
    const spec = String(o.spec == null ? "—" : o.spec);
    return rkh("div", { className: cls, "data-order": o.id, style: Object.assign({ "--od-cols": AMG_ORDER_COLS }, rowStyle), onClick: click },
      rkh("div", { className: "od-no" }, no), cust,
      rkh("div", { className: "od-stack" }, rkh("span", { className: "od-spec", title: spec }, spec), rkh("span", { className: "od-mat" }, o.materialCode || "—")),
      qty,
      rkh("div", { className: "od-stack" }, prog, rkh("span", { "data-col": "remain", className: "od-sub" }, "Còn lại ", rkh("b", null, r.remain === null ? "—" : fmtNum(r.remain)))),
      rkh("div", { className: "od-dates" }, rkh("span", { className: "od-sub" }, "Nhận"), orderDate, rkh("span", { className: "od-sub" }, "Giao"), delivery),
      rkh("div", { className: "od-stack" }, stat, prio), acts, chips);
  }
  return rkh("div", { className: cls + " amg-row--card od-row--card", "data-order": o.id, style: rowStyle, onClick: click },
    rkh("div", { style: { display: "flex", gap: 10, alignItems: "flex-start", justifyContent: "space-between", flexWrap: "wrap" } },
      rkh("div", { style: { display: "flex", gap: 8, alignItems: "flex-start", minWidth: 0, flex: "1 1 200px" } }, rkh("span", { className: "od-no", style: { minWidth: 22 } }, no), cust),
      rkh("div", { style: { display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" } }, prio, stat, acts)),
    chips,
    rkh("div", { className: "od-card-grid" },
      rkh(KV, { label: "Nguyên liệu" }, o.materialCode || "—"), rkh(KV, { label: "Quy cách" }, rkh("span", { className: "od-spec" }, String(o.spec == null ? "—" : o.spec))),
      rkh(KV, { label: "Số lượng" }, qty), rkh(KV, { label: "Đã sản xuất" }, prog), rkh(KV, { label: "Còn lại" }, rkh("span", { className: "mes-mono" }, r.remain === null ? "—" : fmtNum(r.remain) + " " + unit)),
      rkh(KV, { label: "Ngày nhận" }, orderDate), rkh(KV, { label: "Ngày giao" }, delivery)),
    o.note && rkh(KV, { label: "Ghi chú" }, rkh(Clamp, { text: o.note, lines: 2, style: { fontWeight: 500, color: COLORS.textDim } })));
}

/* ---------- Xóa đơn kể cả đang sản xuất (v53 — chỉ Admin) ---------- */
function amgOrderImpact(o, runs, entries, extra) {
  const rr = amgRunsOfOrder(runs || [], o.id), open = rr.filter(amgIsOpenRun), ex = extra || {};
  const linked = ["stockMoves", "inspections", "ncr", "plans"].reduce((n, c) => n + (ex[c] || []).filter(x => x && x.orderId === o.id).length, 0);
  const prog = orderProgress(normalizeOrderStages(o));
  return { runs: rr.length, open: open.length, machines: [...new Set(open.map(r => r.machineId))], entries: (entries || []).filter(e => e.orderId === o.id).length, done: prog.completedQty || 0, linked };
}
function OrderForceDeleteModal({ orders: orders0, runs, entries, extra, onConfirm, onClose }) {
  const [orders, setOrders] = useState(orders0); // sau khi xóa một phần, chỉ còn các đơn bị lỗi
  const single = orders.length === 1;
  const word = "XOA"; // v54: không còn mã đơn nên luôn gõ XOA
  const [reason, setReason] = useState(""), [typed, setTyped] = useState(""), [busy, setBusy] = useState(false), [errs, setErrs] = useState([]);
  const info = orders.map(o => ({ o, im: amgOrderImpact(o, runs, entries, extra) }));
  const tot = info.reduce((a, x) => ({ runs: a.runs + x.im.runs, open: a.open + x.im.open, entries: a.entries + x.im.entries, linked: a.linked + x.im.linked }), { runs: 0, open: 0, entries: 0, linked: 0 });
  const okForm = reason.trim().length >= 3 && typed.trim().toLowerCase() === word.toLowerCase() && !busy;
  async function go() {
    if (!okForm) return;
    setBusy(true); setErrs([]);
    try {
      const res = await onConfirm(orders.map(o => o.id), reason.trim());
      const failed = (res && res.failed) || [];
      if (failed.length) {
        const okN = (res.ok || []).length;
        setErrs((okN ? [`Đã xóa ${okN} đơn; còn ${failed.length} đơn chưa xóa được:`] : []).concat(failed.map(f => `${amgOrderLabelById(f.id)}: ${f.message}`)));
        if (okN) { const bad = new Set(failed.map(f => f.id)); setOrders(l => l.filter(o => bad.has(o.id))); setTyped(""); }
        setBusy(false); return;
      }
      onClose(true, Object.assign({}, res, { ok: (res.ok || []).concat(orders0.length > orders.length ? new Array(orders0.length - orders.length).fill(null) : []) }));
    } catch (e) { setErrs([e.message || String(e)]); setBusy(false); }
  }
  return rkh(Modal, { title: single ? `Xóa đơn ${amgOrderLabel(orders[0])} — kể cả đang sản xuất` : `Xóa ${orders.length} đơn — kể cả đang sản xuất`, onClose: () => onClose(false), width: 620 },
    rkh(AmgNotice, { tone: "err" }, "⚠ Chỉ Admin. Xóa vĩnh viễn, KHÔNG hoàn tác được. Đơn, toàn bộ lệnh máy và sản lượng đã ghi của đơn sẽ bị xóa; máy đang bị khóa bởi lệnh của đơn sẽ được giải phóng."),
    rkh("div", { style: { margin: "10px 0", maxHeight: 230, overflowY: "auto" } }, info.slice(0, 8).map(({ o, im }) => rkh("div", { key: o.id, style: { padding: "8px 10px", marginBottom: 6, borderRadius: 10, border: `1px solid ${im.runs || im.done ? COLORS.red : COLORS.border}`, background: COLORS.bgPanel2 } },
      rkh("div", { style: { fontWeight: 800 } }, `${o.customer || "—"} · ${o.spec || "—"}`),
      rkh("div", { style: { fontSize: FZ(12.5), color: COLORS.textDim, marginTop: 2 } }, `${im.runs} lệnh máy (${im.open} đang mở${im.machines.length ? " trên máy " + im.machines.join(", ") : ""}) · đã sản xuất ${fmtNum(im.done)} ${amgOrderUnit(o)} · ${im.entries} lượt sản lượng`)))),
    info.length > 8 && rkh("div", { style: { fontSize: FZ(12.5), color: COLORS.textDim, marginBottom: 8 } }, `… và ${info.length - 8} đơn khác`),
    rkh("div", { style: { fontSize: FZ(13), marginBottom: 10 } }, `Tổng cộng sẽ xóa: ${orders.length} đơn · ${tot.runs} lệnh máy (${tot.open} đang mở) · ${tot.entries} lượt sản lượng.`),
    tot.linked > 0 && rkh(AmgNotice, { tone: "warn" }, `Giữ nguyên ${tot.linked} phiếu kho / kiểm tra / NG / kế hoạch ngày đang tham chiếu tới đơn này (thuộc phân hệ khác). Các phiếu đó sẽ báo "đơn không tồn tại" ở bảng Kiểm tra dữ liệu.`),
    rkh("div", { style: { fontSize: FZ(12), fontWeight: 700, color: COLORS.textDim, margin: "10px 0 5px" } }, "Lý do xóa * (ghi vào nhật ký)"),
    rkh("input", { className: "mes-input", "data-testid": "force-del-reason", style: { width: "100%" }, value: reason, onChange: e => setReason(e.target.value), placeholder: "ví dụ: nhập nhầm đơn, khách hủy đơn..." }),
    rkh("div", { style: { fontSize: FZ(12), fontWeight: 700, color: COLORS.textDim, margin: "10px 0 5px" } }, `Gõ "${word}" để xác nhận xóa`),
    rkh("input", { className: "mes-input", "data-testid": "force-del-confirm", style: { width: "100%" }, value: typed, onChange: e => setTyped(e.target.value), autoComplete: "off" }),
    errs.length > 0 && rkh(AmgNotice, { tone: "err" }, errs.join("\n")),
    rkh("div", { style: { display: "flex", gap: 10, justifyContent: "flex-end", marginTop: 16 } }, rkh(Button, { onClick: () => onClose(false), disabled: busy }, "Hủy"),
      rkh(Button, { variant: "danger", "data-testid": "force-del-go", disabled: !okForm, onClick: go }, busy ? "Đang xóa..." : single ? "Xóa vĩnh viễn đơn này" : `Xóa vĩnh viễn ${orders.length} đơn`)));
}

/* ---------- Trang Đơn hàng ---------- */
function OrdersPage({ orders, runs, entries, machines, auditLog, isAdmin, currentUser, onAdd, onUpdate, onDelete, onBulkDelete, onForceDelete, onRestoreSeed, extra, completedCount, onNavigate, onNavigateFocus }) {
  const { askConfirm, showAlert } = useDialog();
  const focus0 = useState(() => amgTakeFocus("orders"))[0]; // từ tìm kiếm toàn hệ thống
  const [q, setQ] = useState(() => (focus0 && focus0.q ? focus0.q : ""));
  const [fStatus, setFStatus] = useState(() => (focus0 && ["new", "waiting", "producing", "soon", "overdue"].indexOf(focus0.status) > -1 ? focus0.status : "all")); // v57: Tổng quan mở sẵn đúng bộ lọc
  const [fCust, setFCust] = useState("all");
  const [fStage, setFStage] = useState(() => (focus0 && focus0.stage && STAGE_MAP[focus0.stage] ? focus0.stage : "all")); // v57: Tổng quan mở sẵn đúng công đoạn
  const [fPrio, setFPrio] = useState("all");
  const [rFrom, setRFrom] = useState(""), [rTo, setRTo] = useState(""), [dFrom, setDFrom] = useState(""), [dTo, setDTo] = useState("");
  const [modal, setModal] = useState(() => { const o = focus0 && focus0.orderId ? orders.find(x => x.id === focus0.orderId) : null; return o ? { kind: "view", order: o } : null; });
  const [selected, setSelected] = useState(() => new Set());
  const [force, setForce] = useState(null); // { orders, resolve } — hộp xóa tận gốc (Admin)
  const isRoot = amgIsRoot(currentUser);
  const askForce = list => new Promise(resolve => setForce({ orders: list, resolve }));
  const [manage, setManage] = useState(false); // chế độ quản lý: chọn nhiều để xóa — KHÔNG còn checkbox cạnh STT
  const [page, setPage] = useState(1), [pageSize, setPageSize] = useState(20);
  const [boxRef, boxW] = useBoxWidth();
  const wide = !boxW || boxW >= AMG_ORDER_WIDE_MIN; // 13 cột cần ≥ ~1280px (đã gồm khoảng cách); hẹp hơn thì tự chuyển sang thẻ dòng (đủ mọi thông tin, không cuộn ngang, không mất cột)
  const rs = runs || [];
  const rows = useMemo(() => orders.map(o => {
    const n = normalizeOrderStages(o);
    const pb = amgIsFlowOrder(o) ? amgPlanBucket(o, rs) : null, openR = amgRunsOfOrder(rs, o.id).filter(amgIsOpenRun), prog = orderProgress(n), qn = Number(o.quantity);
    return { o, n, prog, life: amgOrderLifecycle(o, rs), route: amgOrderRoute(o), curStage: pb && pb.stageKey ? amgStageLabel(pb.stageKey) : "", machines: [...new Set(openR.map(x => x.machineId))], remain: Number.isFinite(qn) ? Math.max(0, Math.round((qn - prog.completedQty) * 100) / 100) : null };
  }), [orders, rs]);
  const cnt = { all: rows.length, new: 0, waiting: 0, producing: 0, completed: 0, soon: 0, overdue: 0 }; // completed luôn 0: tab này chỉ nhận đơn đang hoạt động
  rows.forEach(r => { cnt[r.life.key]++; if (r.life.dueSoon) cnt.soon++; if (r.life.overdue) cnt.overdue++; });
  const customers = [...new Set(orders.map(o => o.customer || "Chưa rõ"))].sort();
  const t = q.trim().toLowerCase();
  const [sort, setSort] = useState({ key: "", dir: 1 });
  const listBase = rows.filter(r => {
    const o = r.o;
    if (fStatus === "soon" ? !r.life.dueSoon : fStatus === "overdue" ? !r.life.overdue : fStatus !== "all" && r.life.key !== fStatus) return false;
    if (fCust !== "all" && (o.customer || "Chưa rõ") !== fCust) return false;
    if (fStage !== "all" && r.route.indexOf(fStage) < 0) return false;
    if (fPrio !== "all" && (o.priority || "normal") !== fPrio) return false;
    if (rFrom && (o.orderDate || "") < rFrom) return false;
    if (rTo && (o.orderDate || "9999") > rTo) return false;
    if (dFrom && (o.deliveryDate || "") < dFrom) return false;
    if (dTo && (o.deliveryDate || "9999") > dTo) return false;
    if (!t) return true;
    return [o.customer, o.spec, o.materialCode, o.note, r.route.map(amgStageLabel).join(" "), amgPriorityMeta(o.priority).label, amgOrderStatusMeta(r.life.key).label, o.quantity, o.orderDate, o.deliveryDate].some(v => String(v ?? "").toLowerCase().includes(t));
  });
  const SORTERS = {
    customer: r => String(r.o.customer || ""), mat: r => String(r.o.materialCode || ""), spec: r => String(r.o.spec == null ? "" : r.o.spec),
    qty: r => Number(r.o.quantity) || 0, done: r => r.prog.completedQty || 0, remain: r => (r.remain === null ? -1 : r.remain), od: r => String(r.o.orderDate || ""), dd: r => String(r.o.deliveryDate || "9999-99-99"),
    prio: r => amgPriorityMeta(r.o.priority).rank, st: r => (r.life.overdue ? 0 : r.life.dueSoon ? 1 : 2) * 10 + ["producing", "waiting", "new"].indexOf(r.life.key)
  };
  const list = useMemo(() => { const f = SORTERS[sort.key]; if (!f) return listBase; return listBase.slice().sort((a, b) => { const x = f(a), y = f(b); const c = typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y), "vi", { numeric: true }); return (c || String(a.o.id).localeCompare(String(b.o.id), "vi", { numeric: true })) * sort.dir; }); }, [listBase, sort]); // eslint-disable-line
  useEffect(() => { const ids = new Set(list.map(r => r.o.id)); setSelected(p => { const n = new Set([...p].filter(id => ids.has(id))); return n.size === p.size ? p : n; }); }, [orders, q, fStatus, fCust, fStage, fPrio, rFrom, rTo, dFrom, dTo]); // eslint-disable-line
  useEffect(() => { setPage(1); }, [q, fStatus, fCust, fStage, fPrio, rFrom, rTo, dFrom, dTo, pageSize]);
  const pg = amgPaginate(list, page, pageSize);
  const pageIds = pg.items.map(r => r.o.id);
  const toggleSel = id => setSelected(p => { const n = new Set(p); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const exitManage = () => { setManage(false); setSelected(new Set()); };
  const cols = [
    { key: "stt", label: "STT", export: (r, i) => i }, { key: "customer", label: "KHÁCH HÀNG", export: r => r.o.customer },
    { key: "route", label: "Công đoạn", export: r => r.route.map(amgStageLabel).join(" → ") }, { key: "mat", label: "NGUYÊN LIỆU", export: r => r.o.materialCode },
    { key: "spec", label: "QUY CÁCH", export: r => r.o.spec }, { key: "qty", label: "SỐ LƯỢNG", export: r => r.o.quantity }, { key: "unit", label: "ĐƠN VỊ", export: r => amgOrderUnit(r.o) }, { key: "done", label: "ĐÃ SẢN XUẤT", export: r => r.prog.completedQty }, { key: "remain", label: "CÒN LẠI", export: r => (r.remain === null ? "" : r.remain) }, { key: "pct", label: "TIẾN ĐỘ (%)", export: r => (r.prog.pct === null ? "" : Math.round(r.prog.pct * 10) / 10) }, { key: "cur", label: "CÔNG ĐOẠN HIỆN TẠI", export: r => r.curStage }, { key: "mach", label: "MÁY ĐANG SẢN XUẤT", export: r => r.machines.join(", ") },
    { key: "note", label: "GHI CHÚ", export: r => r.o.note || "" }, { key: "od", label: "NGÀY NHẬN", export: r => amgFmtDate(r.o.orderDate) }, { key: "dd", label: "NGÀY GIAO", export: r => amgFmtDate(r.o.deliveryDate) },
    { key: "prio", label: "ƯU TIÊN", export: r => amgPriorityMeta(r.o.priority).label }, { key: "st", label: "TRẠNG THÁI", export: r => amgOrderStatusMeta(r.life.key).label + (r.life.overdue ? " (quá hạn)" : r.life.dueSoon ? " (sắp giao)" : "") }
  ];
  function exportExcel() {
    const data = list.map((r, i) => { const x = {}; cols.forEach(c => { x[c.label] = c.key === "stt" ? i + 1 : c.export(r); }); return x; });
    const ws = XLSX.utils.json_to_sheet(data), wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Đơn hàng"); XLSX.writeFile(wb, "don-hang.xlsx");
  }
  async function handleSave({ f, routing, isNew, base0 }) {
    const base = amgOrderBaseFromEditor(f, routing, currentUser);
    if (isNew) {
      const stages = {}; STAGES.forEach(s => { stages[s.key] = { done: 0, remain: 0 }; });
      const id = uid("ORD"); // v54: không còn mã đơn nhập tay — id nội bộ tự sinh
      const now = new Date().toISOString();
      await onAdd(normalizeOrderStages(Object.assign({ id, stages, finishedDone: 0, finishedShort: 0, createdAt: now, createdBy: currentUser.fullName || "" }, base)));
      setQ(""); setFStatus("all");
    } else {
      await onUpdate(Object.assign({ id: modal.order.id }, base), base0 ? { baseEditor: amgOrderBaseFromEditor(base0.f, base0.routing, currentUser) } : undefined);
    }
  }
  function blockedDelete(ids) {
    const bad = ids.filter(id => amgRunsOfOrder(rs, id).length > 0 || STAGES.some(s => amgStageDone(orders.find(o => o.id === id) || {}, s.key) > 0));
    return bad;
  }
  const NEED_ROOT = "Chỉ Admin mới được xóa đơn đã có lệnh máy hoặc sản lượng (đang sản xuất).";
  async function del(o) {
    if (o.status === "completed") { await showAlert(`Đơn ${amgOrderLabel(o)} đã hoàn thành nên không xóa theo cách thông thường. Đơn hoàn thành là dữ liệu lưu trữ; muốn chỉnh sửa hãy mở lại đơn (có lý do, có nhật ký).`, { title: "Không xóa được" }); return false; }
    const bad = blockedDelete([o.id]);
    if (bad.length) {
      if (!isRoot || !onForceDelete) { await showAlert(`Đơn ${amgOrderLabel(o)} đã có lệnh máy hoặc sản lượng. ${NEED_ROOT}`, { title: "Không xóa được" }); return false; }
      return askForce([o]); // Admin: hộp xác nhận mạnh (lý do + gõ XOA)
    }
    if (await askConfirm(`Xóa đơn ${amgOrderLabel(o)}? Hành động không thể hoàn tác.`, { danger: true, confirmLabel: "Xóa đơn" })) { try { await onDelete(o.id); return true; } catch (e) { await showAlert(e.message || String(e), { title: "Không xóa được" }); } }
    return false;
  }
  async function bulkDel() {
    const ids = [...selected];
    const bad = blockedDelete(ids);
    if (bad.length) {
      if (!isRoot || !onForceDelete) { await showAlert(`Có ${bad.length} đơn đã có lệnh máy hoặc sản lượng (${bad.slice(0, 5).map(amgOrderLabelById).join(", ")}${bad.length > 5 ? "…" : ""}). ${NEED_ROOT} Bỏ chọn các đơn này rồi thử lại.`, { title: "Không xóa được" }); return; }
      const done = await askForce(orders.filter(o => selected.has(o.id)));
      if (done) setSelected(new Set());
      return;
    }
    if (await askConfirm(`Xóa ${ids.length} đơn hàng đã chọn? Hành động không thể hoàn tác.`, { danger: true, confirmLabel: `Xóa ${ids.length} đơn` })) { try { await onBulkDelete(ids); setSelected(new Set()); } catch (e) { await showAlert(e.message || String(e), { title: "Không xóa được" }); } }
  }
  const sel = { className: "mes-input", style: { width: "auto", minWidth: 140 } };
  const dateIn = (v, s, title) => rkh("input", { className: "mes-input", type: "date", title, value: v, onChange: e => s(e.target.value), style: { width: "auto" } });
  const modalOrder = modal && modal.order ? (orders.find(o => o.id === modal.order.id) || modal.order) : null;
  return rkh("div", null,
    rkh(SectionHeading, { eyebrow: `${list.length} / ${orders.length} đơn hàng`, title: "Đơn hàng & quy trình sản xuất", icon: ClipboardList, iconColor: COLORS.copper,
      action: rkh("div", { style: { display: "flex", gap: 8 } }, rkh(Button, { disabled: list.length === 0, onClick: exportExcel }, rkh(Download, { size: 14 }), " Xuất Excel"), isAdmin && rkh(Button, { onClick: () => (manage ? exitManage() : setManage(true)) }, manage ? "Thoát chọn nhiều" : "Chọn nhiều"), isAdmin && rkh(Button, { variant: "primary", onClick: () => setModal({ kind: "add" }) }, rkh(Plus, { size: 14 }), " Thêm đơn hàng")) }),
    rkh(GuideBox, { steps: ["Bấm Thêm đơn hàng → nhập thông tin (chọn đơn vị kg hoặc m) → tích các công đoạn cần làm → xác nhận quy trình. Danh sách công đoạn đã xác nhận là nguồn duy nhất để phân lệnh máy.", "Không cần chọn máy ở đây: việc phân máy làm ở tab Kế hoạch sản xuất.", "Cột ĐÃ SẢN XUẤT là sản lượng thành phẩm theo công đoạn cuối của quy trình (không cộng dồn các công đoạn). Đơn đã hoàn thành tự chuyển sang tab Đơn hàng hoàn thành (kèm BOM, lệnh máy, sản lượng).", "Bấm vào thẻ thống kê để lọc nhanh; dùng ô tìm kiếm và các bộ lọc để thu hẹp danh sách. Muốn xóa nhiều đơn: bấm Chọn nhiều (chỉ Quản trị). Đơn đã có lệnh máy/sản lượng (đang sản xuất) chỉ Admin xóa được — hệ thống hỏi lý do, yêu cầu gõ XOA và ghi nhật ký. Đơn đã hoàn thành: Admin xóa ở tab Đơn hàng hoàn thành."] }),
    rkh("div", { className: "pm-kpis", style: { gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,138px),1fr))" } },
      [["Đơn đang hoạt động", "all", COLORS.text], ["Đơn mới", "new", COLORS.blue], ["Chờ sản xuất", "waiting", COLORS.amber], ["Đang sản xuất", "producing", COLORS.green], ["Sắp giao", "soon", COLORS.orange], ["Quá hạn", "overdue", COLORS.red]]
        .map(([l, k, c]) => amgKpiTile(l, cnt[k], c, fStatus === k, () => setFStatus(s => (s === k ? "all" : k)))).concat([amgKpiTile("Đã hoàn thành", completedCount || 0, COLORS.violet, false, onNavigate ? () => onNavigate("completed") : undefined, "Lưu trữ · bấm để mở")])),
    rkh("div", { style: { display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 10 } },
      rkh("div", { style: { position: "relative", flex: 1, minWidth: 220 } }, rkh(Search, { size: 14, style: { position: "absolute", left: 10, top: 10, color: COLORS.textFaint } }), rkh("input", { className: "mes-input", style: { paddingLeft: 30 }, placeholder: "Tìm khách hàng, quy cách, nguyên liệu, ghi chú, công đoạn...", value: q, onChange: e => setQ(e.target.value) })),
      rkh("select", Object.assign({ value: fCust, onChange: e => setFCust(e.target.value) }, sel), rkh("option", { value: "all" }, "Mọi khách hàng"), customers.map(c => rkh("option", { key: c, value: c }, c))),
      rkh("select", Object.assign({ value: fStage, onChange: e => setFStage(e.target.value) }, sel), rkh("option", { value: "all" }, "Mọi công đoạn"), STAGES.map(s => rkh("option", { key: s.key, value: s.key }, s.label))),
      rkh("select", Object.assign({ value: fPrio, onChange: e => setFPrio(e.target.value) }, sel), rkh("option", { value: "all" }, "Mọi ưu tiên"), AMG_PRIORITY_KEYS.map(k => rkh("option", { key: k, value: k }, amgPriorityMeta(k).label))),
      rkh("select", Object.assign({ value: fStatus, onChange: e => setFStatus(e.target.value) }, sel), [["all", "Mọi trạng thái"], ["new", "Đơn mới"], ["waiting", "Chờ sản xuất"], ["producing", "Đang sản xuất"], ["soon", "Sắp giao"], ["overdue", "Quá hạn"]].map(([v, l]) => rkh("option", { key: v, value: v }, l)))),
    rkh("div", { className: "pm-fmeta" },
    rkh("div", { className: "mes-no-print", style: { display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginBottom: 10, fontSize: FZ(12), color: COLORS.textDim } }, "Sắp xếp:",
      rkh("select", Object.assign({ "aria-label": "Sắp xếp danh sách đơn", value: sort.key, onChange: e => setSort({ key: e.target.value, dir: 1 }) }, sel), rkh("option", { value: "" }, "Mặc định"), [["customer", "Khách hàng"], ["od", "Ngày nhận"], ["dd", "Ngày giao"], ["qty", "Số lượng đặt"], ["done", "Đã sản xuất"], ["remain", "Còn lại"], ["prio", "Ưu tiên"], ["st", "Trạng thái / cảnh báo"]].map(([k, l]) => rkh("option", { key: k, value: k }, l))),
      sort.key && rkh(Button, { size: "sm", onClick: () => setSort(p => ({ key: p.key, dir: -p.dir })) }, sort.dir === 1 ? "Tăng dần ▲" : "Giảm dần ▼"), sort.key && rkh(Button, { size: "sm", variant: "ghost", onClick: () => setSort({ key: "", dir: 1 }) }, "Bỏ sắp xếp")),
    rkh("div", { style: { display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginBottom: 12, fontSize: FZ(12), color: COLORS.textDim } }, rkh("span", { className: "pm-range" }, "Ngày nhận:", dateIn(rFrom, setRFrom, "Nhận từ ngày"), "–", dateIn(rTo, setRTo, "Nhận đến ngày")), rkh("span", { className: "pm-range" }, "Ngày giao:", dateIn(dFrom, setDFrom, "Giao từ ngày"), "–", dateIn(dTo, setDTo, "Giao đến ngày")),
      (rFrom || rTo || dFrom || dTo || fCust !== "all" || fStage !== "all" || fPrio !== "all" || fStatus !== "all" || q) && rkh(Button, { size: "sm", variant: "ghost", onClick: () => { setQ(""); setFStatus("all"); setFCust("all"); setFStage("all"); setFPrio("all"); setRFrom(""); setRTo(""); setDFrom(""); setDTo(""); } }, "Xóa bộ lọc"))),
    isAdmin && manage && rkh("div", { className: "mes-no-print", style: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap", padding: "10px 14px", marginBottom: 12, borderRadius: 10, background: `${COLORS.red}12`, border: `1px solid ${COLORS.red}40` } },
      rkh("b", { style: { fontSize: FZ(13) } }, `Chế độ chọn nhiều · đã chọn ${selected.size} đơn`),
      rkh("div", { style: { display: "flex", gap: 8, flexWrap: "wrap" } },
        rkh(Button, { size: "sm", onClick: () => setSelected(p => new Set([...p, ...pageIds])) }, "Chọn cả trang"),
        rkh(Button, { size: "sm", onClick: () => setSelected(new Set(list.map(r => r.o.id))) }, `Chọn tất cả ${list.length} kết quả`),
        rkh(Button, { size: "sm", disabled: selected.size === 0, onClick: () => setSelected(new Set()) }, "Bỏ chọn"),
        rkh(Button, { size: "sm", variant: "danger", disabled: selected.size === 0, onClick: bulkDel }, rkh(Trash2, { size: 14 }), " Xóa đã chọn"),
        rkh(Button, { size: "sm", onClick: exitManage }, "Thoát"))),
    rkh("div", { className: "mes-card", ref: boxRef, style: { overflow: "hidden", borderTop: `4px solid ${COLORS.copper}` } },
      list.length === 0 ? rkh(EmptyState, { title: orders.length === 0 ? "Chưa có dữ liệu đơn hàng" : "Không tìm thấy đơn hàng phù hợp", hint: orders.length === 0 ? "Danh sách đơn hàng trống — có thể dữ liệu chưa được nạp đầy đủ." : undefined, action: isAdmin && orders.length === 0 && rkh(Button, { variant: "primary", onClick: onRestoreSeed }, rkh(RefreshCw, { size: 14 }), " Khôi phục đơn hàng mẫu") }) :
        rkh("div", null,
          wide && rkh("div", { className: "amg-hdr od-hdr", style: { "--od-cols": AMG_ORDER_COLS } }, AMG_ORDER_HEAD.map((col, i) => rkh("div", { key: i, "aria-label": i === 7 ? "Thao tác" : undefined }, col.map(([h, k], j) => rkh(React.Fragment, { key: h || "a" }, j > 0 && " · ", k ? rkh("button", { type: "button", "data-sort": k, "data-on": sort.key === k ? "1" : "0", onClick: () => setSort(p => (p.key === k ? { key: k, dir: -p.dir } : { key: k, dir: 1 })), title: "Sắp xếp theo " + h, style: { all: "unset", cursor: "pointer", fontWeight: "inherit" } }, h, sort.key === k ? (sort.dir === 1 ? " ▲" : " ▼") : "") : h))))),
          pg.items.map((r, k) => rkh(OrderRow, { key: r.o.id, r, no: pg.from + k + 1, wide, runs: rs, isAdmin, manage, picked: selected.has(r.o.id),
            onView: () => setModal({ kind: "view", order: r.o }), onEdit: () => setModal({ kind: "edit", order: r.o }), onDel: () => del(r.o), onPick: () => toggleSel(r.o.id) })),
          rkh(Pager, { total: list.length, page: pg.page, pageSize, onPage: setPage, onSize: setPageSize }))),
    modal && modal.kind === "view" && modalOrder && rkh(OrderDetailModal, { order: modalOrder, auditLog, extra, runs: rs, entries: entries || [], currentUser, isAdmin, onClose: () => setModal(null), onUpdate, onEdit: () => setModal({ kind: "edit", order: modalOrder }), onDelete: async o => { if (await del(o)) setModal(null); }, onNavigateFocus }),
    modal && (modal.kind === "add" || modal.kind === "edit") && rkh(OrderEditor, { mode: modal.kind, order: modal.order, orders, runs: rs, machines: machines || [], onSave: handleSave, onClose: () => setModal(null) }),
    force && rkh(OrderForceDeleteModal, { orders: force.orders, runs: rs, entries: entries || [], extra, onConfirm: onForceDelete, onClose: (ok, res) => { const f = force; setForce(null); if (ok) { setModal(null); if (res && res.ok && res.ok.length > 1) showAlert(`Đã xóa ${res.ok.length} đơn (kèm lệnh máy và sản lượng).`, { title: "Đã xóa" }); } f.resolve(!!ok); } }));
}
