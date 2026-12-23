/* Service Worker v93.0 (nền v67).
   - Mã/thư viện có tham số phiên bản (?v=...): CACHE TRƯỚC (đổi phiên bản là đổi URL nên không bao giờ dùng nhầm bản cũ) → lần mở thứ hai trở đi gần như không cần mạng để khởi động.
   - Trang chính (index.html), manifest, version.json, ota/*: MẠNG TRƯỚC, nhưng nếu mạng chậm quá 3,5 giây thì dùng bản đã lưu để mở ngay (bản mới vẫn tải ngầm cho lần sau).
   - Bản mới KHÔNG tự thay thế giữa chừng khi đang nhập liệu: chờ core/ota.js xác nhận an toàn.
   LƯU Ý PHÁT HÀNH: mỗi lần sửa mã phải đổi cả tên cache V bên dưới và ?v= trong index.html (script chuẩn bị bản phát hành đã làm sẵn). */
const V = 'mes-1.1.102-311dead';
const NAV_TIMEOUT_MS = 3500;
const CDN = []; // bản phát hành đã đóng gói sẵn thư viện trong vendor/ // v64: thư viện đã host cùng site trong vendor/ (xem APP)
const APP = [
  './',
  './assets/images.js',
  './core/autorefresh.js',
  './core/backup.js',
  './core/boot.js',
  './core/collections.js',
  './core/concurrency.js',
  './core/errorboundary.js',
  './core/forceupdate.js',
  './core/format.js',
  './core/guard.js',
  './core/ota.js',
  './core/policy.js',
  './core/runtime.js',
  './core/security.js',
  './core/validate.js',
  './data/annealdata.js',
  './data/annealmigrate.js',
  './data/defaults.js',
  './data/downtimedata.js',
  './data/finishedexportdata.js',
  './data/flowdata.js',
  './data/handoverdata.js',
  './data/seed.js',
  './data/transferdata.js',
  './data/useAppData.js',
  './data/useExtraData.js',
  './domain/alerts.js',
  './domain/constants.js',
  './domain/downtime.js',
  './domain/executive.js',
  './domain/finishedexports.js',
  './domain/flow.js',
  './domain/kpi.js',
  './domain/multimachine.js',
  './domain/opslive.js',
  './domain/overview.js',
  './domain/pipeline.js',
  './domain/search.js',
  './domain/stages.js',
  './domain/transfers.js',
  './index.html',
  './manifest.json',
  './modules/admin/accounts.js',
  './modules/admin/admin.js',
  './modules/admin/backupcard.js',
  './modules/admin/permissions.js',
  './modules/admin/updatecenter.js',
  './modules/admin/userform.js',
  './modules/app/appinner.js',
  './modules/auth/login.js',
  './modules/dashboard/dashboard.js',
  './modules/dashboard/overview.js',
  './modules/dashboard/roleoverview.js',
  './modules/documents/documents.js',
  './modules/downtime/downtime.js',
  './modules/downtime/downtime_mes.js',
  './modules/hr/hr.js',
  './modules/hr/hr_attendance.js',
  './modules/hr/hr_people.js',
  './modules/hr/hr_schedule.js',
  './modules/hr/hr_shifts.js',
  './modules/keotrung/keotrung.js',
  './modules/machines/machines.js',
  './modules/ops/opsboard.js',
  './modules/orders/completed.js',
  './modules/orders/orderdetail.js',
  './modules/orders/orders.js',
  './modules/orders/ordersboard.js',
  './modules/plan/anneal_machines.js',
  './modules/plan/command_center.js',
  './modules/plan/multimachine_ui.js',
  './modules/plan/pipeline.js',
  './modules/plan/plan.js',
  './modules/plan/plan_modals.js',
  './modules/quality/quality.js',
  './modules/records/pages_fgexport.js',
  './modules/records/pages_hr_docs.js',
  './modules/records/pages_hr_training.js',
  './modules/records/pages_kho_qc.js',
  './modules/records/pages_ops_maint.js',
  './modules/records/pages_transfer.js',
  './modules/records/section.js',
  './modules/records/trace.js',
  './modules/reports/reports.js',
  './modules/reports/reports_plus.js',
  './modules/system/releasenotes.js',
  './native/native-bridge.js?v=1.1.102-311dead',
  './native/ota-android.js?v=1.1.102-311dead',
  './native/ota-config.js?v=1.1.102-311dead',
  './native/ota-core.js?v=1.1.102-311dead',
  './ui/components.js',
  './ui/dialog.js',
  './ui/globalstyle.js',
  './ui/grid.js',
  './ui/icons.js',
  './ui/icons_extra.js',
  './ui/layout.js',
  './ui/livestatus.js',
  './ui/premium.js',
  './ui/recordkit.js',
  './ui/tokens.js',
  './vendor/Recharts.js',
  './vendor/prop-types.min.js',
  './vendor/react-dom.production.min.js',
  './vendor/react.production.min.js',
  './vendor/xlsx.full.min.js',
];

// Xóa cache MÃ của SW: mặc định chỉ cache của phiên bản cũ; purgeAll=true (lệnh PURGE_CODE_CACHE khi khởi động bị kẹt) xóa cả cache hiện tại. Đây là chỗ DUY NHẤT xóa cache; dữ liệu nghiệp vụ không nằm ở đây.
const dropCaches = purgeAll => caches.keys().then(ks => Promise.all((purgeAll ? ks : ks.filter(k => k !== V)).map(k => caches.delete(k))));
// v71: báo tiến trình tải THẬT (số tệp đã tải / tổng) cho các cửa sổ đang mở → thanh thông báo cập nhật hiển thị đúng % (không giả lập)
const progressTo = (done, total) => self.clients.matchAll({ includeUncontrolled: true, type: 'window' }).then(cs => cs.forEach(c => c.postMessage({ type: 'SW_PROGRESS', done, total }))).catch(() => {});
// v91: tải bản mới KHÔNG còn bắn cả trăm yêu cầu cùng lúc: chỉ POOL tệp song song, mỗi tệp có giới hạn thời gian FETCH_TIMEOUT_MS và tự thử lại TRIES lần
// (trước đây một tệp bị mạng/proxy/diệt virus giữ lại làm cả đợt cài đặt đứng ở "n-1/tổng"). Tệp tải lỗi vẫn bị bỏ qua như cũ; core/forceupdate.js kiểm tra đủ tệp rồi mới áp dụng.
const POOL = 6, FETCH_TIMEOUT_MS = 30000, TRIES = 3;
const fetchOnce = u => {
  const ac = typeof AbortController === 'function' ? new AbortController() : null;
  const t = ac ? setTimeout(() => ac.abort(), FETCH_TIMEOUT_MS) : 0;
  return fetch(new Request(u, { cache: 'no-cache' }), ac ? { signal: ac.signal } : undefined).finally(() => { if (t) clearTimeout(t); });
};
const addWithRetry = (c, u) => {
  let n = 0;
  const go = () => fetchOnce(u).then(r => { if (!r || !r.ok) throw new Error('HTTP ' + (r && r.status)); return c.put(u, r); })
    .catch(() => (++n < TRIES) ? new Promise(res => setTimeout(res, 700 * n)).then(go) : null);
  return go();
};
self.addEventListener('install', e => e.waitUntil(
  caches.open(V).then(c => {
    const jobs = [...CDN, ...APP];
    let done = 0, last = 0, i = 0;
    const lane = () => { // mỗi "làn" lấy tệp kế tiếp khi xong tệp trước
      if (i >= jobs.length) return Promise.resolve();
      const u = jobs[i++];
      return addWithRetry(c, u).catch(() => {}).then(() => { done++; const now = Date.now(); if (done === jobs.length || now - last > 250) { last = now; progressTo(done, jobs.length); } return lane(); });
    };
    return Promise.all(Array.from({ length: Math.min(POOL, jobs.length) }, lane));
  })
));
self.addEventListener('message', e => {
  if (e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting(); // chỉ do core/ota.js gửi khi đã an toàn dữ liệu
  if (e.data && e.data.type === 'PURGE_CODE_CACHE') e.waitUntil(dropCaches(true)); // chỉ do màn hình khởi động gửi khi bị kẹt: xóa cache MÃ (dữ liệu nghiệp vụ nằm ở localStorage/IndexedDB, không đụng tới)
});
self.addEventListener('activate', e => e.waitUntil(
  dropCaches(false).then(() => self.clients.claim())
));
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const u = new URL(req.url);
  if (u.hostname.includes('googleapis.com') || u.pathname.includes('/listen/')) return;
  // Realtime Database (REST + luồng SSE): KHÔNG được cache/can thiệp, nếu không sẽ đọc phải dữ liệu cũ hoặc treo luồng
  if (u.hostname.endsWith('firebasedatabase.app') || u.hostname.endsWith('firebaseio.com')) return;
  const sameOrigin = u.origin === self.location.origin;
  // v78: version.json và mọi yêu cầu kiểm tra phiên bản (?_fu=) đi THẲNG ra mạng — Service Worker không được trả bản lưu cũ, nếu không cập nhật bắt buộc sẽ bị che mất
  if (sameOrigin && (u.pathname.endsWith('/version.json') || u.searchParams.has('_fu'))) return;
  const put = (r) => { if (r && r.ok) { const copy = r.clone(); caches.open(V).then(c => c.put(req, copy)).catch(() => {}); } return r; };
  const offline = () => caches.match(req, { ignoreSearch: true }).then(c => c || new Response('', { status: 503 }));
  if (sameOrigin && u.searchParams.has('v')) {
    // có tham số phiên bản → cache trước (URL đổi khi mã đổi)
    e.respondWith(
      caches.open(V).then(c => c.match(req)).then(hit => hit || fetch(req).then(put).catch(offline))
    );
  } else if (sameOrigin) {
    // trang chính & tệp không đánh phiên bản: mạng trước (luôn thử lấy bản mới nhất), mạng chậm → dùng bản đã lưu
    const net = fetch(req, { cache: 'no-cache' }).then(put);
    const isNav = req.mode === 'navigate' || u.pathname.endsWith('/') || u.pathname.endsWith('/index.html');
    e.respondWith(
      isNav
        ? Promise.race([
            net.catch(() => null),
            new Promise(res => setTimeout(() => caches.match(req, { ignoreSearch: true }).then(c => res(c || null)), NAV_TIMEOUT_MS))
          ]).then(r => r || net.catch(() => null)).then(r => r || offline())
        : net.catch(offline)
    );
    e.waitUntil(net.catch(() => {})); // vẫn cập nhật bộ nhớ đệm ngầm khi đã trả bản cũ
  } else {
    // nguồn ngoài (nếu còn): cache trước
    e.respondWith(
      caches.match(req).then(c => c || fetch(req).then(put).catch(() => new Response('', { status: 503 })))
    );
  }
});
