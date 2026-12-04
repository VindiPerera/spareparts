#!/usr/bin/env bash
# Builds the ready-to-copy offline package for Windows 7 (run on a computer with internet).
# Needs: php, composer, node, npm, curl, unzip, python3 with Pillow.
set -euo pipefail
cd "$(dirname "$0")/.."
REPO=$PWD
OUT=${1:-$REPO/dist}
CACHE=$OUT/cache
PKG=$OUT/SpareParts
XAMPP_SHA=ce3bdf852bd62c7363cb51d66e709b6a9bf5f3ea59bc1712ffda11d9238e5651
FIREFOX=115.46.0esr

mkdir -p "$CACHE"
fetch() { [ -s "$CACHE/$1" ] || { curl -fSL --retry 3 -o "$CACHE/$1.part" "$2"; mv "$CACHE/$1.part" "$CACHE/$1"; }; }
fetch xampp.zip "https://sourceforge.net/projects/xampp/files/XAMPP%20Windows/8.2.12/xampp-portable-windows-x64-8.2.12-0-VS16.zip/download"
echo "$XAMPP_SHA  $CACHE/xampp.zip" | sha256sum -c -
fetch vc_redist.x64.exe "https://aka.ms/vs/17/release/vc_redist.x64.exe"
fetch firefox.exe "https://ftp.mozilla.org/pub/firefox/releases/$FIREFOX/win64/en-US/Firefox%20Setup%20$FIREFOX.exe"
curl -fsSL "https://ftp.mozilla.org/pub/firefox/releases/$FIREFOX/SHA256SUMS" \
  | awk -v f="win64/en-US/Firefox Setup $FIREFOX.exe" -v p="$CACHE/firefox.exe" 'substr($0, index($0,$2))==f {print $1"  "p}' | sha256sum -c -

rm -rf "$PKG"
mkdir -p "$PKG"/{app,runtime,prerequisites,assets}

echo "== Application"
npm ci --no-audit --no-fund
npm run build
for item in app artisan bootstrap composer.json composer.lock config database public resources routes storage; do
  git ls-files -z --cached --others --exclude-standard -- "$item" | xargs -0 -r cp --parents -t "$PKG/app"
done
rm -rf "$PKG/app/public/build"
cp -r public/build "$PKG/app/public/build"
(cd "$PKG/app" && composer install --no-dev --optimize-autoloader --no-interaction --no-progress --no-scripts \
  && php artisan package:discover)
rm -f "$PKG"/app/bootstrap/cache/config.php

# Current certificate list, so HTTPS sync also works on an old Windows.
mkdir -p "$PKG/app/resources/certs"
fetch cacert.pem "https://curl.se/ca/cacert.pem"
cp "$CACHE/cacert.pem" "$PKG/app/resources/certs/cacert.pem"

echo "== Runtime"
TMP=$(mktemp -d)
unzip -q "$CACHE/xampp.zip" 'xampp/apache/bin/*' 'xampp/apache/modules/*' 'xampp/apache/conf/*' \
  'xampp/php/*' 'xampp/mysql/bin/*' 'xampp/mysql/share/*' -d "$TMP"
rm -rf "$TMP"/xampp/php/{windowsXamppPhp,pear,extras,docs,tests,dev}
rm -f "$TMP"/xampp/mysql/bin/*.pdb "$TMP"/xampp/mysql/bin/my.ini "$TMP"/xampp/php/php.ini
mv "$TMP"/xampp/{apache,php,mysql} "$PKG/runtime/"
# Some Windows 7 PCs have a missing or mismatched C runtime, so PHP and Apache get their own copy.
for target in php apache/bin; do
  cp "$PKG"/runtime/mysql/bin/{api-ms-win-*,ucrtbase,vcruntime140*,msvcp140*}.dll "$PKG/runtime/$target/"
done
rm -rf "$TMP"

echo "== Installer files"
cp -r windows/scripts windows/templates "$PKG/"
cp windows/*.bat windows/INSTALL.txt "$PKG/"
sed -i 's/$/\r/' "$PKG"/*.bat "$PKG"/INSTALL.txt "$PKG"/scripts/*.vbs
cp "$CACHE/vc_redist.x64.exe" "$PKG/prerequisites/"
cp "$CACHE/firefox.exe" "$PKG/prerequisites/Firefox-Setup-$FIREFOX-win64.exe"
python3 -c "from PIL import Image; import sys
im=Image.open(sys.argv[1]).convert('RGBA'); s=max(im.size)
c=Image.new('RGBA',(s,s)); c.paste(im,((s-im.width)//2,(s-im.height)//2))
c.resize((256,256)).save(sys.argv[2],sizes=[(16,16),(32,32),(48,48),(64,64),(256,256)], bitmap_format='bmp')" \
  public/brand/mark.png "$PKG/assets/app.ico"

rm -f "$OUT/SpareParts-win7.zip"
(cd "$OUT" && zip -qr SpareParts-win7.zip SpareParts)
# For a computer that is already installed: application and installer files (no data, settings or runtime).
rm -f "$OUT/SpareParts-update.zip"
(cd "$OUT" && zip -qr SpareParts-update.zip SpareParts/app SpareParts/scripts SpareParts/templates SpareParts/*.bat SpareParts/INSTALL.txt -x 'SpareParts/app/.env' 'SpareParts/app/public/uploads/*')
echo "Done: $OUT/SpareParts-win7.zip and $OUT/SpareParts-update.zip"
