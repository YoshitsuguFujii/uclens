import { expect, it } from 'vitest';
import { parseUseCase } from '../core/testing';
import { headlineFields } from './headlineFields';

const headlineOf = (fields: string) =>
  headlineFields(parseUseCase(`# UC-010: 荷上げを頼む\n\n${fields}\n\n## 主成功シナリオ\n\n1. 頼む。`)).map(({ label, text }) => [label, text]);

it.each([
  ['レベルと主アクターを、書かれた順によらずこの順に', '- トリガー: 食料が減る\n- 主アクター: 小屋番\n- レベル: 要約', [['レベル', '要約'], ['主アクター', '小屋番']]],
  ['次の行に続く値を除いて', '- レベル: 要約\n- 主アクター: 小屋番\n  と小屋の主人', [['レベル', '要約']]],
  ['下に箇条書きのある値を除いて', '- レベル: 要約\n- 主アクター:\n  - 小屋番\n  - 小屋の主人', [['レベル', '要約']]],
  ['どちらも無ければ、何も', '- トリガー: 食料が減る', []],
])('%s、題名の下に出す属性として選ぶ', (_, fields, headline) => {
  expect(headlineOf(fields)).toEqual(headline);
});
