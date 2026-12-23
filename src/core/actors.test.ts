import { expect, it } from 'vitest';
import { actorsOf } from './actors';
import { parseUseCase } from './testing';

function actorsIn(fields: string) {
  return actorsOf(parseUseCase(`# UC-010: 荷上げ\n\n- レベル: 要約\n${fields}`));
}

it('主アクターと二次アクターを、離れた節にあっても、読点ごとに分けて書かれた順に挙げる', () => {
  expect(actorsIn('- 主アクター: 小屋番\n\n## 関連情報\n\n- 二次アクター: 運送会社、気象情報の提供元')).toEqual({
    primary: [{ text: '小屋番', detail: '' }],
    secondary: [
      { text: '運送会社', detail: '' },
      { text: '気象情報の提供元', detail: '' },
    ],
  });
});

it.each([
  ['かっこの中の読点では分けない', '運送会社（ヘリコプター、歩荷）、決済サービス', ['運送会社（ヘリコプター、歩荷）', '決済サービス']],
  ['すみ付きかっこの中の読点では分けない', '運送会社【ヘリコプター、歩荷】、決済サービス', ['運送会社【ヘリコプター、歩荷】', '決済サービス']],
  ['後ろに空白のある英語のカンマでも分け、かっこの中では分けない', 'Carrier (helicopter, porter), Payment service', ['Carrier (helicopter, porter)', 'Payment service']],
  ['行の終わりのカンマでも分ける', 'Carrier,\n  Payment service', ['Carrier', 'Payment service']],
  ['数字の桁を区切るカンマでは分けない', '1,000 人の会員、決済サービス', ['1,000 人の会員', '決済サービス']],
  ['リンクの文字の中の読点では分けない', '[運送会社、倉庫](./a.md)、決済サービス', ['[運送会社、倉庫](./a.md)', '決済サービス']],
  ['強調の記号があれば、分けずに 1 つで挙げる', '**運送会社、倉庫**、決済サービス', ['**運送会社、倉庫**、決済サービス']],
  ['打ち消し線の記号があれば、分けずに 1 つで挙げる', '~~運送会社、倉庫~~', ['~~運送会社、倉庫~~']],
  ['かっこが閉じていなければ、分けずに 1 つで挙げる', '運送会社（歩荷、決済サービス', ['運送会社（歩荷、決済サービス']],
])('%s', (_, text, secondary) => {
  expect(actorsIn(`- 二次アクター: ${text}`).secondary.map((actor) => actor.text)).toEqual(secondary);
});

it('下に続く箇条書きで書かれた二次アクターを、箇条書きのまま挙げる', () => {
  expect(actorsIn('- 二次アクター:\n  - 運送会社\n  - 決済サービス').secondary).toEqual([{ text: '', detail: '- 運送会社\n- 決済サービス' }]);
});

it('アクターの欄が無ければ、何も挙げない', () => {
  expect(actorsIn('- 利害関係者: 登山者')).toEqual({ primary: [], secondary: [] });
});
