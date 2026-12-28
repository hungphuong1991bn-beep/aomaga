/* ===================== DESIGN SYSTEM · ENTERPRISE PREMIUM (v85) =====================
   Lớp thiết kế hợp nhất cho TOÀN BỘ ứng dụng (Sidebar, Global Header, KPI, bộ lọc, bảng, badge, nút, modal, skeleton, toast).
   Chỉ thay đổi HIỂN THỊ: không đổi logic nghiệp vụ, dữ liệu, phân quyền, realtime, OTA.

   Cách hoạt động
   • amgPremiumCss() trả về chuỗi CSS và được GlobalStyle (ui/globalstyle.js) đặt CUỐI CÙNG trong cùng một thẻ <style>,
     nên là nguồn quy chuẩn duy nhất cho các token --pm-* và các quy tắc "gọn – không xuống dòng vụn – không chồng lấn".
   • Mọi cỡ chữ đi qua --amg-fs (Full HD = 1; 2K / 4K / TV phóng to) — không dùng CSS zoom.
   • Màu trạng thái dùng chung một quy chuẩn: chạy = xanh lá · chờ = xanh dương · tạm dừng = vàng cam · sự cố = đỏ · rảnh = xám · bảo trì = tím.

   Component dùng chung bổ sung ở file này:
   • LoadingSkeleton({ rows, height, cols })  — khung chờ tải (shimmer, tắt khi Reduce Motion)
   • amgToast(message, kind)                  — thông báo phản hồi thao tác (ok | err | info), tự ẩn, không chặn thao tác
*/
const AMG_BREAKPOINTS = { mobileS: 360, mobile: 560, tablet: 860, laptop: 1100, desktop: 1366, wide: 1700, xl: 2200, tv: 3000 };

function amgPremiumCss() {
  return `
    /* ═══════════ v85 · ENTERPRISE PREMIUM — TOKEN ═══════════ */
    :root{
      /* Phân cấp chữ (px ở Full HD, nhân --amg-fs): tiêu đề trang · khu vực · card · nội dung · nhãn · KPI · trạng thái */
      --pm-t-page:calc(20px*var(--amg-fs));--pm-t-section:calc(16px*var(--amg-fs));--pm-t-card:calc(14px*var(--amg-fs));
      --pm-t-body:calc(13.5px*var(--amg-fs));--pm-t-label:calc(12px*var(--amg-fs));--pm-t-kpi:calc(24px*var(--amg-fs));--pm-t-status:calc(11.5px*var(--amg-fs));
      /* Khoảng cách / bo góc / chuyển động */
      --pm-gap:12px;--pm-pad:12px;--pm-r:12px;--pm-ease:cubic-bezier(.2,.7,.2,1);--pm-dur:.16s;
      /* Màu trạng thái máy / đơn / công đoạn — MỘT quy chuẩn (khớp ui/livestatus.js) */
      --st-run:#15803D;--st-run-bg:#DCFCE7;--st-wait:#1D4ED8;--st-wait-bg:#DBEAFE;--st-pause:#B45309;--st-pause-bg:#FEF3C7;
      --st-stop:#B91C1C;--st-stop-bg:#FEE2E2;--st-idle:#64748B;--st-idle-bg:#F1F5F9;--st-maint:#6D28D9;--st-maint-bg:#EDE9FE;--st-info:#0369A1;--st-info-bg:#E0F2FE;
    }
    :root[data-theme="dark"]{
      --st-run:#4FD08A;--st-run-bg:#10321F;--st-wait:#78AEF2;--st-wait-bg:#12294D;--st-pause:#F2B04C;--st-pause-bg:#3A2A0B;
      --st-stop:#FF7078;--st-stop-bg:#3E1519;--st-idle:#9AA9BF;--st-idle-bg:#1B2A44;--st-maint:#B197FC;--st-maint-bg:#2B2150;--st-info:#7DD3FC;--st-info-bg:#0C2A3D;
    }

    /* ═══════════ SIDEBAR: gọn, 1 dòng / mục, logo nhỏ để hiện đủ nhóm chức năng ═══════════ */
    .mes-sb-head{padding:10px 14px 8px !important;}
    .mes-sb-head .mes-sb-logo{max-width:116px !important;border-radius:10px !important;}
    .mes-sb-head .mes-sb-brand b{font-size:var(--pm-t-body) !important;}
    .mes-sb-head .mes-sb-brand span{font-size:calc(10.5px*var(--amg-fs)) !important;}
    .mes-sb-group{margin-top:8px;}
    .mes-sb-title{padding-top:2px;padding-bottom:3px;font-size:calc(10.5px*var(--amg-fs));letter-spacing:.09em;}
    .mes-nav-item{padding:7px 11px;gap:10px;margin-bottom:1px;font-size:var(--pm-t-body);line-height:1.25;min-height:34px;white-space:nowrap;}
    .mes-nav-item span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;overflow-wrap:normal;flex:1 1 auto;}
    .mes-sidebar--collapsed .mes-nav-item span{display:none;}

    /* ═══════════ GLOBAL HEADER: một chiều cao, không tràn ═══════════ */
    .mes-topbar{height:56px;}
    .mes-topbar-crumb b{font-size:calc(17px*var(--amg-fs));letter-spacing:-.01em;}
    .mes-topbar-crumb small{font-size:calc(10.5px*var(--amg-fs));}
    .mes-clock-time{font-size:calc(15px*var(--amg-fs));}
    .mes-gsearch{max-width:520px;}
    .mes-gsearch-box{height:34px;}
    .mes-topbar-left{flex-shrink:0;}
    @media (min-width:861px){.mes-topbar .mes-iconbtn{width:34px;height:34px;}}

    /* ═══════════ TIÊU ĐỀ TRANG (PageHeader) + HƯỚNG DẪN ═══════════ */
    .pm-pagehead{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:10px;}
    .pm-pagehead-l{display:flex;align-items:center;gap:10px;min-width:0;flex:1 1 320px;}
    .pm-pagehead-ic{width:36px;height:36px;flex:0 0 auto;border-radius:10px;display:flex;align-items:center;justify-content:center;}
    .pm-pagehead-t{min-width:0;}
    .pm-pagehead-eb{font-size:calc(10.5px*var(--amg-fs));font-weight:700;letter-spacing:.07em;text-transform:uppercase;color:var(--c-faint);line-height:1.2;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
    .pm-pagehead-h{font-size:var(--pm-t-page);font-weight:800;letter-spacing:-.018em;line-height:1.15;color:var(--c-text);overflow-wrap:anywhere;}
    .pm-pagehead-sub{font-size:var(--pm-t-label);color:var(--c-dim);margin-top:2px;line-height:1.35;}
    .pm-pagehead-act{display:flex;gap:8px;flex-wrap:wrap;align-items:center;justify-content:flex-end;}

    /* ═══════════ KPI CARD DÙNG CHUNG (.amg-kpi): nhãn 1 dòng, số + ghi chú cùng hàng ═══════════ */
    .amg-kpi{display:flex;flex-direction:column;gap:2px;padding:9px 12px;border-left-width:3px;border-radius:var(--pm-r);min-width:0;}
    .amg-kpi-l{font-size:var(--pm-t-label);font-weight:600;color:var(--c-dim);line-height:1.3;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
    .amg-kpi-row{display:flex;align-items:baseline;gap:8px;min-width:0;}
    .amg-kpi-v{flex:0 0 auto;font-size:var(--pm-t-kpi);font-weight:800;line-height:1.1;letter-spacing:-.02em;white-space:nowrap;}
    .amg-kpi-s{min-width:0;font-size:var(--pm-t-status);color:var(--c-faint);line-height:1.3;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
    button.amg-kpi:hover{transform:translateY(-1px);}
    button.amg-kpi{transition:box-shadow var(--pm-dur) var(--pm-ease),transform var(--pm-dur) var(--pm-ease),border-color var(--pm-dur) ease,background var(--pm-dur) ease;}
    .pm-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,148px),1fr));gap:10px;margin-bottom:12px;}

    /* ═══════════ TỔNG QUAN: KPI chính + banner gọn ═══════════ */
    /* Thẻ KPI Tổng quan: nhãn chiếm cả chiều rộng (1 dòng), biểu tượng đặt cạnh hàng số, ghi chú tối đa 2 dòng */
    .ov-km{gap:3px;}
    .ov-km-top{display:block;min-width:0;}
    .ov-km-l{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:var(--pm-t-body);}
    .ov-km-ic{position:absolute;right:clamp(10px,1vw,16px);top:calc(clamp(11px,1vw,16px) + 22px);width:clamp(30px,2.2vw,38px);height:clamp(30px,2.2vw,38px);}
    .ov-km-v{font-size:clamp(24px,2.1vw,34px);padding-right:clamp(38px,3vw,46px);}
    .ov-km-s{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;overflow-wrap:anywhere;}
    .ov-kpi-l{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
    .ov-kpi-s{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
    .ov-banner{min-height:clamp(104px,8.4vw,168px);padding:clamp(10px,1vw,18px) clamp(14px,1.5vw,26px);gap:clamp(12px,1.8vw,28px);}
    .ov-banner-logo{height:clamp(40px,4.2vw,72px);}
    .ov-greet{font-size:clamp(15px,1.45vw,22px);}
    .ov-hello{font-size:clamp(17px,1.65vw,26px);margin:1px 0 4px;}
    .ov-desc{font-size:var(--pm-t-body);}
    .ov-credit{margin-top:6px;padding-top:5px;}
    .ov-banner-r{min-width:clamp(170px,15vw,260px);gap:7px;padding:clamp(8px,.8vw,14px) clamp(12px,1.1vw,18px);}
    .ov-clock-t{font-size:clamp(22px,2vw,34px);}
    .ov-refresh{padding:6px 14px;}


    /* KPI dạng dx-kpi (Nhập liệu, Chất lượng, Bảo trì, Báo cáo…): đồng bộ với .amg-kpi — nhãn 1 dòng, thẻ thấp, đủ 6 thẻ / hàng ở laptop */
    .dx-kpis{grid-template-columns:repeat(auto-fit,minmax(min(100%,clamp(136px,10.6vw,240px)),1fr));}
    .dx-kpi{padding:9px 12px;gap:2px;border-radius:var(--pm-r);}
    .dx-kpi-l{font-size:var(--pm-t-label);font-weight:600;letter-spacing:0;text-transform:none;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0;}
    .dx-kpi-top{min-width:0;}
    .dx-kpi-ic{width:26px;height:26px;}
    .dx-kpi-v{font-size:var(--pm-t-kpi);}
    .dx-kpi-s{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
    /* Thẻ đơn ở Kế hoạch: cụm trạng thái nằm ngang, không kéo cao thẻ */
    .pl-card-st{flex-direction:row;flex-wrap:wrap;gap:4px 10px;align-items:center;justify-content:flex-end;}


    /* ═══════════ v85.1 · PREMIUM POLISH ═══════════ */
    :root{--sb-w:calc(268px*var(--amg-fs));
      --pm-shadow-1:0 1px 2px rgba(10,30,70,.05),0 4px 14px rgba(10,30,70,.05);--pm-shadow-2:0 2px 4px rgba(10,30,70,.06),0 12px 30px rgba(10,30,70,.10);}
    :root[data-theme="dark"]{--pm-shadow-1:0 1px 2px rgba(0,0,0,.35),0 4px 14px rgba(0,0,0,.28);--pm-shadow-2:0 2px 4px rgba(0,0,0,.4),0 12px 30px rgba(0,0,0,.4);}
    /* Sidebar: mục đang chọn có vạch nhấn + nền gradient; tên nhóm tinh tế */
    .mes-nav-item{border-radius:9px;position:relative;transition:background var(--pm-dur) ease,color var(--pm-dur) ease,transform var(--pm-dur) var(--pm-ease);}
    .mes-nav-item:hover{transform:translateX(1px);}
    .mes-nav-item.is-active{box-shadow:inset 3px 0 0 #7FB2FF,0 4px 14px rgba(6,24,60,.35);}
    .mes-sb-title{opacity:.72;}
    @media (max-height:900px){.mes-nav-item{padding-top:6px;padding-bottom:6px;min-height:31px;}.mes-sb-group{margin-top:5px;}}
    /* Global Header: kính mờ nhẹ + đổ bóng chân */
    .mes-topbar{box-shadow:0 1px 0 var(--c-border),0 6px 18px rgba(10,30,70,.05);}
    /* Card / bảng: đổ bóng 2 lớp, tiêu đề cột cố định, hàng xen kẽ nhẹ */
    .mes-card{box-shadow:var(--pm-shadow-1);border-radius:var(--pm-r);}
    .mes-card:hover{box-shadow:var(--pm-shadow-2);}
    .mes-table th{font-size:calc(11px*var(--amg-fs));letter-spacing:.06em;padding:9px 12px;}
    .mes-table td{padding:9px 12px;font-size:var(--pm-t-body);}
    .mes-table tbody tr:nth-child(even) td{background:color-mix(in srgb,var(--c-inset) 38%,transparent);}
    .mes-table tbody tr:hover td{background:color-mix(in srgb,var(--c-blue) 7%,transparent);}
    /* Tab con (underline tabs) */
    [role="tablist"]>button[role="tab"]{white-space:nowrap;border-radius:8px 8px 0 0 !important;transition:color var(--pm-dur) ease,background var(--pm-dur) ease;}
    [role="tablist"]>button[role="tab"]:hover{background:color-mix(in srgb,var(--c-blue) 7%,transparent) !important;}
    /* Thanh cuộn mảnh, tinh tế */
    .mes-content-scroll,.mes-sidebar nav,.mes-table-wrap{scrollbar-width:thin;scrollbar-color:color-mix(in srgb,var(--c-faint) 55%,transparent) transparent;}
    .mes-content-scroll::-webkit-scrollbar{width:9px;height:9px;}
    .mes-content-scroll::-webkit-scrollbar-thumb{background:color-mix(in srgb,var(--c-faint) 50%,transparent);border-radius:9px;border:2px solid transparent;background-clip:padding-box;}
    /* Dừng máy: KPI đồng bộ chuẩn */
    .dt-kpi{box-shadow:var(--pm-shadow-1);}
    .dt-kpi-l{font-size:var(--pm-t-label);font-weight:600;letter-spacing:0;text-transform:none;}
    .dt-kpi-v{font-size:calc(19px*var(--amg-fs));}
    @media (max-width:860px){.dt-kpis{grid-template-columns:repeat(2,minmax(0,1fr));}}
    /* Trạng thái rỗng: có khung + biểu tượng nhạt */
    .mes-empty,.amg-empty{border:1px dashed var(--c-border2);border-radius:var(--pm-r);background:color-mix(in srgb,var(--c-inset) 45%,transparent);}
    /* Focus bàn phím rõ ràng, thống nhất */
    :where(button,a,select,input,textarea,[tabindex]):focus-visible{outline:2px solid var(--c-blue);outline-offset:2px;}

    /* ═══════════ BỘ LỌC (FilterPanel / SearchBar) ═══════════ */
    .mes-content-scroll select.mes-input,.mes-content-scroll input.mes-input{min-height:34px;height:34px;padding-top:4px;padding-bottom:4px;font-size:var(--pm-t-body);}
    .mes-content-scroll textarea.mes-input{height:auto;}
    .mes-content-scroll select.mes-input{text-overflow:ellipsis;}
    .pm-fmeta{display:flex;flex-wrap:wrap;align-items:center;gap:8px 18px;margin-bottom:12px;}
    .pm-fmeta>div{margin:0 !important;flex-wrap:wrap;}
    .pm-range{display:inline-flex;align-items:center;gap:6px;flex-wrap:nowrap;white-space:nowrap;}
    .pm-range .mes-input{width:auto;min-width:0;}
    .mes-content-scroll input[type="date"].mes-input{width:auto;min-width:128px;padding-left:8px;padding-right:6px;}

    /* ═══════════ BADGE · NHÃN · NÚT: không bao giờ tách dòng ═══════════ */
    .mes-badge,.mes-btn,.mes-clock-shift,.od-chip,.od-st,.od-prio,.amg-pg,.mes-nav-item,.mes-sync{white-space:nowrap;}
    .mes-btn{min-height:34px;}
    .mes-btn--sm{min-height:28px;}
    span.mes-mono,td.mes-mono,b.mes-mono{white-space:nowrap;}
    .mes-table th{white-space:nowrap;}
    .mes-table td{overflow-wrap:break-word;}

    /* ═══════════ CARD / BẢNG: hover tinh tế ═══════════ */
    .mes-card{transition:box-shadow var(--pm-dur) var(--pm-ease),border-color var(--pm-dur) ease;}
    .mes-table tbody tr,.amg-row,.od-row{transition:background var(--pm-dur) ease,box-shadow var(--pm-dur) ease;}

    /* ═══════════ SKELETON LOADING ═══════════ */
    .pm-skel{display:block;border-radius:8px;background:linear-gradient(90deg,var(--c-panel2) 25%,var(--c-inset) 40%,var(--c-panel2) 60%);background-size:300% 100%;animation:pmSkel 1.5s ease-in-out infinite;}
    .pm-skel-grid{display:grid;gap:10px;}
    @keyframes pmSkel{0%{background-position:100% 0}100%{background-position:0 0}}

    /* ═══════════ TOAST PHẢN HỒI THAO TÁC ═══════════ */
    .pm-toast-host{position:fixed;z-index:9800;right:16px;bottom:16px;display:flex;flex-direction:column;gap:8px;align-items:flex-end;pointer-events:none;max-width:min(380px,calc(100vw - 32px));}
    .pm-toast{pointer-events:auto;display:flex;align-items:center;gap:10px;padding:10px 14px;border-radius:10px;color:#fff;font-size:var(--pm-t-body);font-weight:600;line-height:1.35;box-shadow:0 10px 28px rgba(8,20,45,.3);animation:pmToastIn .22s var(--pm-ease);}
    .pm-toast--ok{background:#14532D;}.pm-toast--err{background:#7F1D1D;}.pm-toast--info{background:#0B2A4A;}
    .pm-toast.is-out{opacity:0;transform:translateY(6px);transition:opacity .2s ease,transform .2s ease;}
    @keyframes pmToastIn{from{opacity:0;transform:translateY(8px) scale(.98)}to{opacity:1;transform:none}}

    /* ═══════════ MODAL / DROPDOWN: xuất hiện mượt ═══════════ */
    .mes-modal,.mes-modal-card{animation:pmPop .18s var(--pm-ease);}
    @keyframes pmPop{from{opacity:0;transform:translateY(8px) scale(.985)}to{opacity:1;transform:none}}

    /* ═══════════ RESPONSIVE ═══════════ */
    @media (max-width:1100px){
      .mes-nav-item{font-size:calc(13px*var(--amg-fs));}
      .pm-pagehead-act{width:100%;justify-content:flex-start;}
    }
    @media (max-width:860px){
      .mes-topbar{height:54px;}
      .ov-banner{grid-template-columns:auto minmax(0,1fr);}
      .ov-banner-r{grid-column:1/-1;min-width:0;}
    }
    @media (max-width:560px){
      .pm-pagehead-h{font-size:calc(18px*var(--amg-fs));}
      .pm-pagehead-act .mes-btn{flex:1 1 auto;}
      .amg-kpi{padding:8px 10px;}
      .amg-kpi-v{font-size:calc(21px*var(--amg-fs));}
      .amg-kpi-row{flex-wrap:wrap;gap:0 6px;}
      .pm-kpis{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;}
      .mes-content-scroll select.mes-input,.mes-content-scroll input[type="date"].mes-input{flex:1 1 calc(50% - 6px);min-width:0;width:auto;}
      .pm-fmeta{gap:8px 12px;}
      .pm-fmeta>div,.pm-range{width:100%;}
      .pm-range .mes-input,.mes-content-scroll .pm-range input[type="date"].mes-input{flex:1 1 0;min-width:0;width:auto;}
      .ad-stat-v{white-space:normal;overflow:visible;text-overflow:clip;overflow-wrap:anywhere;font-size:calc(18px*var(--amg-fs));}
      [role="tablist"]{flex-wrap:nowrap !important;overflow-x:auto;overflow-y:hidden;scrollbar-width:none;-webkit-overflow-scrolling:touch;}
      [role="tablist"]::-webkit-scrollbar{display:none;}
      [role="tablist"]>button[role="tab"]{flex:0 0 auto;}
      .mes-btn{min-height:40px;}
      .mes-btn--sm{min-height:36px;}
      .mes-content-scroll .mes-iconbtn{min-width:40px;min-height:40px;}
      .mes-topbar{gap:8px;padding:0 10px;}
      .ov-banner{grid-template-columns:minmax(0,1fr);}
      .ov-banner-brand{justify-content:flex-start;}
      .pm-toast-host{left:16px;right:16px;align-items:stretch;max-width:none;}
    }


    /* ═══════════ BẢNG → THẺ trên điện thoại (nhãn cột gắn tự động bởi amgTableCards) ═══════════ */
    @media (max-width:560px){
      table.mes-table.pm-cards,table.mes-table.pm-cards tbody{display:block;width:100%;}
      table.mes-table.pm-cards thead{display:none;}
      table.mes-table.pm-cards tbody tr{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px 12px;padding:10px 12px;margin:0 0 8px;border:1px solid var(--c-border);border-radius:10px;background:var(--c-panel);box-shadow:var(--pm-shadow-1);}
      table.mes-table.pm-cards tbody tr:nth-child(even) td,table.mes-table.pm-cards tbody tr:hover td{background:transparent;}
      table.mes-table.pm-cards td{display:block;min-width:0;padding:0;border:0;font-size:var(--pm-t-body);overflow-wrap:anywhere;}
      table.mes-table.pm-cards td::before{content:attr(data-label);display:block;font-size:calc(10.5px*var(--amg-fs));font-weight:700;letter-spacing:.05em;text-transform:uppercase;color:var(--c-faint);margin-bottom:1px;}
      table.mes-table.pm-cards td[data-label=""]::before{display:none;}
      table.mes-table.pm-cards td:first-child,table.mes-table.pm-cards td[data-label=""],table.mes-table.pm-cards td[colspan]{grid-column:1/-1;}
    }

    /* ═══════════ TV / MÀN HÌNH RẤT LỚN ═══════════ */
    @media (min-width:2200px){.pm-kpis{grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:14px;}.amg-kpi{padding:12px 16px;}}

    /* ═══════════ TÔN TRỌNG REDUCE MOTION ═══════════ */
    @media (prefers-reduced-motion:reduce){
      *,*::before,*::after{animation-duration:.001ms !important;animation-iteration-count:1 !important;transition-duration:.001ms !important;scroll-behavior:auto !important;}
      .pm-skel{animation:none;}
    }
  `;
}

/* ---------- LoadingSkeleton: khung chờ tải ---------- */
function LoadingSkeleton({ rows = 3, height = 16, cols = 1, gap = 10, style }) {
  const h = React.createElement;
  return h("div", { className: "pm-skel-grid", role: "status", "aria-busy": "true", "aria-label": "Đang tải",
    style: Object.assign({ gridTemplateColumns: `repeat(${Math.max(1, cols)},minmax(0,1fr))`, gap }, style) },
  Array.from({ length: Math.max(1, rows) * Math.max(1, cols) }, (_, i) => h("span", { key: i, className: "pm-skel", style: { height, width: i % 3 === 2 ? "72%" : "100%" } })));
}

/* ---------- amgToast: phản hồi thao tác thành công / thất bại (không cần mount, tự ẩn) ---------- */
function amgToast(message, kind) {
  try {
    if (typeof document === "undefined" || !document.body || !message) return;
    let host = document.getElementById("pm-toast-host");
    if (!host) { host = document.createElement("div"); host.id = "pm-toast-host"; host.className = "pm-toast-host"; host.setAttribute("aria-live", "polite"); document.body.appendChild(host); }
    const el = document.createElement("div");
    el.className = "pm-toast pm-toast--" + (kind === "err" || kind === "info" ? kind : "ok");
    el.setAttribute("role", kind === "err" ? "alert" : "status");
    el.textContent = String(message);
    while (host.children.length >= 3) host.removeChild(host.firstChild);
    host.appendChild(el);
    const ms = kind === "err" ? 5200 : 2800;
    setTimeout(() => { el.classList.add("is-out"); setTimeout(() => { if (el.parentNode) el.parentNode.removeChild(el); }, 260); }, ms);
  } catch (e) { /* phản hồi chỉ là phụ trợ: không bao giờ làm hỏng thao tác chính */ }
}

/* ---------- amgTableCards: gắn nhãn cột (data-label) để bảng hiển thị dạng thẻ trên điện thoại ----------
   Chỉ thêm thuộc tính hiển thị; không đổi nội dung / dữ liệu / sự kiện của bảng. Bảng có ô gộp cột (colspan) ở thead bị bỏ qua. */
function amgTableCards(root) {
  try {
    const scope = root || document;
    scope.querySelectorAll("table.mes-table").forEach(tb => {
      const ths = tb.querySelectorAll("thead tr:last-child th");
      if (ths.length < 4 || tb.querySelector("thead [colspan]")) return;
      const labels = Array.from(ths, th => (th.textContent || "").trim());
      tb.classList.add("pm-cards");
      tb.querySelectorAll("tbody tr").forEach(tr => {
        if (tr.__pmL === labels.length && tr.children.length === labels.length) return;
        Array.from(tr.children).forEach((td, i) => { if (td.tagName === "TD" && !td.hasAttribute("colspan")) td.setAttribute("data-label", labels[i] || ""); });
        tr.__pmL = labels.length;
      });
    });
  } catch (e) { /* trang trí: không bao giờ làm hỏng bảng */ }
}
if (typeof window !== "undefined" && typeof document !== "undefined" && typeof MutationObserver === "function" && document.body !== undefined) {
  let __pmRaf = 0;
  const __pmRun = () => { __pmRaf = 0; amgTableCards(); };
  const __pmStart = () => { new MutationObserver(() => { if (!__pmRaf) __pmRaf = (window.requestAnimationFrame || setTimeout)(__pmRun); }).observe(document.body, { childList: true, subtree: true }); amgTableCards(); };
  if (document.body) __pmStart(); else document.addEventListener("DOMContentLoaded", __pmStart);
}
