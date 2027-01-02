# UC Lens

[English](README.md)

[アリスター・コーバーン（Alistair Cockburn）](https://en.wikipedia.org/wiki/Alistair_Cockburn)の書き方で書かれた Markdown のユースケース（UC）を読む、macOS のデスクトップアプリ。書き方は『[ユースケース実践ガイド](https://link.amazon/B02pWa1gE)』を参照（Amazon アソシエイトのリンク）。

![主成功シナリオのステップの下に、対応する拡張が枝で並ぶ画面](docs/images/ja/extensions.png)

- 主成功シナリオの各ステップの下に、対応する拡張を枝で出し、その場で開いて読める
- 「ステップ 2 へ戻る」「2b2 へ進む」のような文中の番号と、文書どうしのリンクをたどれる
- 上位・下位の UC と、その UC を参照している文書が分かる
- 文書の全体を、点と線の図で見渡し、点から文書を開ける
- UC を、業務領域のディレクトリごとにまとめて並べ、タグや文字で絞り込める
- ファイルを書き換えると、表示に反映される

元の Markdown は書き換えない。外部とも通信しない。

## 対応言語

画面・メニュー・知らせの表示と、UC の読み取りの両方で、次の 9 言語に対応している。

日本語、English（英語）、简体中文（中国語の簡体字）、繁體中文（中国語の繁体字）、한국어（韓国語）、Español（スペイン語）、Français（フランス語）、Deutsch（ドイツ語）、Português（ポルトガル語）

アプリは macOS の言語、書き出した HTML はブラウザの言語に合わせる。どちらも、優先する言語のうち対応している最初の言語で出し、どれにも対応していなければ英語で出す。UC は、画面の言語によらず、書かれた言語で読み取る。詳しくは「[読み取れる書き方](#読み取れる書き方)」にある。

ターミナルのコマンドは、日本語と英語だけで出る。ロケール（`LC_ALL`・`LC_MESSAGES`・`LANG` の順。無ければ macOS の言語）に合わせ、ほかのロケールでは英語で出す。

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

![サンプルを開いた画面。左に UC の一覧、右にアクターと目的の一覧が出る](docs/images/ja/sample.png)

## 使い方

```sh
uclens docs/use-cases     # その下の Markdown を、すべて読み込む
uclens docs/UC-001.md     # ファイルを 1 つだけ読み込む
```

起動済みのときは、同じウィンドウの内容が切り替わる。

| キー | 動き |
|---|---|
| ⌘P | 番号・名前・タグで UC を探す |
| ⌘F | 表示している文書の中を探す（書き出した HTML を Windows・Linux で開いたときは Ctrl+F） |
| ⌘[ / ⌘]、⌘← / ⌘→ | 戻る / 進む（右クリックのメニューと、マウスの戻る・進むボタンでもできる） |
| ⌘＋ / ⌘− / ⌘0 | 文字を大きくする / 小さくする / 元に戻す |

書き出した HTML で効くのは、検索のキーだけ。ほかのキーはブラウザの動きのままになる。

`.` で始まるディレクトリと `node_modules` は読み込まない。渡した場所の外へのリンクは「範囲外」と示し、開かない。

### HTML に書き出す

上の帯の書き出しボタンか、メニューの「ファイル > HTML として書き出す…」（⇧⌘E）で、いま開いている場所を 1 つの HTML に書き出す。

書き出した HTML をブラウザで直接開くと、開いている文書と、本文・階層・グラフ・全体グラフのどれを見ているかが、URL の `#` の後ろに出る。その URL で同じ HTML を開ける相手に渡すと、相手には、同じ文書の同じ本文や図が開く。ほかのページに埋め込まれた HTML では、URL は変わらない。見てきた文書と図は、どちらでもブラウザの戻る・進むでたどれる。

書き出した HTML は、Chrome 117・Safari 17.4・Firefox 128 以降で開ける。Firefox 140 より前では、検索で一致した箇所に色が付かず、件数の表示と移動だけが動く。

書き出した HTML は、Claude Code を使っているなら、artifact にすればほかの人とも共有できる。

コマンドでも書き出せる。

```sh
uclens export docs/use-cases -o use-cases.html
```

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

### 全体グラフ

![文書を点、上位・下位と参照の関係を線で表した図](docs/images/ja/graph.png)

### グラフ

![読んでいる UC と、直接つながる文書を、点と線で表した図](docs/images/ja/local-graph.png)

### 階層

![読んでいる UC を含む階層の全体を、目的の高い UC を上にして表した図](docs/images/ja/hierarchy.png)

### UC を探す

⌘P を押し、番号・名前・タグで探す。番号と名前だけで当たるものが、タグで当たるものより先に並ぶ。

![UC を名前で探す欄](docs/images/ja/quick-open.png)

### 一覧を絞り込む

左の一覧は、上の欄に打った番号・名前・タグで絞り込める。欄の下の色付きのボタンを押すと、そのレベルの UC か、補助資料だけになる。もう一度押すと、種類の絞り込みが外れる。一覧の下のタグか、UC・補助資料の題名の下のタグを押すと、そのタグを持つものだけになる。2 つ以上選ぶと、すべてを持つものだけになる。タグの横の数は、UC の数。補助資料だけにあるタグは 0 になる。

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
| カテゴリ | スコープのディレクトリの下の、中に UC があるディレクトリ（レベルのディレクトリを除く）。ディレクトリ名をそのまま表示する |
| タグ | ファイルの先頭の Front Matter の `tags` |

`## 3. 主成功シナリオ` のように、見出しに番号があってもよい。読み取れない節は、理由を添えて Markdown のまま表示する。

ラベル・見出し・レベルは、[対応言語](#対応言語)のどれでも書ける。1 つの場所に、違う言語の UC が混ざっていてもよい。読める語は `src/core/vocabulary/` に、1 つの言語に 1 つのファイルで置いてある。ほかの語で書いたものは、書かれたとおりに表示する。項目名が `レベル` の欄では、日本語と英語のレベルの名前だけを読む。`Level` の欄では、欄の日本語・英語からも、ディレクトリ名からもレベルが決まらないときだけ、ほかの言語の名前を読む。

文中のステップの番号は、`ステップ 2`・`paso 2`・`步骤2` のように「ステップ」に当たる語の後ろにあれば、リンクになる。`3단계` のように、語の前にある番号はリンクにならない。スペイン語・フランス語・ドイツ語・ポルトガル語で、`paso 2 de UC-001` のように、「ステップ」に当たる語の付いた番号の後ろに、同じ文で別の UC が出てくるものも、リンクにならない。英語では、`step 2 of UC-001` のように、番号のすぐ後ろに `of` か `in` で別の UC が続くものが、リンクにならない。

### レベル

`- レベル:` の欄に次のどれかの語を書くか、`user-goal/` のような名前のディレクトリに置く。ほかの言語にも、`Nivel: Objetivo de usuario (nivel del mar)` のように、レベルの名前とたとえがある。それらは欄でだけ読み、ディレクトリ名では読まない。

| レベル | 英語 | たとえ |
|---|---|---|
| 非常に粗い要約 | Very high summary | 雲・Cloud・☁️ |
| 要約 | Summary | 凧・Kite・🪁 |
| ユーザー目的 | User goal | 海面・Sea level・🌊 |
| サブ機能 | Subfunction | 魚・Fish・🐟 |
| 下位のサブ機能・細かすぎる | Lower subfunction・Too low | 貝・Clam・🐚 |

### カテゴリとタグ

スコープの下をディレクトリで分けると、一覧がカテゴリごとにまとまる。タグはファイルの先頭に書き、`/` で区切ると、カテゴリでまとめられる。

```markdown
---
tags:
  - カテゴリA/タグA
  - カテゴリA/タグB
---

# UC-002: 本を借りる
```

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
src/messages/  画面に出す文言。1 つの言語に 1 つのファイル
src/platform/  ファイルの読み込みの差し替え口（Tauri 版・メモリ版）
src-tauri/     ファイルの読み込み・範囲の検査・監視・開く場所の受け取り・HTML の書き出し
cli/           起動コマンド
scripts/       配布する zip の作成と、入れるためのスクリプト
examples/      試すためのサンプル（日本語と英語）
fixtures/      架空の UC（日本語）。テストと開発に使う
```

表示する言語を足すときは、`src/messages/` と `src-tauri/src/messages/` に文言のファイルを 1 つずつ足し、`src/messages/messages.ts` の `MESSAGES`、`src-tauri/src/messages/mod.rs` の `ALL`、`src-tauri/Info.plist` に登録する。日本語の書体に無い字を使う言語は、`src/index.css` にその言語の書体も足す。ターミナルのコマンド（`cli/uclens`・`scripts/install.sh`・`uclens export`）は、日本語と英語のままにする。

## ライセンス

[MIT](./LICENSE)
