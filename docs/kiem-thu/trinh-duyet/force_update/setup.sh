#!/usr/bin/env bash
# Dựng môi trường thử CẬP NHẬT BẮT BUỘC trên máy bạn: khóa ký thử (KHÔNG phải khóa thật), 5 bản phát hành thử và site giả lập GitHub Pages.
# Cần: Node 18+, openssl, Python 3 + `pip install playwright && playwright install chromium`, và `npm ci` đã chạy ở thư mục gốc dự án.
set -euo pipefail
export REPO="$(cd "$(dirname "$0")/../../../.." && pwd)"; export WORK="${WORK:-/tmp/amg-fu-e2e}"
mkdir -p "$WORK" && cd "$WORK"
[ -f test-priv.pem ] || { openssl ecparam -name prime256v1 -genkey -noout -out test-priv.pem; openssl ec -in test-priv.pem -pubout -out test-pub.pem 2>/dev/null; }
printf 'Thêm cột STT vào bảng kế hoạch\nSửa lỗi chồng chữ ở Gối đầu\nTối ưu tốc độ tải trang\n' > notes2.txt
cat > deploy.sh <<EOS
#!/usr/bin/env bash
# deploy.sh <thư mục bản> — mô phỏng bước "promote" của ota-deploy.yml: đăng bản vào site và đổi con trỏ stable
set -e
cd "$REPO"
export OTA_SIGNING_KEY_FILE="$WORK/test-priv.pem" AMG_OTA_PUBLIC_KEY_FILE="$WORK/test-pub.pem"
node scripts/ota/publish.js add-release --release-dir "\$1" --site "$WORK/site" --channel stable --reason deploy >/dev/null
EOS
chmod +x deploy.sh
cd "$REPO"; export AMG_OTA_PUBLIC_KEY_FILE="$WORK/test-pub.pem" AMG_OTA_BASE_URL=http://127.0.0.1:8791/ota/
b(){ GITHUB_SHA="$1" node scripts/ota/build-release.js --out "$WORK/$2" --version "$3" "${@:4}" >/dev/null; }
b aaaaaaa rel1 1.1.1
b bbbbbbb rel2 1.1.2 --notes-file "$WORK/notes2.txt"
b ccccccc rel3 1.1.3 --release-type normal
b ddddddd rel4 1.1.4 --min-version 1.1.3 --title "Cập nhật quan trọng" --message "Bản cũ bị chặn."
b eeeeeee rel5 1.1.5 --release-type normal --min-version 1.1.5
echo "Đã dựng xong trong $WORK. Chạy: bash $(dirname "$0")/run.sh"
