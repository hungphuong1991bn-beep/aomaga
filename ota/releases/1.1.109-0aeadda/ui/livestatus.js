/* ===================== BỘ TRẠNG THÁI SẢN XUẤT DÙNG CHUNG (v84 · Live Status) =====================
   MỘT nguồn duy nhất cho cách hiển thị trạng thái máy / lệnh / công đoạn / đơn hàng trên toàn ứng dụng (phong cách MES/SCADA).
   Nguyên tắc:
   - Trạng thái LUÔN gồm màu + biểu tượng + chữ (không phụ thuộc riêng vào màu).
   - Chỉ HIỂN THỊ: nhận trạng thái đã được domain/flow.js, domain/opslive.js tính từ dữ liệu thật. Không suy đoán, không ghi dữ liệu, không tạo số mẫu.
   - Hiệu ứng nhẹ, chậm (≥1.8 giây/chu kỳ), chỉ dùng transform/opacity (rẻ cho TV). Tự tắt khi hệ điều hành bật Reduce Motion.
   - Hiệu ứng "dữ liệu vừa đổi" chỉ chạy khi giá trị THỰC SỰ thay đổi sau lần vẽ đầu tiên (không nháy giả khi mở trang / vẽ lại).
   - Sản lượng vượt kế hoạch được hiển thị đúng số thật (vd. 112%) — thanh chỉ đầy 100% về mặt hình, số liệu không bị cắt.
   Thành phần: MachineStatusIndicator · ProductionStatusBadge · LivePulseIndicator · ProductionProgressBar · MachineProductionCard · OrderRunningInfo
   (+ LiveNumber, LiveRunClock, LiveStateSince). Lớp CSS có tiền tố .lv- để không xung đột với CSS cũ. */

/* ---------- Bộ trạng thái thống nhất ---------- */
// tone → màu; motion: kiểu chuyển động của chấm trạng thái (run = vòng sáng lan nhẹ, warn = thở chậm, alert = vòng đỏ chậm, null = tĩnh)
const AMG_LIVE_STATUS = {
  running:     { key: "running",     en: "RUNNING",     label: "ĐANG CHẠY",     title: "Đang chạy",      glyph: "play",  tone: "ok",    motion: "run" },
  paused:      { key: "paused",      en: "PAUSED",      label: "TẠM DỪNG",      title: "Tạm dừng",       glyph: "pause", tone: "warn",  motion: "warn" },
  assigned:    { key: "assigned",    en: "WAITING",     label: "CHỜ CHẠY",      title: "Chờ chạy",       glyph: "clock", tone: "info",  motion: null },
  idle:        { key: "idle",        en: "IDLE",        label: "RẢNH",          title: "Rảnh",           glyph: "idle",  tone: "mute",  motion: null },
  maintenance: { key: "maintenance", en: "MAINTENANCE", label: "BẢO TRÌ",       title: "Bảo trì",        glyph: "wrench", tone: "maint", motion: null },
  broken:      { key: "broken",      en: "ERROR",       label: "SỰ CỐ",         title: "Sự cố",          glyph: "alert", tone: "err",   motion: "alert" },
  completed:   { key: "completed",   en: "DONE",        label: "HOÀN THÀNH",    title: "Hoàn thành",     glyph: "check", tone: "done",  motion: null },
  unassigned:  { key: "unassigned",  en: "UNASSIGNED",  label: "CHƯA PHÂN MÁY", title: "Chưa phân máy",  glyph: "dash",  tone: "mute",  motion: null },
  pending:     { key: "pending",     en: "PENDING",     label: "CHƯA TỚI LƯỢT", title: "Chưa tới lượt",  glyph: "dash",  tone: "mute",  motion: null }
};
// Các tên gọi khác trong dữ liệu / mã cũ → khóa chuẩn (không đổi dữ liệu, chỉ đọc)
const AMG_LIVE_ALIAS = {
  waiting: "assigned", planned: "assigned", next: "assigned", waiting_next: "assigned", wait: "assigned",
  started: "running", active: "running", in_progress: "running", run: "running",
  error: "broken", stopped: "broken", down: "broken", fault: "broken", stop: "broken",
  done: "completed", complete: "completed", finished: "completed", stage_done: "completed",
  pause: "paused", maint: "maintenance"
};
function amgLiveKey(k) {
  const s = String(k == null ? "" : k).toLowerCase();
  const a = AMG_LIVE_ALIAS[s] || s;
  return AMG_LIVE_STATUS[a] ? a : "idle";
}
// Bảng màu: nền sáng dùng COLORS hiện tại (theo giao diện sáng/tối); `dark` ép màu sáng hơn cho nền tối cố định (TV, bảng điều hành)
function amgLiveColor(tone, dark) {
  const P = dark || (typeof AMG_THEME !== "undefined" && AMG_THEME === "dark") ? AMG_PALETTES.dark : COLORS;
  const done = dark || (typeof AMG_THEME !== "undefined" && AMG_THEME === "dark") ? "#2DD4BF" : "#0F766E";
  return ({ ok: P.green, warn: P.amber, info: P.blue, mute: P.textFaint, maint: P.violet, err: P.red, done })[tone] || P.textFaint;
}
function amgLiveMeta(k, dark) {
  const m = AMG_LIVE_STATUS[amgLiveKey(k)];
  return Object.assign({}, m, { color: amgLiveColor(m.tone, dark) });
}
const amgLiveVars = (c) => ({ "--lv": c, "--lv-bg": c + "1F", "--lv-bd": c + "66" });

/* ---------- Biểu tượng (SVG nội tuyến, không phụ thuộc thư viện) ---------- */
function LiveGlyph({ kind, size = 14 }) {
  const h = React.createElement;
  const st = { fill: "none", stroke: "currentColor", strokeWidth: 2.2, strokeLinecap: "round", strokeLinejoin: "round" };
  const P = {
    play: h("path", { d: "M8 5v14l11-7z", fill: "currentColor" }),
    pause: h("path", { d: "M7 5h4v14H7zM13 5h4v14h-4z", fill: "currentColor" }),
    clock: h(React.Fragment, null, h("circle", Object.assign({ cx: 12, cy: 12, r: 9 }, st)), h("path", Object.assign({ d: "M12 7v5l3 2" }, st))),
    idle: h("circle", Object.assign({ cx: 12, cy: 12, r: 7 }, st)),
    wrench: h("path", Object.assign({ d: "M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" }, st)),
    alert: h(React.Fragment, null, h("path", Object.assign({ d: "M12 3 2 20h20L12 3z" }, st)), h("path", Object.assign({ d: "M12 10v5M12 18v.01" }, st))),
    check: h("path", Object.assign({ d: "M5 12.5l4.5 4.5L19 7.5" }, st)),
    dash: h("path", Object.assign({ d: "M6 12h12" }, st))
  };
  return h("svg", { className: "lv-gl", width: size, height: size, viewBox: "0 0 24 24", "aria-hidden": "true", focusable: "false" }, P[kind] || P.dash);
}

/* ---------- Giảm chuyển động theo thiết bị ---------- */
function amgLiveReduceMotion() {
  try { return !!(typeof window !== "undefined" && window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches); } catch (e) { return false; }
}

/* ---------- Hiệu ứng "dữ liệu vừa đổi": CHỈ khi giá trị thật sự khác lần trước ---------- */
function amgUseChangeFlash(value) {
  const prev = React.useRef(value);
  const [dir, setDir] = React.useState(null);
  React.useEffect(() => {
    if (prev.current === value) return undefined;
    const up = typeof value === "number" && typeof prev.current === "number" ? value >= prev.current : true;
    prev.current = value;
    setDir(up ? "up" : "down");
    const t = setTimeout(() => setDir(null), 1300);
    return () => clearTimeout(t);
  }, [value]);
  return dir; // null | "up" | "down"
}

/* ---------- Số liệu có hiệu ứng chuyển số khi dữ liệu thay đổi ---------- */
function LiveNumber({ value, format, className, style, lite }) {
  const h = React.createElement;
  const fmt = format || (typeof fmtNum === "function" ? fmtNum : String);
  const num = typeof value === "number" && Number.isFinite(value);
  const [shown, setShown] = React.useState(value);
  const from = React.useRef(value);
  const dir = amgUseChangeFlash(value);
  React.useEffect(() => {
    if (!num || typeof from.current !== "number" || from.current === value || lite || amgLiveReduceMotion() || typeof requestAnimationFrame !== "function") { from.current = value; setShown(value); return undefined; }
    const a = from.current, b = value, t0 = Date.now(), D = 450;
    let raf = 0, stop = false;
    const step = () => {
      if (stop) return;
      const k = Math.min(1, (Date.now() - t0) / D), e = 1 - Math.pow(1 - k, 3);
      setShown(k >= 1 ? b : a + (b - a) * e);
      if (k < 1) raf = requestAnimationFrame(step); else from.current = b;
    };
    raf = requestAnimationFrame(step);
    return () => { stop = true; if (raf && typeof cancelAnimationFrame === "function") cancelAnimationFrame(raf); };
  }, [value]); // eslint-disable-line
  const text = num ? fmt(typeof shown === "number" && shown !== value ? Math.round(shown * 10) / 10 : value) : fmt(value);
  return h("span", { className: ("lv-num " + (className || "") + (dir ? " lv-flash lv-flash--" + dir : "")).trim(), style, "data-live-value": num ? String(value) : undefined }, text);
}

/* ---------- 1) LivePulseIndicator: chấm trạng thái (nhấp nháy chậm khi cần) ---------- */
function LivePulseIndicator({ state, size, dark, active }) {
  const m = amgLiveMeta(state, dark);
  const on = active === undefined ? !!m.motion : !!active && !!m.motion;
  return React.createElement("span", { className: "lv-dot" + (on ? " lv-dot--" + m.motion : ""), style: Object.assign(amgLiveVars(m.color), size ? { width: size, height: size } : null), "aria-hidden": "true", "data-lv-dot": m.key });
}

/* ---------- 2) MachineStatusIndicator: chấm + biểu tượng + chữ (+ tên tiếng Anh nhỏ) ---------- */
function MachineStatusIndicator({ state, label, dark, tv, showEn, solid, compact, since }) {
  const h = React.createElement, m = amgLiveMeta(state, dark);
  return h("span", { className: "lv-msi" + (tv ? " lv-msi--tv" : "") + (compact ? " lv-msi--c" : "") + (solid ? " lv-msi--solid" : "") + (m.motion === "run" ? " is-live" : ""), style: amgLiveVars(m.color), role: "status", "data-lv-state": m.key, title: m.en + " – " + m.title },
    h(LivePulseIndicator, { state: m.key, dark }),
    h(LiveGlyph, { kind: m.glyph, size: tv ? 20 : 14 }),
    h("span", { className: "lv-msi-t" }, label || m.label),
    showEn ? h("em", { className: "lv-msi-en" }, m.en) : null,
    since ? h("span", { className: "lv-msi-since" }, since) : null);
}

/* ---------- 3) ProductionStatusBadge: chip trạng thái lệnh / công đoạn / đơn ---------- */
function ProductionStatusBadge({ state, label, dark, tv, compact, check, title, pulse }) {
  const h = React.createElement, m = amgLiveMeta(state, dark);
  const live = m.motion === "run" && pulse !== false;
  return h("span", { className: "lv-badge" + (tv ? " lv-badge--tv" : "") + (compact ? " lv-badge--c" : "") + (live ? " is-live" : "") + (m.key === "completed" ? " is-done" : ""), style: amgLiveVars(m.color), title: title || (m.en + " – " + m.title), "data-lv-state": m.key },
    (m.key === "running" || m.key === "paused" || m.key === "broken") ? h(LivePulseIndicator, { state: m.key, dark }) : h(LiveGlyph, { kind: check && m.key !== "completed" ? "check" : m.glyph, size: compact ? 11 : tv ? 17 : 12 }),
    h("span", null, label || m.label));
}

/* ---------- Tính tiến độ: số thật, không cắt (thanh chỉ đầy 100% về hình) ---------- */
function amgLiveProgress(produced, planned) {
  const p = Number(produced) || 0, q = Number(planned) || 0;
  const has = q > 0;
  const pct = has ? p / q * 100 : null;
  return { produced: p, planned: q, has, pct, fill: has ? Math.max(0, Math.min(100, pct)) : 0, over: has && p > q, done: has && p >= q, overPct: has && p > q ? Math.round((p - q) / q * 100) : 0 };
}

/* ---------- 4) ProductionProgressBar: thanh tiến độ màu theo trạng thái, có %, kg/kế hoạch, tick khi đủ ---------- */
function ProductionProgressBar({ produced, planned, unit, state, dark, tv, compact, hideNumbers, hideQty, label, className }) {
  const h = React.createElement, g = amgLiveProgress(produced, planned);
  const key = amgLiveKey(state || "running");
  const eff = g.done && (key === "running" || key === "paused" || key === "assigned") ? "completed" : key; // đủ sản lượng → màu hoàn thành + dấu tích
  const m = amgLiveMeta(eff, dark), fmt = typeof fmtNum === "function" ? fmtNum : String;
  const dir = amgUseChangeFlash(g.produced);
  const pctTxt = g.pct === null ? "—" : Math.round(g.pct) + "%";
  const aria = (label ? label + ": " : "") + `${fmt(g.produced)}${g.has ? " / " + fmt(g.planned) : ""} ${unit || ""}`.trim() + (g.has ? ` (${pctTxt})` : "");
  return h("div", { className: ("lv-bar " + (tv ? "lv-bar--tv " : "") + (compact ? "lv-bar--c " : "") + (m.motion === "run" && !g.done ? "lv-bar--run " : "") + (g.done ? "lv-bar--done " : "") + (g.over ? "lv-bar--over " : "") + (className || "")).trim(), style: amgLiveVars(m.color), "data-lv-pct": g.pct === null ? "" : String(Math.round(g.pct)) },
    !hideNumbers && h("div", { className: "lv-bar-top" },
      hideQty ? h("span", null) : h("span", { className: "lv-bar-qty mes-mono" + (dir ? " lv-flash lv-flash--" + dir : "") }, `${fmt(g.produced)}${g.has ? " / " + fmt(g.planned) : ""} ${unit || ""}`),
      h("span", { className: "lv-bar-pct mes-mono" }, g.done ? h(LiveGlyph, { kind: "check", size: tv ? 18 : 13 }) : null, pctTxt)),
    h("div", { className: "lv-track", role: "progressbar", "aria-valuemin": 0, "aria-valuemax": 100, "aria-valuenow": g.pct === null ? undefined : Math.round(Math.min(100, g.pct)), "aria-label": aria, title: aria },
      h("div", { className: "lv-fill", style: { width: g.fill + "%" } }),
      g.over ? h("span", { className: "lv-over", title: `Vượt kế hoạch +${g.overPct}%` }, "+" + g.overPct + "%") : null));
}

/* ---------- Đồng hồ / mốc thời gian của lệnh (tính từ mốc đã lưu, không ghi dữ liệu) ---------- */
// running → thời gian đã chạy thực tế · paused → đã tạm dừng bao lâu · assigned → đã chờ bao lâu
function LiveRunClock({ run, order, tv, dark }) {
  const h = React.createElement;
  const st = run ? amgLiveKey(run.productionStatus) : null;
  const live = !!run && ((st === "running" || st === "paused") && !!run.startedAt);
  const now = typeof amgUseNow === "function" ? amgUseNow(live) : Date.now();
  if (!run) return null;
  if (st === "running" && run.startedAt) { const t = amgRunTiming(run, now, order); return h("span", { className: "lv-clock mes-mono is-run", "data-lv-clock": "run", title: "Thời gian đã chạy thực tế (đã trừ thời gian dừng)" }, h("small", null, "Đã chạy "), amgClock(t.netMs)); }
  if (st === "paused" && run.startedAt) {
    const open = (run.pauses || []).filter(p => !p.cancelled && !p.resumedAt).map(p => amgMs(p.at)).filter(x => !Number.isNaN(x)).pop();
    return h("span", { className: "lv-clock mes-mono is-pause", "data-lv-clock": "pause", title: "Thời gian đã tạm dừng lần này" }, h("small", null, "Đã dừng "), open ? amgClock(now - open) : "—");
  }
  if (st === "assigned") { const a = amgMs(run.assignedAt); return h("span", { className: "lv-clock mes-mono is-wait", "data-lv-clock": "wait", title: "Thời gian chờ chạy từ lúc phân lệnh" }, h("small", null, "Chờ "), Number.isNaN(a) ? "—" : amgHm(Math.max(0, now - a))); }
  return null;
}
// Mốc chuyển trạng thái của MÁY (bảo trì / sự cố / rảnh): "từ 08:15 · 2 giờ 10 phút"
function LiveStateSince({ at, tv }) {
  const ms = at == null ? NaN : amgMs(at);
  const live = !Number.isNaN(ms);
  const now = typeof amgUseNow === "function" ? amgUseNow(live) : Date.now();
  if (!live) return null;
  return React.createElement("span", { className: "lv-since mes-mono", "data-lv-since": "1", title: "Thời điểm máy chuyển sang trạng thái này" }, "từ " + amgFmtDateTime(at) + " · " + amgHm(Math.max(0, now - ms)));
}

/* ---------- 5) OrderRunningInfo: đơn hàng nào – công đoạn nào – máy nào – trạng thái ---------- */
function OrderRunningInfo({ orderLabel, customer, product, spec, stageKey, stageLabel, machineId, state, operator, tv, compact, dark, onOrder, children }) {
  const h = React.createElement, sc = stageKey ? amgStageColor(stageKey) : null;
  const nameEl = onOrder ? h("button", { type: "button", className: "lv-oi-name lv-link", onClick: e => { e.stopPropagation(); onOrder(); }, title: "Xem chi tiết đơn" }, customer || orderLabel || "—") : h("span", { className: "lv-oi-name" }, customer || orderLabel || "—");
  return h("div", { className: "lv-oi" + (tv ? " lv-oi--tv" : "") + (compact ? " lv-oi--c" : "") },
    h("div", { className: "lv-oi-r1" }, nameEl, state ? h(ProductionStatusBadge, { state, tv, compact, dark }) : null),
    (product || spec) ? h("div", { className: "lv-oi-r2 mes-mono", title: [product, spec].filter(Boolean).join(" · ") }, [product, spec].filter(Boolean).join(" · ")) : null,
    h("div", { className: "lv-oi-r3" },
      (stageKey || stageLabel) ? h("span", { className: "lv-stage", style: sc ? { color: sc, borderColor: sc + "88", background: sc + "22" } : null, "data-lv-stage": stageKey || "" }, stageLabel || amgStageLabel(stageKey)) : null,
      machineId ? h("span", { className: "lv-mchip mes-mono", "data-lv-machine": machineId }, machineId) : null,
      operator ? h("span", { className: "lv-op", title: "Người vận hành" }, operator) : null),
    children);
}

/* ---------- 6) MachineProductionCard: thẻ máy dùng chung (một hoặc nhiều đơn trên cùng máy) ----------
   entries: [{ key, orderLabel, customer, product, spec, stageKey, status, planned, produced, unit, operator, run, order, pauseReason, onOrder }]
   Máy nhiều đơn (Ủ nhiệt) → mỗi đơn một khối trong CÙNG thẻ. Có slot `footer` (nút thao tác) và `children` (nội dung bổ sung). */
function MachineProductionCard({ machine, state, entries, tv, dark, compact, note, warns, footer, children, className, onOpen, stateSince, idleText, dataAttrs, maxEntries }) {
  const h = React.createElement, m = amgLiveMeta(state, dark);
  const list = entries || [], shown = maxEntries && list.length > maxEntries ? list.slice(0, Math.max(1, maxEntries - 1)) : list;
  const down = m.key === "broken" || m.key === "maintenance";
  const first = list[0];
  return h("div", Object.assign({ className: ("lv-card " + (tv ? "lv-card--tv " : "") + (compact ? "lv-card--c " : "") + "lv-card--" + m.key + (onOpen ? " is-click" : "") + " " + (className || "")).trim(), style: amgLiveVars(m.color), "data-lv-machine": machine && machine.id, "data-lv-card": m.key, role: onOpen ? "button" : undefined, tabIndex: onOpen ? 0 : undefined, onClick: onOpen, onKeyDown: onOpen ? (e => { if (e.key === "Enter" && e.target === e.currentTarget) onOpen(); }) : undefined }, dataAttrs || null),
    h("div", { className: "lv-card-h" },
      h("div", { className: "lv-card-id" }, h("b", { className: "mes-mono" }, machine && machine.id), h("span", { title: machine && (machine.typeLabel || machine.name) }, machine && (machine.typeLabel || machine.name) || "")),
      h(MachineStatusIndicator, { state: m.key, dark, tv, compact: true })),
    stateSince ? h("div", { className: "lv-card-since" }, stateSince) : null,
    h("div", { className: "lv-card-b" },
      down ? h("div", { className: "lv-note lv-note--" + m.key }, (m.key === "broken" ? "MÁY SỰ CỐ — KHÔNG NHẬN LỆNH MỚI" : "ĐANG BẢO TRÌ — KHÔNG NHẬN LỆNH MỚI") + (note ? " · " + note : "")) : null,
      list.length === 0 ? h("div", { className: "lv-empty" }, idleText || (down ? "" : m.label)) :
        shown.map(e => {
          const es = amgLiveKey(e.status || m.key);
          return h("div", { key: e.key, className: "lv-entry lv-entry--" + es, style: amgLiveVars(amgLiveMeta(es, dark).color), "data-lv-run": e.key, "data-lv-status": e.status || "", "data-lv-order": e.orderId || "" },
            h(OrderRunningInfo, { orderLabel: e.orderLabel, customer: e.customer, product: e.product, spec: e.spec, stageKey: e.stageKey, state: list.length > 1 ? es : null, operator: e.operator, tv, compact: compact || list.length > 1, dark, onOrder: e.onOrder }),
            h(ProductionProgressBar, { produced: e.produced, planned: e.planned, unit: e.unit, state: es, tv, dark, compact: compact || list.length > 1 }),
            e.run ? h("div", { className: "lv-entry-t" }, h(LiveRunClock, { run: e.run, order: e.order, tv, dark }), e.run.startedAt ? h("span", { className: "lv-since mes-mono", title: "Thời gian bắt đầu" }, "Bắt đầu " + amgFmtDateTime(e.run.startedAt)) : null) : null,
            e.pauseReason ? h("div", { className: "lv-note lv-note--paused" }, "Tạm dừng: " + e.pauseReason) : null);
        }),
      maxEntries && list.length > maxEntries ? h("div", { className: "lv-more" }, `+${list.length - shown.length} đơn khác trên máy`) : null,
      warns && warns.length ? h("div", { className: "lv-warn", title: warns.join("\n") }, "⚠ " + warns[0] + (warns.length > 1 ? ` (+${warns.length - 1})` : "")) : null,
      children),
    footer ? h("div", { className: "lv-card-f mes-no-print" }, footer) : null);
}

/* ---------- CSS ---------- */
const AMG_LIVE_CSS = `
.lv-gl{flex:none;display:inline-block;vertical-align:-.15em}
.lv-dot{position:relative;display:inline-block;width:.62em;height:.62em;min-width:8px;min-height:8px;border-radius:50%;background:var(--lv);flex:none}
.lv-dot--run::after,.lv-dot--alert::after{content:"";position:absolute;inset:-4px;border-radius:50%;border:2px solid var(--lv);opacity:0;animation:lvRing 2.4s ease-out infinite;will-change:transform,opacity}
.lv-dot--alert::after{animation-duration:1.9s}
.lv-dot--warn{animation:lvBreath 2.6s ease-in-out infinite}
@keyframes lvRing{0%{transform:scale(.55);opacity:.6}70%,100%{transform:scale(1.55);opacity:0}}
@keyframes lvBreath{0%,100%{opacity:1}50%{opacity:.4}}
.lv-msi{display:inline-flex;align-items:center;gap:.4em;font-weight:800;letter-spacing:.03em;color:var(--lv);white-space:nowrap;font-size:calc(12.5px*var(--amg-fs,1))}
.lv-msi--c{font-size:calc(12px*var(--amg-fs,1))}
.lv-msi--tv{font-size:calc(20px*var(--amg-fs,1));gap:.45em}
.lv-msi--solid{color:#fff}.lv-msi--solid .lv-dot{background:#fff}.lv-msi--solid .lv-dot::after{border-color:#fff}
.lv-msi-en{font-style:normal;font-weight:700;font-size:.72em;opacity:.7;letter-spacing:.06em}
.lv-msi-since{font-weight:600;font-size:.8em;opacity:.85;letter-spacing:0}
.lv-badge{display:inline-flex;align-items:center;gap:.38em;padding:.16em .62em;border-radius:999px;font-weight:800;font-size:calc(11.5px*var(--amg-fs,1));line-height:1.35;letter-spacing:.02em;white-space:nowrap;color:var(--lv);background:var(--lv-bg);border:1px solid var(--lv-bd)}
.lv-badge--c{font-size:calc(10.5px*var(--amg-fs,1));padding:.1em .5em}
.lv-badge--tv{font-size:calc(17px*var(--amg-fs,1));padding:.12em .7em}
.lv-badge.is-live{box-shadow:0 0 0 0 transparent}
.lv-badge.is-done{background:var(--lv);color:#fff;border-color:var(--lv)}
.lv-badge .lv-dot{width:.55em;height:.55em}
.lv-bar{min-width:0}
.lv-bar-top{display:flex;justify-content:space-between;align-items:baseline;gap:8px;font-size:calc(12px*var(--amg-fs,1));font-weight:700;color:var(--c-dim,#475569);margin-bottom:3px}
.lv-bar-pct{color:var(--lv);font-weight:800;display:inline-flex;align-items:center;gap:3px}
.lv-track{position:relative;height:10px;border-radius:999px;background:var(--c-inset,#E9EEF5);overflow:hidden;box-shadow:inset 0 0 0 1px var(--c-border,#E2E8F0)}
.lv-bar--c .lv-track{height:7px}
.lv-bar--tv .lv-track{height:16px}.lv-bar--tv .lv-bar-top{font-size:calc(17px*var(--amg-fs,1))}
.lv-fill{position:relative;height:100%;border-radius:999px;background:var(--lv);transition:width .7s cubic-bezier(.22,.8,.3,1);overflow:hidden}
.lv-bar--run .lv-fill::after{content:"";position:absolute;top:0;bottom:0;left:0;width:45%;background:linear-gradient(90deg,transparent,rgba(255,255,255,.38),transparent);transform:translateX(-120%);animation:lvSheen 2.8s ease-in-out infinite;will-change:transform}
@keyframes lvSheen{0%{transform:translateX(-120%)}60%,100%{transform:translateX(260%)}}
.lv-over{position:absolute;right:0;top:0;bottom:0;display:flex;align-items:center;padding:0 5px;font-size:9px;font-weight:800;color:#fff;background:repeating-linear-gradient(45deg,rgba(0,0,0,.28) 0 4px,rgba(0,0,0,.1) 4px 8px);border-radius:0 999px 999px 0}
.lv-bar--tv .lv-over{font-size:13px;padding:0 8px}.lv-bar--c .lv-over{display:none}
.lv-flash{animation:lvFlash 1.2s ease-out 1}
.lv-flash--down{animation-name:lvFlashDn}
@keyframes lvFlash{0%{background:rgba(34,197,94,.38);box-shadow:0 0 0 3px rgba(34,197,94,.38);border-radius:4px}100%{background:transparent;box-shadow:0 0 0 3px transparent}}
@keyframes lvFlashDn{0%{background:rgba(245,158,11,.38);box-shadow:0 0 0 3px rgba(245,158,11,.38);border-radius:4px}100%{background:transparent;box-shadow:0 0 0 3px transparent}}
.lv-clock{display:inline-flex;align-items:baseline;gap:4px;font-weight:800;font-size:calc(15px*var(--amg-fs,1))}
.lv-clock small{font-size:.72em;font-weight:700;opacity:.75}
.lv-clock.is-run{color:var(--c-green,#15803D)}.lv-clock.is-pause{color:var(--c-amber,#B45309)}.lv-clock.is-wait{color:var(--c-blue,#2563EB)}
.lv-since{font-size:calc(11.5px*var(--amg-fs,1));color:var(--c-faint,#6B7A90)}
.lv-oi{display:flex;flex-direction:column;gap:3px;min-width:0}
.lv-oi-r1{display:flex;align-items:center;justify-content:space-between;gap:8px;min-width:0}
.lv-oi-name{font-weight:800;font-size:calc(14px*var(--amg-fs,1));color:var(--c-text,#0F1F38);overflow-wrap:anywhere;min-width:0;text-align:left}
.lv-oi--tv .lv-oi-name{font-size:calc(22px*var(--amg-fs,1))}.lv-oi--c .lv-oi-name{font-size:calc(13px*var(--amg-fs,1))}
.lv-link{background:none;border:0;padding:0;cursor:pointer;font-family:inherit}.lv-link:hover{text-decoration:underline}
.lv-oi-r2{font-size:calc(12px*var(--amg-fs,1));color:var(--c-dim,#475569);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.lv-oi--tv .lv-oi-r2{font-size:calc(17px*var(--amg-fs,1))}
.lv-oi-r3{display:flex;flex-wrap:wrap;align-items:center;gap:5px}
.lv-stage,.lv-mchip{font-size:calc(11px*var(--amg-fs,1));font-weight:800;padding:1px 8px;border-radius:999px;border:1px solid var(--c-border,#CBD5E1);white-space:nowrap}
.lv-mchip{background:var(--c-inset,#F7F9FC);color:var(--c-text,#0F1F38)}
.lv-oi--tv .lv-stage,.lv-oi--tv .lv-mchip{font-size:calc(16px*var(--amg-fs,1))}
.lv-op{font-size:calc(11.5px*var(--amg-fs,1));color:var(--c-faint,#6B7A90)}
.lv-card{position:relative;display:flex;flex-direction:column;min-width:0;border-radius:14px;overflow:hidden;background:var(--c-panel,#fff);border:2px solid var(--lv);box-shadow:0 2px 10px var(--lv-bg)}
.lv-card--running{box-shadow:0 0 0 1px var(--lv-bd),0 4px 18px var(--lv-bg)}
.lv-card--running::before{content:"";position:absolute;left:0;right:0;top:0;height:3px;background:linear-gradient(90deg,transparent,var(--lv),transparent);background-size:200% 100%;animation:lvEdge 3.2s linear infinite;will-change:background-position}
@keyframes lvEdge{0%{background-position:200% 0}100%{background-position:-200% 0}}
.lv-card--broken{border-width:3px}.lv-card--maintenance{border-width:3px}
.lv-card--idle{border-style:dashed;border-width:1.5px;box-shadow:none}
.lv-card.is-click{cursor:pointer}.lv-card.is-click:focus-visible{outline:3px solid var(--lv);outline-offset:2px}
.lv-card-h{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 12px;background:var(--lv-bg);border-bottom:1px solid var(--lv-bd)}
.lv-card-id{display:flex;flex-direction:column;min-width:0}.lv-card-id b{font-size:calc(19px*var(--amg-fs,1));line-height:1.05}.lv-card-id span{font-size:calc(11.5px*var(--amg-fs,1));color:var(--c-dim,#475569);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.lv-card-since{padding:4px 12px 0}
.lv-card-b{display:flex;flex-direction:column;gap:9px;padding:10px 12px;flex:1;min-width:0}
.lv-card-f{display:flex;gap:6px;flex-wrap:wrap;padding:0 12px 10px}
.lv-entry{display:flex;flex-direction:column;gap:6px;padding:8px;border-radius:10px;border-left:4px solid var(--lv);background:var(--c-inset,#F7F9FC);min-width:0}
.lv-entry-t{display:flex;justify-content:space-between;align-items:baseline;gap:8px;flex-wrap:wrap}
.lv-empty{text-align:center;padding:14px 0;font-weight:800;letter-spacing:.05em;color:var(--c-faint,#6B7A90)}
.lv-note{padding:6px 8px;border-radius:8px;font-weight:800;font-size:calc(12.5px*var(--amg-fs,1));text-align:center;color:#fff;background:var(--lv)}
.lv-note--paused{background:var(--lv-bg);color:var(--lv);border:1px solid var(--lv-bd);text-align:left;font-weight:700}
.lv-warn{font-size:calc(11.5px*var(--amg-fs,1));font-weight:700;color:var(--c-amber,#B45309)}
.lv-more{font-size:calc(12px*var(--amg-fs,1));font-weight:700;color:var(--c-faint,#6B7A90);text-align:center}
.lv-card--tv{background:#10233D;color:#F1F6FF}.lv-card--tv .lv-oi-name{color:#fff}.lv-card--tv .lv-oi-r2,.lv-card--tv .lv-card-id span,.lv-card--tv .lv-bar-top{color:#B7C6E0}.lv-card--tv .lv-entry{background:#0B1A30}.lv-card--tv .lv-track{background:#1B3358;box-shadow:none}.lv-card--tv .lv-mchip{background:#17294A;color:#F1F6FF;border-color:#35496E}.lv-card--tv .lv-card-id b{font-size:calc(34px*var(--amg-fs,1))}
.lv-card--tv .lv-since,.lv-card--tv .lv-op{color:#8EA3C2}.lv-card--tv .lv-empty{font-size:calc(30px*var(--amg-fs,1));color:#7C93B8}

.ov-live-sum{display:flex;flex-wrap:wrap;gap:8px 16px;margin-bottom:12px}
.ov-live-chip{display:inline-flex;align-items:center;gap:8px;padding:4px 10px;border-radius:999px;background:var(--c-inset,#F7F9FC);border:1px solid var(--c-border,#E2E8F0)}
.ov-live-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,300px),1fr));gap:12px}
/* chế độ nhẹ cho TV: bỏ hiệu ứng quét ánh sáng, chỉ giữ chấm trạng thái */
.lv-lite .lv-bar--run .lv-fill::after,.lv-lite .lv-card--running::before{animation:none;display:none}
@media (prefers-reduced-motion:reduce){.lv-dot,.lv-dot::after,.lv-fill,.lv-fill::after,.lv-card::before,.lv-flash{animation:none!important;transition:none!important}.lv-dot--run::after,.lv-dot--alert::after{display:none}.lv-fill::after,.lv-card::before{display:none}}
@media (max-width:520px){.lv-card-b{padding:9px 10px}.lv-card-h{padding:7px 10px}}
`;
function amgLiveEnsureCss() {
  try { if (typeof document !== "undefined" && document.head && !document.getElementById("amg-live-css")) { const s = document.createElement("style"); s.id = "amg-live-css"; s.textContent = AMG_LIVE_CSS; document.head.appendChild(s); } } catch (e) {}
}
amgLiveEnsureCss();

/* ---------- Dựng dữ liệu cho MachineProductionCard từ thẻ máy thật (domain/opslive.js · amgCcMachineView) ----------
   Chỉ ĐỌC lệnh đang mở của máy; không đổi dữ liệu. Máy nhiều đơn → mỗi lệnh mở là một entry. */
function amgLiveEntriesOfRuns(runs, orders, onOrder) {
  return (runs || []).map(r => {
    const oi = amgRunOrderInfo(r, orders), o = oi && oi.order, lastPause = r.productionStatus === "paused" ? (r.pauses || []).filter(p => !p.resumedAt && !p.cancelled).slice(-1)[0] : null;
    return { key: r.id, orderId: r.orderId, orderLabel: o ? amgOrderLabel(o) : r.orderId, customer: oi.customer, product: oi.materialCode || "", spec: oi.spec ? "Quy cách " + oi.spec : "", stageKey: r.stageKey, status: r.productionStatus, planned: Number(r.plannedQuantity) || 0, produced: Number(r.producedQuantity) || 0, unit: r.unit || (o ? amgOrderUnit(o) : "kg"), operator: r.operator || "", run: r, order: o, pauseReason: lastPause ? (lastPause.reason || "—") : "", onOrder: onOrder && o ? () => onOrder(o) : null };
  });
}
