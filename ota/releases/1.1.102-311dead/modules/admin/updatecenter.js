/* ===================== TRUNG TÂM CẬP NHẬT (Update Center · v69) =====================
   Chỉ Admin thấy (AdminPage chỉ mở cho Admin). Mọi số liệu lấy từ lớp cập nhật thật (core/ota.js → window.AMG_OTA) và từ máy chủ phát hành / Firebase;
   KHÔNG có dữ liệu giả: chưa đọc được → hiện "—" kèm lý do; thao tác chỉ báo THÀNH CÔNG khi lớp cập nhật trả kết quả thành công.
   Khu vực: Đầu trang (logo AOMAGA + trạng thái + nút chính) · 4 thẻ phiên bản · Kết nối · Tiến trình/kết quả · Nội dung thay đổi · Điều khiển
            (kênh, báo mọi thiết bị, quay lại) · Thiết bị · Lịch sử.
   Nút: Kiểm tra ngay · Cập nhật ngay (khi an toàn) · Báo mọi thiết bị kiểm tra · Quay lại bản trước (máy này) · Đổi kênh Stable/Beta.
   Quay lại TOÀN ĐỘI và triển khai chính thức do GitHub Actions thực hiện (có chữ ký số) — giao diện chỉ dẫn tới workflow, không giữ khóa ký. */
const ucH = React.createElement;
const UC_CH_LABEL = { stable: "Stable (chính thức)", staging: "Beta (thử nghiệm)" };
const ucFmt = iso => { try { const d = iso ? new Date(iso) : null; return d && !isNaN(d) ? d.toLocaleString("vi-VN") : "—"; } catch (e) { return "—"; } };
const ucFmtMs = ms => (ms ? ucFmt(new Date(ms).toISOString()) : "—");
const ucAgo = ms => {
  if (!ms) return "chưa kiểm tra";
  const s = Math.max(0, Math.round((Date.now() - ms) / 1000));
  return s < 60 ? "vừa xong" : s < 3600 ? Math.floor(s / 60) + " phút trước" : s < 86400 ? Math.floor(s / 3600) + " giờ trước" : Math.floor(s / 86400) + " ngày trước";
};
// Kết quả của lớp cập nhật → { tone: ok|warn|err, text }. Chỉ "ok" khi thao tác thực sự hoàn tất.
function ucDescribe(r) {
  if (!r) return { tone: "err", text: "Lớp cập nhật không trả kết quả." };
  switch (r.status) {
    case "staged": return { tone: "ok", text: "Đã tải và xác minh chữ ký phiên bản mới. Sẽ tự áp dụng khi an toàn, hoặc bấm \"Cập nhật ngay\"." };
    case "available": return { tone: "ok", text: "Có phiên bản mới trên máy chủ." };
    case "up-to-date": return { tone: "ok", text: "Đang là phiên bản mới nhất." };
    case "applied": return { tone: "ok", text: "Đang chuyển sang phiên bản mới — ứng dụng sẽ tải lại trong giây lát." };
    case "rolled-back": return { tone: "ok", text: "Đã quay lại phiên bản trước. Ứng dụng sẽ tải lại." };
    case "nudged": return { tone: "ok", text: "Đã gửi lệnh tới máy chủ dữ liệu. Các thiết bị đang mở ứng dụng sẽ tự kiểm tra cập nhật." };
    case "channel": return { tone: "ok", text: "Đã đổi kênh nhận cập nhật." };
    case "web-stale": return { tone: "warn", text: "Máy chủ đang phát hành v" + (r.ptr && r.ptr.version) + " nhưng trình duyệt chưa nhận được bản chờ kích hoạt. Hãy tải lại trang (Ctrl+F5) để lấy bản mới nhất." };
    case "unsafe": return { tone: "warn", text: "Chưa thể đổi phiên bản: " + (r.reasons && r.reasons.length ? r.reasons.join("; ") : "còn thay đổi chưa gửi hoặc đang mở hộp thoại nhập liệu") + ". Hoàn tất việc đang làm rồi thử lại." };
    case "already-bundled": return { tone: "warn", text: "Đang ở phiên bản đóng gói sẵn trong bộ cài — không còn bản trước để quay lại." };
    case "shell-too-old": return { tone: "warn", text: "Phiên bản mới cần bộ cài EXE/APK mới hơn — hãy cài lại bộ cài mới một lần." };
    case "quarantined": return { tone: "warn", text: "Bản mới nhất từng lỗi trên thiết bị này nên bị bỏ qua." };
    case "none": return { tone: "warn", text: "Chưa có bản nào được tải sẵn để cập nhật. Hãy bấm \"Kiểm tra ngay\" trước." };
    case "rejected-replay": return { tone: "err", text: "Máy chủ gửi thông tin cũ hơn đã biết — bị từ chối vì an toàn." };
    case "error": return { tone: "err", text: "Không cập nhật được: " + (r.error || (r.state && r.state.lastError) || "kiểm tra kết nối mạng") + "." };
    case "disabled": return { tone: "err", text: "Cập nhật từ xa chưa được bật trong bộ cài này (thiếu địa chỉ máy chủ hoặc khóa công khai)." };
    case "unsupported": return { tone: "err", text: "Thiết bị/trình duyệt này không hỗ trợ thao tác này." };
    default: return { tone: "warn", text: "Kết quả không xác định (" + r.status + ")." };
  }
}

// Ghi chú cũ do GitHub sinh ("Add files via upload"...) không nói gì → hiển thị rõ ràng thay vì lặp tiếng Anh vô nghĩa
const UC_GENERIC_NOTE = /^(add(ed)? (files?|folder|new files?)( via upload)?|upload(ed)?( files?)?( via .*)?|update(d)?( [\w./\- ]+)?|create(d)?( [\w./\- ]+)?|delete(d)?( [\w./\- ]+)?|rename(d)?( .*)?|initial commit|commit)$/i;
const ucNoteText = n => { const t = String(n || "").trim(); return UC_GENERIC_NOTE.test(t) ? { text: "Cập nhật chung — bản phát hành này chưa có mô tả chi tiết", generic: true } : { text: t, generic: false }; };
const ucNoteKind = t => /^(sửa lỗi|fix|khắc phục)/i.test(t) ? { l: "Sửa lỗi", c: "amber" } : /^(thêm|mới|bổ sung|add\b|new)/i.test(t) ? { l: "Mới", c: "green" } : /^(nâng cấp|cải tiến|tối ưu|đổi|chỉnh|cập nhật|update)/i.test(t) ? { l: "Cải tiến", c: "blue" } : null;
function UcNoteList({ notes, limit }) {
  const seen = {}, items = (notes || []).map(ucNoteText).filter(x => { if (seen[x.text]) return false; seen[x.text] = 1; return true; }).slice(0, limit || 30);
  const allGeneric = items.length > 0 && items.every(x => x.generic);
  return ucH("div", null,
    ucH("ul", { className: "uc-notes" }, items.map((x, i) => { const k = x.generic ? null : ucNoteKind(x.text); return ucH("li", { key: i, className: x.generic ? "uc-note-gen" : "" }, k ? ucH(Badge, { color: COLORS[k.c] }, k.l) : null, " ", x.text); })),
    allGeneric ? ucH("div", { className: "uc-hint" }, "Gợi ý: đặt tiêu đề commit mô tả rõ thay đổi (vd \"Thêm cột STT vào bảng kế hoạch\") — hệ thống sẽ hiển thị đúng nội dung đó. Từ bản sau, nếu để mặc định, hệ thống tự liệt kê các chức năng/tệp đã sửa.") : null);
}

function UcStat({ label, value, sub, tone, icon: Icon, mono }) {
  const c = tone ? (COLORS[tone] || tone) : COLORS.text;
  return ucH("div", { className: "mes-card uc-stat" },
    ucH("div", { className: "uc-stat-l" }, Icon ? ucH(Icon, { size: 14 }) : null, label),
    ucH("div", { className: "uc-stat-v" + (mono ? " mes-mono" : ""), style: { color: c } }, value),
    sub ? ucH("div", { className: "uc-stat-s" }, sub) : null);
}
function UcPanel({ title, note, icon: Icon, children, action, className }) {
  return ucH("section", { className: "mes-card uc-panel " + (className || "") },
    ucH("div", { className: "uc-ph" }, ucH("div", { className: "uc-ph-t" }, Icon ? ucH(Icon, { size: 16 }) : null, ucH("h3", null, title), note ? ucH("span", { className: "uc-ph-n" }, note) : null), action ? ucH("div", { className: "uc-ph-a" }, action) : null),
    ucH("div", { className: "uc-pb" }, children));
}
function UcDot({ tone }) { return ucH("span", { className: "uc-dot", style: { background: COLORS[tone] || tone }, "aria-hidden": "true" }); }
function UcKv({ k, children }) { return ucH("div", { className: "uc-kv" }, ucH("span", { className: "uc-kv-k" }, k), ucH("span", { className: "uc-kv-v" }, children)); }

/* v78 — Cập nhật BẮT BUỘC: trạng thái của Global Update Manager (core/forceupdate.js) trên thiết bị này + loại bản trên máy chủ. */
function UcForcePanel() {
  const F = window.AMG_FORCE;
  const [, bump] = useState(0);
  useEffect(() => { if (!F) return undefined; const un = F.subscribe(() => bump(n => n + 1)); const t = setInterval(() => bump(n => n + 1), 5000); return () => { un(); clearInterval(t); }; }, []); // eslint-disable-line
  if (!F) return null;
  const st = F.getState(), r = st.remote;
  const TYPE = { mandatory: "BẮT BUỘC (khóa toàn ứng dụng)", normal: "Thường (có \"Để sau\")", silent: "Không thông báo" };
  const PH = { idle: "Bình thường", locked: "Đang khóa — chờ bấm Cập nhật", updating: "Đang cập nhật", error: "Cập nhật lỗi — đang khóa" };
  return ucH(UcPanel, { title: "Cập nhật bắt buộc", icon: ShieldCheck, note: st.enabled ? "Bật" : "Tắt (bản chạy thử/dev)",
    action: ucH(Button, { onClick: () => { F.check().then(() => bump(n => n + 1)); }, disabled: !st.enabled, "data-testid": "uc-force-check" }, "Kiểm tra ngay") },
    ucH("div", { className: "uc-kvgrid" },
      ucH(UcKv, { k: "Trạng thái thiết bị này" }, PH[st.phase] || st.phase),
      ucH(UcKv, { k: "Loại bản trên máy chủ" }, r ? (TYPE[r.releaseType] || r.releaseType) + (r.minimumVersion ? " · tối thiểu v" + r.minimumVersion : "") : "—"),
      ucH(UcKv, { k: "Báo tức thời (realtime)" }, ucH(UcDot, { tone: st.realtime ? "green" : "amber" }), st.realtime ? "Đang nghe Firebase" : "Chưa kết nối — dùng kiểm tra định kỳ ~45 giây"),
      ucH(UcKv, { k: "Lần kiểm tra cuối" }, st.lastCheck ? ucFmtMs(st.lastCheck) : "—")),
    st.lastError ? ucH("div", { className: "uc-hint" }, "Lần kiểm tra gần nhất không đọc được máy chủ: " + st.lastError) : null);
}

function UpdateCenterCard() {
  const OTA = window.AMG_OTA;
  const { askConfirm } = useDialog();
  const rt = useRtdbStatus();
  const [st, setSt] = useState(OTA ? OTA.getState() : {});
  const [remote, setRemote] = useState(null);
  const [conn, setConn] = useState({ state: "idle", at: 0, err: "" }); // idle | loading | ok | err
  const [devices, setDevices] = useState([]);
  const [devFilter, setDevFilter] = useState("all");
  const [job, setJob] = useState(null);        // { label, steps:[{label,state}], busy }
  const [res, setRes] = useState(null);        // { tone, text, at }
  const busy = !!(job && job.busy);
  const info = OTA ? OTA.info() : {};
  const ch = (st && st.channel) || "stable";
  useEffect(() => OTA ? OTA.subscribe(setSt) : undefined, []); // eslint-disable-line

  // Đọc máy chủ phát hành. Trả về bản ghi (hoặc null) — dùng cả cho vòng tự làm mới 60 giây và cho nút "Kiểm tra ngay".
  const loadRemote = React.useCallback(() => {
    if (!OTA) return Promise.resolve(null);
    setConn(c => (c.state === "ok" ? c : { state: "loading", at: c.at, err: "" })); // vòng tự làm mới không nháy lại trạng thái
    return OTA.fetchRemote(ch).then(r => { setRemote(r); setConn({ state: "ok", at: Date.now(), err: "" }); return r; })
      .catch(e => { setRemote(null); setConn({ state: "err", at: Date.now(), err: e && e.message ? e.message : String(e) }); return null; });
  }, [ch]); // eslint-disable-line
  useEffect(() => { loadRemote(); const t = setInterval(loadRemote, 60000); return () => clearInterval(t); }, [loadRemote]);
  const [devErr, setDevErr] = useState("");
  const loadDevices = React.useCallback(() => {
    if (!OTA || !OTA.listDevices) return;
    OTA.listDevices().then(l => { setDevices(l); setDevErr(""); }).catch(e => setDevErr(e && e.message ? e.message : String(e)));
  }, []); // eslint-disable-line
  useEffect(() => { loadDevices(); const t = setInterval(loadDevices, 60000); return () => clearInterval(t); }, [loadDevices]);
  // Chạy một thao tác theo từng bước THẬT (mỗi bước là một lệnh đang chờ). Không bước nào được đánh dấu xong trước khi lệnh hoàn tất.
  const FAIL = { error: 1, unsafe: 1, disabled: 1, unsupported: 1, "rejected-replay": 1 };
  async function runSteps(label, steps) {
    const mk = (cur, curState) => steps.map((s, k) => ({ label: s.label, state: k < cur ? "ok" : k === cur ? curState : "wait" }));
    setRes(null);
    let last = null, failedAt = -1;
    for (let i = 0; i < steps.length; i++) {
      setJob({ label, busy: true, steps: mk(i, "run") });
      try { last = await steps[i].run(last); } catch (e) { last = { status: "error", error: e && e.message ? e.message : String(e) }; }
      if (last && (last.stop || FAIL[last.status])) { failedAt = i; break; }
    }
    const out = ucDescribe(last && last.final ? last.final : last);
    const lastIdx = steps.length - 1;
    setJob({ label, busy: false, steps: failedAt >= 0 ? mk(failedAt, out.tone === "warn" ? "warn" : "err") : mk(lastIdx + 1, "ok").map((x, k) => (k === lastIdx && out.tone !== "ok" ? { label: x.label, state: out.tone === "warn" ? "warn" : "err" } : x)) });
    setRes({ tone: out.tone, text: out.text, at: Date.now() });
    if (label !== "Kiểm tra cập nhật") loadRemote(); loadDevices();
  }
  const guard = () => { if (!OTA) { setRes({ tone: "err", text: "Lớp cập nhật (core/ota.js) chưa được nạp.", at: Date.now() }); return false; } return true; };

  function doCheck() {
    if (!guard()) return;
    runSteps("Kiểm tra cập nhật", [
      { label: "Liên hệ máy chủ phát hành", run: async () => { const r = await loadRemote(); return r ? { ok: true, ptr: r.pointer } : { status: "error", error: "chưa đọc được máy chủ phát hành", stop: true }; } },
      { label: "Xác minh chữ ký, so sánh phiên bản và tải bản mới (nếu có)", run: async prev => {
        const r = await OTA.check();
        // Trình duyệt/PWA: máy chủ báo bản khác bản đang chạy nhưng Service Worker chưa có bản chờ → không được báo "mới nhất"
        if (r && r.status === "up-to-date" && info.platform === "web" && prev && prev.ptr && cur.id && prev.ptr.id !== cur.id) return { status: "web-stale", ptr: prev.ptr };
        return r;
      } }
    ]);
  }
  async function doApply() {
    if (!guard()) return;
    const sf = OTA.isSafe();
    if (!sf.safe) { setRes({ tone: "warn", text: ucDescribe({ status: "unsafe", reasons: sf.reasons }).text, at: Date.now() }); return; }
    const v = st && st.staged && st.staged.version ? "v" + st.staged.version : "phiên bản mới";
    if (!(await askConfirm("Cập nhật lên " + v + " ngay bây giờ? Ứng dụng sẽ tải lại; phiên đăng nhập và dữ liệu được giữ nguyên.", { confirmLabel: "Cập nhật ngay" }))) return;
    runSteps("Cập nhật ứng dụng", [
      { label: "Kiểm tra điều kiện an toàn (không còn thay đổi chưa gửi)", run: async () => { const s2 = OTA.isSafe(); return s2.safe ? { ok: true } : { status: "unsafe", reasons: s2.reasons, stop: true }; } },
      { label: "Áp dụng phiên bản mới và tải lại ứng dụng", run: () => OTA.applyNow() }
    ]);
  }
  async function doNudge() {
    if (!guard()) return;
    if (!(await askConfirm("Gửi lệnh yêu cầu TẤT CẢ thiết bị đang mở ứng dụng kiểm tra cập nhật ngay? Thiết bị chỉ đổi phiên bản khi an toàn dữ liệu.", { confirmLabel: "Gửi lệnh" }))) return;
    runSteps("Báo thiết bị kiểm tra cập nhật", [
      { label: "Gửi lệnh lên máy chủ dữ liệu Firebase", run: async () => { const ok = await OTA.nudgeAll(); return ok ? { status: "nudged" } : { status: "error", error: "không gửi được (mất mạng hoặc máy chủ từ chối)" }; } }
    ]);
  }
  async function doRollback() {
    if (!guard()) return;
    if (!(await askConfirm("Quay lại phiên bản trước trên thiết bị này? Ứng dụng sẽ tải lại. Dữ liệu nghiệp vụ không bị ảnh hưởng.", { confirmLabel: "Quay lại bản trước", danger: true }))) return;
    runSteps("Quay lại phiên bản trước", [
      { label: "Kiểm tra điều kiện an toàn", run: async () => { const s2 = OTA.isSafe(); return s2.safe ? { ok: true } : { status: "unsafe", reasons: s2.reasons, stop: true }; } },
      { label: "Khôi phục phiên bản trước và tải lại", run: () => OTA.rollback() }
    ]);
  }
  async function doChannel(next) {
    if (!guard() || next === ch) return;
    if (!(await askConfirm("Đổi kênh nhận cập nhật sang " + UC_CH_LABEL[next] + "?" + (next === "staging" ? "\nKênh Beta nhận bản thử nghiệm trước khi phát hành chính thức." : ""), { confirmLabel: "Đổi kênh" }))) return;
    runSteps("Đổi kênh cập nhật", [
      { label: "Lưu kênh " + UC_CH_LABEL[next], run: async () => { await OTA.setChannel(next); return { status: "channel" }; } },
      { label: "Đọc lại thông tin từ kênh mới", run: async prev => { await loadRemote(); return { final: { status: "channel" } }; } }
    ]);
  }

  /* ---------- Suy ra trạng thái hiển thị từ dữ liệu thật ---------- */
  const cur = (st && st.current) || {};
  const ptr = remote && remote.pointer;
  const latestId = ptr ? ptr.id : "";
  const upToDate = !!(ptr && cur.id && ptr.id === cur.id);
  const disabled = !OTA || (st && st.enabled === false);
  const safety = OTA ? OTA.isSafe() : { safe: false, reasons: [] };
  const canApply = !!(st && st.staged) && !disabled && !busy;
  const badge = !OTA ? ["Chưa nạp lớp cập nhật", "red"]
    : disabled ? ["Chưa bật cập nhật từ xa", "amber"]
    : busy ? [(job && job.label) + "…", "blue"]
    : st.staged ? ["Đã tải xong — chờ thời điểm an toàn", "blue"]
    : conn.state === "err" ? ["Không kết nối được máy chủ phát hành", "red"]
    : upToDate ? ["Đã là bản mới nhất", "green"]
    : ptr ? ["Có phiên bản mới trên máy chủ", "amber"]
    : conn.state === "loading" ? ["Đang kiểm tra…", "blue"] : ["Chưa kiểm tra", "textDim"];
  const now = Date.now();
  const live = devices.filter(d => d.lastSeen && now - Date.parse(d.lastSeen) < 14 * 86400000).sort((a, b) => String(b.lastSeen).localeCompare(String(a.lastSeen)));
  const updated = live.filter(d => d.release === latestId), pending = live.filter(d => d.release !== latestId);
  const shown = devFilter === "ok" ? updated : devFilter === "old" ? pending : live;
  const repo = (() => { const m = /^https:\/\/([^.]+)\.github\.io\/([^/]+)\//.exec(info.baseUrl || ""); return m ? "https://github.com/" + m[1] + "/" + m[2] + "/actions/workflows/" : ""; })();
  const histRemote = (remote && remote.history || []).filter(h => h.channel === ch).slice(0, 10);
  const histLocal = (st && st.history || []).slice(0, 10);
  const notes = (ptr && ptr.notes && ptr.notes.length ? ptr.notes : st && st.staged && st.staged.notes) || [];
  const notesFor = ptr ? ptr : st && st.staged;
  const dataView = amgSyncView(rt, now);
  const platformName = info.platform === "electron" ? "Windows (EXE)" : info.platform === "android" ? "Android (APK)" : "Trình duyệt / PWA";
  const isWeb = info.platform === "web" || !info.platform;
  const connTone = conn.state === "ok" ? "green" : conn.state === "err" ? "red" : conn.state === "loading" ? "blue" : "textFaint";
  const dataTone = { online: "green", syncing: "blue", connecting: "amber", offline: "red", error: "red", attention: "amber" }[dataView.phase] || "textFaint";
  const rollbackWhy = !OTA || disabled ? "Cập nhật từ xa chưa bật" : isWeb ? "Trình duyệt/PWA không hỗ trợ quay lại cục bộ — dùng workflow ota-rollback cho toàn đội" : !(st && st.active) ? "Đang ở phiên bản đóng gói sẵn — không có bản trước" : "";

  return ucH("div", { className: "uc-root", "data-testid": "update-center" },
    /* ===== Đầu trang ===== */
    ucH("section", { className: "uc-hero", "aria-label": "Trung tâm cập nhật" },
      ucH("div", { className: "uc-hero-l" },
        ucH(AmgBrandLogo, { height: 64 }),
        ucH("div", { className: "uc-hero-t" },
          ucH("div", { className: "uc-eyebrow" }, "AOMAGA VIỆT NAM · MES"),
          ucH("h2", { className: "mes-display" }, "TRUNG TÂM CẬP NHẬT"),
          ucH("div", { className: "uc-badge", role: "status", "aria-live": "polite", "data-testid": "uc-status" }, ucH("span", { className: "uc-badge-dot" + (busy || conn.state === "loading" ? " is-busy" : ""), style: { background: COLORS[badge[1]] || "#fff" } }), badge[0]))),
      ucH("div", { className: "uc-hero-a" },
        ucH(Button, { variant: "primary", onClick: doCheck, disabled: busy || disabled, "data-testid": "uc-check" }, busy && job && job.label === "Kiểm tra cập nhật" ? ucH(Loader2, { size: 15, className: "ov-spin" }) : ucH(RefreshCw, { size: 15 }), " Kiểm tra ngay"),
        ucH(Button, { onClick: doApply, disabled: !canApply, title: canApply ? "" : "Chưa có bản nào được tải sẵn — bấm \"Kiểm tra ngay\" trước", "data-testid": "uc-apply" }, ucH(Download, { size: 15 }), " Cập nhật ngay"))),

    /* ===== Thẻ phiên bản ===== */
    ucH("div", { className: "uc-grid" },
      ucH(UcStat, { label: "Phiên bản hiện tại", icon: Tag_ucIcon, value: "v" + (cur.version || info.version || "—"), mono: true, sub: (cur.id || info.id || "") + (info.builtAt ? " · dựng " + ucFmt(info.builtAt) : "") }),
      ucH(UcStat, { label: "Phiên bản mới nhất", icon: Sparkles, value: ptr ? "v" + ptr.version : "—", mono: true, tone: ptr ? (upToDate ? "green" : "amber") : "textFaint", sub: ptr ? (upToDate ? "Trùng bản đang dùng" : ptr.id) : (conn.err ? "Lỗi: " + conn.err : conn.state === "loading" ? "Đang đọc máy chủ…" : "Chưa đọc được máy chủ phát hành") }),
      ucH(UcStat, { label: "Ngày phát hành", icon: CalendarDays, value: ptr ? ucFmt(ptr.issuedAt) : "—", sub: ptr ? "Kênh " + UC_CH_LABEL[ch] : "" }),
      ucH(UcStat, { label: "Kênh cập nhật", icon: ShieldCheck, value: ch === "staging" ? "Beta" : "Stable", sub: ch === "staging" ? "Thử nghiệm (staging)" : "Chính thức" })),

    /* ===== Kết nối ===== */
    ucH(UcPanel, { title: "Trạng thái kết nối", icon: ServerIcon },
      ucH("div", { className: "uc-kvgrid" },
        ucH(UcKv, { k: "Máy chủ phát hành" }, ucH(UcDot, { tone: connTone }), conn.state === "ok" ? "Kết nối tốt" : conn.state === "err" ? "Lỗi — " + conn.err : conn.state === "loading" ? "Đang kết nối…" : "Chưa kiểm tra", ucH("small", null, conn.at ? " · " + ucAgo(conn.at) : "")),
        ucH(UcKv, { k: "Máy chủ dữ liệu (Firebase)" }, ucH(UcDot, { tone: dataTone }), dataView.phase === "online" ? "Online" : dataView.label, ucH("small", null, " · " + (dataView.sub || ""))),
        ucH(UcKv, { k: "Nền tảng" }, platformName + (info.shell ? " · bộ cài " + info.shell : "")),
        ucH(UcKv, { k: "Lần kiểm tra cuối" }, st && st.lastCheck ? ucFmtMs(st.lastCheck) : conn.at ? ucFmtMs(conn.at) : "—"),
        ucH(UcKv, { k: "Điều kiện đổi phiên bản" }, safety.safe ? [ucH(UcDot, { key: "d", tone: "green" }), "An toàn — có thể cập nhật"] : [ucH(UcDot, { key: "d", tone: "amber" }), safety.reasons.length ? safety.reasons.join("; ") : "Chưa sẵn sàng"])),
      st && st.lastError ? ucH("div", { className: "uc-msg uc-msg--err", role: "alert" }, ucH(AlertTriangle, { size: 15 }), ucH("span", null, "Lỗi cập nhật gần nhất: " + st.lastError)) : null,
      st && st.quarantined && st.quarantined.length ? ucH("div", { className: "uc-msg uc-msg--warn" }, ucH(AlertTriangle, { size: 15 }), ucH("span", null, "Bản bị tự động bỏ vì lỗi trên thiết bị này: " + st.quarantined.map(q => q.version + " (" + q.reason + ")").join("; "))) : null,
      disabled ? ucH("div", { className: "uc-msg uc-msg--warn" }, ucH(Info, { size: 15 }), ucH("span", null, "Cập nhật từ xa chưa được bật trong bộ cài này (thiếu địa chỉ máy chủ hoặc khóa công khai). Phiên bản hiển thị chỉ để tham khảo.")) : null),

    ucH(UcForcePanel, null),

    /* ===== Tiến trình / kết quả ===== */
    job || res ? ucH("section", { className: "mes-card uc-panel uc-job", "aria-live": "polite", "data-testid": "uc-job" },
      job ? ucH("div", { className: "uc-pb" },
        ucH("div", { className: "uc-job-h" }, ucH("b", null, job.label), job.busy ? ucH("span", { className: "uc-job-n" }, "Đang xử lý…") : null),
        job.busy ? ucH("div", { className: "uc-bar", role: "progressbar", "aria-label": "Đang xử lý" }, ucH("i", null)) : null,
        ucH("ol", { className: "uc-steps" }, job.steps.map((s, i) => ucH("li", { key: i, className: "uc-step uc-step--" + s.state }, ucH("span", { className: "uc-step-i", "aria-hidden": "true" }, s.state === "ok" ? "✓" : s.state === "err" ? "✕" : s.state === "warn" ? "!" : s.state === "run" ? "…" : i + 1), s.label)))) : null,
      res ? ucH("div", { className: "uc-pb uc-pb--res" }, ucH("div", { className: "uc-msg uc-msg--" + res.tone, role: res.tone === "err" ? "alert" : "status", "data-testid": "uc-result" }, ucH(res.tone === "ok" ? CheckCircle2 : AlertTriangle, { size: 16 }), ucH("span", null, res.text, ucH("small", { className: "uc-msg-t" }, " " + ucFmtMs(res.at))), ucH("button", { type: "button", className: "mes-iconbtn", "aria-label": "Ẩn thông báo", onClick: () => { setRes(null); if (!busy) setJob(null); } }, ucH(X, { size: 14 })))) : null) : null,

    /* ===== Nội dung thay đổi + Điều khiển ===== */
    ucH("div", { className: "uc-cols" },
      ucH(UcPanel, { title: "Nội dung thay đổi", icon: Sparkles, note: notesFor ? "v" + notesFor.version : "" },
        notes.length ? ucH(UcNoteList, { notes }) : ucH("div", { className: "uc-empty" }, ptr ? "Phiên bản này không kèm ghi chú thay đổi." : "Chưa có thông tin phiên bản mới từ máy chủ phát hành.")),
      ucH(UcPanel, { title: "Điều khiển cập nhật", icon: Cog },
        ucH("div", { className: "uc-ctl" },
          ucH("div", { className: "uc-ctl-row" },
            ucH("div", { className: "uc-ctl-t" }, ucH("b", null, "Kênh nhận cập nhật"), ucH("small", null, isWeb ? "Bản web cố định theo kênh triển khai; đổi kênh áp dụng cho EXE/APK." : "Beta nhận bản thử nghiệm trước khi phát hành chính thức.")),
            ucH("div", { className: "uc-seg", role: "group", "aria-label": "Kênh cập nhật" }, ["stable", "staging"].map(k => ucH("button", { key: k, type: "button", className: ch === k ? "is-on" : "", "aria-pressed": ch === k, disabled: busy || disabled || isWeb, onClick: () => doChannel(k), "data-channel": k }, k === "stable" ? "Stable" : "Beta")))),
          ucH("div", { className: "uc-ctl-row" },
            ucH("div", { className: "uc-ctl-t" }, ucH("b", null, "Báo mọi thiết bị kiểm tra"), ucH("small", null, "Gửi lệnh qua Firebase; thiết bị chỉ đổi phiên bản khi an toàn.")),
            ucH(Button, { onClick: doNudge, disabled: busy || !OTA, "data-testid": "uc-nudge" }, "Gửi lệnh")),
          ucH("div", { className: "uc-ctl-row" },
            ucH("div", { className: "uc-ctl-t" }, ucH("b", null, "Quay lại bản trước (máy này)"), ucH("small", null, rollbackWhy || "Khôi phục phiên bản trước đó của thiết bị này. Dữ liệu không bị ảnh hưởng.")),
            ucH(Button, { variant: "danger", onClick: doRollback, disabled: busy || !!rollbackWhy, title: rollbackWhy, "data-testid": "uc-rollback" }, "Quay lại")),
          ucH("div", { className: "uc-hint" }, "Triển khai chính thức = đẩy code lên nhánh main (tự kiểm thử → staging → stable). Quay lại TOÀN BỘ thiết bị: chạy workflow ",
            repo ? ucH("a", { href: repo + "ota-rollback.yml", target: "_blank", rel: "noreferrer" }, "ota-rollback") : "ota-rollback",
            " trên GitHub Actions (chọn mã bản cần quay về).")))),

    /* ===== Thiết bị ===== */
    ucH(UcPanel, { title: "Thiết bị", icon: Users, note: live.length + " thiết bị trong 14 ngày", className: "uc-devs",
      action: ucH("div", { className: "uc-seg", role: "group", "aria-label": "Lọc thiết bị" },
        [["all", "Tất cả " + live.length], ["ok", "Đã cập nhật " + updated.length], ["old", "Chưa cập nhật " + pending.length]].map(([k, l]) => ucH("button", { key: k, type: "button", className: devFilter === k ? "is-on" : "", "aria-pressed": devFilter === k, onClick: () => setDevFilter(k) }, l))) },
      devErr ? ucH("div", { className: "uc-msg uc-msg--err", role: "alert" }, ucH(AlertTriangle, { size: 15 }), ucH("span", null, "Không đọc được danh sách thiết bị: " + devErr)) : null,
      !ptr && live.length ? ucH("div", { className: "uc-hint" }, "Chưa đọc được phiên bản mới nhất nên chưa phân loại \"đã/chưa cập nhật\" chính xác.") : null,
      shown.length ? ucH("div", { className: "uc-devlist" },
        ucH("div", { className: "uc-dev uc-dev--h", "aria-hidden": "true" }, ["Thiết bị", "Nền tảng", "Phiên bản", "Người dùng", "Lần cuối thấy", "Trạng thái"].map(t => ucH("span", { key: t }, t))),
        shown.map(d => ucH("div", { key: d.id, className: "uc-dev" },
          ucH("span", { className: "uc-dev-id mes-mono", "data-l": "Thiết bị" }, String(d.id).slice(-8)),
          ucH("span", { "data-l": "Nền tảng" }, d.label || d.platform || "—"),
          ucH("span", { "data-l": "Phiên bản" }, "v" + (d.version || "?") + (d.channel === "staging" ? " (beta)" : "")),
          ucH("span", { "data-l": "Người dùng" }, d.user || "—"),
          ucH("span", { "data-l": "Lần cuối thấy" }, ucFmt(d.lastSeen)),
          ucH("span", { "data-l": "Trạng thái", className: "uc-dev-st" }, ptr ? ucH(Badge, { color: d.release === latestId ? COLORS.green : COLORS.amber }, d.release === latestId ? "Đã cập nhật" : "Chưa cập nhật") : ucH(Badge, null, "Chưa xác định"), d.force && d.force !== "idle" ? ucH(Badge, { color: d.force === "error" ? COLORS.red : COLORS.blue }, { locked: "Đang khóa chờ cập nhật", updating: "Đang cập nhật", error: "Cập nhật lỗi" }[d.force] || d.force) : null, d.healthy === false ? ucH(Badge, { color: COLORS.red }, "Đang thử") : null))))
        : ucH("div", { className: "uc-empty" }, live.length ? "Không có thiết bị nào thuộc nhóm này." : "Chưa có thiết bị nào báo cáo (thiết bị gửi báo cáo sau khoảng 12 giây khi mở ứng dụng, rồi 30 phút một lần).")),

    /* ===== Lịch sử ===== */
    ucH("div", { className: "uc-cols" },
      ucH(UcPanel, { title: "Lịch sử phát hành (máy chủ)", icon: History, note: "Kênh " + (ch === "staging" ? "Beta" : "Stable") },
        histRemote.length ? ucH("ol", { className: "uc-tl" }, histRemote.map((h, i) => ucH("li", { key: i },
          ucH("div", { className: "uc-tl-h" }, ucH("b", { className: "mes-mono" }, "v" + h.version), ucH(Badge, { color: h.reason === "rollback" ? COLORS.red : COLORS.green }, h.reason === "rollback" ? "QUAY LẠI" : "Triển khai"), ucH("small", null, ucFmt(h.ts))),
          h.notes && h.notes.length ? ucH("div", { className: "uc-tl-n" }, ucH(UcNoteList, { notes: h.notes, limit: 4 })) : null))) : ucH("div", { className: "uc-empty" }, conn.state === "err" ? "Không đọc được lịch sử từ máy chủ phát hành." : "Chưa có lịch sử phát hành.")),
      ucH(UcPanel, { title: "Lịch sử trên thiết bị này", icon: ClockIcon },
        histLocal.length ? ucH("ol", { className: "uc-tl" }, histLocal.map((h, i) => ucH("li", { key: i },
          ucH("div", { className: "uc-tl-h" }, ucH("b", null, h.type + (h.version ? " v" + h.version : "")), ucH("small", null, ucFmtMs(h.ts))),
          h.note ? ucH("div", { className: "uc-tl-n" }, h.note) : null))) : ucH("div", { className: "uc-empty" }, "Chưa có sự kiện cập nhật nào trên thiết bị này."))),

    ucH(ReleaseEditor, null),

    ucH(AmgAppInfo, null));
}
// Biểu tượng nhãn phiên bản (dùng icon sẵn có để không thêm tài nguyên mới)
const Tag_ucIcon = props => ucH(Gauge, props);

/* Thông tin ứng dụng + bản quyền — dùng chung (Trung tâm cập nhật, Quản trị). Dữ liệu từ AMG_OTA.info() / AMG_CONFIG. */
function AmgAppInfo() {
  const OTA = window.AMG_OTA, info = OTA ? OTA.info() : {};
  const ver = info.version || (typeof AMG_CONFIG !== "undefined" ? AMG_CONFIG.version : "—");
  return ucH("section", { className: "mes-card uc-about", "aria-label": "Thông tin ứng dụng" },
    ucH(AmgBrandLogo, { height: 44 }),
    ucH("div", { className: "uc-about-t" },
      ucH("b", null, "AOMAGA MES · Phần mềm quản lý sản xuất"),
      ucH("span", null, "Phiên bản v" + ver + (info.id && info.id !== "dev" ? " (" + info.id + ")" : "") + (info.commit && info.commit !== "dev" ? " · commit " + String(info.commit).slice(0, 7) : "")),
      ucH("span", null, "© " + new Date().getFullYear() + " AOMAGA VIỆT NAM. Bảo lưu mọi quyền.")));
}
