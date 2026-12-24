# アクターと目的の一覧

山小屋の予約サービス「やまどまり」の UC を集めたもの。サービスも小屋も架空で、UC Lens のテストとデモに使う。

登山者の側から知りたいときは [UC-001](./yamadomari/summary/UC-001-yamadomari-summary-secure-a-stay-and-return-safely.md)、小屋の側から知りたいときは [UC-009](./hut-operations/summary/UC-009-hut-operations-summary-run-a-season.md) から読む。小屋で聞いた話は[聞き取りの記録](./supporting/hut-interviews.md)にある。

## スコープ

- `yamadomari`: やまどまり（予約のアプリと、小屋の受付の画面）
- `hut-operations`: 山小屋の運営（電話・無線・帳簿など、人の仕事も含む）

## カテゴリ

やまどまりの UC は、業務領域ごとのディレクトリに分けている。

- `booking`: 予約

## 要約の UC

| アクター | 目的 | UC |
|---|---|---|
| 登山者 | 山行の宿を確保し、無事に泊まって帰る | [UC-001](./yamadomari/summary/UC-001-yamadomari-summary-secure-a-stay-and-return-safely.md) |
| 小屋番 | 小屋を滞りなく営む | [UC-002](./yamadomari/summary/UC-002-yamadomari-summary-run-the-hut.md) |
| 小屋の主人 | 小屋を一シーズン営む | [UC-009](./hut-operations/summary/UC-009-hut-operations-summary-run-a-season.md) |

## ユーザー目的の UC

リンクの無い目的は、まだ UC を書いていない。

| アクター | 目的 | どこで呼ばれるか |
|---|---|---|
| 登山者 | 会員の登録をする | UC-001 ステップ 1 |
| 登山者 | [宿泊を予約する](./yamadomari/booking/user-goal/UC-003-yamadomari-user-goal-book-a-stay.md) | UC-001 ステップ 2 |
| 登山者 | [予約を変更・取り消す](./yamadomari/booking/user-goal/UC-004-yamadomari-user-goal-change-or-cancel-a-booking.md) | UC-001 ステップ 3 |
| 小屋番 | [到着を受け付ける](./yamadomari/受付/user-goal/UC-005-yamadomari-user-goal-check-in-a-guest.md) | UC-001 ステップ 4、UC-002 ステップ 2 |
| 小屋番 | [空き状況を公開する](./yamadomari/booking/空き状況/user-goal/UC-006-yamadomari-user-goal-publish-availability.md) | 決まっていない |
| 小屋番 | 臨時の休業を知らせる | UC-002 ステップ 4 |
