import type { Messages } from './messages';

export const ko: Messages = {
  useCases: '유스케이스',
  supportingDocuments: '보조 자료',
  tags: '태그',
  close: '닫기',
  back: '뒤로',
  forward: '앞으로',

  inParentheses: (text) => `(${text})`,
  list: (items) => items.join(', '),
  fieldLabel: (label) => `${label}:`,
  withLocation: (text, location) => `${text}: ${location}`,

  nothingOpened: {
    title: '읽을 위치가 지정되지 않음',
    beforeCommand: '터미널에서 ',
    command: 'uclens <디렉터리>',
    afterCommand: ' 명령을 실행하십시오.',
  },
  loadFailed: '불러올 수 없음',
  openFailed: (reason) => `지정한 위치를 열 수 없습니다. 현재 위치를 계속 표시합니다(${reason})`,
  reloadFailed: (reason) => `최신 내용을 불러올 수 없습니다. 이전에 불러온 내용을 표시합니다(${reason})`,
  noMarkdown: 'Markdown 파일이 없음',
  noReadableMarkdown: '읽을 수 있는 Markdown 파일이 없음',
  unreadablePaths: (paths) => `읽을 수 없음: ${paths}`,
  documentGone: (path) => `이 파일이 이동되었거나 삭제되었습니다(${path}). 왼쪽 목록에서 다른 문서를 선택하십시오.`,

  currentLocation: '현재 위치',
  exportHtml: 'HTML로 내보내기…',
  findUseCase: '유스케이스 찾기',
  findUseCaseHint: '번호, 이름 또는 태그로 유스케이스 찾기',
  noUseCaseFound: '일치하는 유스케이스 없음',

  findInDocument: '이 문서에서 찾기',
  findQuery: '찾을 텍스트',
  previousMatch: '이전 일치 항목',
  nextMatch: '다음 일치 항목',
  closeFind: '찾기 닫기',
  noMatch: '찾을 수 없음',
  matchCount: (count) => `${count}개 일치`,

  textSizeAndWidth: '텍스트 크기 및 본문 너비',
  textSize: '텍스트 크기',
  smallerText: '텍스트 작게',
  largerText: '텍스트 크게',
  textWidth: '본문 너비',
  measures: { narrow: '좁게', standard: '표준', wide: '넓게' },

  filterList: '목록 필터링',
  filterListHint: '번호, 이름 또는 태그로 필터링',
  filterByKind: '종류별로 필터링',
  showOnlyKind: (kind) => `목록에 ‘${kind}’만 표시`,
  stopShowingOnlyKind: (kind) => `‘${kind}’만 표시 중단`,
  kindNotPresent: (kind) => `열려 있는 위치에 ‘${kind}’ 항목이 없음`,
  filteredUseCases: (shown, all) => `유스케이스 ${all}개 중 ${shown}개`,
  filteredSupportingDocuments: (shown, all) => `보조 자료 ${all}개 중 ${shown}개`,
  clearFilter: '필터 지우기',
  selectedTags: '선택한 태그',
  nothingFound: '일치하는 항목 없음',
  useCasesAndSupportingDocuments: '유스케이스 및 보조 자료',
  unreadable: '읽을 수 없는 항목',

  findTag: '이름으로 태그 찾기',
  noTagFound: '일치하는 태그 없음',
  filterByTag: (tag) => `‘${tag}’ 태그로 목록 필터링`,
  stopFilteringByTag: (tag) => `‘${tag}’ 태그 필터링 중단`,
  tagsUnder: (tag) => `‘${tag}’ 아래의 태그`,
  showMoreTags: (count) => `${count}개 더 보기`,
  showFewerTags: '많이 사용된 태그만 보기',

  levels: {
    highSummary: { name: '매우 개괄적인 요약', metaphor: '구름' },
    summary: { name: '요약', metaphor: '연' },
    userGoal: { name: '사용자 목표', metaphor: '해수면' },
    subfunction: { name: '하위 기능', metaphor: '물고기' },
    lowSubfunction: { name: '세부 하위 기능', metaphor: '조개' },
  },
  unknownLevel: '알 수 없는 수준',

  scope: (name) => `범위: ${name}`,
  actorsAndBoundary: '액터와 경계',
  showActorsAndBoundary: '액터와 경계를 그림으로 보기',
  hideActorsAndBoundary: '액터와 경계 가리기',

  scenarioView: '시나리오 표시 방식',
  flow: '흐름',
  sourceOrder: '원문 순서',
  atAnyStep: '어느 단계에서든',
  shownAsWritten: (reason) => `분기로 표시할 수 없어 원문 그대로 표시합니다(${reason})`,
  unparsedReason: (reason) => {
    switch (reason.kind) {
      case 'noSteps':
        return '번호가 있는 단계가 없음';
      case 'noExtensions':
        return '번호가 있는 확장이 없음';
      case 'repeatedStep':
        return `단계 ${reason.number} 번호가 두 번 이상 나옴`;
      case 'repeatedExtension':
        return `${reason.id} 번호가 두 번 이상 나옴`;
      case 'missingBranch':
        return `${reason.id}의 상위 항목 ${reason.branch} 없음`;
      case 'unreadableNumber':
        return `번호(‘${reason.number}’)를 읽을 수 없는 줄이 있음`;
      case 'paragraphBetweenNumbers':
        return '번호가 있는 줄 사이에 다른 단락이 있음';
      case 'commentInNumbers':
        return '번호가 있는 줄 사이에 주석이 있음';
      case 'unclosedCodeBlock':
        return '코드 블록의 시작과 끝을 알 수 없음';
    }
  },

  documentView: '본문과 그림 전환',
  text: '본문',
  hierarchy: '계층',
  graph: '그래프',
  wholeGraph: '전체 그래프',
  linksAmongDocuments: '문서 간의 연결',
  linksOfDocument: '이 문서의 연결',
  wholeHierarchy: '전체 계층',
  parentAndChild: '상위 및 하위',
  reference: '참조',

  relations: '다른 문서와의 관계',
  parentsAndChildren: '상위 및 하위 항목',
  referencedBy: '이 문서를 참조하는 문서',
  reading: '읽는 중',
  inferredFromStep: '단계에 있는 링크에서 추정',
  callingNumbers: ({ steps, extensions }) =>
    [...(steps.length > 0 ? [`단계 ${steps.join(', ')}`] : []), ...(extensions.length > 0 ? [`확장 ${extensions.join(', ')}`] : [])].join('; '),

  image: { before: '[이미지: ', after: ']' },
  blockedLinks: {
    outside: { label: '위치 밖', explanation: '불러온 위치 밖에 있어 열 수 없음' },
    missing: { label: '끊어진 링크', explanation: '링크된 파일이 존재하지 않음' },
    unverifiable: { label: '포함 안 됨', explanation: '이 HTML에 포함되어 있지 않거나 절대 경로로 작성되어 있어 열 수 없음' },
    external: { label: '외부', explanation: '외부 페이지는 열지 않음' },
  },
  unavailableLink: '사용할 수 없음',
  unavailableReasons: {
    notMarkdown: 'Markdown이 아니므로 열 수 없음',
    directory: '디렉터리이므로 열 수 없음',
    skippedDirectory: '불러오지 않는 디렉터리에 있어 열 수 없음',
    unreadable: '권한이 없거나, UTF-8 문서가 아니거나, 링크가 가리키는 파일이 존재하지 않아 읽을 수 없음',
  },
};
