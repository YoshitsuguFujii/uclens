import type { Vocabulary } from './vocabulary';

export const zhHant: Vocabulary = {
  fieldLabels: {
    level: ['層級', '層次', '目標層級', '目標等級'],
    primaryActor: ['主要參與者'],
    secondaryActor: ['次要參與者', '支援性參與者'],
    scope: ['範圍', '系統範圍', '設計範圍'],
    upperUseCase: ['上層使用案例', '父使用案例'],
    lowerUseCase: ['下層使用案例', '子使用案例'],
  },
  levelNames: {
    highSummary: ['高層摘要'],
    summary: ['摘要', '概括'],
    userGoal: ['使用者目標', '用戶目標'],
    subfunction: ['子功能'],
    lowSubfunction: ['太低', '低層子功能'],
  },
  levelMetaphors: {
    highSummary: ['白雲', '雲'],
    summary: ['風箏'],
    userGoal: ['海平面'],
    subfunction: ['魚'],
    lowSubfunction: ['蛤', '蛤蜊'],
  },
  levelFillers: ['層級', '層次'],
  levelConjunctions: ['或者', '或', '和', '與', '及'],
  headings: {
    mainScenario: ['主要成功情節', '主要流程', '主流程', '基本流'],
    extensions: ['替代流程', '擴充', '擴展'],
  },
  stepWords: ['步驟'],
  extensionWords: ['擴充', '擴展'],
  ownerSuffixes: ['的', '中', '裡'],
  anyLaterUseCaseMayOwnNumber: false,
  referenceConjunctions: ['或者', '和', '與', '及', '或'],
};
