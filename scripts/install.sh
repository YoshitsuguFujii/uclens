#!/usr/bin/env bash
# UC Lens と起動コマンド uclens を入れる。もう一度実行すると、新しい版に入れ替える。
#
#   curl -fsSL https://github.com/YoshitsuguFujii/uclens/releases/latest/download/install.sh | bash
#   scripts/install.sh <zip>   # scripts/package-release.sh で作った zip を使う
set -euo pipefail

# 配布する写しでは、scripts/package-release.sh がここに版を埋め込む。
# latest のままだと、ダウンロードの間に次の版が公開されたとき、違う版の zip と組み合わさる。
release=latest/download
download="https://github.com/YoshitsuguFujii/uclens/releases/$release"
app="$HOME/Applications/UC Lens.app"
command="$HOME/.local/bin/uclens"

# 関数にまとめて最後に呼ぶ。curl が途中で切れたときに、届いた分だけが実行されるのを防ぐ。
main() {
    check_command
    work="$(mktemp -d)"
    trap clean_up EXIT
    restore
    if [ $# -gt 0 ]; then
        ditto -x -k "$1" "$work"
    else
        fetch
    fi
    codesign --verify --strict "$work/UC Lens.app"

    mkdir -p "$HOME/Applications" "$HOME/.local/bin"
    rm -rf "$app.new" "$app.old"
    ditto "$work/UC Lens.app" "$app.new"
    if [ -e "$app" ]; then
        mv "$app" "$app.old"
    fi
    mv "$app.new" "$app"
    ln -sfn "$app/Contents/Resources/cli/uclens" "$command"

    echo "入れました: $app"
    echo "入れました: $command"
    echo "UC Lens を開いているときは、いったん終了すると、次から新しい版になります。"
    case ":$PATH:" in
        *":$HOME/.local/bin:"*) echo "使い方: uclens <ディレクトリ>" ;;
        *) echo "$HOME/.local/bin を PATH に足すと、uclens <ディレクトリ> で開けます。" ;;
    esac
}

check_command() {
    if [ -e "$command" ] && ! grep -q 'com.yoshitsugufujii.uclens' "$command"; then
        echo "$command に別のコマンドがあるので、止めました。" >&2
        exit 1
    fi
}

fetch() {
    # uname -m は、Rosetta で動くシェルでは Apple シリコンでも x86_64 になる。
    if [ "$(sysctl -n hw.optional.arm64 2>/dev/null)" != 1 ]; then
        echo "ビルド済みのアプリは Apple シリコンの Mac 用だけです。" >&2
        echo "ほかの Mac では、リポジトリで scripts/package-release.sh を実行し、できた zip を scripts/install.sh に渡してください。" >&2
        exit 1
    fi
    local zip=uclens-macos-arm64.zip
    echo "ダウンロードしています: $download/$zip"
    curl -fsSL -o "$work/$zip" "$download/$zip"
    curl -fsSL -o "$work/$zip.sha256" "$download/$zip.sha256"
    (cd "$work" && shasum -a 256 --check --quiet "$zip.sha256")
    ditto -x -k "$work/$zip" "$work"
}

# 入れ替えの途中で終わり、アプリが無くなっていたら、前の版に戻す。
restore() {
    if [ ! -e "$app" ] && [ -e "$app.old" ]; then
        mv "$app.old" "$app"
    fi
}

clean_up() {
    trap '' INT TERM HUP
    set +e
    restore
    rm -rf "$app.new" "$work"
    if [ -e "$app" ]; then
        rm -rf "$app.old"
    fi
}

main "$@"
