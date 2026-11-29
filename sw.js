/* Service Worker v59.
   - Mã ứng dụng (cùng nguồn): MẠNG TRƯỚC, cache dự phòng khi mất mạng → người dùng luôn nhận bản mới nhất khi có mạng.
   - Thư viện CDN (đã ghim đúng phiên bản): cache trước.
   - Bản mới KHÔNG tự thay thế giữa chừng khi đang nhập liệu: chờ người dùng bấm "Tải lại" trên thanh thông báo. */
const V = 'mes-1.1.0-7f085a8';
const CDN = []; // bản phát hành đã đóng gói sẵn thư viện trong vendor/
const APP = [
  './',
  './assets/images.js',
  './core/backup.js',
  './core/boot.js',
  './core/collections.js',
  './core/concurrency.js',
  './core/errorboundary.js',
  './core/format.js',
  './core/guard.js',
  './core/ota.js',
  './core/policy.js',
  './core/runtime.js',
  './core/security.js',
  './core/validate.js',
  './data/defaults.js',
  './data/downtimedata.js',
  './data/flowdata.js',
  './data/seed.js',
  './data/useAppData.js',
  './data/useExtraData.js',
  './domain/alerts.js',
  './domain/constants.js',
  './domain/downtime.js',
  './domain/executive.js',
  './domain/flow.js',
  './domain/kpi.js',
  './domain/opslive.js',
  './domain/overview.js',
  './domain/search.js',
  './domain/stages.js',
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
  './modules/plan/command_center.js',
  './modules/plan/plan.js',
  './modules/plan/plan_modals.js',
  './modules/quality/quality.js',
  './modules/records/pages_hr_docs.js',
  './modules/records/pages_kho_qc.js',
  './modules/records/pages_ops_maint.js',
  './modules/records/section.js',
  './modules/records/trace.js',
  './modules/reports/reports.js',
  './modules/reports/reports_plus.js',
  './native/native-bridge.js',
  './native/ota-android.js',
  './native/ota-core.js',
  './ui/components.js',
  './ui/dialog.js',
  './ui/globalstyle.js',
  './ui/grid.js',
  './ui/icons.js',
  './ui/icons_extra.js',
  './ui/layout.js',
  './ui/recordkit.js',
  './ui/tokens.js',
  './vendor/Recharts.js',
  './vendor/prop-types.min.js',
  './vendor/react-dom.production.min.js',
  './vendor/react.production.min.js',
  './vendor/xlsx.full.min.js',
  './native/ota-config.js',
];

self.addEventListener('install', e => e.waitUntil(
  caches.open(V).then(c => Promise.allSettled([
    ...CDN.map(u => c.add(u).catch(() => {})),
    ...APP.map(u => c.add(new Request(u, { cache: 'reload' })).catch(() => {})),
  ]))
));
self.addEventListener('message', e => {
  if (e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting(); // chỉ do core/ota.js gửi khi đã an toàn dữ liệu
});
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k))))
    .then(() => self.clients.claim())
));
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const u = new URL(req.url);
  if (u.hostname.includes('googleapis.com') || u.pathname.includes('/listen/')) return;
  // Realtime Database (REST + luồng SSE): KHÔNG được cache/can thiệp, nếu không sẽ đọc phải dữ liệu cũ hoặc treo luồng
  if (u.hostname.endsWith('firebasedatabase.app') || u.hostname.endsWith('firebaseio.com')) return;
  const sameOrigin = u.origin === self.location.origin;
  if (sameOrigin) {
    // mạng trước, cache dự phòng
    e.respondWith(
      fetch(req, { cache: 'no-cache' }).then(r => {
        if (r && r.ok) { const copy = r.clone(); caches.open(V).then(c => c.put(req, copy)).catch(() => {}); }
        return r;
      }).catch(() => caches.match(req, { ignoreSearch: true }).then(c => c || new Response('', { status: 503 })))
    );
  } else {
    // thư viện CDN: cache trước
    e.respondWith(
      caches.match(req).then(c => c || fetch(req).then(r => {
        if (r && r.ok) { const copy = r.clone(); caches.open(V).then(cc => cc.put(req, copy)).catch(() => {}); }
        return r;
      }).catch(() => new Response('', { status: 503 })))
    );
  }
});
