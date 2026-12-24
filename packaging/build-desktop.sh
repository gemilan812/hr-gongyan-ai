#!/bin/bash
set -eu
cd "$(dirname "$0")/.."
: "${GY_WIN_NODE:?path to Windows x64 node.exe directory}" "${GY_GO:?path to go executable}"
tmp=$(mktemp -d)
base="$PWD"
mac="$tmp/root/共研 AI.app/Contents"
app="$mac/Resources/workshop"
mkdir -p "$tmp/windows" "$mac/MacOS" "$app" 安装包
cp packaging/mac/Info.plist "$mac"
cp packaging/mac/Workshop "$mac/MacOS"
cp "$(which node)" "$app/node"
cp "$(dirname "$(which node)")/../LICENSE" "$app/Node-LICENSE.txt"
for folder in "$app" "$tmp/windows"; do
  cp credentials.mjs webclip.mjs server.mjs lan.mjs staff.mjs ocr.mjs prompts.mjs project.mjs launcher.mjs package.json THIRD_PARTY_NOTICES.txt "$folder"
  mkdir -p "$folder/src";cp src/*.ts "$folder/src"
  cp -R web native "$folder/"
done
cp -R bin "$app/"
cp "$GY_WIN_NODE/node.exe" "$tmp/windows/"
cp "$GY_WIN_NODE/LICENSE" "$tmp/windows/Node-LICENSE.txt"
cp packaging/windows/{Start.cmd,shortcut.vbs} "$tmp/windows/"
cp packaging/windows/installer.go "$tmp/"
(cd "$tmp/windows";zip -q -r "$tmp/payload.zip" .)
(cd "$tmp"; export GOCACHE=/private/tmp/gykit/gocache GOOS=windows GOARCH=amd64 CGO_ENABLED=0
 "$GY_GO" build -trimpath -ldflags="-s -w -H=windowsgui" -o "$base/安装包/共研AI-v1.1-Windows10-11-x64.exe" installer.go)
codesign -f -s - "$tmp/root/共研 AI.app"
codesign --verify "$tmp/root/共研 AI.app"
pkgbuild --root "$tmp/root" --identifier cn.gongyan.workshop.mac --install-location /Applications --version 1.1.0 --ownership recommended "安装包/共研AI-v1.1-macOS-Apple芯片.pkg"
echo "$tmp" > /private/tmp/gykit/buildroot
