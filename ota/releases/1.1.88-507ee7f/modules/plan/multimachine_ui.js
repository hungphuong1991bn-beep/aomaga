/* ===================== GIAO DIỆN NHIỀU MÁY / NHIỀU MÃ HÀNG (v81, giữ ở v82) =====================
   1) MultiAssignModal   : một đơn/mã hàng → nhiều máy Kéo tinh / Kéo siêu tinh (chọn nhiều máy, chia đều hoặc nhập tay từng máy).
   2) StageMachinesModal : bảng các máy của MỘT công đoạn của đơn — phân công / thực tế / còn lại theo kế hoạch máy / vượt đơn; ô nhập sản lượng riêng từng máy.
   3) AdjustRunModal     : điều chỉnh sản lượng chưa thực hiện của máy (có lý do + lịch sử).
   (v82: màn hình Ủ nhiệt — một máy nhiều đơn — nằm ở modules/plan/anneal_machines.js.)
   Nghiệp vụ nằm ở domain/multimachine.js và data/flowdata.js (amgFlowAssignMulti); file này chỉ hiển thị + gọi hàm đó.
   Bố cục: bảng ở màn rộng, tự chuyển thành thẻ (mỗi ô có nhãn) khi hẹp — không dùng position:absolute/transform:scale. */

const AMG_MM_CSS = `
.mm-wrap{display:flex;flex-direction:column;gap:12px}
.mm-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px}
.mm-kpi{padding:10px 12px;border-radius:10px;border:1px solid var(--mm-bd,#3334);border-left:5px solid var(--mm-c,#888);background:var(--mm-bg,transparent);min-width:0}
.mm-kpi-l{font-size:12px;font-weight:700;opacity:.75;text-transform:uppercase;letter-spacing:.03em}
.mm-kpi-v{font-size:24px;font-weight:800;line-height:1.15;word-break:break-word}
.mm-kpi-s{font-size:12px;opacity:.7}
.mm-hdr,.mm-row{display:grid;grid-template-columns:var(--mm-cols);gap:8px;align-items:center;padding:8px 10px}
.mm-hdr{font-size:12px;font-weight:800;text-transform:uppercase;opacity:.7;border-bottom:2px solid var(--mm-bd,#3334)}
.mm-row{border-bottom:1px solid var(--mm-bd,#3334);border-left:4px solid var(--mm-c,transparent)}
.mm-c{min-width:0;overflow-wrap:anywhere}
.mm-num{text-align:right;font-variant-numeric:tabular-nums}
.mm-in{width:100%;min-width:0;box-sizing:border-box}
.mm-act{display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end}
.mm-over{color:#E8870E;font-weight:800}
.mm-grid-m{display:grid;grid-template-columns:repeat(auto-fill,minmax(78px,1fr));gap:6px}
.mm-cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,340px),1fr));gap:12px}
@media (max-width:820px){
  .mm-hdr{display:none}
  .mm-row{grid-template-columns:1fr 1fr;border:1px solid var(--mm-bd,#3334);border-left:5px solid var(--mm-c,#888);border-radius:10px;margin-bottom:8px}
  .mm-row .mm-c[data-l]::before{content:attr(data-l);display:block;font-size:11px;font-weight:700;opacity:.65;text-transform:uppercase}
  .mm-row .mm-c.mm-full{grid-column:1 / -1}
  .mm-num{text-align:left}
  .mm-act{justify-content:flex-start}
}
@media (max-width:480px){ .mm-row{grid-template-columns:1fr} }
`;
function amgMmEnsureCss() {
  try { if (typeof document !== "undefined" && !document.getElementById("amg-mm-css")) { const s = document.createElement("style"); s.id = "amg-mm-css"; s.textContent = AMG_MM_CSS; document.head.appendChild(s); } } catch (e) {}
}
function MmKpi({ label, value, sub, color, warn }) {
  const c = warn ? COLORS.orange : color || COLORS.blue;
  return rkh("div", { className: "mm-kpi", "data-kpi": label, style: { "--mm-c": c, "--mm-bd": COLORS.border, "--mm-bg": warn ? `${c}14` : COLORS.bgPanel } },
    rkh("div", { className: "mm-kpi-l", style: { color: COLORS.textDim } }, label),
    rkh("div", { className: "mm-kpi-v mes-mono", style: { color: warn ? c : COLORS.text } }, value),
    sub && rkh("div", { className: "mm-kpi-s", style: { color: COLORS.textFaint } }, sub));
}
const amgMmNum = v => (v === "" || v === null || v === undefined ? NaN : typeof v === "number" ? v : amgParseQty(v));
const amgMmDtLocal = iso => { if (!iso) return ""; const d = new Date(iso); if (Number.isNaN(d.getTime())) return ""; const p = n => String(n).padStart(2, "0"); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`; };
const amgMmDtIso = v => { if (!v) return null; const d = new Date(v); return Number.isNaN(d.getTime()) ? null : d.toISOString(); };

/* ---------- Dải tổng hợp 4 loại sản lượng của một công đoạn ---------- */
function MmSummaryStrip({ sum, unit }) {
  const u = unit || "kg";
  return rkh("div", { className: "mm-kpis", "data-testid": "mm-summary" },
    MmKpi({ label: "Sản lượng đặt hàng", value: sum.ordered === null ? "—" : `${fmtNum(sum.ordered)} ${u}`, color: COLORS.blue }),
    MmKpi({ label: "Sản lượng phân công", value: `${fmtNum(sum.assigned)} ${u}`, sub: sum.machineCount ? `${sum.machineCount} máy` : "", color: COLORS.violet }),
    MmKpi({ label: "Sản lượng thực tế", value: `${fmtNum(sum.actual)} ${u}`, sub: "tổng các máy (không cộng trùng)", color: COLORS.green }),
    MmKpi({ label: "Còn lại theo kế hoạch máy", value: `${fmtNum(sum.remainPlan)} ${u}`, color: COLORS.textDim }),
    sum.over > 0 ? MmKpi({ label: "Vượt đơn hàng", value: `+${fmtNum(sum.over)} ${u}`, sub: "cảnh báo — vẫn lưu đầy đủ", warn: true }) : null);
}

/* ===================== 1) PHÂN MỘT MÃ HÀNG CHO NHIỀU MÁY ===================== */
function MultiAssignModal({ order, stageKey, orders, machines, runs, staff, onClose, onDone }) {
  amgMmEnsureCss();
  const keys = useRef({});
  const keyOf = id => (keys.current[id] = keys.current[id] || amgNewKey("RUN"));
  const unit = amgOrderUnit(order), info = amgStageInfo(order, runs, stageKey);
  const sum = amgStageOutputSummary(order, runs, stageKey, null);
  const stageMachines = useMemo(() => amgMachinesForStage(machines, stageKey), [machines, stageKey]);
  const types = amgStageMachineTypes(stageKey);
  const defTotal = info.remain === null ? 0 : Math.max(0, amgMmR2(info.remain - info.plannedOpen));
  const [sel, setSel] = useState([]);               // [{ machineId, qty, operator }]
  const [total, setTotal] = useState(defTotal ? String(defTotal) : "");
  const [shift, setShift] = useState(amgCurrentShift().label);
  const [operator, setOperator] = useState("");
  const [note, setNote] = useState("");
  const [startNow, setStartNow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const has = id => sel.some(s => s.machineId === id);
  const toggle = id => setSel(cur => (cur.some(s => s.machineId === id) ? cur.filter(s => s.machineId !== id) : cur.concat([{ machineId: id, qty: "", operator: "" }])));
  const setRow = (id, patch) => setSel(cur => cur.map(s => (s.machineId === id ? Object.assign({}, s, patch) : s)));
  const splitEven = () => { const t = amgMmNum(total); if (!Number.isFinite(t) || t <= 0 || !sel.length) return; const parts = amgSplitEven(t, sel.length); setSel(cur => cur.map((s, i) => Object.assign({}, s, { qty: String(parts[i]) }))); };
  const selectAllFree = () => setSel(stageMachines.filter(m => amgMachineAssignable(m, stageKey, runs).ok).map(m => ({ machineId: m.id, qty: "", operator: "" })));
  const sumQty = amgMmR2(sel.reduce((s, r) => s + (Number.isFinite(amgMmNum(r.qty)) ? amgMmNum(r.qty) : 0), 0));
  const problems = [];
  const stCk = amgStageAssignable(order, stageKey); if (!stCk.ok) problems.push(stCk.reason);
  if (!sel.length) problems.push("Chọn ít nhất một máy");
  sel.forEach(r => {
    const q = amgMmNum(r.qty);
    if (!Number.isFinite(q) || q <= 0) problems.push(`Máy ${r.machineId}: nhập sản lượng phân công lớn hơn 0`);
    if (!(r.operator || operator).trim()) problems.push(`Máy ${r.machineId}: nhập người vận hành`);
  });
  const warns = [];
  if (sel.length && info.remain !== null && sumQty > 0) {
    const need = Math.max(0, info.remain - info.plannedOpen);
    if (sumQty > need + 1e-9) warns.push(`Tổng phân công thêm ${fmtNum(sumQty)} ${unit} lớn hơn phần còn lại chưa phân (${fmtNum(need)} ${unit}). Vẫn được phép — sản lượng thực tế có thể vượt đơn hàng.`);
    else if (sumQty < need - 1e-9) warns.push(`Mới phân ${fmtNum(sumQty)} / ${fmtNum(need)} ${unit} phần còn lại — còn ${fmtNum(amgMmR2(need - sumQty))} ${unit} chưa giao máy nào.`);
  }
  async function submit() {
    if (busy || problems.length) return;
    setBusy(true); setError("");
    try {
      const res = await amgFlowAssignMulti({ orderId: order.id, stageKey, shift, team: amgTeamOfStage(stageKey), note, startNow, operator, splitGroup: amgNewKey("SG"),
        items: sel.map(r => ({ runId: keyOf(r.machineId), machineId: r.machineId, plannedQuantity: r.qty, operator: r.operator || operator, knownMachineRunIds: amgOpenRunsOfMachine(runs, r.machineId).map(x => x.id) })) });
      onDone(res.duplicate ? "Các lệnh này đã được ghi nhận trước đó" : `Đã phân ${amgOrderLabel(order)} cho ${res.runs.length} máy (${res.runs.map(r => r.machineId).join(", ")})${startNow ? " và bắt đầu chạy" : ""}`);
      onClose();
    } catch (e) { setError(e.message || String(e)); setBusy(false); }
  }
  const stageColor = amgStageColor(stageKey);
  return rkh(Modal, { title: `Phân nhiều máy · ${amgStageLabel(stageKey)} · ${amgOrderLabel(order)}`, onClose, width: 900 },
    rkh("div", { className: "mm-wrap" },
      amgSummaryRows(order, [["Quy trình", amgOrderRoute(order).map(amgStageLabel).join(" → ")], ["Ngày giao", order.deliveryDate ? amgFmtDate(order.deliveryDate) : "—"]]),
      rkh(MmSummaryStrip, { sum, unit }),
      rkh(AmgNotice, { tone: "info" }, "Một mã hàng có thể chạy song song trên nhiều máy. Mỗi máy là một lệnh riêng (ID riêng), không tạo đơn mới. Sản lượng thực tế từng máy được phép vượt kế hoạch và vượt đơn hàng — hệ thống chỉ cảnh báo."),
      rkh(AmgFieldBox, { label: `Chọn máy — nhóm ${amgStageLabel(stageKey)} (${stageMachines.length} máy) · đã chọn ${sel.length}`, hint: "Bấm để chọn/bỏ chọn. Máy hỏng, bảo trì hoặc đang giữ lệnh khác bị khóa." },
        rkh("div", { style: { display: "flex", gap: 8, marginBottom: 8, flexWrap: "wrap" } }, rkh(Button, { size: "sm", onClick: selectAllFree }, "Chọn mọi máy đang trống"), rkh(Button, { size: "sm", variant: "ghost", onClick: () => setSel([]) }, "Bỏ chọn hết")),
        rkh("div", { style: { maxHeight: 240, overflowY: "auto", padding: 10, border: `1px solid ${COLORS.border}`, borderRadius: 10, background: COLORS.bgInset } },
          types.map(t => { const list = stageMachines.filter(m => m.typeKey === t.key); if (!list.length) return null;
            return rkh("div", { key: t.key, style: { marginBottom: 10 } }, rkh("div", { style: { fontSize: FZ(12), fontWeight: 800, color: t.color, marginBottom: 6 } }, `${t.label} (${t.prefix}) · ${list.length} máy`),
              rkh("div", { className: "mm-grid-m" }, list.map(m => { const ck = amgMachineAssignable(m, stageKey, runs), on = has(m.id); const c = !ck.ok ? (m.status === "broken" ? COLORS.red : m.status === "maintenance" ? COLORS.violet : COLORS.amber) : t.color;
                return rkh("button", { key: m.id, type: "button", "data-machine": m.id, disabled: !ck.ok, title: ck.ok ? `${m.id} — sẵn sàng` : ck.reason, "aria-pressed": on, onClick: () => toggle(m.id), style: { padding: "7px 4px", borderRadius: 8, fontSize: FZ(12), fontWeight: 700, fontFamily: FONT_MONO, cursor: ck.ok ? "pointer" : "not-allowed", border: `2px solid ${on ? c : `${c}55`}`, background: on ? c : `${c}12`, color: on ? "#fff" : ck.ok ? COLORS.text : COLORS.textFaint, opacity: ck.ok ? 1 : 0.6, textDecoration: ck.ok ? "none" : "line-through" } }, (on ? "✓ " : "") + m.id); })));
          }))),
      sel.length > 0 && rkh("div", { className: "mes-card", style: { padding: 0, overflow: "hidden" } },
        rkh("div", { style: { display: "flex", gap: 10, alignItems: "end", flexWrap: "wrap", padding: 10, borderBottom: `1px solid ${COLORS.border}` } },
          rkh("div", { style: { flex: "1 1 180px" } }, rkh("div", { style: { fontSize: FZ(12), fontWeight: 700, color: COLORS.textDim, marginBottom: 4 } }, `Tổng cần phân (${unit})`), rkh("input", { className: "mes-input mm-in", "data-testid": "mm-total", inputMode: "decimal", value: total, onChange: e => setTotal(e.target.value), placeholder: "VD 10000" })),
          rkh(Button, { variant: "primary", "data-testid": "mm-split", onClick: splitEven, disabled: !sel.length }, `Chia đều cho ${sel.length} máy`),
          defTotal > 0 && rkh(Button, { size: "sm", variant: "ghost", onClick: () => setTotal(String(defTotal)) }, `Dùng phần còn lại (${fmtNum(defTotal)})`)),
        rkh("div", { style: { "--mm-cols": "minmax(70px,.6fr) minmax(110px,1fr) minmax(140px,1.4fr) 50px", "--mm-bd": COLORS.border } },
          rkh("div", { className: "mm-hdr" }, rkh("div", null, "Máy"), rkh("div", { className: "mm-num" }, `Phân công (${unit})`), rkh("div", null, "Người vận hành"), rkh("div", null, "")),
          sel.map(r => rkh("div", { key: r.machineId, className: "mm-row", "data-row": r.machineId, style: { "--mm-c": stageColor } },
            rkh("div", { className: "mm-c mes-mono", "data-l": "Máy", style: { fontWeight: 800 } }, r.machineId),
            rkh("div", { className: "mm-c", "data-l": `Phân công (${unit})` }, rkh("input", { className: "mes-input mm-in mm-num", "data-qty": r.machineId, inputMode: "decimal", value: r.qty, onChange: e => setRow(r.machineId, { qty: e.target.value }), placeholder: "0" })),
            rkh("div", { className: "mm-c", "data-l": "Người vận hành" }, rkh("input", { className: "mes-input mm-in", list: "amg-operators-mm", value: r.operator, onChange: e => setRow(r.machineId, { operator: e.target.value }), placeholder: operator || "Dùng người vận hành chung" })),
            rkh("div", { className: "mm-c" }, rkh(Button, { size: "sm", variant: "ghost", title: "Bỏ máy này", onClick: () => toggle(r.machineId) }, "✕")))),
          rkh("div", { className: "mm-row", style: { fontWeight: 800 } }, rkh("div", { className: "mm-c" }, "Tổng"), rkh("div", { className: "mm-c mm-num mes-mono", "data-testid": "mm-sum" }, `${fmtNum(sumQty)} ${unit}`), rkh("div", { className: "mm-c" }, ""), rkh("div", { className: "mm-c" }, ""))),
        rkh("datalist", { id: "amg-operators-mm" }, amgOperatorOptions(staff, stageKey).map(n => rkh("option", { key: n, value: n })))),
      rkh("div", { style: { display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(200px,1fr))", gap: "0 12px" } },
        rkh(AmgFieldBox, { label: "Ca" }, rkh("select", { className: "mes-input", value: shift, onChange: e => setShift(e.target.value) }, rkh("option", null, "Ca Ngày"), rkh("option", null, "Ca Đêm"))),
        rkh(AmgFieldBox, { label: "Người vận hành chung (cho máy chưa nhập riêng)" }, rkh("input", { className: "mes-input", list: "amg-operators-mm", value: operator, onChange: e => setOperator(e.target.value), style: amgInputStyle })),
        rkh(AmgFieldBox, { label: "Ghi chú" }, rkh("input", { className: "mes-input", value: note, onChange: e => setNote(e.target.value), style: amgInputStyle }))),
      rkh("label", { style: { display: "flex", alignItems: "center", gap: 8, fontSize: FZ(13), cursor: "pointer" } }, rkh("input", { type: "checkbox", checked: startNow, onChange: e => setStartNow(e.target.checked), style: { width: 17, height: 17, accentColor: stageColor } }), "Bắt đầu chạy ngay tất cả các máy đã chọn"),
      warns.map((w, i) => rkh(AmgNotice, { key: "w" + i, tone: "warn" }, "⚠ " + w)),
      sel.length > 0 && problems.length > 0 && rkh(AmgNotice, { tone: "err" }, "Chưa thể xác nhận:\n• " + problems.join("\n• ")),
      error && rkh(AmgNotice, { tone: "err" }, error),
      rkh("div", { style: { display: "flex", gap: 10, justifyContent: "flex-end" } }, rkh(Button, { onClick: onClose }, "Hủy"),
        rkh(Button, { variant: "primary", "data-testid": "mm-submit", disabled: busy || problems.length > 0, onClick: submit }, busy ? "Đang lưu..." : `Xác nhận phân ${sel.length || ""} máy`))));
}

/* ===================== 3) ĐIỀU CHỈNH SẢN LƯỢNG CHƯA THỰC HIỆN CỦA MÁY ===================== */
function AdjustRunModal({ run, onClose, onDone }) {
  const [planned, setPlanned] = useState(String(run.plannedQuantity || ""));
  const [operator, setOperator] = useState(run.operator || "");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const q = amgMmNum(planned);
  const changed = Number(planned) !== Number(run.plannedQuantity) || operator.trim() !== (run.operator || "");
  async function go() {
    if (busy) return; setBusy(true); setError("");
    try { await amgFlowUpdateRun(run.id, { plannedQuantity: planned, operator, reason, expectedVersion: run.version || 0 }); onDone(`Đã điều chỉnh lệnh máy ${run.machineId}`); onClose(); } catch (e) { setError(e.message || String(e)); setBusy(false); }
  }
  const hist = (run.adjustments || []).slice().reverse();
  return rkh(Modal, { title: `Điều chỉnh · máy ${run.machineId}`, onClose, width: 560 },
    rkh(AmgNotice, { tone: "info" }, `Đã chạy thực tế ${fmtNum(run.producedQuantity || 0)} ${run.unit || "kg"} — số đã ghi nhận KHÔNG bị thay đổi. Chỉ điều chỉnh phần kế hoạch/người vận hành; mọi thay đổi được lưu lịch sử.`),
    rkh("div", { style: { display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(200px,1fr))", gap: "0 12px" } },
      rkh(AmgFieldBox, { label: `Sản lượng phân công (${run.unit || "kg"})` }, rkh("input", { className: "mes-input", "data-testid": "adj-qty", inputMode: "decimal", value: planned, onChange: e => setPlanned(e.target.value), style: amgInputStyle })),
      rkh(AmgFieldBox, { label: "Người vận hành" }, rkh("input", { className: "mes-input", value: operator, onChange: e => setOperator(e.target.value), style: amgInputStyle }))),
    rkh(AmgFieldBox, { label: "Lý do điều chỉnh", wide: true }, rkh("input", { className: "mes-input", "data-testid": "adj-reason", value: reason, onChange: e => setReason(e.target.value), placeholder: "VD: chuyển bớt sản lượng sang máy khác", style: amgInputStyle })),
    hist.length > 0 && rkh("div", { style: { fontSize: FZ(12), color: COLORS.textDim, marginBottom: 10 } }, rkh("b", null, "Lịch sử điều chỉnh:"), hist.slice(0, 6).map((h, i) => rkh("div", { key: i, className: "mes-mono" }, `${amgFmtDateTime(h.at)} · ${h.by} · ${(h.changes || []).map(c => `${c.field}: ${c.before} → ${c.after}`).join("; ")}${h.reason ? " · " + h.reason : ""}`))),
    error && rkh(AmgNotice, { tone: "err" }, error),
    rkh("div", { style: { display: "flex", gap: 10, justifyContent: "flex-end" } }, rkh(Button, { onClick: onClose }, "Hủy"), rkh(Button, { variant: "primary", disabled: busy || !changed || !Number.isFinite(q) || q <= 0, onClick: go }, busy ? "Đang lưu..." : "Lưu điều chỉnh")));
}

/* ===================== 2) BẢNG MÁY CỦA MỘT CÔNG ĐOẠN (phân công · thực tế · vượt) ===================== */
const AMG_MM_COLS = "minmax(70px,.7fr) minmax(88px,.9fr) minmax(88px,.9fr) minmax(88px,.9fr) minmax(104px,1fr) minmax(120px,1.1fr) minmax(130px,1.2fr) minmax(190px,1.6fr)";
function MmRunRow({ run, order, can, act, openModal, machines }) {
  const { askConfirm } = useDialog();
  const keyRef = useRef(amgNewKey("OUT"));
  const [qty, setQty] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const sm = amgRunStatusMeta(run.productionStatus), open = amgIsOpenRun(run);
  const unit = run.unit || amgOrderUnit(order);
  const planned = Number(run.plannedQuantity) || 0, produced = Number(run.producedQuantity) || 0;
  const machine = (machines || []).find(m => m.id === run.machineId);
  const q = amgMmNum(qty);
  const v = qty === "" ? { errors: [], warnings: [] } : amgValidateOutput({ order, run, machine, qty: q, orderId: run.orderId, machineId: run.machineId, stageKey: run.stageKey });
  const overPlan = amgRunOverPlan(run);
  const t = amgRunTiming(run, Date.now(), order);
  async function save(confirmed) {
    if (busy || v.errors.length || qty === "") return;
    setBusy(true); setErr("");
    try {
      const res = await amgFlowRecordOutput({ clientKey: keyRef.current, runId: run.id, orderId: run.orderId, machineId: run.machineId, stageKey: run.stageKey, qty: q, note, confirmWarnings: !!confirmed });
      act(async () => res, res.duplicate ? "Lượt ghi này đã được lưu trước đó — không ghi trùng" : `Máy ${run.machineId}: đã ghi ${fmtNum(q)} ${unit}${res.warnings && res.warnings.length ? " (vượt đơn hàng — đã lưu đầy đủ)" : ""}`);
      keyRef.current = amgNewKey("OUT"); setQty(""); setNote(""); setBusy(false);
    } catch (e) {
      if (e.code === "needs-confirm") { setBusy(false); if (await askConfirm(e.message + "\n\nSố thực tế vẫn được lưu đầy đủ, không bị cắt. Ghi nhận số lượng này?", { title: "Sản lượng vượt đơn hàng", confirmLabel: "Ghi nhận" })) save(true); return; }
      setErr(e.message || String(e)); setBusy(false);
    }
  }
  return rkh("div", { className: "mm-row", "data-run": run.id, "data-machine": run.machineId, style: { "--mm-c": sm.color } },
    rkh("div", { className: "mm-c", "data-l": "Máy" }, rkh("div", { className: "mes-mono", style: { fontWeight: 800, fontSize: FZ(15) } }, run.machineId), rkh("div", { className: "mes-mono", style: { fontSize: FZ(11), color: COLORS.textFaint } }, run.id.slice(-8))),
    rkh("div", { className: "mm-c mm-num mes-mono", "data-l": "Phân công" }, `${fmtNum(planned)} ${unit}`),
    rkh("div", { className: "mm-c mm-num mes-mono", "data-l": "Thực tế", "data-testid": "mm-actual", style: { fontWeight: 800, fontSize: FZ(16), color: overPlan > 0 ? COLORS.orange : COLORS.text } }, `${fmtNum(produced)} ${unit}`, overPlan > 0 && rkh("div", { className: "mm-over", style: { fontSize: FZ(11) } }, `vượt KH +${fmtNum(overPlan)}`)),
    rkh("div", { className: "mm-c mm-num mes-mono", "data-l": "Còn lại (KH máy)" }, `${fmtNum(amgRunRemainPlan(run))} ${unit}`),
    rkh("div", { className: "mm-c", "data-l": "Trạng thái" }, rkh(Badge, { color: sm.color }, sm.label), rkh("div", { style: { fontSize: FZ(11), color: COLORS.textFaint, marginTop: 3 } }, run.startedAt ? `Bắt đầu ${amgFmtDateTime(run.startedAt)}` : "Chưa bắt đầu", run.endedAt ? ` · KT ${amgFmtDateTime(run.endedAt)}` : "")),
    rkh("div", { className: "mm-c", "data-l": "Người vận hành" }, run.operator || "—", rkh("div", { style: { fontSize: FZ(11), color: COLORS.textFaint } }, `${run.shift || "—"}${t.ratePerHour ? " · " + fmtNum(t.ratePerHour) + " " + unit + "/giờ" : ""}`)),
    rkh("div", { className: "mm-c mm-full", "data-l": "Ghi sản lượng thực tế" }, open && run.productionStatus === "running" && can.output ? rkh("div", null,
      rkh("div", { style: { display: "flex", gap: 6 } }, rkh("input", { className: "mes-input mm-in mm-num", "data-testid": "mm-out-" + run.machineId, inputMode: "decimal", placeholder: `+ ${unit} lượt này`, value: qty, onChange: e => setQty(e.target.value), onKeyDown: e => { if (e.key === "Enter") save(false); } }),
        rkh(Button, { size: "sm", variant: "primary", "data-testid": "mm-save-" + run.machineId, disabled: busy || qty === "" || v.errors.length > 0, onClick: () => save(false) }, busy ? "..." : "Ghi")),
      rkh("input", { className: "mes-input mm-in", style: { marginTop: 4, fontSize: FZ(12) }, placeholder: "Ghi chú (lý do nếu vượt)", value: note, onChange: e => setNote(e.target.value) }),
      v.errors.length > 0 && rkh("div", { style: { color: COLORS.red, fontSize: FZ(12), marginTop: 3 } }, v.errors.join("; ")),
      v.warnings.length > 0 && rkh("div", { className: "mm-over", style: { fontSize: FZ(12), marginTop: 3 } }, "⚠ " + v.warnings.join(" ")),
      err && rkh("div", { style: { color: COLORS.red, fontSize: FZ(12), marginTop: 3 } }, err)) :
      rkh("span", { style: { fontSize: FZ(12), color: COLORS.textFaint } }, open ? (run.productionStatus === "assigned" ? "Bấm Bắt đầu để ghi sản lượng" : "Đang tạm dừng") : "Lệnh đã kết thúc")),
    rkh("div", { className: "mm-c mm-full mm-act" },
      open && can.plan && run.productionStatus === "assigned" && rkh(Button, { size: "sm", variant: "primary", onClick: () => openModal({ kind: "start", runId: run.id }) }, "Bắt đầu"),
      open && can.plan && run.productionStatus === "running" && rkh(Button, { size: "sm", onClick: () => openModal({ kind: "pause", runId: run.id }) }, "Tạm dừng"),
      open && can.plan && run.productionStatus === "paused" && rkh(Button, { size: "sm", onClick: () => act(() => amgFlowResume(run.id), `Đã tiếp tục chạy máy ${run.machineId}`) }, "Tiếp tục"),
      open && can.plan && rkh(Button, { size: "sm", "data-testid": "mm-adjust-" + run.machineId, onClick: () => openModal({ kind: "adjust-run", runId: run.id }) }, "Điều chỉnh"),
      open && can.plan && rkh(Button, { size: "sm", onClick: () => openModal({ kind: "finish", runId: run.id }) }, "Kết thúc"),
      open && can.plan && produced === 0 && rkh(Button, { size: "sm", variant: "danger", "data-testid": "mm-drop-" + run.machineId, title: "Bỏ máy chưa sản xuất khỏi kế hoạch", onClick: () => openModal({ kind: "cancel", runId: run.id }) }, "Bỏ máy"),
      rkh(Button, { size: "sm", variant: "ghost", onClick: () => openModal({ kind: "rundetail", runId: run.id }) }, "Lịch sử")));
}
function StageMachinesModal({ order, stageKey, runs, machines, can, act, openModal, onClose }) {
  amgMmEnsureCss();
  const unit = amgOrderUnit(order);
  const sum = amgStageOutputSummary(order, runs, stageKey, null);
  const list = amgSortRunsDesc(sum.runs).sort((a, b) => ((amgIsOpenRun(b) ? 1 : 0) - (amgIsOpenRun(a) ? 1 : 0)) || amgNaturalCmp(a.machineId, b.machineId));
  const sc = amgStageColor(stageKey);
  return rkh(Modal, { title: `Máy chạy ${amgStageLabel(stageKey)} · ${amgOrderLabel(order)}`, onClose, width: 1180 },
    rkh("div", { className: "mm-wrap" },
      rkh(MmSummaryStrip, { sum, unit }),
      sum.over > 0 && rkh(AmgNotice, { tone: "warn" }, `⚠ Sản lượng thực tế (${fmtNum(sum.actual)} ${unit}) vượt sản lượng đặt hàng (${fmtNum(sum.ordered)} ${unit}) ${fmtNum(sum.over)} ${unit}. Hệ thống vẫn lưu đúng số thực tế; việc xác nhận hoàn thành/xuất kho vẫn theo quy trình hiện tại.`),
      sum.unlinked > 0.005 && rkh(AmgNotice, { tone: "info" }, `Có ${fmtNum(sum.unlinked)} ${unit} được ghi trực tiếp vào đơn (không qua lệnh máy) — tính trong "Thực tế" của công đoạn nhưng không thuộc máy nào ở bảng dưới.`),
      can.plan && rkh("div", { style: { display: "flex", gap: 8, flexWrap: "wrap" } }, rkh(Button, { variant: "primary", "data-testid": "mm-add-machines", onClick: () => openModal({ kind: "assign-multi", orderId: order.id, stageKey }) }, "+ Thêm máy / phân thêm sản lượng")),
      list.length === 0 ? rkh(EmptyState, { title: "Chưa có máy nào được phân cho công đoạn này" }) :
        rkh("div", { className: "mes-card", style: { padding: 0, overflow: "hidden", "--mm-cols": AMG_MM_COLS, "--mm-bd": COLORS.border } },
          rkh("div", { className: "mm-hdr" }, ["Máy", "Phân công", "Thực tế", "Còn lại (KH máy)", "Trạng thái", "Người vận hành", "Ghi sản lượng", "Thao tác"].map((h, i) => rkh("div", { key: h, className: i > 0 && i < 4 ? "mm-num" : "" }, h))),
          list.map(r => rkh(MmRunRow, { key: r.id, run: r, order, can, act, openModal, machines })),
          rkh("div", { className: "mm-row", style: { fontWeight: 800, "--mm-c": sc } }, rkh("div", { className: "mm-c" }, `Tổng ${list.filter(r => r.productionStatus !== "cancelled").length} máy`),
            rkh("div", { className: "mm-c mm-num mes-mono", "data-l": "Phân công" }, `${fmtNum(sum.assigned)} ${unit}`), rkh("div", { className: "mm-c mm-num mes-mono", "data-l": "Thực tế" }, `${fmtNum(sum.actual)} ${unit}`), rkh("div", { className: "mm-c mm-num mes-mono", "data-l": "Còn lại" }, `${fmtNum(sum.remainPlan)} ${unit}`),
            rkh("div", { className: "mm-c" }, ""), rkh("div", { className: "mm-c" }, ""), rkh("div", { className: "mm-c" }, ""), rkh("div", { className: "mm-c" }, ""))),
      rkh("div", { style: { display: "flex", justifyContent: "flex-end" } }, rkh(Button, { onClick: onClose }, "Đóng"))));
}

/* ===================== 4) Ủ NHIỆT — MỘT MÁY · MỘT MẺ · NHIỀU MÃ HÀNG ===================== */
