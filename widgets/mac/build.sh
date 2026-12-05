#!/bin/sh
# Builds "Bloom Widget.app". SUPABASE_URL / OUT can be overridden for testing against a mock server.
set -eu
here="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
conf="$here/../../wrangler.jsonc"
url="${SUPABASE_URL:-$(sed -n 's/.*"SUPABASE_URL": *"\([^"]*\)".*/\1/p' "$conf")}"
key="$(sed -n 's/.*"SUPABASE_ANON_KEY": *"\([^"]*\)".*/\1/p' "$conf")"
out="${OUT:-$here/build}"
id="${BUNDLE_ID:-dev.fugomika.bloomwidget}"
app="$out/Bloom Widget.app"

mkdir -p "$app/Contents/MacOS" "$out/gen"
printf 'enum Config {\n    static let url = "%s"\n    static let anonKey = "%s"\n}\n' "$url" "$key" > "$out/gen/Config.swift"
swiftc -O -parse-as-library -target arm64-apple-macosx14.0 "$here/BloomWidget.swift" "$out/gen/Config.swift" -o "$app/Contents/MacOS/BloomWidget"
cat > "$app/Contents/Info.plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<plist version="1.0"><dict>
  <key>CFBundleIdentifier</key><string>$id</string>
  <key>CFBundleName</key><string>Bloom Widget</string>
  <key>CFBundleExecutable</key><string>BloomWidget</string>
  <key>CFBundlePackageType</key><string>APPL</string>
  <key>CFBundleShortVersionString</key><string>1.0</string>
  <key>LSMinimumSystemVersion</key><string>14.0</string>
  <key>LSUIElement</key><true/>
  <key>NSAppTransportSecurity</key><dict><key>NSAllowsLocalNetworking</key><true/></dict>
</dict></plist>
PLIST
mkdir -p "$app/Contents/Resources"
cp "$here/../../public/art/"*.svg "$app/Contents/Resources/"
codesign --force --sign - "$app"
echo "$app"
