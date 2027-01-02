import { describe, expect, it } from 'vitest';
import { layOutScenario, type Branch, type ScenarioLayout } from './scenario';
import { parseUseCase } from './testing';

const STEPS = '## 主成功シナリオ\n\n1. 頼む。\n2. 示す。';
const EXTENSIONS = `## 拡張

2a. 日程が無い:
  2a1. 近い日を示す。
  2a1a. 近い日も無い:
    2a1a1. 失敗で終わる。
2b. 天候が悪い:
*a. 電波が無い:
  *a1. 後で送る。
3a. 荷が多い:
  3a1. 2 回に分ける。`;
const ALL_IDS = ['2a', '2a1', '2a1a', '2a1a1', '2b', '*a', '*a1', '3a', '3a1'];

const useCaseWith = (...sections: string[]) => parseUseCase(['# UC-010: 荷上げを頼む', '- レベル: 要約', ...sections].join('\n\n'));

const idsOf = (branches: Branch[] | undefined) => branches?.map(({ condition, lines }) => [condition.id, ...lines.map(({ id }) => id)]);

function shownIds({ branches, extensionLines }: ScenarioLayout): string[] {
  const inBranches = branches ? [...branches.atStep.values(), branches.atAnyStep].flatMap((list) => idsOf(list) ?? []).flat() : [];
  return [...inBranches, ...(extensionLines ?? []).map(({ id }) => id)];
}

describe('拡張のどの行も、ちょうど 1 回だけ出す', () => {
  it.each([
    ['ステップを読める UC', [STEPS, EXTENSIONS]],
    ['ステップの途中に段落があって読めない UC', ['## 主成功シナリオ\n\n1. 頼む。\n\n途中の説明。\n\n2. 示す。', EXTENSIONS]],
    ['ステップの番号が重複して読めない UC', ['## 主成功シナリオ\n\n1. 頼む。\n2. 示す。\n2. 決める。', EXTENSIONS]],
    ['主成功シナリオの節が無い UC', [EXTENSIONS]],
    ['拡張の節が、主成功シナリオより前にある UC', [EXTENSIONS, STEPS]],
  ])('%s', (_, sections) => {
    const useCase = useCaseWith(...sections);

    expect(shownIds(layOutScenario(useCase, 'flow')).toSorted()).toEqual(ALL_IDS.toSorted());
    expect(shownIds(layOutScenario(useCase, 'source'))).toEqual(ALL_IDS);
  });
});

it('フローでは、対応するステップの枝と、どのステップでも起きる枝に分け、対応するステップの無い拡張だけを節に残す', () => {
  const { branches, extensionLines } = layOutScenario(useCaseWith(STEPS, EXTENSIONS), 'flow');

  expect(idsOf(branches?.atStep.get('2'))).toEqual([['2a', '2a1', '2a1a', '2a1a1'], ['2b']]);
  expect(branches?.atStep.get('1')).toBeUndefined();
  expect(idsOf(branches?.atAnyStep)).toEqual([['*a', '*a1']]);
  expect(extensionLines?.map(({ id }) => id)).toEqual(['3a', '3a1']);
});

it('フローでは、範囲の拡張を、範囲の最初のステップの枝にだけ、ほかの拡張と原文の順に並べる', () => {
  const { branches, extensionLines } = layOutScenario(useCaseWith(STEPS, '## 拡張\n\n1-2a. やめた:\n  1-2a1. 消す。\n1a. 日程が無い:'), 'flow');

  expect(idsOf(branches?.atStep.get('1'))).toEqual([['1-2a', '1-2a1'], ['1a']]);
  expect(branches?.atStep.get('2')).toBeUndefined();
  expect(extensionLines).toBeNull();
});

it('ステップを読めないときは、フローでも拡張を原文の順で節に並べる', () => {
  const layout = layOutScenario(useCaseWith(EXTENSIONS), 'flow');

  expect(layout.branches).toBeNull();
  expect(layout.extensionLines?.map(({ id }) => id)).toEqual(ALL_IDS);
});

it.each([
  ['前にも後ろにも文章が無ければ、節を出さない', '## 拡張\n\n2a. 日程が無い:', null],
  ['前に文章があれば、節を出す', '## 拡張\n\n天候による拡張は書かない。\n\n2a. 日程が無い:', []],
  ['後ろに文章があれば、節を出す', '## 拡張\n\n2a. 日程が無い:\n\n天候による拡張は書かない。', []],
  ['後ろに区切り線だけがあれば、節を出さない', '## 拡張\n\n2a. 日程が無い:\n\n---', null],
  ['後ろにリンクの定義だけがあれば、節を出さない', '## 拡張\n\n2a. 日程が無い:\n\n[開ける]: ./UC-011.md', null],
  ['前にコメントだけがあれば、節を出さない', '## 拡張\n\n<!-- 下書き -->\n\n2a. 日程が無い:', null],
  ['後ろに HTML の文章があれば、節を出す', '## 拡張\n\n2a. 日程が無い:\n\n<p>天候による拡張は書かない。</p>', []],
])('フローで、すべての拡張が枝に付いたとき、%s', (_, extensions, extensionLines) => {
  expect(layOutScenario(useCaseWith(STEPS, extensions), 'flow').extensionLines).toEqual(extensionLines);
});
