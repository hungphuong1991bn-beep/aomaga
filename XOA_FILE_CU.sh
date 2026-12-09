#!/usr/bin/env bash
# Xóa các file đã gỡ ở v82 (giải nén ZIP không xóa được file). Chạy tại thư mục gốc dự án.
set -e
for f in data/annealdata.js data/handoverdata.js domain/pipeline.js modules/plan/pipeline.js \
         docs/kiem-thu/accept75_pipeline.js docs/kiem-thu/accept77_goi_dau_ui.js \
         docs/kiem-thu/responsive/pipeline_lib.py docs/kiem-thu/responsive/pipeline_sweep.py; do
  [ -e "$f" ] && rm -v "$f" || true
done
echo "Xong."
