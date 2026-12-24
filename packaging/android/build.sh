#!/bin/bash
set -eu
cd "$(dirname "$0")/../.."
: "${TOOLS:?Android SDK Build Tools}" "${PLATFORM:?android.jar}" "${JAVA_HOME:?JDK 17}" "${GY_KEY:?签名密钥文件}" "${GY_PASS:?签名密码}"
export PATH="$JAVA_HOME/bin:$TOOLS:$PATH"
out="$(mktemp -d)"
mkdir -p "$out/classes" "$out/assets" "$out/dex"
cp web/{app.css,app.js,index.html,logo.svg} "$out/assets/"
aapt2 compile --dir packaging/android/res -o "$out/assets.zip"
aapt2 link -I "$PLATFORM" --manifest packaging/android/AndroidManifest.xml -A "$out/assets" -o "$out/android.apk" "$out/assets.zip"
javac -encoding UTF-8 -source 11 -target 11 -classpath "$PLATFORM" -d "$out/classes" packaging/android/Workshop.java
d8 --lib "$PLATFORM" --min-api 29 --output "$out/dex" "$out"/classes/cn/gongyan/workshop/*.class
(cd "$out/dex" && zip -q "$out/android.apk" classes.dex)
zipalign -f 4 "$out/android.apk" "$out/aligned.apk"
apk="安装包/共研AI-v1.1-Android.apk"
apksigner sign --ks "$GY_KEY" --ks-pass env:GY_PASS --v4-signing-enabled false --out "$apk" "$out/aligned.apk"
apksigner verify -v "$apk" | head -8
aapt2 dump badging "$apk" | head -4
