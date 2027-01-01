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

    message installed "$app"
    message installed "$command"
    message restart
    case ":$PATH:" in
        *":$HOME/.local/bin:"*) message usage ;;
        *) message add_to_path "$HOME/.local/bin" ;;
    esac
}

# cli/uclens と同じ順で決める
language() {
    local preferred=${LC_ALL:-${LC_MESSAGES:-${LANG:-}}} tag
    if [ -z "$preferred" ]; then
        # アプリだけに選んだ言語があれば、そちらを使う
        preferred=$(defaults read com.yoshitsugufujii.uclens AppleLanguages 2>/dev/null || defaults read -g AppleLanguages 2>/dev/null) || preferred=
    fi
    for tag in $(echo "$preferred" | tr -d '(",)' | tr '[:upper:]' '[:lower:]'); do
        case $tag in
            ja | ja[-_.@]*) echo ja; return ;;
            en | en[-_.@]*) echo en; return ;;
        esac
    done
    echo en
}

# 訳の無い言語には、英語を出す
message() {
    case $(language):$1 in
        ja:installed) echo "入れました: $2" ;;
        *:installed) echo "Installed: $2" ;;
        ja:restart) echo "UC Lens を開いているときは、いったん終了すると、次から新しい版になります。" ;;
        *:restart) echo "If UC Lens is open, quit it and open it again to use the new version." ;;
        ja:usage) echo "使い方: uclens <ディレクトリ>" ;;
        *:usage) echo "Usage: uclens <directory>" ;;
        ja:add_to_path) echo "$2 を PATH に足すと、uclens <ディレクトリ> で開けます。" ;;
        *:add_to_path) echo "Add $2 to your PATH to open a directory with uclens <directory>." ;;
        ja:other_command) echo "$2 に別のコマンドがあるので、止めました。" ;;
        *:other_command) echo "Stopped because there is another command at $2." ;;
        ja:apple_silicon_only)
            echo "ビルド済みのアプリは Apple シリコンの Mac 用だけです。"
            echo "ほかの Mac では、リポジトリで scripts/package-release.sh を実行し、できた zip を scripts/install.sh に渡してください。"
            ;;
        *:apple_silicon_only)
            echo "The prebuilt app is only for Macs with Apple silicon."
            echo "On other Macs, run scripts/package-release.sh in the repository and pass the zip it makes to scripts/install.sh."
            ;;
        ja:downloading) echo "ダウンロードしています: $2" ;;
        *:downloading) echo "Downloading: $2" ;;
    esac
}

check_command() {
    if [ -e "$command" ] && ! grep -q 'com.yoshitsugufujii.uclens' "$command"; then
        message other_command "$command" >&2
        exit 1
    fi
}

fetch() {
    # uname -m は、Rosetta で動くシェルでは Apple シリコンでも x86_64 になる。
    if [ "$(sysctl -n hw.optional.arm64 2>/dev/null)" != 1 ]; then
        message apple_silicon_only >&2
        exit 1
    fi
    local zip=uclens-macos-arm64.zip
    message downloading "$download/$zip"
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
