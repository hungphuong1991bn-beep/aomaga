/* ===================== KHỞI TẠO HỆ THỐNG ĐÚNG MỘT LẦN (v60) =====================
   Nguyên nhân gốc của lỗi "xóa hết rồi dữ liệu mẫu/đơn cũ tự quay lại": trạng thái "đã khởi tạo" được suy ra từ việc DANH SÁCH TRỐNG.
   Nay trạng thái khởi tạo là một bản ghi BỀN VỮNG trên máy chủ: /amg/meta/system { initialized: true, ... }.
   - Đã có cờ → KHÔNG gieo bất cứ thứ gì, dù danh sách đơn/máy/tài khoản đang trống (Admin chủ động xóa hết ≠ chưa khởi tạo).
   - Thiết bị đã có bộ nhớ đệm → không gieo; chỉ (khi máy chủ đã xác nhận) bổ sung cờ nếu máy chủ cũ chưa có.
   - Thiết bị mới → CHỜ bản đầy đủ từ máy chủ; máy chủ đã có dữ liệu thì chỉ ghi cờ (nhận diện hệ thống đang chạy), KHÔNG gieo.
   - Chỉ khi máy chủ xác nhận hoàn toàn trống VÀ chưa có cờ (lần khởi tạo thật sự đầu tiên) mới gieo danh mục nền (máy, tài khoản đầu tiên) rồi ghi cờ CÙNG lượt ghi.
   - Đơn hàng/nhân sự/phế liệu mẫu không bao giờ tự gieo vào máy chủ dùng chung (chỉ nhập tay từ trang Quản trị, và bỏ qua đơn đã có dấu xóa). */
async function amgSeedSystemOnce(opts) {
  opts = opts || {};
  try {
    if (!window.__isOfflineDb) return "skip";
    if (window.__isRtdb) {
      if (!opts.afterServer && window.__rtdbHasCache && window.__rtdbHasCache()) {
        // Đã từng đồng bộ: mở ngay (kể cả mất mạng), không gieo. Khi máy chủ xác nhận thì bổ sung cờ nếu thiếu.
        if (window.__rtdbWaitServer) window.__rtdbWaitServer(60000).then(ok => { if (ok) amgSeedSystemOnce({ afterServer: true }); }).catch(() => {});
        return "cached";
      }
      if (!opts.afterServer && window.__rtdbWaitServer) { const confirmed = await window.__rtdbWaitServer(10000); if (!confirmed) return "no-server"; }
    }
    const flag = await db.collection("meta").doc("system").get();
    if (flag.exists()) return "initialized";
    const cols = [FS.orders, FS.machines, FS.users, FS.staff, FS.scrap, "productionRuns"];
    let anyData = false;
    for (const c of cols) { if ((await db.collection(c).get()).docs.length > 0) { anyData = true; break; } }
    const batch = db.batch();
    // cờ khởi tạo: ghi CÙNG lượt với dữ liệu nền
    const u = window.__AMG_USER;
    const seed = !anyData && !opts.afterServer; // máy chủ đã có dữ liệu (hệ thống đang chạy từ bản cũ) → chỉ ghi cờ
    if (seed) {
      genMachineSeed().forEach(m => batch.set(db.collection(FS.machines).doc(m.id), m));
      DEFAULT_USERS.forEach(x => { const { pwHash, ...profile } = x; batch.set(db.collection(FS.users).doc(x.username), profile); });
      // Chế độ tài khoản cục bộ một-máy (không có máy chủ chung): gieo thêm dữ liệu mẫu để giao diện không trống.
      if (!window.__isRtdb) {
        SEED_ORDERS.forEach(o => batch.set(db.collection(FS.orders).doc(o.id), o));
        SEED_STAFF.forEach(x => batch.set(db.collection(FS.staff).doc(x.id), x));
        SEED_SCRAP.forEach(x => batch.set(db.collection(FS.scrap).doc(x.id), x));
      }
    }
    batch.set(db.collection("meta").doc("system"), { initialized: true, initializedAt: new Date().toISOString(), initializedBy: (u && (u.username || u.fullName)) || "system", seeded: seed, schema: 60 });
    await batch.commit();
    return seed ? "seeded" : "adopted";
  } catch (e) {
    console.warn("Khởi tạo hệ thống:", e && e.message ? e.message : e); // không ném lỗi: không được làm sập ứng dụng, và không gieo gì khi không chắc chắn
    return "error";
  }
}
/* ===================== APP DATA HOOK ===================== */
function useAppData() {
  const [ready, setReady] = React.useState(false);
  const [users, setUsers] = React.useState([]);
  const [orders, setOrders] = React.useState([]);
  const [machines, setMachines] = React.useState([]);
  const [staff, setStaff] = React.useState([]);
  const [scrap, setScrap] = React.useState([]);
  const [auditLog, setAuditLog] = React.useState([]);
  const [attendance, setAttendance] = React.useState({});
  const [certificates, setCertificates] = React.useState([]);
  const [certFolders, setCertFolders] = React.useState([]);
  const [storageError] = React.useState(false);
  // v60: việc khởi tạo hệ thống nằm ở hàm toàn cục amgSeedSystemOnce (kiểm thử được, không phụ thuộc React).
  const seedIfEmptyOffline = React.useCallback(() => amgSeedSystemOnce(), []);

  React.useEffect(() => {
    let n = 0;
    const total = 8;
    const done = () => {
      n++;
      if (n >= total) setReady(true);
    };
    let cancelled = false;
    let unsubs = [];
    seedIfEmptyOffline().finally(() => {
      if (cancelled) return;
      unsubs = [amgSnapDedup(db.collection(FS.orders), s => {
      // Sắp xếp phía client (không dùng orderBy("createdAt") của Firestore) vì
      // Firestore sẽ ÂM THẦM LOẠI BỎ khỏi kết quả bất kỳ document nào thiếu đúng
      // trường đang orderBy — mà _batch()/persistOrders chỉ ghi "updatedAt", không
      // ghi "createdAt", nên đơn hàng mới thêm sẽ biến mất hoàn toàn khỏi danh sách.
      const list = s.docs.map(d => ({
        id: d.id,
        ...d.data()
      }));
      list.sort((a, b) => {
        const ta = a.createdAt?.toMillis ? a.createdAt.toMillis() : new Date(a.createdAt || a.orderDate || 0).getTime();
        const tb = b.createdAt?.toMillis ? b.createdAt.toMillis() : new Date(b.createdAt || b.orderDate || 0).getTime();
        return tb - ta;
      });
      setOrders(list);
      done();
    }, () => done()), amgSnapDedup(db.collection(FS.staff), s => {
      // Tương tự: không dùng orderBy("team") vì Firestore sẽ loại bỏ nhân sự
      // thiếu trường "team" khỏi kết quả — sắp xếp phía client thay vào đó.
      const list = s.docs.map(d => ({
        id: d.id,
        ...d.data()
      }));
      list.sort((a, b) => (a.team || "").localeCompare(b.team || ""));
      setStaff(list);
      done();
    }, () => done()), amgSnapDedup(db.collection(FS.machines), s => {
      setMachines(s.docs.map(d => ({
        id: d.id,
        ...d.data()
      })));
      done();
    }, () => done()), amgSnapDedup(db.collection(FS.scrap).orderBy("date", "desc"), s => {
      setScrap(s.docs.map(d => ({
        id: d.id,
        ...d.data()
      })));
      done();
    }, () => done()), amgSnapDedup((window.__isOfflineDb ? db.collection(FS.audit) : db.collection(FS.audit).where("ts", ">=", firebase.firestore.Timestamp.fromDate(amgWindowStart()))).orderBy("ts", "desc"), s => {
      // Giữ lại đúng 365 ngày gần nhất (không giới hạn số lượng bản ghi trong khoảng đó)
      const cutoff = Date.now() - 365 * 24 * 60 * 60 * 1000;
      const list = s.docs.map(d => ({
        ...d.data(),
        id: d.id
      })).filter(a => {
        const t = a.ts && typeof a.ts.toMillis === "function" ? a.ts.toMillis() : new Date(a.ts || 0).getTime();
        return isNaN(t) || t >= cutoff; // giữ lại cả bản ghi chưa có ts hợp lệ (tránh mất dữ liệu cũ vì lỗi định dạng)
      });
      setAuditLog(list);
      done();
    }, () => done()), amgSnapDedup(db.collection(FS.users), s => {
      setUsers(s.docs.map(d => ({
        id: d.id,
        uid: d.id,
        ...d.data()
      })));
      done();
    }, () => done()), amgSnapDedup(db.collection(FS.attendance), s => {
      const a = {};
      s.docs.forEach(d => {
        a[d.id] = d.data();
      });
      setAttendance(a);
      done();
    }, () => done()), amgSnapDedup(db.collection(FS.certificates), s => {
      const all = s.docs.map(d => ({
        id: d.id,
        ...d.data()
      }));
      // Tài liệu đặc biệt "_folders_meta" lưu danh sách thư mục — tách riêng, không hiện như 1 chứng chỉ
      const metaDoc = all.find(d => d.id === "_folders_meta");
      setCertFolders(metaDoc && Array.isArray(metaDoc.folders) ? metaDoc.folders : []);
      const list = all.filter(d => d.id !== "_folders_meta");
      list.sort((a, b) => (b.uploadedAt || "").localeCompare(a.uploadedAt || ""));
      setCertificates(list);
      done();
    }, () => done())];
    });
    return () => { cancelled = true; unsubs.forEach(u => u()); };
  }, []);

  // persist* = batch-write arrays → Firestore (giữ API compat với toàn bộ handlers)
  const _batch = async (col, arr) => {
    const batch = db.batch();
    arr.forEach(item => {
      const ref = db.collection(col).doc(item.id);
      batch.set(ref, {
        ...item,
        updatedAt: firebase.firestore.FieldValue.serverTimestamp()
      }, {
        merge: true
      });
    });
    return batch.commit();
  };
  const persistOrders = React.useCallback(arr => _batch(FS.orders, arr), []);
  const persistStaff = React.useCallback(arr => _batch(FS.staff, arr), []);
  const persistMachines = React.useCallback(arr => _batch(FS.machines, arr), []);
  const persistScrap = React.useCallback(arr => _batch(FS.scrap, arr), []);
  const persistUsers = React.useCallback(arr => _batch(FS.users, arr.map(u => ({
    ...u,
    id: u.uid || u.username || u.id
  }))), []);
  const persistAuditLog = React.useCallback(async arr => {
    const batch = db.batch();
    arr.slice(0, 20).forEach(e => {
      const ref = db.collection(FS.audit).doc(e.id);
      batch.set(ref, {
        ...e,
        ts: e.ts || firebase.firestore.FieldValue.serverTimestamp()
      }, {
        merge: true
      });
    });
    return batch.commit();
  }, []);
  const persistAttendance = React.useCallback(async obj => {
    const batch = db.batch();
    Object.entries(obj).forEach(([date, data]) => {
      const ref = db.collection(FS.attendance).doc(date);
      if (data && Object.keys(data).length > 0) batch.set(ref, data);else batch.delete(ref);
    });
    return batch.commit();
  }, []);
  const pushAudit = React.useCallback(async entry => {
    await db.collection(FS.audit).add({
      ...entry,
      ts: firebase.firestore.FieldValue.serverTimestamp()
    });
  }, []);
  const addCertificate = React.useCallback(async cert => {
    const id = cert.id || ("cert_" + Date.now() + "_" + Math.random().toString(36).slice(2, 8));
    await db.collection(FS.certificates).doc(id).set({
      ...cert,
      id,
      uploadedAt: cert.uploadedAt || new Date().toISOString()
    });
  }, []);
  const deleteCertificate = React.useCallback(async id => {
    await db.collection(FS.certificates).doc(id).delete();
  }, []);
  const addCertFolder = React.useCallback(async (name, color) => {
    const id = "f_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6);
    const next = [...certFolders, {
      id,
      name,
      color
    }];
    await db.collection(FS.certificates).doc("_folders_meta").set({
      folders: next
    });
    return id;
  }, [certFolders]);
  const deleteCertFolder = React.useCallback(async id => {
    const next = certFolders.filter(f => f.id !== id);
    await db.collection(FS.certificates).doc("_folders_meta").set({
      folders: next
    });
    // Các chứng chỉ đang thuộc thư mục bị xoá -> chuyển về "Chưa phân loại"
    const affected = certificates.filter(c => c.folderId === id);
    const batch = db.batch();
    affected.forEach(c => {
      batch.update(db.collection(FS.certificates).doc(c.id), {
        folderId: null
      });
    });
    if (affected.length) await batch.commit();
  }, [certFolders, certificates]);
  const refreshAll = React.useCallback(() => {}, []); // no-op: onSnapshot handles it

  return {
    ready,
    storageError,
    users,
    orders,
    machines,
    staff,
    scrap,
    auditLog,
    attendance,
    certificates,
    certFolders,
    persistUsers,
    persistOrders,
    persistMachines,
    persistStaff,
    persistScrap,
    persistAuditLog,
    persistAttendance,
    addCertificate,
    deleteCertificate,
    addCertFolder,
    deleteCertFolder,
    pushAudit,
    refreshAll
  };
}

