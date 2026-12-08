#!/usr/bin/env bash
# Chạy 5 bộ kịch bản (e5_toc_do_phat_hien.py đo tốc độ, chạy riêng: python e5_toc_do_phat_hien.py [A B C D E G]) trình duyệt thật (Chromium) cho CẬP NHẬT BẮT BUỘC. Chạy setup.sh trước.
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"; export REPO="$(cd "$HERE/../../../.." && pwd)"; export WORK="${WORK:-/tmp/amg-fu-e2e}"
rc=0
for f in e2e1_khoa_va_cap_nhat.py e2e2_nhieu_tab_thiet_bi.py e2e3_loi_rollback_nhap_realtime.py e4_bo_cuc_nhieu_man_hinh.py e6_on_dinh_nhieu_tab_android.py; do
  echo "=== $f"; timeout 600 python3 "$HERE/$f" 2>&1 | grep -E "^(PASS|FAIL|DEBUG)|pass,|Error" ; [ "${PIPESTATUS[0]}" -eq 0 ] || rc=1
done
[ $rc -eq 0 ] && echo "TẤT CẢ ĐẠT" || echo "CÓ KỊCH BẢN LỖI"; exit $rc
