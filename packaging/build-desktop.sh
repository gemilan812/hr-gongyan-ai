#!/bin/bash
set -eu
cd "$(dirname "$0")/.."
bash packaging/build-windows.sh
tmp=$(mktemp -d)
mac="$tmp/root/共研 AI.app/Contents"
app="$mac/Resources/workshop"
mkdir -p "$mac/MacOS" "$app" 安装包
cp packaging/mac/Info.plist "$mac"
cp packaging/mac/Workshop "$mac/MacOS"
cp "$(which node)" "$app/node"
cp "$(dirname "$(which node)")/../LICENSE" "$app/Node-LICENSE.txt"
for folder in "$app"; do
  cp credentials.mjs webclip.mjs server.mjs lan.mjs staff.mjs ocr.mjs prompts.mjs project.mjs launcher.mjs package.json THIRD_PARTY_NOTICES.txt "$folder"
  mkdir -p "$folder/src";cp src/*.ts "$folder/src"
  cp -R web native "$folder/"
done
cp -R bin "$app/"
codesign -f -s - "$tmp/root/共研 AI.app"
codesign --verify "$tmp/root/共研 AI.app"
pkgbuild --root "$tmp/root" --identifier cn.gongyan.workshop.mac --install-location /Applications --version 1.1.0 --ownership recommended "安装包/共研AI-v1.1-macOS-Apple芯片.pkg"
