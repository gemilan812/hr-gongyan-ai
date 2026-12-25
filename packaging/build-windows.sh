#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
: "${GY_WIN_NODE:?path to Windows x64 node.exe and LICENSE directory}" "${GY_GO:?path to Go executable}"
tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT
out="$PWD/安装包"
mkdir -p "$tmp/payload/src" "$tmp/repair" "$out"
cp credentials.mjs webclip.mjs server.mjs lan.mjs staff.mjs ocr.mjs prompts.mjs project.mjs launcher.mjs package.json THIRD_PARTY_NOTICES.txt "$tmp/payload/"
cp src/*.ts "$tmp/payload/src/"
cp -R web native "$tmp/payload/"
cp "$GY_WIN_NODE/node.exe" "$tmp/payload/"
cp "$GY_WIN_NODE/LICENSE" "$tmp/payload/Node-LICENSE.txt"
cp packaging/windows/installer.go "$tmp/"
# Normalize checkout line endings and reject characters that depend on cmd's code page.
for script in Start.cmd Repair-Start.cmd shortcut.vbs; do
  iconv -f UTF-8 -t ASCII "packaging/windows/$script" | awk '{sub(/\r$/, ""); printf "%s\r\n", $0}' > "$tmp/repair/$script"
  LC_ALL=C awk 'substr($0,length($0),1)!="\r" || $0 ~ /[^ -~\r\t]/ {exit 1} END{if(!NR)exit 1}' "$tmp/repair/$script"
done
cp "$tmp/repair/"{Start.cmd,shortcut.vbs} "$tmp/payload/"
(cd "$tmp/payload"; zip -q -r "$tmp/payload.zip" .)
(cd "$tmp"; GOOS=windows GOARCH=amd64 CGO_ENABLED=0 "$GY_GO" build -trimpath -ldflags="-s -w -H=windowsgui" -o "$out/GongyanAI-v1.1.1-Windows-x64.exe" installer.go)
(cd "$tmp/repair"; zip -q "$out/GongyanAI-v1.1-Windows-Launch-Repair.zip" Start.cmd Repair-Start.cmd)
