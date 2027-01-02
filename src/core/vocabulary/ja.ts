import type { Vocabulary } from './vocabulary';

export const ja: Vocabulary = {
  fieldLabels: {
    level: ['レベル', '目的レベル', 'ゴールレベル'],
    primaryActor: ['主アクター', 'プライマリアクター'],
    secondaryActor: ['二次アクター', 'セカンダリアクター', '支援アクター'],
    scope: ['スコープ'],
    upperUseCase: ['上位の UC', '上位 UC', '上位のユースケース', '上位ユースケース'],
    lowerUseCase: ['下位の UC', '下位 UC', '下位のユースケース', '下位ユースケース'],
  },
  levelNames: {
    highSummary: ['非常に粗い要約'],
    summary: ['要約'],
    userGoal: ['ユーザー目的', 'ユーザ目的', 'ユーザーゴール'],
    subfunction: ['サブ機能', 'サブファンクション'],
    lowSubfunction: ['下位のサブ機能', 'さらに下位のサブ機能', '細かすぎる'],
  },
  levelMetaphors: { highSummary: ['雲'], summary: ['凧'], userGoal: ['海面'], subfunction: ['魚'], lowSubfunction: ['貝'] },
  levelFillers: ['レベル'],
  levelConjunctions: ['または', '又は', 'もしくは', '若しくは', 'あるいは', 'および', '及び', 'と', 'や', 'か'],
  headings: { mainScenario: ['主成功シナリオ', '基本フロー'], extensions: ['拡張', '代替フロー'] },
  stepWords: ['ステップ'],
  extensionWords: ['拡張'],
  ownerSuffixes: ['の'],
  anyLaterUseCaseMayOwnNumber: false,
  referenceConjunctions: ['と', 'および', 'または'],
};
