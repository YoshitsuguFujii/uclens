# アクターと目的の一覧

「こもれび図書館」の貸出システムのユースケース（UC）を集めたもの。図書館もシステムも架空で、UC Lens を試すために書いた。

[UC-001](./library/summary/UC-001-read-a-book.md) から読むと、全体の流れが分かる。

## スコープ

- `library`: こもれび図書館の貸出システム

## カテゴリ

スコープの中を、業務領域ごとのディレクトリに分けている。`lending` には貸出と返却、`reservation` には予約の UC がある。

## UC の一覧

| アクター | 目的 | レベル |
|---|---|---|
| 利用者 | [読みたい本を借りて、読み終える](./library/summary/UC-001-read-a-book.md) | 要約 |
| 利用者 | [本を借りる](./library/lending/user-goal/UC-002-borrow-books.md) | ユーザー目的 |
| 利用者 | [本を予約する](./library/reservation/user-goal/UC-003-reserve-a-book.md) | ユーザー目的 |
| 司書 | [返却を受け付ける](./library/lending/user-goal/UC-004-take-back-books.md) | ユーザー目的 |
| 利用者 | [利用者を確かめる](./library/subfunction/UC-005-identify-the-member.md) | サブ機能 |
