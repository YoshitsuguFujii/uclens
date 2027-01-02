import type { Vocabulary } from './vocabulary';

export const zhHans: Vocabulary = {
  fieldLabels: {
    level: ['级别', '层次', '目标层次'],
    primaryActor: ['主执行者', '主参与者', '主要参与者'],
    secondaryActor: ['辅助执行者'],
    scope: ['范围', '设计范围'],
    upperUseCase: ['上级用例', '父用例'],
    lowerUseCase: ['下级用例', '子用例'],
  },
  levelNames: {
    highSummary: ['高度概括', '高层概要'],
    summary: ['概要'],
    userGoal: ['用户目标'],
    subfunction: ['子功能'],
    lowSubfunction: ['太低', '低层子功能'],
  },
  levelMetaphors: {
    highSummary: ['云朵', '云'],
    summary: ['风筝'],
    userGoal: ['海平面'],
    subfunction: ['鱼', '小鱼'],
    lowSubfunction: ['蛤', '蛤蜊'],
  },
  levelFillers: ['级别', '层次'],
  levelConjunctions: ['或者', '或', '和', '与', '及'],
  headings: {
    mainScenario: ['主成功场景', '基本流'],
    extensions: ['扩展', '扩展场景', '备选流'],
  },
  stepWords: ['步骤'],
  extensionWords: ['扩展'],
  ownerSuffixes: ['的', '中', '里'],
  anyLaterUseCaseMayOwnNumber: false,
  referenceConjunctions: ['或者', '和', '与', '及', '或'],
};
