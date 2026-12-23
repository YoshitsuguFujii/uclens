#!/usr/bin/env bash
# 配布するファイルを src-tauri/target/release/dist/ に作る。
#   uclens-macos-<arm64 か x86_64>.zip（と .sha256）: scripts/install.sh が入れる UC Lens.app
#   install.sh: 同じ版の zip を取るように、版を埋め込んだ scripts/install.sh の写し
set -euo pipefail

cd "$(dirname "$0")/.."
release=src-tauri/target/release
dist="$release/dist"
zip="uclens-macos-$(uname -m).zip"
version="$(node -p 'require("./package.json").version')"

mkdir -p "$dist"
node scripts/third-party-licenses.mjs "$release/THIRD_PARTY_LICENSES.txt"
npm run tauri build -- --config src-tauri/tauri.release.conf.json
app="$release/bundle/macos/UC Lens.app"
codesign --verify --strict "$app"

rm -f "$dist/$zip"
ditto -c -k --norsrc --noextattr --noacl --keepParent "$app" "$dist/$zip"
(cd "$dist" && shasum -a 256 "$zip" >"$zip.sha256")
sed "s|^release=latest/download\$|release=download/v$version|" scripts/install.sh >"$dist/install.sh"
grep -qx "release=download/v$version" "$dist/install.sh"
echo "作りました: $dist/$zip"
