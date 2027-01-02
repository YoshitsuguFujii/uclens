import type { Vocabulary } from './vocabulary';

export const ko: Vocabulary = {
  fieldLabels: {
    level: ['수준', '목표 수준'],
    primaryActor: ['주요 액터', '주 액터'],
    secondaryActor: ['보조 액터', '2차 액터'],
    scope: ['범위', '설계 범위'],
    upperUseCase: ['상위 유스케이스'],
    lowerUseCase: ['하위 유스케이스'],
  },
  levelNames: {
    highSummary: ['매우 높은 요약', '매우 개괄적인 요약'],
    summary: ['요약'],
    userGoal: ['사용자 목표'],
    subfunction: ['하위 기능'],
    lowSubfunction: ['너무 낮음', '세부 하위 기능'],
  },
  levelMetaphors: {
    highSummary: ['구름'],
    summary: ['날아가는 연', '연'],
    userGoal: ['해수면', '바다의 파도'],
    subfunction: ['물고기'],
    lowSubfunction: ['해저 조개껍데기', '조개'],
  },
  levelFillers: ['수준'],
  levelConjunctions: ['또는', '혹은', '및', '과', '와'],
  headings: {
    mainScenario: ['기본 성공 시나리오', '기본 흐름', '주요 성공 시나리오'],
    extensions: ['확장', '대안 흐름', '대체 흐름'],
  },
  stepWords: ['단계'],
  extensionWords: ['확장'],
  ownerSuffixes: ['의'],
  anyLaterUseCaseMayOwnNumber: false,
  referenceConjunctions: ['와', '과', '및', '또는', '혹은'],
};
