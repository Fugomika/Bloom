#!/bin/sh
# Builds build/bloom-widget.apk with the plain SDK tools (no Gradle, no third-party libraries).
# SUPABASE_URL / OUT can be overridden for testing against a mock server.
set -eu
here="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
sdk="${ANDROID_HOME:-$HOME/Library/Android/sdk}"
bt="$sdk/build-tools/37.0.0"
jar="$sdk/platforms/android-36.1/android.jar"
export JAVA_HOME="/Applications/Android Studio.app/Contents/jbr/Contents/Home"
export PATH="$JAVA_HOME/bin:$PATH"
conf="$here/../../wrangler.jsonc"
url="${SUPABASE_URL:-$(sed -n 's/.*"SUPABASE_URL": *"\([^"]*\)".*/\1/p' "$conf")}"
key="$(sed -n 's/.*"SUPABASE_ANON_KEY": *"\([^"]*\)".*/\1/p' "$conf")"
out="${OUT:-$here/build}"
# Kept outside the repo; updates only install over the app if signed with this same key
keystore="$HOME/.android/bloom-widget.keystore"

work="$(mktemp -d)"
mkdir -p "$out" "$work/gen/dev/fugomika/bloom" "$work/classes" "$work/dex"
printf 'package dev.fugomika.bloom;\nfinal class Config {\n    static final String URL = "%s";\n    static final String ANON_KEY = "%s";\n}\n' "$url" "$key" > "$work/gen/dev/fugomika/bloom/Config.java"
manifest="$here/AndroidManifest.xml"
case "$url" in http://*) sed 's/usesCleartextTraffic="false"/usesCleartextTraffic="true"/' "$manifest" > "$work/AndroidManifest.xml"; manifest="$work/AndroidManifest.xml";; esac

"$bt/aapt2" compile --dir "$here/res" -o "$work/res.zip"
"$bt/aapt2" link -o "$work/base.apk" -I "$jar" --manifest "$manifest" --java "$work/gen" "$work/res.zip"
javac -Xlint:-options --release 11 -classpath "$jar" -d "$work/classes" "$here"/src/dev/fugomika/bloom/*.java "$work"/gen/dev/fugomika/bloom/*.java
"$bt/d8" --release --min-api 31 --lib "$jar" --output "$work/dex" $(find "$work/classes" -name '*.class')
(cd "$work/dex" && zip -qj "$work/base.apk" classes.dex)
"$bt/zipalign" -f 4 "$work/base.apk" "$work/aligned.apk"
[ -f "$keystore" ] || keytool -genkeypair -keystore "$keystore" -storepass android -keypass android -alias bloom -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Bloom Widget"
"$bt/apksigner" sign --ks "$keystore" --ks-pass pass:android --out "$out/bloom-widget.apk" "$work/aligned.apk"
echo "$out/bloom-widget.apk"
