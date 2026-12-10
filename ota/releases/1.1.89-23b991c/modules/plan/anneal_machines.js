/* ===================== Ủ NHIỆT — MỘT MÁY · NHIỀU ĐƠN HÀNG ĐỘC LẬP (v82) =====================
   Thay thế hoàn toàn "Mẻ ủ nhiệt" (v81). Mỗi đơn hàng trên máy là MỘT lệnh sản xuất (productionRuns) có ID, trạng thái, thời gian bắt đầu/kết thúc,
   sản lượng kế hoạch/thực tế và lịch sử riêng. Hoàn thành / tạm dừng / ghi sản lượng một đơn KHÔNG ảnh hưởng các đơn khác của máy.
   Nghiệp vụ nằm ở domain/flow.js + domain/multimachine.js + data/flowdata.js; file này chỉ hiển thị và gọi các hàm đó.
   Thành phần:
     1) AnnealRunLines          : danh sách đơn đang xử lý của một máy (dùng trong thẻ máy, Trung tâm điều hành, TV).
     2) AnnealRunCards          : danh sách nhiều đơn có đủ thao tác, hiển thị NGAY TRONG thẻ máy ở "Giám sát máy móc" (không có tab riêng).
     3) AnnLegacyBanner         : (chỉ Admin) chuyển dữ liệu "mẻ ủ" cũ sang bản ghi phân công theo máy — an toàn, chạy lại không tạo trùng. */

const AMG_ANN_UI_CSS = `
.an-wrap{display:flex;flex-direction:column;gap:12px}
.an-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px}
.an-tools{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
.an-chips{display:flex;gap:6px;flex-wrap:wrap}
.an-chip{padding:6px 12px;border-radius:999px;font-weight:700;font-size:13px;cursor:pointer;border:2px solid var(--an-bd,#3334);background:transparent;color:inherit}
.an-chip[aria-pressed="true"]{border-color:var(--an-c,#C8101A);background:var(--an-cbg,#C8101A18)}
.an-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,540px),1fr));gap:14px;align-items:start}
.an-card{border-radius:14px;overflow:hidden;border:2px solid var(--an-c,#888);background:var(--an-bg,transparent);min-width:0}
.an-head{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;padding:9px 14px;background:var(--an-c,#888);color:#fff}
.an-head-id{font-size:20px;font-weight:800;line-height:1.1}
.an-sum{display:flex;gap:14px;flex-wrap:wrap;padding:8px 14px;font-size:12.5px;border-bottom:1px solid var(--an-bd,#3334)}
.an-run{display:flex;flex-direction:column;gap:6px;padding:10px 14px;border-bottom:1px solid var(--an-bd,#3334);border-left:5px solid var(--an-rc,#888);min-width:0}
.an-run-top{display:flex;justify-content:space-between;align-items:flex-start;gap:8px;flex-wrap:wrap}
.an-run-name{font-weight:800;font-size:14.5px;min-width:0;overflow-wrap:anywhere}
.an-run-meta{font-size:12px;opacity:.75;display:flex;gap:4px 12px;flex-wrap:wrap}
.an-bar{height:9px;border-radius:6px;background:var(--an-track,#0002);overflow:hidden}
.an-bar>i{display:block;height:100%;border-radius:6px}
.an-qty{display:flex;gap:6px 16px;flex-wrap:wrap;font-variant-numeric:tabular-nums;font-size:13px}
.an-act{display:flex;gap:6px;flex-wrap:wrap}
.an-empty{padding:18px 14px;text-align:center;font-weight:800;letter-spacing:.03em;opacity:.55}
.an-foot{display:flex;gap:6px;flex-wrap:wrap;padding:10px 14px}
.an-done{padding:6px 14px 10px}
.an-done-row{display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;font-size:12.5px;padding:5px 0;border-bottom:1px dashed var(--an-bd,#3334)}
.an-line{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:2px 8px;padding:5px 8px;border-radius:8px;border-left:4px solid var(--an-rc,#888)}
@media (max-width:520px){.an-head-id{font-size:17px}.an-run{padding:9px 10px}.an-foot{padding:8px 10px}}
`;
function amgAnnEnsureCss() {
  try { if (typeof document !== "undefined" && !document.getElementById("amg-an-css")) { const s = document.createElement("style"); s.id = "amg-an-css"; s.textContent = AMG_ANN_UI_CSS; document.head.appendChild(s); } } catch (e) {}
}
function amgAnnStatusInfo(status) {
  const g = AMG_ANN_RUN_GROUPS.find(x => x.key === status) || AMG_ANN_RUN_GROUPS[2];
  return { key: g.key, label: g.label, color: COLORS[g.color] || "#888" };
}
const amgAnnCode = o => (o && String(o.orderCode || "").trim() ? "[" + String(o.orderCode).trim() + "] " : "");

/* ---------- 1) Danh sách đơn của một máy (chỉ đọc) ---------- */
function AnnealRunLines({ runs, orders, tv, dark }) {
  const list = amgSortOpenRuns(runs || []);
  const txt = tv || dark ? "#F1F6FF" : COLORS.text, dim = tv || dark ? "#8EA3C2" : COLORS.textFaint;
  return rkh("div", { className: "an-lines", "data-testid": "anneal-lines", style: { display: "flex", flexDirection: "column", gap: tv ? 6 : 4, minWidth: 0 } },
    list.map(r => {
      const oi = amgRunOrderInfo(r, orders), st = amgAnnStatusInfo(r.productionStatus), unit = r.unit || "kg";
      const planned = Number(r.plannedQuantity) || 0, produced = Number(r.producedQuantity) || 0, pct = amgRunProgressPct(r);
      return rkh("div", { key: r.id, className: "an-line", "data-run": r.id, "data-status": r.productionStatus, "data-order": r.orderId, style: { "--an-rc": st.color, background: tv || dark ? "#0B1A30" : COLORS.bgInset } },
        rkh("div", { style: { minWidth: 0, overflowWrap: "anywhere", fontWeight: 800, fontSize: tv ? 20 : 13, color: txt, lineHeight: 1.25 } }, amgAnnCode(oi.order) + (oi.customer || "—"), rkh("span", { style: { fontWeight: 600, color: dim } }, " · " + (oi.spec || "—"))),
        rkh("span", { style: { fontSize: tv ? 15 : 11, fontWeight: 800, padding: "1px 9px", borderRadius: 999, color: st.color, border: `1px solid ${st.color}`, background: `${st.color}22`, whiteSpace: "nowrap", alignSelf: "start" } }, st.label),
        rkh("div", { className: "mes-mono", style: { gridColumn: "1 / -1", fontSize: tv ? 17 : 12, color: dim, display: "flex", alignItems: "center", gap: 8 } },
          rkh("span", { style: { flexShrink: 0 } }, `${fmtNum(produced)} / ${fmtNum(planned)} ${unit}${pct === null ? "" : " · " + Math.round(pct) + "%"}`),
          rkh("div", { className: "an-bar", style: { flex: 1, minWidth: 30, "--an-track": tv || dark ? "#1B3358" : COLORS.border } }, rkh("i", { style: { width: Math.min(100, pct || 0) + "%", background: st.color } }))));
    }));
}

/* ---------- 2) Một đơn hàng trên máy ---------- */
function AnnRunItem({ run, orders, can, openModal, act, down }) {
  const oi = amgRunOrderInfo(run, orders), o = oi.order, st = amgAnnStatusInfo(run.productionStatus);
  const open = amgIsOpenRun(run), unit = run.unit || "kg";
  const planned = Number(run.plannedQuantity) || 0, produced = Number(run.producedQuantity) || 0, pct = amgRunProgressPct(run);
  const live = run.productionStatus === "running" || run.productionStatus === "paused";
  const now = amgUseNow(live), tm = run.startedAt ? amgRunTiming(run, now, o) : null;
  const over = amgRunOverPlan(run);
  return rkh("div", { className: "an-run", "data-run": run.id, "data-status": run.productionStatus, "data-order": run.orderId, style: { "--an-rc": st.color, "--an-bd": COLORS.border } },
    rkh("div", { className: "an-run-top" },
      rkh("div", { className: "an-run-name" }, amgAnnCode(o) + (oi.customer || "—"), rkh("span", { style: { fontWeight: 600, color: COLORS.textDim } }, " · " + (oi.spec || "—"))),
      rkh(Badge, { color: st.color }, st.label)),
    rkh("div", { className: "an-run-meta" },
      oi.materialCode && rkh("span", null, "Nguyên liệu " + oi.materialCode),
      o && typeof o.quantity === "number" && rkh("span", null, `SL đặt hàng ${fmtNum(o.quantity)} ${amgOrderUnit(o)}`),
      o && o.deliveryDate && rkh("span", null, "Giao " + amgFmtDate(o.deliveryDate)),
      !oi.found && rkh("span", { style: { color: COLORS.red, fontWeight: 700 } }, "Đơn gốc không còn tồn tại")),
    rkh("div", { className: "an-qty" },
      rkh("span", null, "Kế hoạch ", rkh("b", { className: "mes-mono" }, `${fmtNum(planned)} ${unit}`)),
      rkh("span", null, "Thực tế ", rkh("b", { className: "mes-mono", "data-testid": "an-actual", style: { color: over > 0 ? COLORS.orange : COLORS.text } }, `${fmtNum(produced)} ${unit}`)),
      rkh("span", null, "Còn lại ", rkh("b", { className: "mes-mono" }, `${fmtNum(amgRunRemainPlan(run))} ${unit}`)),
      over > 0 && rkh("span", { style: { color: COLORS.orange, fontWeight: 800 } }, `vượt KH +${fmtNum(over)}`)),
    rkh("div", { className: "an-bar", style: { "--an-track": COLORS.border } }, rkh("i", { style: { width: Math.min(100, pct || 0) + "%", background: st.color } })),
    rkh("div", { className: "an-run-meta" },
      rkh("span", null, run.startedAt ? "Bắt đầu " + amgFmtDateTime(run.startedAt) : "Chưa bắt đầu"),
      run.endedAt && rkh("span", null, "Hoàn thành " + amgFmtDateTime(run.endedAt)),
      rkh("span", null, (run.operator || "—") + " · " + (run.shift || "—")),
      tm && live && rkh("span", { className: "mes-mono", style: { fontWeight: 700 } }, "⏱ " + amgClock(tm.netMs)),
      run.productionStatus === "paused" && (run.pauses || []).slice(-1)[0] && rkh("span", { style: { color: COLORS.amber, fontWeight: 700 } }, "Tạm dừng: " + ((run.pauses || []).slice(-1)[0].reason || ""))),
    rkh("div", { className: "an-act mes-no-print" },
      open && can.plan && !down && run.productionStatus === "assigned" && rkh(Button, { size: "sm", variant: "primary", "data-testid": "an-start-" + run.id, onClick: () => openModal({ kind: "start", runId: run.id }) }, "Bắt đầu"),
      open && can.output && !down && run.productionStatus === "running" && rkh(Button, { size: "sm", variant: "primary", "data-testid": "an-output-" + run.id, onClick: () => openModal({ kind: "output", runId: run.id }) }, "Ghi sản lượng"),
      open && can.plan && run.productionStatus === "running" && rkh(Button, { size: "sm", "data-testid": "an-pause-" + run.id, onClick: () => openModal({ kind: "pause", runId: run.id }) }, "Tạm dừng"),
      open && can.plan && !down && run.productionStatus === "paused" && rkh(Button, { size: "sm", "data-testid": "an-resume-" + run.id, onClick: () => act(() => amgFlowResume(run.id), `Đã tiếp tục chạy đơn ${amgOrderLabelById(run.orderId)} trên máy ${run.machineId}`) }, "Tiếp tục"),
      open && can.plan && rkh(Button, { size: "sm", "data-testid": "an-adjust-" + run.id, onClick: () => openModal({ kind: "adjust-run", runId: run.id }) }, "Điều chỉnh"),
      open && can.plan && rkh(Button, { size: "sm", "data-testid": "an-finish-" + run.id, onClick: () => openModal({ kind: "finish", runId: run.id }) }, "Hoàn thành đơn"),
      open && can.plan && produced === 0 && rkh(Button, { size: "sm", variant: "danger", "data-testid": "an-drop-" + run.id, title: "Bỏ đơn chưa sản xuất khỏi máy", onClick: () => openModal({ kind: "cancel", runId: run.id }) }, "Bỏ đơn"),
      rkh(Button, { size: "sm", variant: "ghost", "data-testid": "an-history-" + run.id, onClick: () => openModal({ kind: "rundetail", runId: run.id }) }, "Lịch sử")));
}

/* ---------- 3) Danh sách đơn có thao tác của một máy (nằm trong thẻ máy ở "Giám sát máy móc") ---------- */
function AnnealRunCards({ runs, orders, can, openModal, act, down }) {
  amgAnnEnsureCss();
  const list = amgSortOpenRuns(runs || []);
  return rkh("div", { className: "an-cards", "data-testid": "anneal-cards", style: { display: "flex", flexDirection: "column", minWidth: 0, margin: "0 -4px", "--an-bd": COLORS.border } },
    list.map(r => rkh(AnnRunItem, { key: r.id, run: r, orders, can, openModal, act, down })));
}

/* ---------- 4) Chuyển dữ liệu mẻ ủ cũ (chỉ Admin) ---------- */
function AnnLegacyBanner({ currentUser, onDone }) {
  const { askConfirm, showAlert } = useDialog();
  const [scan, setScan] = useState(null);
  const [busy, setBusy] = useState(false);
  const isRoot = amgFlowCan(currentUser, "force_delete");
  useEffect(() => { let off = false; if (isRoot && typeof amgAnnLegacyScan === "function") amgAnnLegacyScan().then(r => { if (!off) setScan(r); }).catch(() => {}); return () => { off = true; }; }, [isRoot]);
  if (!isRoot || !scan || scan.pending === 0) return null;
  async function go() {
    if (busy) return;
    if (!await askConfirm(`Chuyển ${scan.pending} mẻ ủ cũ (${scan.items} dòng đơn) sang bản ghi phân công theo máy?\n\n• Dữ liệu mẻ cũ được GIỮ NGUYÊN (chỉ đánh dấu đã chuyển).\n• Mẻ đang chờ/đang chạy → các đơn tương ứng trên máy; mẻ đã hoàn thành → lịch sử đơn đã hoàn thành.\n• Chạy lại không tạo trùng.`, { title: "Chuyển dữ liệu mẻ ủ cũ", confirmLabel: "Chuyển dữ liệu" })) return;
    setBusy(true);
    try { const r = await amgAnnLegacyMigrate(); setScan({ pending: 0, items: 0 }); if (onDone) onDone(`Đã chuyển ${r.migratedBatches} mẻ → ${r.createdRuns} đơn trên máy` + (r.skippedRuns ? ` (${r.skippedRuns} đơn đã có sẵn, bỏ qua)` : "")); }
    catch (e) { await showAlert(e.message || String(e), { title: "Không chuyển được dữ liệu" }); }
    finally { setBusy(false); }
  }
  return rkh(AmgNotice, { tone: "warn" },
    rkh("div", { style: { display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", justifyContent: "space-between" } },
      rkh("span", null, `Còn ${scan.pending} mẻ ủ nhiệt cũ (v81) chưa chuyển sang cách quản lý mới "một máy – nhiều đơn hàng". Dữ liệu cũ không bị xóa.`),
      rkh(Button, { size: "sm", variant: "primary", "data-testid": "an-migrate", disabled: busy, onClick: go }, busy ? "Đang chuyển..." : "Chuyển dữ liệu cũ")));
}
