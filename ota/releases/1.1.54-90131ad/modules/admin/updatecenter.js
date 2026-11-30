/* Trung tâm cập nhật (Update Center) — thẻ trong trang Quản trị (chỉ Admin thấy vì AdminPage chỉ mở cho Admin).
   Hiển thị: phiên bản hiện tại/mới nhất, ngày phát hành, nội dung thay đổi, trạng thái triển khai, thiết bị đã/chưa cập nhật, lịch sử.
   Nút: kiểm tra ngay, thông báo mọi thiết bị kiểm tra ngay, cập nhật ngay (khi an toàn), quay lại phiên bản trước (thiết bị này), đổi kênh.
   Quay lại TOÀN ĐỘI và triển khai chính thức do GitHub Actions thực hiện (có chữ ký số) — giao diện chỉ dẫn tới workflow, không giữ khoá ký. */
function UpdateCenterCard() {
  const OTA = window.AMG_OTA;
  const { askConfirm } = useDialog();
  const [st, setSt] = useState(OTA ? OTA.getState() : {});
  const [remote, setRemote] = useState(null);
  const [remoteErr, setRemoteErr] = useState("");
  const [devices, setDevices] = useState([]);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const ch = (st && st.channel) || "stable";
  useEffect(() => OTA ? OTA.subscribe(setSt) : undefined, []); // eslint-disable-line
  function loadRemote() {
    if (!OTA) return;
    OTA.fetchRemote(ch).then(r => { setRemote(r); setRemoteErr(""); }).catch(e => { setRemote(null); setRemoteErr("Chưa đọc được máy chủ phát hành: " + (e && e.message ? e.message : e)); });
  }
  useEffect(() => { loadRemote(); const t = setInterval(loadRemote, 60000); return () => clearInterval(t); }, [ch]); // eslint-disable-line
  useEffect(() => {
    let un = null;
    try { un = window.__db.collection("ota_devices").onSnapshot(s => setDevices(s.docs.map(d => Object.assign({ id: d.id }, d.data()))), () => {}); } catch (e) { /* chưa có dữ liệu */ }
    return () => { try { un && un(); } catch (e) { /* bỏ qua */ } };
  }, []);
  async function run(label, fn) {
    setBusy(true); setMsg(label + "...");
    try { const r = await fn(); setMsg(describe(r)); loadRemote(); } catch (e) { setMsg("Lỗi: " + (e && e.message ? e.message : e)); } finally { setBusy(false); }
  }
  function describe(r) {
    if (!r) return "Xong.";
    switch (r.status) {
      case "staged": return "Đã tải phiên bản mới. Sẽ tự áp dụng khi an toàn (hoặc bấm \"Cập nhật ngay\").";
      case "up-to-date": return "Đang là phiên bản mới nhất.";
      case "unsafe": return "Chưa thể đổi phiên bản: " + (r.reasons || []).join("; ") + ".";
      case "applied": return "Đang chuyển sang phiên bản mới...";
      case "rolled-back": return "Đã quay lại phiên bản trước.";
      case "already-bundled": return "Đang ở phiên bản đóng gói sẵn trong bộ cài — không còn bản trước để quay lại.";
      case "shell-too-old": return "Phiên bản mới cần bộ cài EXE/APK mới hơn — hãy cài lại bộ cài mới một lần.";
      case "quarantined": return "Bản mới nhất từng lỗi trên thiết bị này nên bị bỏ qua.";
      case "rejected-replay": return "Máy chủ gửi thông tin cũ hơn đã biết — bị từ chối vì an toàn.";
      case "error": return "Không cập nhật được: " + (r.error || (r.state && r.state.lastError) || "kiểm tra kết nối mạng") + ".";
      case "disabled": return "Cập nhật từ xa chưa được bật trong bộ cài này (thiếu địa chỉ máy chủ hoặc khoá công khai).";
      case "unsupported": return "Thiết bị/trình duyệt này không hỗ trợ.";
      default: return "Xong (" + r.status + ").";
    }
  }
  const info = OTA ? OTA.info() : {};
  const cur = (st && st.current) || {};
  const ptr = remote && remote.pointer;
  const latestId = ptr ? ptr.id : "";
  const upToDate = !!(ptr && cur.id && ptr.id === cur.id);
  const fmt = iso => { try { return iso ? new Date(iso).toLocaleString("vi-VN") : "—"; } catch (e) { return iso || "—"; } };
  const now = Date.now();
  const live = devices.filter(d => d.lastSeen && now - Date.parse(d.lastSeen) < 14 * 86400000);
  const updated = live.filter(d => d.release === latestId), pending = live.filter(d => d.release !== latestId);
  const repo = (() => { const m = /^https:\/\/([^.]+)\.github\.io\/([^/]+)\//.exec(info.baseUrl || ""); return m ? "https://github.com/" + m[1] + "/" + m[2] + "/actions/workflows/" : ""; })();
  const histRemote = (remote && remote.history || []).filter(h => h.channel === ch).slice(0, 10);
  const cardStyle = { padding: 16, marginBottom: 24 };
  const row = (k, v) => /*#__PURE__*/React.createElement("div", { style: { display: "flex", gap: 8, fontSize: FZ(13), marginBottom: 4 } }, /*#__PURE__*/React.createElement("span", { style: { color: COLORS.textDim, minWidth: 150 } }, k), /*#__PURE__*/React.createElement("span", { style: { fontWeight: 600 } }, v));
  const statusBadge = !OTA ? ["Chưa nạp", COLORS.red] : !st || st.enabled === false ? ["Chưa bật cập nhật từ xa", COLORS.amber] : st.staged ? ["Đã tải xong — chờ thời điểm an toàn", COLORS.blue] : upToDate ? ["Đã là bản mới nhất", COLORS.green] : ptr ? ["Có phiên bản mới trên máy chủ", COLORS.amber] : ["Chưa kiểm tra", COLORS.textDim];
  return /*#__PURE__*/React.createElement(React.Fragment, null,
    /*#__PURE__*/React.createElement(SectionHeading, { eyebrow: "Phần mềm", title: "Trung tâm cập nhật", icon: RefreshCw, iconColor: COLORS.blue }),
    /*#__PURE__*/React.createElement("div", { className: "mes-card", style: cardStyle },
      /*#__PURE__*/React.createElement("div", { style: { display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap", marginBottom: 10 } },
        /*#__PURE__*/React.createElement("div", null,
          row("Phiên bản hiện tại", "v" + (cur.version || info.version) + "  (" + (cur.id || info.id) + ")"),
          row("Nền tảng", (info.platform === "electron" ? "Windows (EXE)" : info.platform === "android" ? "Android (APK)" : "Trình duyệt/PWA") + (info.shell ? " · bộ cài " + info.shell : "")),
          row("Kênh nhận cập nhật", ch === "staging" ? "staging (thử nghiệm)" : "stable (chính thức)"),
          row("Phiên bản mới nhất", ptr ? "v" + ptr.version + "  (" + ptr.id + ")" : (remoteErr || "—")),
          row("Ngày phát hành", ptr ? fmt(ptr.issuedAt) : "—"),
          st && st.lastError ? row("Lỗi gần nhất", st.lastError) : null),
        /*#__PURE__*/React.createElement(Badge, { color: statusBadge[1] }, statusBadge[0])),
      ptr && ptr.notes && ptr.notes.length ? /*#__PURE__*/React.createElement("div", { style: { fontSize: FZ(13), marginBottom: 10 } }, /*#__PURE__*/React.createElement("b", null, "Nội dung thay đổi"), /*#__PURE__*/React.createElement("ul", { style: { margin: "4px 0 0 18px" } }, ptr.notes.map((n, i) => /*#__PURE__*/React.createElement("li", { key: i }, n)))) : null,
      st && st.quarantined && st.quarantined.length ? /*#__PURE__*/React.createElement("div", { style: { color: COLORS.red, fontSize: FZ(13), marginBottom: 8 } }, "Bản đã bị tự động bỏ vì lỗi trên thiết bị này: " + st.quarantined.map(q => q.version + " (" + q.reason + ")").join("; ")) : null,
      /*#__PURE__*/React.createElement("div", { style: { display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" } },
        /*#__PURE__*/React.createElement(Button, { onClick: () => run("Đang kiểm tra", () => OTA.check()), disabled: busy || !OTA }, /*#__PURE__*/React.createElement(RefreshCw, { size: 14 }), " Kiểm tra ngay"),
        /*#__PURE__*/React.createElement(Button, { onClick: () => run("Đang cập nhật", () => OTA.applyNow()), disabled: busy || !st || !st.staged }, "Cập nhật ngay"),
        /*#__PURE__*/React.createElement(Button, { onClick: () => run("Đang gửi lệnh", async () => { const ok = await OTA.nudgeAll(); return { status: ok ? "up-to-date" : "error", error: "không gửi được (mất mạng?)" }; }), disabled: busy || !OTA }, "Báo mọi thiết bị kiểm tra ngay"),
        /*#__PURE__*/React.createElement(Button, { onClick: async () => { if (await askConfirm("Quay lại phiên bản trước trên thiết bị này? Dữ liệu không bị ảnh hưởng.", { confirmLabel: "Quay lại" })) run("Đang quay lại", () => OTA.rollback()); }, disabled: busy || !st || st.enabled === false || !(st.active) }, "Quay lại bản trước (máy này)"),
        /*#__PURE__*/React.createElement("select", { value: ch, disabled: busy || !st || st.enabled === false || !OTA || info.platform === "web", onChange: e => run("Đổi kênh", async () => { await OTA.setChannel(e.target.value); return { status: "up-to-date" }; }), style: { padding: 6, borderRadius: 6 } },
          /*#__PURE__*/React.createElement("option", { value: "stable" }, "Kênh stable (chính thức)"), /*#__PURE__*/React.createElement("option", { value: "staging" }, "Kênh staging (thử nghiệm)"))),
      msg ? /*#__PURE__*/React.createElement("div", { style: { marginTop: 8, fontSize: FZ(13), color: COLORS.textDim } }, msg) : null,
      /*#__PURE__*/React.createElement("div", { style: { marginTop: 10, fontSize: FZ(12), color: COLORS.textDim } },
        "Triển khai chính thức = đẩy code lên nhánh main (tự kiểm thử → staging → stable). Quay lại TOÀN BỘ thiết bị: chạy workflow ",
        repo ? /*#__PURE__*/React.createElement("a", { href: repo + "ota-rollback.yml", target: "_blank", rel: "noreferrer" }, "ota-rollback") : "ota-rollback",
        " trên GitHub Actions (chọn mã bản cần quay về). Thiết bị chỉ đổi phiên bản khi không còn dữ liệu chưa gửi hoặc hộp thoại nhập liệu.")),
    /*#__PURE__*/React.createElement("div", { className: "mes-card", style: cardStyle },
      /*#__PURE__*/React.createElement("div", { style: { fontWeight: 700, fontSize: FZ(14), marginBottom: 6 } }, "Thiết bị đang dùng (14 ngày gần đây): " + live.length + " · đã cập nhật " + updated.length + " · chưa cập nhật " + pending.length),
      live.length ? /*#__PURE__*/React.createElement("div", { style: { overflowX: "auto" } }, /*#__PURE__*/React.createElement("table", { className: "mes-table" },
        /*#__PURE__*/React.createElement("thead", null, /*#__PURE__*/React.createElement("tr", null, ["Thiết bị", "Nền tảng", "Phiên bản", "Người dùng", "Lần cuối thấy", "Trạng thái"].map(h => /*#__PURE__*/React.createElement("th", { key: h }, h)))),
        /*#__PURE__*/React.createElement("tbody", null, live.sort((a, b) => String(b.lastSeen).localeCompare(String(a.lastSeen))).map(d => /*#__PURE__*/React.createElement("tr", { key: d.id },
          /*#__PURE__*/React.createElement("td", { className: "mes-mono" }, String(d.id).slice(-8)), /*#__PURE__*/React.createElement("td", null, d.label || d.platform), /*#__PURE__*/React.createElement("td", null, "v" + d.version + (d.channel === "staging" ? " (staging)" : "")),
          /*#__PURE__*/React.createElement("td", null, d.user || "—"), /*#__PURE__*/React.createElement("td", null, fmt(d.lastSeen)),
          /*#__PURE__*/React.createElement("td", null, /*#__PURE__*/React.createElement(Badge, { color: d.release === latestId ? COLORS.green : COLORS.amber }, d.release === latestId ? "Đã cập nhật" : "Chưa cập nhật"), d.healthy === false ? /*#__PURE__*/React.createElement(Badge, { color: COLORS.red }, "Đang thử") : null)))))) : /*#__PURE__*/React.createElement("div", { style: { fontSize: FZ(13), color: COLORS.textDim } }, "Chưa có thiết bị nào báo cáo (thiết bị gửi báo cáo sau khoảng 12 giây khi mở ứng dụng, rồi 30 phút một lần).")),
    /*#__PURE__*/React.createElement("div", { className: "mes-card", style: cardStyle },
      /*#__PURE__*/React.createElement("div", { style: { fontWeight: 700, fontSize: FZ(14), marginBottom: 6 } }, "Lịch sử cập nhật"),
      /*#__PURE__*/React.createElement("div", { style: { fontSize: FZ(12), color: COLORS.textDim, marginBottom: 6 } }, "Phát hành (máy chủ)"),
      histRemote.length ? histRemote.map((h, i) => /*#__PURE__*/React.createElement("div", { key: i, style: { fontSize: FZ(13), marginBottom: 3 } }, fmt(h.ts) + " · v" + h.version + " (" + h.id + ") · " + (h.reason === "rollback" ? "QUAY LẠI" : "triển khai") + (h.notes && h.notes[0] ? " · " + h.notes[0] : ""))) : /*#__PURE__*/React.createElement("div", { style: { fontSize: FZ(13), color: COLORS.textDim } }, "—"),
      /*#__PURE__*/React.createElement("div", { style: { fontSize: FZ(12), color: COLORS.textDim, margin: "10px 0 6px" } }, "Trên thiết bị này"),
      st && st.history && st.history.length ? st.history.slice(0, 10).map((h, i) => /*#__PURE__*/React.createElement("div", { key: i, style: { fontSize: FZ(13), marginBottom: 3 } }, fmt(new Date(h.ts).toISOString()) + " · " + h.type + (h.version ? " v" + h.version : "") + (h.note ? " · " + h.note : ""))) : /*#__PURE__*/React.createElement("div", { style: { fontSize: FZ(13), color: COLORS.textDim } }, "—")));
}
