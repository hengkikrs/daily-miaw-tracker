#!/usr/bin/env bash
# Menandatangani APK dengan kunci dari variabel KUNCI (isi berkas .jks dalam base64) dan SANDI, lalu memastikan
# kuncinya sama dengan yang dipakai aplikasi yang sudah beredar (public/.well-known/assetlinks.json).
# Dipakai oleh .github/workflows/android.yml:  tanda-tangan.sh <apk tanpa tanda tangan> <folder hasil>
set -euo pipefail
ALAT="$ANDROID_HOME/build-tools/35.0.0"
if [ -z "${KUNCI:-}" ] || [ -z "${SANDI:-}" ]; then
  echo '::notice title=Kunci belum diisi::Isi rahasia MIAW_KEYSTORE_BASE64 dan MIAW_KEYSTORE_PASS, lalu jalankan lagi.'
  exit 0
fi
berkas=$(mktemp)
trap 'rm -f "$berkas"' EXIT
chmod 600 "$berkas"
if ! sed '/^-----/d' <<< "$KUNCI" | tr -d '[:space:]' | base64 -d > "$berkas" 2> /dev/null; then
  echo '::error title=Kunci tidak terbaca::Isi MIAW_KEYSTORE_BASE64 bukan base64. Salin ulang seluruh teksnya.'
  exit 1
fi
mkdir -p "$2"
hasil="$2/miaw-tracker.apk"
"$ALAT/zipalign" -c 4 "$1"
if ! "$ALAT/apksigner" sign --ks "$berkas" --ks-key-alias miaw --ks-pass env:SANDI --key-pass env:SANDI --out "$hasil" "$1"; then
  echo '::error title=Tanda tangan gagal::Sandi atau berkas kuncinya tidak cocok.'
  exit 1
fi
rm -f "$hasil.idsig"
punya=$("$ALAT/apksigner" verify --print-certs "$hasil" | sed -n 's/^Signer #1 certificate SHA-256 digest: //p')
harus=$(grep -oE '([0-9A-F]{2}:){31}[0-9A-F]{2}' public/.well-known/assetlinks.json | head -1 | tr -d ':' | tr 'A-F' 'a-f')
if [ "$punya" != "$harus" ]; then
  echo '::error title=Kunci berbeda::Ini bukan kunci aplikasi yang sudah beredar. HP akan menolak pembaruannya.'
  rm -f "$hasil"
  exit 1
fi
echo "siap=ya" >> "$GITHUB_OUTPUT"
echo "::notice title=Aplikasi siap::Ditandatangani dengan kunci yang sama. $(sha256sum "$hasil" | cut -d' ' -f1)"
