# UC Lens

[English](README.md)

[アリスター・コーバーン（Alistair Cockburn）](https://link.amazon/B02pWa1gE)の書き方で書かれた Markdown のユースケース（UC）を読む、macOS のデスクトップアプリ。

![主成功シナリオのステップの下に、対応する拡張が枝で並ぶ画面](docs/images/ja/extensions.png)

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

### 試す

架空の図書館の UC を、[サンプル](./examples/ja/README.md)として置いている。

```sh
git clone https://github.com/YoshitsuguFujii/uclens.git
uclens uclens/examples/ja
```

UC がもっと多いものは、架空の山小屋の予約サービス「やまどまり」で試せる。開けないリンクの表示を見られるように、リンク先の無いリンクも入れてある。

```sh
uclens uclens/fixtures
uclens export uclens/fixtures -o yamadomari.html   # ブラウザで読める HTML に書き出す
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
| ⌘F | 表示している文書の中を探す（書き出した HTML を Windows・Linux で開いたときは Ctrl+F） |
| ⌘[ / ⌘] | 戻る / 進む |
| ⌘＋ / ⌘− / ⌘0 | 文字を大きくする / 小さくする / 元に戻す |

書き出した HTML で効くのは、検索のキーだけ。ほかのキーはブラウザの動きのままになる。

`.` で始まるディレクトリと `node_modules` は読み込まない。渡した場所の外へのリンクは「範囲外」と示し、開かない。

### HTML に書き出す

UC Lens を入れていない人にも、1 つの HTML ファイルで渡せる。ブラウザで開けば、アプリと同じ画面で読める。通信はしない。

```sh
uclens export docs/use-cases -o use-cases.html
```

アプリでは、上の帯の書き出しボタンか、メニューの「ファイル > HTML として書き出す…」（⇧⌘E）で、いま開いている場所を書き出す。

印刷すると、表示している文書の全体が出る。閉じた拡張の手順も出る。

文字コードや権限のために読めない Markdown やディレクトリがあっても、残りを書き出す。`uclens export` は、読めなかったものの相対パスを標準エラーに出す。アプリでは、サイドバーと、書き出したあとのダイアログに出る。

書き出す場所の外を指すシンボリックリンクの先は、読まず、HTML に入れない。`uclens export` は、そのうち Markdown とディレクトリの相対パスを標準エラーに出す。アプリでは、書き出したあとのダイアログに出る。多いときは、ダイアログでは残りが件数だけになる。すべては `uclens export` で確かめられる。リンク先が見つからないディレクトリへのリンクと、読み込まないディレクトリの中を指すリンクは、HTML に入らず、知らせも出ない。

HTML には、読み込んだ Markdown の全文が入る。名前が `.` で始まる Markdown のファイルも入る。渡してよい文書だけの場所を書き出す。UC Lens が足す場所の情報は、読み込んだ Markdown の相対パスだけで、この Mac の中の絶対パス、開いたディレクトリの名前、読み込んでいないファイルの名前は入れない。ただし、Markdown のファイルへのシンボリックリンクをアプリで開いて書き出すと、リンク先のファイルの名前が入る。リンクの名前にするには、`uclens export` を使う。直下の UC のスコープは「ユースケース」と出る。書き出したあとの変更は反映されない。

書き出した HTML では、書き出した場所の中のファイルを指す相対パスのリンクのうちリンク先が HTML に入っていないものと、`/` で始まる絶対パスのリンクを「未収録」と示し、開かない。絶対パスのリンクは、リンク先が HTML に入っていても開かず、上位・下位の図と「ここを参照している」にも出ない。ファイルを 1 つだけ書き出したときは、ほかのファイルへの相対パスのリンクを「範囲外」と示す。書き出した場所の外へ一度出て戻る相対パスのリンク（`docs/use-cases` を書き出したときの `../use-cases/a.md` など）も「範囲外」と示し、開かない。

書き出した HTML は、Chrome 117・Safari 17.4・Firefox 128 以降で開ける。Firefox 140 より前では、検索で一致した箇所に色が付かず、件数の表示と移動だけが動く。

UC Lens と、HTML の中に入っているパッケージの著作権表示とライセンスの条文は、HTML の末尾のコメントに入る。画面には出ない。

## 画面

### 長い UC を読む

利害関係者・事前条件・保証などを、書かれた順に読む。右の欄に、上位・下位の UC と、参照している文書が出る。

![UC の本文と、右の欄の上位・下位の図](docs/images/ja/use-case.png)

### アクターとシステムの境界

題名の下の「アクターと境界を図で見る」を押すと、主アクターと二次アクターが図で出る。

![主アクター、システムの境界、二次アクターの図](docs/images/ja/actors.png)

### 補助資料

UC でない Markdown も、同じ画面で読める。

![表のある補助資料](docs/images/ja/supporting-document.png)

### UC を探す

⌘P を押し、番号か名前で探す。

![UC を名前で探す欄](docs/images/ja/quick-open.png)

### ダーク表示

macOS の外観の設定に合わせて切り替わる。

![ダーク表示](docs/images/ja/dark.png)

## 読み取れる書き方

専用の記法は要らない。[サンプル](./examples/ja/README.md)のように書く。

| 読み取るもの | 書き方 |
|---|---|
| 番号と名前 | 見出し 1 の `UC-003: 本を予約する` |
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
npm run build:viewer                         # 書き出す HTML の土台。アプリに取り込むので、cargo の前に作る
(cd src-tauri && cargo clippy --all-targets && cargo test)
```

版を出すときは、`package.json` の `version` を上げて `v0.1.0` の形のタグを push する。GitHub Releases に下書きができるので、中身を確かめて公開する。

```text
src/core/      UC の解析と関係の算出。React にも Tauri にも依存しない
src/app/       画面
src/platform/  ファイルの読み込みの差し替え口（Tauri 版・メモリ版）
src-tauri/     ファイルの読み込み・範囲の検査・監視・開く場所の受け取り・HTML の書き出し
cli/           起動コマンド
scripts/       配布する zip の作成と、入れるためのスクリプト
examples/      試すためのサンプル（日本語と英語）
fixtures/      架空の UC（日本語）。テストと開発のほか、試すときにも使う
```

## ライセンス

[MIT](./LICENSE)

---

アリスター・コーバーンの名前のリンクは、『ユースケース実践ガイド』の Amazon アソシエイトのリンク。
