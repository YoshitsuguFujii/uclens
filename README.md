# UC Lens

コーバーンの書き方で書かれた Markdown のユースケース（UC）を読む、macOS のデスクトップアプリ。

- 主成功シナリオの各ステップの下に、対応する拡張を枝で出し、その場で開いて読める
- 「ステップ 2 へ戻る」「2b2 へ進む」のような文中の番号と、文書どうしのリンクをたどれる
- 上位・下位の UC と、その UC を参照している文書が分かる
- ファイルを書き換えると、表示に反映される

元の Markdown は書き換えない。外部とも通信しない。

## 入れ方

macOS 15 以降で動く。ビルド済みのアプリは、Apple シリコンの Mac 用だけを配っている。

```sh
curl -fsSL https://github.com/YoshitsuguFujii/uclens/releases/latest/download/install.sh | bash
```

アプリを `~/Applications` に、起動コマンド `uclens` を `~/.local/bin` に入れる。`~/.local/bin` は `PATH` に入れておく。新しい版にするときは、もう一度実行する。

Apple の公証を受けていないので、macOS の設定によっては起動を止められることがある。

自分でビルドするときと、Intel の Mac では、Node.js 24 以上と Rust を用意して、リポジトリで次を実行する。

```sh
npm ci
scripts/package-release.sh
scripts/install.sh "src-tauri/target/release/dist/uclens-macos-$(uname -m).zip"
```

## 使い方

```sh
uclens docs/use-cases     # その下の Markdown を、すべて読み込む
uclens docs/UC-001.md     # ファイルを 1 つだけ読み込む
```

起動済みのときは、同じウィンドウの内容が切り替わる。

| キー | 動き |
|---|---|
| ⌘P | 番号か名前で UC を探す |
| ⌘[ / ⌘] | 戻る / 進む |
| ⌘＋ / ⌘− / ⌘0 | 文字を大きくする / 小さくする / 元に戻す |

`.` で始まるディレクトリと `node_modules` は読み込まない。渡した場所の外へのリンクは「範囲外」と示し、開かない。

## 読み取れる書き方

専用の記法は要らない。[fixtures](./fixtures/README.md) に例がある。

| 読み取るもの | 書き方 |
|---|---|
| 番号と名前 | 見出し 1 の `UC-003: 宿泊を予約する` |
| 属性 | 見出し 1 の下の `- レベル: ユーザー目的` のような箇条書き |
| ステップ | `## 主成功シナリオ` の番号付きリスト |
| 拡張 | `## 拡張` の `2a.`・`2a1.`・`2a1a.`・`*a.` で始まる行 |
| 上位・下位 | `- 上位の UC: [UC-001](…) ステップ 2`。書かれていなければ、上位のステップの中のリンクから推定する |
| スコープの名前 | README の `` - `ディレクトリ名`: 名前 ``。無ければディレクトリ名 |

`## 3. 主成功シナリオ` のように、見出しに番号があってもよい。読み取れない節は、理由を添えて Markdown のまま表示する。ラベルと見出しの語は `src/core/vocabulary.ts` にある。

## 開発

```sh
npm run dev                                  # ブラウザで、fixtures の架空のデータを表示する
npm run tauri dev -- -- -- "$PWD/fixtures"  # アプリとして起動する
npm run lint && npm run typecheck && npm test
(cd src-tauri && cargo clippy --all-targets && cargo test)
```

版を出すときは、`package.json` の `version` を上げて `v0.1.0` の形のタグを push する。GitHub Releases に下書きができるので、中身を確かめて公開する。

```text
src/core/      UC の解析と関係の算出。React にも Tauri にも依存しない
src/app/       画面
src/platform/  ファイルの読み込みの差し替え口（Tauri 版・メモリ版）
src-tauri/     ファイルの読み込み・範囲の検査・監視・開く場所の受け取り
cli/           起動コマンド
scripts/       配布する zip の作成と、入れるためのスクリプト
fixtures/      架空の UC。テストと開発で使う
```

## ライセンス

[MIT](./LICENSE)
