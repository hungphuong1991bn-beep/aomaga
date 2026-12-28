/* ===================== ĐIỀU HÀNH SẢN XUẤT — BẢNG ĐIỀU KHIỂN MES / TV MODE (v67) =====================
   Dữ liệu 100% từ Firebase thật (đơn, lệnh máy, sản lượng, máy, chất lượng) qua amgComputeOpsLive. Không số mẫu, không tạo dữ liệu.
   Đồng hồ từng máy tính từ mốc thời gian đã lưu (amgUseNow dùng chung MỘT bộ đếm 1 giây) — không ghi Firebase.
   Thao tác nhanh chỉ điều hướng tới đúng phân hệ với đúng đối tượng; quyền được kiểm tra lại ở tầng nghiệp vụ.
   Bố cục:
   - Thường (máy tính / tablet / điện thoại): tiêu đề · 5 KPI · máy theo NHÓM · đơn đang sản xuất · cảnh báo; tự co giãn, không cuộn ngang.
   - Chế độ TV: toàn màn hình, KHÔNG cuộn. Cỡ chữ tự phóng theo độ phân giải (Full HD = 1, 4K ≈ 2). Số cột × số hàng thẻ máy tính từ kích thước
     vùng hiển thị; máy được xếp thành các TRANG (không ẩn máy nào, kể cả máy chờ lệnh) và tự chuyển trang theo chu kỳ, có chỉ báo trang/nhóm.
     "Bản đồ máy" bên phải luôn cho thấy TOÀN BỘ máy cùng lúc (mỗi máy một ô màu theo trạng thái). */
const AMG_APP_VERSION = "v67";
const AMG_OPS_PAGE_MS = 10000;   // chu kỳ tự chuyển trang trên TV
const AMG_OPS_ROWS_TV = 6;       // số dòng bảng đơn mỗi trang trên TV
const AMG_OPS_STATE_FILTERS = [
  { key: "all", label: "Tất cả" }, { key: "running", label: "Đang chạy" }, { key: "wait", label: "Chờ lệnh" }, { key: "stop", label: "Dừng / bảo trì" },
  { key: "paused", label: "Tạm dừng" }, { key: "broken", label: "Sự cố / dừng" }, { key: "maintenance", label: "Bảo trì" }, { key: "assigned", label: "Đã phân lệnh" }, { key: "idle", label: "Chưa phân công" }
];
// Trạng thái thẻ máy → nhãn + nhóm màu (run xanh lá · wait vàng · info xanh dương · pause cam · stop đỏ)
const AMG_OPS_META = {
  running: { label: "ĐANG CHẠY", cls: "run", icon: "play" }, assigned: { label: "CHỜ CHẠY", cls: "info", icon: "clock" }, idle: { label: "RẢNH", cls: "idle", icon: "clock" },
  paused: { label: "TẠM DỪNG", cls: "pause", icon: "pause" }, broken: { label: "SỰ CỐ", cls: "stop", icon: "stop" }, maintenance: { label: "BẢO TRÌ", cls: "maint", icon: "wrench" }
};
const AMG_OPS_BUCKET_CLS = { running: "run", paused: "pause", assigned: "info", unassigned: "idle", waiting_next: "info", stage_done: "info" };
// Nhóm trạng thái của đơn (bucket) → trạng thái hiển thị dùng chung. stage_done = xong CÔNG ĐOẠN (chưa phải xong đơn) nên chỉ có dấu tích, không dùng trạng thái HOÀN THÀNH.
const AMG_OPS_BUCKET_LIVE = { running: "running", paused: "paused", assigned: "assigned", unassigned: "unassigned", waiting_next: "assigned", stage_done: "assigned" };
const AMG_OPS_DAYS = ["Chủ nhật", "Thứ hai", "Thứ ba", "Thứ tư", "Thứ năm", "Thứ sáu", "Thứ bảy"];
function amgOpsFmtU(map) { const k = Object.keys(map || {}).filter(u => map[u] > 0); return k.length ? k.map(u => `${fmtNum(map[u])} ${u}`).join(" · ") : "0"; }
function amgOpsMatchState(c, f) { return f === "all" || (f === "wait" ? c.cat === "wait" : f === "stop" ? c.cat === "stop" : c.state === f); }
const opsP2 = n => String(n).padStart(2, "0");
function opsHM(ms) { const d = new Date(ms); return opsP2(d.getHours()) + ":" + opsP2(d.getMinutes()); }
function opsAgo(at, now) {
  if (at === null || at === undefined || Number.isNaN(at)) return "";
  const d = now - at; if (d < 0) return opsHM(at);
  const m = Math.floor(d / 60000); if (m < 1) return "vừa xong"; if (m < 60) return m + " phút trước";
  const h = Math.floor(m / 60); return h < 24 ? h + " giờ trước" : Math.floor(h / 24) + " ngày trước";
}
function OpsIcon({ k, size = 14 }) {
  const P = { play: "M8 5v14l11-7z", pause: "M7 5h4v14H7zM13 5h4v14h-4z", clock: "M12 7v5l3 2", stop: "M8 3h8l5 5v8l-5 5H8l-5-5V8zM9 9l6 6M15 9l-6 6", wrench: "M14.7 6.3a4 4 0 0 0-5 5L3 18l3 3 6.7-6.7a4 4 0 0 0 5-5l-2.4 2.4-2.3-.7-.7-2.3z", bell: "M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10 21a2 2 0 0 0 4 0", user: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0", factory: "M3 21V9l6 4V9l6 4V5h6v16zM7 17h2M13 17h2M18 17h1", box: "M21 8l-9-5-9 5v8l9 5 9-5zM3 8l9 5 9-5M12 13v8", sync: "M21 12a9 9 0 0 0-15-6.7L3 8M3 3v5h5M3 12a9 9 0 0 0 15 6.7L21 16M21 21v-5h-5", tv: "M3 5h18v12H3zM8 21h8M12 17v4", exit: "M9 21H5V3h4M16 17l5-5-5-5M21 12H9" };
  const fill = k === "play" || k === "pause";
  return rkh("svg", { width: size, height: size, viewBox: "0 0 24 24", fill: fill ? "currentColor" : "none", stroke: fill ? "none" : "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true, style: { flex: "0 0 auto" } },
    k === "clock" ? rkh("circle", { cx: 12, cy: 12, r: 9 }) : null, rkh("path", { d: P[k] || P.clock }));
}
function useOpsBox() {
  const ref = useRef(null), [b, setB] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const el = ref.current; if (!el) return undefined;
    const read = () => setB(p => { const w = Math.round(el.clientWidth || 0), h = Math.round(el.clientHeight || 0); return p.w === w && p.h === h ? p : { w, h }; });
    read(); let ro = null; if (typeof ResizeObserver !== "undefined") { ro = new ResizeObserver(read); ro.observe(el); }
    window.addEventListener("resize", read);
    return () => { if (ro) ro.disconnect(); window.removeEventListener("resize", read); };
  }, []);
  return [ref, b];
}
function useOpsSync() {
  const [st, setSt] = useState(() => Object.assign({}, window.__rtdbStatus || {}));
  useEffect(() => { if (!window.__rtdbSubscribe) return undefined; setSt(Object.assign({}, window.__rtdbStatus || {})); return window.__rtdbSubscribe(x => setSt(Object.assign({}, x))); }, []);
  return st;
}
// Xếp các nhóm máy thành TRANG cho TV: mỗi trang vừa đủ vùng hiển thị; nhóm dài được tách sang trang kế (có nhãn "tiếp"). Không bỏ sót máy nào.
// v82: thẻ máy Ủ nhiệt có nhiều đơn cao hơn thẻ thường → "trọng số" = số hàng lưới chiếm (tối đa 4) để TV hiện ĐỦ mọi đơn
const AMG_OPS_LINE_H = 62; // px (ở tỉ lệ 1) cho một dòng đơn trên thẻ TV
function amgOpsWeight(c, minH, gap, s) {
  if (!c || !c.multi || !c.openRuns || c.openRuns.length < 2) return 1;
  return Math.max(1, Math.min(4, Math.ceil((44 * s + c.openRuns.length * AMG_OPS_LINE_H * s) / (minH + gap))));
}
// Đặt thẻ vào lưới: mỗi thẻ vào cột đang thấp nhất, chiếm weight hàng. Trả { items:[{card,col,row,span}], rows }.
function amgOpsPlace(cards, cols, wOf, maxRows) {
  const h = new Array(cols).fill(0), items = [];
  for (const c of cards) {
    let w = Math.max(1, wOf(c)); if (maxRows) w = Math.min(w, maxRows);
    let j = 0; for (let k = 1; k < cols; k++) if (h[k] < h[j]) j = k;
    if (maxRows && h[j] + w > maxRows && items.length) break;
    items.push({ card: c, col: j, row: h[j], span: w }); h[j] += w;
  }
  return { items, rows: Math.max(0, ...h) };
}
// Xếp các nhóm máy thành TRANG cho TV: mỗi trang vừa đủ vùng hiển thị; nhóm dài được tách sang trang kế (có nhãn "tiếp"). Không bỏ sót máy nào.
function amgOpsPack(groups, cols, areaH, minH, hh, gap, wOf) {
  const rowPx = minH + gap, pages = [], W = wOf || (() => 1); let cur = { segs: [], used: 0 };
  const flush = () => { if (cur.segs.length) pages.push(cur); cur = { segs: [], used: 0 }; };
  (groups || []).forEach(g => {
    let list = g.cards.slice(), first = true;
    while (list.length) {
      let rowsFit = Math.floor((areaH + gap - cur.used - hh) / rowPx);
      if (rowsFit < 1) { if (cur.segs.length) { flush(); continue; } rowsFit = 1; }
      const pl = amgOpsPlace(list, cols, W, rowsFit), take = Math.max(1, pl.items.length);
      cur.segs.push({ group: g, cards: list.slice(0, take), cont: !first, rows: pl.rows || 1 });
      cur.used += hh + (pl.rows || 1) * rowPx; list = list.slice(take); first = false;
      if (list.length) flush();
    }
  });
  flush(); return pages;
}

/* ---------- Thành phần nhỏ ---------- */
function OpsClock() {
  const now = amgUseNow(true), d = new Date(now);
  return rkh("div", { className: "ops-clock", "aria-live": "off" },
    rkh("div", { className: "ops-clock-t mes-mono" }, `${opsP2(d.getHours())}:${opsP2(d.getMinutes())}`, rkh("small", null, ":" + opsP2(d.getSeconds()))),
    rkh("div", { className: "ops-clock-d" }, `${AMG_OPS_DAYS[d.getDay()]}, ${opsP2(d.getDate())}/${opsP2(d.getMonth() + 1)}/${d.getFullYear()}`));
}
function OpsRunClock({ run, order }) {
  const live = !!run.startedAt && (run.productionStatus === "running" || run.productionStatus === "paused");
  const now = amgUseNow(live), t = amgRunTiming(run, now, order);
  const openPause = run.productionStatus === "paused" ? (run.pauses || []).filter(p => !p.cancelled && !p.resumedAt).map(p => amgMs(p.at)).filter(x => !Number.isNaN(x)).pop() : null;
  return rkh("span", { className: "ops-rc mes-mono", title: "Thời gian sản xuất thực tế (đã trừ thời gian dừng)" }, run.startedAt ? amgClock(t.netMs) : "—", openPause ? rkh("em", { className: "lv-since", title: "Đã tạm dừng lần này", style: { marginLeft: 6, color: "#FFB874" } }, "dừng " + amgClock(now - openPause)) : null);
}
function OpsKpi({ cls, label, value, sub, icon, onClick, active, kpi }) {
  return rkh(onClick ? "button" : "div", { type: onClick ? "button" : undefined, className: "ops-kpi ops-kpi--" + cls + (active ? " is-on" : ""), "data-kpi": kpi, onClick, "aria-pressed": onClick ? !!active : undefined },
    rkh("span", { className: "ops-kpi-ic" }, rkh(OpsIcon, { k: icon, size: 22 })),
    rkh("span", { className: "ops-kpi-b" }, rkh("span", { className: "ops-kpi-l" }, label), rkh("span", { className: "ops-kpi-v" }, typeof value === "number" ? rkh(LiveNumber, { value }) : value), sub ? rkh("span", { className: "ops-kpi-s" }, sub) : null));
}
function OpsHeader({ tv, onTv, onExit, sync, pager }) {
  const shift = amgCurrentShift(new Date()), sv = amgSyncView(sync, Date.now());
  return rkh("header", { className: "ops-head" },
    rkh("div", { className: "ops-brand" }, rkh("span", { className: "ops-logo" }, rkh(OpsIcon, { k: "factory", size: 22 })),
      rkh("div", null, rkh("div", { className: "ops-brand-n" }, "AOMAGA MES ", rkh("b", null, AMG_APP_VERSION)), rkh("h2", { className: "ops-title" }, "ĐIỀU HÀNH SẢN XUẤT"))),
    rkh(OpsClock, null),
    rkh("div", { className: "ops-head-r" },
      pager,
      rkh("span", { className: "ops-pill", title: `${shift.label} (${shift.range})` }, rkh(OpsIcon, { k: "clock", size: 14 }), shift.label, rkh("em", null, shift.range)),
      rkh("span", { className: "ops-pill ops-pill--" + sv.tone, title: sv.title, role: "status" }, rkh("i", { className: "ops-dot" }), rkh(OpsIcon, { k: "sync", size: 14 }), sv.label),
      rkh("span", { className: "mes-no-print" }, tv ? rkh("button", { type: "button", className: "ops-btn", onClick: onExit }, rkh(OpsIcon, { k: "exit", size: 15 }), "Thoát chế độ TV (Esc)") : rkh("button", { type: "button", className: "ops-btn ops-btn--p", onClick: onTv }, rkh(OpsIcon, { k: "tv", size: 15 }), "Chế độ TV"))));
}

/* ---------- Thẻ máy ---------- */
const OpsTile = React.memo(function OpsTile({ c, orders, runs, can, go, tv, plain, maxLines }) {
  const m = AMG_OPS_META[c.state] || AMG_OPS_META.idle, run = c.run, oi = run ? amgRunOrderInfo(run, orders) : null, o = oi && oi.order;
  const unit = run ? (run.unit || (o ? amgOrderUnit(o) : "kg")) : "";
  const planned = run ? Number(run.plannedQuantity) || 0 : 0, produced = run ? Number(run.producedQuantity) || 0 : 0;
  const pct = run && planned > 0 ? Math.round(produced / planned * 100) : null;
  const down = c.state === "broken" || c.state === "maintenance";
  const lastPause = run && run.productionStatus === "paused" ? (run.pauses || []).filter(p => !p.resumedAt && !p.cancelled).slice(-1)[0] : null;
  const stageC = run ? amgStageColor(run.stageKey) : "#8EA3C2";
  const nxt = (c.nextRuns || [])[0];
  const nxtO = nxt ? (orders || []).find(x => x.id === nxt.orderId) : null;
  const orderLabel = run ? (o ? amgOrderLabel(o) : run.orderId) : "";
  const items = !tv && !plain ? [
    { label: "Chi tiết đơn", onClick: () => go("orders", { orderId: o.id }), hidden: !o },
    { label: "Xem lệnh đang chạy", onClick: () => go("machines", { screen: "monitor", q: c.id }), hidden: !run },
    { label: "Mở kế hoạch", onClick: () => go("machines", { screen: "plan", orderId: run.orderId }), hidden: !(run && o && can.plan) },
    { label: c.multi ? "Thêm / quản lý đơn" : "Phân máy", onClick: () => go("machines", c.multi ? { screen: "monitor", machineId: c.id } : { screen: "monitor", assign: { machineId: c.id } }), hidden: !((!run || c.multi) && can.plan && !down) },
    { label: "Ghi sản lượng", onClick: () => go("machines", { screen: "monitor", output: run.id }), hidden: !(run && can.output && run.productionStatus === "running") },
    { label: "Lịch sử máy", onClick: () => go("machines", { screen: "monitor", history: c.id }) }] : null;
  const open = () => { if (!tv && !plain) go("machines", { screen: "monitor", q: c.id }); };
  return rkh("div", { className: "ops-t ops-t--" + m.cls, "data-machine": c.id, "data-state": c.state, "data-cat": c.cat, role: !tv && !plain ? "button" : undefined, tabIndex: !tv && !plain ? 0 : undefined,
    onClick: open, onKeyDown: e => { if (e.key === "Enter" && e.target === e.currentTarget) open(); } },
    rkh("div", { className: "ops-t-top" },
      rkh("span", { className: "ops-t-code mes-mono" }, c.id), rkh("span", { className: "ops-t-name", title: c.name }, c.name),
      rkh(MachineStatusIndicator, { state: c.state, label: m.label, dark: true, tv, compact: !tv }),
      items ? rkh("span", { className: "ops-t-menu", onClick: e => e.stopPropagation() }, rkh(KebabMenu, { items, label: "Thao tác máy " + c.id, size: 26 })) : null),
    c.multi && c.openRuns && c.openRuns.length > 0 ? rkh("div", { className: "ops-t-multi", "data-testid": "ops-multi-" + c.id, style: { display: "flex", flexDirection: "column", gap: 4, minHeight: 0, overflow: "hidden" } },
      rkh(AnnealRunLines, { runs: maxLines && c.openRuns.length > maxLines ? c.openRuns.slice(0, Math.max(1, maxLines - 1)) : c.openRuns, orders, tv, dark: true }),
      maxLines && c.openRuns.length > maxLines ? rkh("div", { className: "ops-t-next" }, `+${c.openRuns.length - Math.max(1, maxLines - 1)} đơn khác trên máy`) : null,
      down ? rkh("div", { className: "ops-t-note ops-t-note--stop" }, `Máy ${c.state === "broken" ? "dừng" : "bảo trì"} nhưng vẫn giữ đơn`) : null) :
    !run ? rkh("div", { className: "ops-t-empty" }, rkh("b", null, m.label), rkh("span", null, down ? (c.machine.note || "Không nhận lệnh mới") : c.state === "idle" ? (c.multi ? "Chưa có đơn" : "Chưa có lệnh sản xuất") : "")) :
      rkh(React.Fragment, null,
        // Ứng dụng KHÔNG hiển thị mã nội bộ của đơn (từ v54): đơn được nhận diện bằng khách hàng + quy cách (= amgOrderLabel)
        rkh("div", { className: "ops-t-order", title: orderLabel },
          rkh("b", { className: "ops-link", onClick: e => { if (tv || plain || !o) return; e.stopPropagation(); go("orders", { orderId: o.id }); } }, oi.customer || "—")),
        rkh("div", { className: "ops-t-prod", title: `${oi.materialCode || ""} · Quy cách ${oi.spec || ""}` }, rkh("span", null, oi.materialCode || "—"), rkh("i", null, "·"), rkh("span", null, "Quy cách ", rkh("b", null, String(oi.spec || "—")))),
        rkh("div", { className: "ops-t-stage" },
          rkh("span", { className: "ops-stage", style: { color: stageC, borderColor: stageC + "88", background: stageC + "22" } }, amgStageLabel(run.stageKey)),
          rkh("span", { className: "ops-t-op", title: "Nhân viên vận hành" }, rkh(OpsIcon, { k: "user", size: 12 }), run.operator || "Chưa gán NV")),
        rkh("div", { className: "ops-t-prog", title: `Đã sản xuất ${fmtNum(produced)} / ${fmtNum(planned)} ${unit}` },
          rkh("div", { style: { flex: 1, minWidth: 0 } }, rkh(ProductionProgressBar, { produced, planned, unit, state: c.state, dark: true, compact: true, hideQty: true }))),
        rkh("div", { className: "ops-t-foot" },
          rkh("span", { className: "ops-t-qty mes-mono" }, `${fmtNum(produced)}/${fmtNum(planned)} ${unit}`),
          rkh("span", { className: "ops-t-time" }, run.startedAt ? rkh("em", null, "từ " + opsHM(amgMs(run.startedAt))) : rkh("em", null, "chưa chạy"), rkh(OpsRunClock, { run, order: o }))),
        lastPause ? rkh("div", { className: "ops-t-note ops-t-note--pause" }, "Tạm dừng: " + (lastPause.reason || "—")) : null,
        down ? rkh("div", { className: "ops-t-note ops-t-note--stop" }, `Máy ${c.state === "broken" ? "dừng" : "bảo trì"} nhưng vẫn giữ lệnh`) : null,
        nxt ? rkh("div", { className: "ops-t-next", title: "Lệnh mở khác của máy (KHÔNG phải lệnh đang chạy)" }, "Tiếp theo: ", rkh("b", null, nxtO ? amgOrderLabel(nxtO) : nxt.orderId), (c.nextRuns || []).length > 1 ? ` (+${c.nextRuns.length - 1})` : "") : null));
});
function OpsGroupHead({ g, cont }) {
  return rkh("div", { className: "ops-gh", "data-group": g.key },
    rkh("i", { className: "ops-gh-c", style: { background: g.color } }), rkh("h3", null, g.label, cont ? rkh("small", null, " (tiếp)") : null), rkh("span", { className: "ops-gh-n" }, `${g.counts.total} máy`),
    rkh("span", { className: "ops-mini ops-mini--run", title: "Đang chạy" }, g.counts.run), rkh("span", { className: "ops-mini ops-mini--wait", title: "Chờ lệnh / chờ chạy" }, g.counts.wait), rkh("span", { className: "ops-mini ops-mini--stop", title: "Dừng / tạm dừng / bảo trì" }, g.counts.stop));
}
// Bản đồ máy: MỌI máy một ô màu — nhìn một lần biết cả nhà máy
function OpsOverview({ groups, activeKeys }) {
  return rkh("section", { className: "ops-panel ops-ov", "aria-label": "Bản đồ máy" },
    rkh("div", { className: "ops-panel-h" }, rkh("span", null, "Bản đồ máy"), rkh("span", { className: "ops-legend" }, [["run", "Chạy"], ["wait", "Chờ"], ["pause", "Tạm dừng"], ["stop", "Dừng/BT"]].map(([k, t]) => rkh("i", { key: k, className: "ops-lg ops-lg--" + k }, t)))),
    groups.length === 0 ? rkh("div", { className: "ops-empty" }, "Chưa có máy sản xuất nào trong dữ liệu.") :
      rkh("div", { className: "ops-ov-l" }, groups.map(g => rkh("div", { key: g.key, className: "ops-ov-g" + (activeKeys && activeKeys.has(g.key) ? " is-cur" : "") },
        rkh("div", { className: "ops-ov-t" }, rkh("span", null, g.label), rkh("b", null, `${g.counts.run}/${g.counts.total}`)),
        rkh("div", { className: "ops-ov-d" }, g.cards.map(c => rkh("i", { key: c.id, className: "ops-d ops-d--" + (AMG_OPS_META[c.state] || AMG_OPS_META.idle).cls, title: `${c.id} — ${(AMG_OPS_META[c.state] || AMG_OPS_META.idle).label}${c.order ? " · " + amgOrderLabel(c.order) : ""}` })))))));
}
function OpsStats({ L }) {
  const K = L.kpi, rate = Object.keys(L.rate).filter(u => L.rate[u] !== null).map(u => `${L.rate[u]}% (${u})`).join(" · ") || "—";
  const row = (l, v, tone) => rkh("div", { key: l, className: "ops-st-r" }, rkh("span", null, l), rkh("b", { className: tone ? "is-" + tone : undefined }, v));
  return rkh("section", { className: "ops-panel ops-stats", "aria-label": "Sản lượng và tiến độ" },
    rkh("div", { className: "ops-panel-h" }, rkh("span", null, "Sản lượng & tiến độ")),
    row("Sản lượng hôm nay", amgOpsFmtU(L.outputToday), "run"), row("SL kế hoạch / thực tế", `${amgOpsFmtU(L.planned)} / ${amgOpsFmtU(L.actual)}`), row("Hoàn thành kế hoạch", rate),
    row("Lệnh máy đang mở", `${K.openRuns} (${K.runsRunning} chạy · ${K.runsPaused} dừng · ${K.runsAssigned} chờ)`), row("Đơn sắp đến hạn", K.dueSoon, K.dueSoon ? "wait" : ""), row("Đơn quá hạn", K.overdue, K.overdue ? "stop" : ""));
}
const AMG_OPS_LVC = { err: "stop", warn: "wait", info: "info" };
function OpsAlerts({ alerts, tv, go, now }) {
  const max = tv ? 7 : 60, list = alerts.slice(0, max);
  return rkh("section", { className: "ops-panel ops-al", "aria-label": "Cảnh báo điều hành" },
    rkh("div", { className: "ops-panel-h" }, rkh("span", null, rkh(OpsIcon, { k: "bell", size: 15 }), ` Cảnh báo điều hành (${alerts.length})`)),
    alerts.length === 0 ? rkh("div", { className: "ops-empty" }, "Không có cảnh báo từ dữ liệu hiện có.") :
      rkh("div", { className: "ops-al-l" }, list.map(a => rkh("button", { key: a.id, type: "button", className: "ops-a ops-a--" + AMG_OPS_LVC[a.level], "data-alert": a.kind, disabled: tv,
        onClick: () => { if (tv) return; if (a.tab) go(a.tab); else if (a.machineId) go("machines", { screen: "monitor", q: a.machineId }); else if (a.orderId) go("orders", { orderId: a.orderId }); } },
        rkh("i", { className: "ops-a-dot" }), rkh("span", { className: "ops-a-b" }, rkh("span", { className: "ops-a-t" }, a.title), a.detail ? rkh("span", { className: "ops-a-d" }, a.detail) : null),
        a.at ? rkh("span", { className: "ops-a-ago" }, opsAgo(a.at, now)) : null)),
        alerts.length > max ? rkh("div", { className: "ops-more" }, `+${alerts.length - max} cảnh báo khác`) : null));
}

/* ---------- Bảng đơn đang sản xuất ---------- */
function OpsOrders({ rows, tv, narrow, can, go, completeNow, page }) {
  const shown = tv ? rows.slice(page * AMG_OPS_ROWS_TV, page * AMG_OPS_ROWS_TV + AMG_OPS_ROWS_TV) : rows;
  const heads = ["Mã đơn", "Khách hàng", "Sản phẩm", "Quy cách", "Công đoạn", "Máy thực hiện", "Số lượng", "Tiến độ", "Thời gian chạy", "Trạng thái"].concat(tv ? [] : ["Thao tác"]);
  const cell = (label, node, cls) => rkh("div", { className: "ops-oc " + (cls || ""), "data-l": label }, node);
  return rkh("section", { className: "ops-panel ops-or" + (narrow ? " ops-or--narrow" : "") + (tv ? " ops-or--tv" : ""), "aria-label": "Đơn đang sản xuất" },
    rkh("div", { className: "ops-panel-h" }, rkh("span", null, rkh(OpsIcon, { k: "box", size: 15 }), ` Đơn đang sản xuất (${rows.length})`), tv && rows.length > AMG_OPS_ROWS_TV ? rkh("span", { className: "ops-pg" }, `Trang ${page + 1}/${Math.ceil(rows.length / AMG_OPS_ROWS_TV)}`) : null),
    rows.length === 0 ? rkh("div", { className: "ops-empty" }, "Chưa có đơn nào đang sản xuất.") :
      rkh("div", { className: "ops-ot" + (tv ? " ops-ot--tv" : ""), role: "table" },
        !narrow && rkh("div", { className: "ops-oh", role: "row" }, heads.map(h => rkh("div", { key: h, role: "columnheader" }, h))),
        shown.map(r => { const o = r.order, pb = r.plan, bcls = AMG_OPS_BUCKET_CLS[pb.bucket] || "wait", bm = amgBucketMeta(pb.bucket), pr = amgPriorityMeta(o.priority);
          const stages = [...new Set(r.runsView.map(x => x.stageKey))], info = pb.info;
          const unit = amgOrderUnit(o);
          return rkh("div", { key: o.id, role: "row", "data-order": o.id, className: "ops-or-r ops-or-r--" + bcls, onClick: tv ? undefined : () => go("orders", { orderId: o.id }), style: { cursor: tv ? "default" : "pointer" } },
            cell("Mã đơn", rkh("b", { className: "mes-mono ops-link" }, amgOrderLabel(o)), "ops-oc-id"),
            cell("Khách hàng", rkh("span", { className: "ops-clamp", title: o.customer || "" }, o.customer || "—", o.priority && o.priority !== "normal" ? rkh("em", { className: "ops-prio", style: { color: pr.color } }, pr.label) : null), "ops-oc-c"),
            cell("Sản phẩm", rkh("span", { className: "ops-clamp", title: r.product }, r.product || "—")),
            cell("Quy cách", String(o.spec == null ? "—" : o.spec), "mes-mono"),
            cell("Công đoạn", stages.length ? rkh("span", { className: "ops-sc" }, stages.map(k => rkh("span", { key: k, className: "ops-stage", style: { color: amgStageColor(k), borderColor: amgStageColor(k) + "88", background: amgStageColor(k) + "22" } }, amgStageLabel(k)))) : (pb.stageKey ? amgStageLabel(pb.stageKey) : "—")),
            cell("Máy thực hiện", r.runsView.length ? rkh("span", { className: "ops-mc" }, r.runsView.map(x => rkh("span", { key: x.id, className: "ops-mchip ops-mchip--" + (x.status === "running" ? "run" : x.status === "paused" ? "pause" : "info"), "data-lv-state": amgLiveKey(x.status), title: `${amgStageLabel(x.stageKey)} · ${x.operator || "chưa gán NV"} · ${amgRunStatusMeta(x.status).label}` }, rkh(LivePulseIndicator, { state: x.status, dark: true }), " ", x.machineId))) : "—", "mes-mono"),
            cell("Số lượng", info ? rkh("span", { className: "mes-mono" }, `${fmtNum(info.done)}/${fmtNum(info.qty)} ${unit}`) : `${fmtNum(o.quantity)} ${unit}`),
            cell("Tiến độ", rkh("div", { className: "ops-t-prog" }, rkh("div", { style: { flex: 1, minWidth: 0 } }, rkh(ProductionProgressBar, { produced: r.progress === null ? 0 : r.progress, planned: r.progress === null ? 0 : 100, unit: "%", state: r.life.overdue ? "broken" : (r.openRuns.some(x => x.productionStatus === "running") ? "running" : pb.bucket === "paused" ? "paused" : "assigned"), dark: true, compact: true, hideQty: true, tv })))),
            cell("Thời gian chạy", r.runningSinceMs === null ? "—" : amgHm(r.runningSinceMs), "mes-mono"),
            cell("Trạng thái", rkh(ProductionStatusBadge, { state: AMG_OPS_BUCKET_LIVE[pb.bucket] || "unassigned", label: bm.label, check: pb.bucket === "stage_done", dark: true, tv }), r.life.overdue ? "is-over" : ""),
            !tv && cell("Thao tác", rkh("div", { className: "ops-acts", onClick: e => e.stopPropagation() },
              can.plan && pb.stageKey && pb.bucket !== "stage_done" && rkh("button", { type: "button", className: "ops-btn", onClick: () => go("machines", { screen: "plan", assign: { orderId: o.id, stageKey: pb.stageKey } }) }, "Phân máy"),
              can.manager && r.ready && rkh("button", { type: "button", className: "ops-btn ops-btn--ok", onClick: () => completeNow(o) }, "HOÀN THÀNH ĐƠN"),
              can.manager && pb.bucket !== "stage_done" && r.openRuns.length === 0 && amgOrderReadiness(o).closeShort && rkh("button", { type: "button", className: "ops-btn", onClick: () => completeNow(o) }, "Kết thúc đơn thiếu"),
              rkh("button", { type: "button", className: "ops-btn ops-btn--g", onClick: () => go("orders", { orderId: o.id }) }, "Chi tiết")), "ops-oc-a")); })));
}

/* ---------- TV: vùng thẻ máy tự chia cột/hàng/trang ---------- */
function OpsTvMachines({ groups, cards, orders, runs, s, page, onPages }) {
  const [ref, box] = useOpsBox();
  const gap = Math.round(10 * s), minW = 262 * s, minH = 130 * s, hh = 34 * s;
  const W = box.w || 1500 * s, H = box.h || 520 * s; // chưa đo được (lần vẽ đầu / môi trường không có layout) → cỡ mặc định để vẫn hiện máy
  const cols = Math.max(1, Math.floor((W + gap) / (minW + gap)));
  const wOf = useMemo(() => c => amgOpsWeight(c, minH, gap, s), [minH, gap, s]);
  const pages = useMemo(() => amgOpsPack(groups, cols, H, minH, hh, gap, wOf), [groups, cols, H, minH, hh, gap, wOf]);
  const n = pages.length, cur = Math.min(page, Math.max(0, n - 1)), pg = pages[cur];
  const keys = pg ? pg.segs.map(x => x.group.key).join(",") : "";
  useEffect(() => { onPages(n, keys); }, [n, keys]); // eslint-disable-line
  const rowsOn = pg ? pg.segs.reduce((a, sg) => a + (sg.rows || 1), 0) : 1;
  const tileH = pg ? Math.max(minH, Math.min(minH * 1.5, Math.floor((H - pg.segs.length * hh - rowsOn * gap) / rowsOn))) : minH;
  return rkh("div", { ref, className: "ops-tvm", "data-page": cur },
    cards.length === 0 ? rkh("div", { className: "ops-empty ops-empty--big" }, "Chưa có máy sản xuất nào trong dữ liệu.") :
      pg && rkh("div", { className: "ops-tvm-in", key: cur }, pg.segs.map(sg => rkh("div", { key: sg.group.key + (sg.cont ? "c" : ""), className: "ops-seg" },
        rkh(OpsGroupHead, { g: sg.group, cont: sg.cont }),
        rkh("div", { className: "ops-grid", style: { gridTemplateColumns: `repeat(${cols},minmax(0,1fr))`, gridTemplateRows: `repeat(${sg.rows || 1},${tileH}px)`, gridAutoRows: tileH + "px", gap } }, amgOpsPlace(sg.cards, cols, wOf).items.map(it => {
          const hpx = it.span * tileH + (it.span - 1) * gap, maxLines = it.card.multi ? Math.max(1, Math.floor((hpx - 44 * s) / (AMG_OPS_LINE_H * s))) : 0;
          return rkh("div", { key: it.card.id, style: { gridColumn: it.col + 1, gridRow: (it.row + 1) + " / span " + it.span, minHeight: 0, display: "grid" } },
            rkh(OpsTile, { c: it.card, orders, runs, can: {}, go: () => {}, tv: true, maxLines }));
        }))))));
}

function OpsLiveBoard({ orders, machines, runs, entries, extra, currentUser, onNav, tv, onTv, onExit }) {
  const [tick, setTick] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setTick(Date.now()), 30000); return () => clearInterval(t); }, []);
  const L = useMemo(() => amgComputeOpsLive({ orders, machines, runs, entries, extra, now: tick }), [orders, machines, runs, entries, extra, tick]);
  const sync = useOpsSync();
  const [fState, setFState] = useState("all"), [fStage, setFStage] = useState("all"), [q, setQ] = useState("");
  const [modal, setModal] = useState(null), [toast, setToast] = useState(null), busy = React.useRef({});
  const [mpage, setMpage] = useState(0), [pinfo, setPinfo] = useState({ n: 1, keys: "" }), [opage, setOpage] = useState(0), [hold, setHold] = useState(false);
  const [vp, setVp] = useState(() => ({ w: window.innerWidth || 1920, h: window.innerHeight || 1080 }));
  const [rootRef, rootBox] = useOpsBox();
  const { showAlert } = useDialog();
  const can = { plan: amgFlowCan(currentUser, "plan"), output: amgFlowCan(currentUser, "output"), manager: amgFlowCan(currentUser, "manager") };
  const nowMs = L.now, mcount = Math.max(1, pinfo.n);
  const ordPages = Math.max(1, Math.ceil(L.orderRows.length / AMG_OPS_ROWS_TV));
  useEffect(() => { if (!tv) return undefined; const r = () => setVp({ w: window.innerWidth || 1920, h: window.innerHeight || 1080 }); r(); window.addEventListener("resize", r); return () => window.removeEventListener("resize", r); }, [tv]);
  useEffect(() => { // TV: ← → đổi trang, Space tạm dừng/tiếp tục chuyển trang, Esc thoát
    if (!tv) return undefined;
    const k = e => { if (e.key === "Escape" && onExit) onExit(); else if (e.key === "ArrowRight") setMpage(p => (p + 1) % mcount); else if (e.key === "ArrowLeft") setMpage(p => (p - 1 + mcount) % mcount); else if (e.key === " ") { e.preventDefault(); setHold(h => !h); } };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  }, [tv, mcount]); // eslint-disable-line
  useEffect(() => { // tự chuyển trang máy + trang bảng đơn
    if (!tv || hold) return undefined;
    const t = setInterval(() => { setMpage(p => (mcount > 1 ? (p + 1) % mcount : 0)); setOpage(p => (ordPages > 1 ? (p + 1) % ordPages : 0)); }, AMG_OPS_PAGE_MS);
    return () => clearInterval(t);
  }, [tv, hold, mcount, ordPages]);
  const go = (tab, focus) => { if (onNav) onNav(tab, focus); };
  const K = L.kpi;
  const sq = amgSearchNorm(q);
  const match = c => amgOpsMatchState(c, fState) && (fStage === "all" || c.stageKey === fStage) &&
    (!sq || amgSearchNorm([c.id, c.name, c.order && c.order.customer, c.order && c.order.spec, c.run && c.run.operator, c.run && c.run.orderId].concat(c.multi ? c.openRuns.map(r => { const i = amgRunOrderInfo(r, orders); return [i.customer, i.spec, r.operator].join(" "); }) : []).join(" ")).indexOf(sq) > -1);
  const groups = L.groups.map(g => Object.assign({}, g, { cards: g.cards.filter(match) })).filter(g => g.cards.length);
  const shownCount = groups.reduce((a, g) => a + g.cards.length, 0);
  // cảnh báo: cũ + bổ sung + đồng bộ → xếp theo mức độ rồi thời điểm phát sinh (mới trước)
  const alerts = useMemo(() => {
    const a = [].concat(L.alerts, L.watch || []), sv = amgSyncView(sync, Date.now());
    if (sv.tone === "err" || sv.tone === "warn") a.push({ id: "sync", level: sv.tone === "err" ? "err" : "warn", kind: "sync", title: "Đồng bộ dữ liệu: " + sv.label, detail: sv.title, at: sync.lastSync || null });
    const LV = { err: 0, warn: 1, info: 2 };
    return a.map((x, i) => [x, i]).sort((p, r) => (LV[p[0].level] - LV[r[0].level]) || ((r[0].at || 0) - (p[0].at || 0)) || (p[1] - r[1])).map(x => x[0]);
  }, [L, sync]);
  async function completeNow(order) {
    if (busy.current[order.id]) return; busy.current[order.id] = true;
    try {
      const r = await amgCompleteOrderOneStep(order, runs, { source: "dieuhanh" });
      if (r.status === "blocked") { await showAlert(r.blockers.join("\n"), { title: "Chưa hoàn thành được đơn " + amgOrderLabel(order) }); return; }
      if (r.status === "need_reason") { setModal({ kind: "complete", orderId: order.id }); return; }
      setToast({ msg: r.status === "duplicate" ? `Đơn ${amgOrderLabel(order)} đã được hoàn thành trước đó` : `Đơn ${amgOrderLabel(order)} đã hoàn thành và chuyển sang Đơn hàng hoàn thành`, id: order.id });
      setTimeout(() => setToast(null), 12000);
    } catch (e) { await showAlert(e.message || String(e), { title: "Không hoàn thành được đơn" }); }
    finally { delete busy.current[order.id]; }
  }
  const pct = n => K.machines ? Math.round(n / K.machines * 100) + "% tổng số máy" : "";
  const pick = f => tv ? undefined : () => setFState(f);
  const kpis = rkh("div", { className: "ops-kpis" },
    rkh(OpsKpi, { kpi: "total", cls: "info", icon: "factory", label: "Tổng số máy", value: K.machines, sub: `${L.groups.length} nhóm máy`, onClick: pick("all"), active: fState === "all" }),
    rkh(OpsKpi, { kpi: "running", cls: "run", icon: "play", label: "Đang chạy", value: K.machinesRunning, sub: pct(K.machinesRunning), onClick: pick("running"), active: fState === "running" }),
    rkh(OpsKpi, { kpi: "wait", cls: "wait", icon: "clock", label: "Chờ lệnh", value: K.machinesWait, sub: `${K.machinesIdle} trống · ${K.machinesAssigned} chờ chạy`, onClick: pick("wait"), active: fState === "wait" }),
    rkh(OpsKpi, { kpi: "stop", cls: "stop", icon: "stop", label: "Dừng / bảo trì", value: K.machinesDown, sub: `${K.machinesStopped} sự cố · ${K.machinesMaintenance} bảo trì · ${K.machinesPaused} tạm dừng`, onClick: pick("stop"), active: fState === "stop" }),
    rkh(OpsKpi, { kpi: "orders", cls: "info", icon: "box", label: "Đơn đang sản xuất", value: K.ordersInProduction, sub: `${K.openRuns} lệnh máy đang mở` }));
  const toastEl = toast && rkh("div", { className: "ops-toast mes-fade-in", role: "status" }, toast.msg, rkh("button", { type: "button", className: "ops-btn", onClick: () => go("completed", { orderId: toast.id }) }, "Mở chi tiết đơn đã hoàn thành"));
  const modalEl = modal && modal.kind === "complete" && (() => { const o = orders.find(x => x.id === modal.orderId); return o ? rkh(CompleteOrderModal, { order: o, runs, onClose: () => setModal(null), onDone: (m, id) => { setModal(null); setToast({ msg: m, id }); setTimeout(() => setToast(null), 12000); } }) : null; })();

  /* ---------- Chế độ TV ---------- */
  if (tv) {
    const s = Math.max(0.85, Math.min(2.4, Math.round(Math.min(vp.w / 1920, vp.h / 1080) * 100) / 100));
    const cur = Math.min(mpage, mcount - 1);
    const pager = mcount > 1 && rkh("span", { className: "ops-pager mes-no-print", "aria-label": "Chuyển trang máy" },
      rkh("button", { type: "button", className: "ops-btn ops-btn--g", onClick: () => setMpage(p => (p - 1 + mcount) % mcount), "aria-label": "Trang trước" }, "‹"),
      rkh("span", { className: "ops-pager-i", role: "status" }, `Trang ${cur + 1}/${mcount}`),
      rkh("button", { type: "button", className: "ops-btn ops-btn--g", onClick: () => setMpage(p => (p + 1) % mcount), "aria-label": "Trang sau" }, "›"),
      rkh("button", { type: "button", className: "ops-btn ops-btn--g", onClick: () => setHold(h => !h), title: "Tạm dừng / tiếp tục tự chuyển trang (Space)" }, hold ? "▶ Chạy" : "❚❚ Giữ"),
      rkh("span", { className: "ops-dots", "aria-hidden": true }, Array.from({ length: mcount }, (_, i) => rkh("i", { key: i, className: i === cur ? "is-on" : "" }))));
    const activeKeys = new Set(pinfo.keys ? pinfo.keys.split(",") : []); // nhóm đang hiển thị → tô sáng trong Bản đồ máy
    return rkh("div", { ref: rootRef, className: "ops ops--tv lv-lite", style: { "--k": String(s) } },
      rkh(OpsHeader, { tv: true, onExit, sync, pager }), kpis,
      rkh("div", { className: "ops-main" },
        rkh(OpsTvMachines, { groups: L.groups, cards: L.cards, orders, runs, s, page: cur, onPages: (n, keys) => setPinfo(p => (p.n === n && p.keys === keys ? p : { n, keys })) }),
        rkh("div", { className: "ops-side" }, rkh(OpsOverview, { groups: L.groups, activeKeys }), rkh(OpsStats, { L }))),
      rkh("div", { className: "ops-bottom" }, rkh(OpsOrders, { rows: L.orderRows, tv: true, narrow: false, can, go, completeNow, page: Math.min(opage, ordPages - 1) }), rkh(OpsAlerts, { alerts, tv: true, go, now: nowMs })),
      toastEl, modalEl);
  }

  /* ---------- Chế độ thường (responsive) ---------- */
  const wide = rootBox.w >= 1500, ordW = wide ? rootBox.w - 360 : rootBox.w, narrowOrders = rootBox.w > 0 && ordW < 1020;
  const chip = f => rkh("button", { key: f.key, type: "button", className: "ops-fc" + (fState === f.key ? " is-on" : ""), "aria-pressed": fState === f.key, onClick: () => setFState(f.key) },
    `${f.label} (${f.key === "all" ? L.cards.length : L.cards.filter(c => amgOpsMatchState(c, f.key)).length})`);
  const machinesEl = rkh("section", { className: "ops-mach", "aria-label": "Máy sản xuất" },
    rkh("div", { className: "ops-filters mes-no-print" }, AMG_OPS_STATE_FILTERS.map(chip),
      rkh("select", { className: "ops-in", value: fStage, onChange: e => setFStage(e.target.value), "aria-label": "Lọc theo công đoạn" }, rkh("option", { value: "all" }, "Mọi công đoạn"), STAGES.map(s => rkh("option", { key: s.key, value: s.key }, s.label))),
      rkh("input", { className: "ops-in ops-in--q", placeholder: "Tìm máy, đơn, khách, người vận hành…", value: q, onChange: e => setQ(e.target.value), "aria-label": "Tìm kiếm" })),
    shownCount === 0 ? rkh("div", { className: "ops-empty" }, L.cards.length ? "Không có máy khớp bộ lọc." : "Chưa có máy sản xuất nào trong dữ liệu.") :
      groups.map(g => rkh("div", { key: g.key, className: "ops-seg" }, rkh(OpsGroupHead, { g: L.groups.find(x => x.key === g.key) || g }),
        rkh("div", { className: "ops-grid ops-grid--auto" }, g.cards.map(c => rkh(OpsTile, { key: c.id, c, orders, runs, can, go, tv: false }))))));
  const sideEls = [rkh(OpsOverview, { key: "ov", groups: L.groups }), rkh(OpsStats, { key: "st", L }), rkh(OpsAlerts, { key: "al", alerts, tv: false, go, now: nowMs })];
  const ordersEl = rkh(OpsOrders, { rows: L.orderRows, tv: false, narrow: narrowOrders, can, go, completeNow, page: 0 });
  return rkh("div", { ref: rootRef, className: "ops" + (wide ? " ops--wide" : ""), style: { "--k": "var(--amg-fs)" } },
    rkh(OpsHeader, { tv: false, onTv, sync }), kpis, toastEl,
    wide ? rkh("div", { className: "ops-cols" }, rkh("div", { className: "ops-colm" }, machinesEl, ordersEl), rkh("div", { className: "ops-cols-s" }, sideEls)) :
      rkh(React.Fragment, null, rkh("div", { className: "ops-trio" }, sideEls), machinesEl, ordersEl),
    modalEl);
}
