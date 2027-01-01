import type { Messages } from './messages';

export const zhHant: Messages = {
  useCases: '使用案例',
  supportingDocuments: '輔助資料',
  tags: '標籤',
  close: '關閉',
  back: '上一頁',
  forward: '下一頁',

  inParentheses: (text) => `（${text}）`,
  list: (items) => items.join('、'),
  fieldLabel: (label) => `${label}：`,
  withLocation: (text, location) => `${text}：${location}`,

  nothingOpened: {
    title: '未指定要閱讀的位置',
    beforeCommand: '請在終端機中執行 ',
    command: 'uclens <目錄>',
    afterCommand: '。',
  },
  loadFailed: '無法載入',
  openFailed: (reason) => `無法打開指定的位置。仍在顯示目前的位置（${reason}）`,
  reloadFailed: (reason) => `無法載入最新內容。正在顯示先前載入的內容（${reason}）`,
  noMarkdown: '沒有Markdown檔案',
  noReadableMarkdown: '所有Markdown檔案都無法讀取',
  unreadablePaths: (paths) => `無法讀取：${paths}`,
  documentGone: (path) => `此檔案已移動或刪除（${path}）。請從左側列表選擇其他文件。`,

  currentLocation: '目前位置',
  exportHtml: '輸出為HTML⋯',
  findUseCase: '尋找使用案例',
  findUseCaseHint: '依編號、名稱或標籤尋找使用案例',
  noUseCaseFound: '沒有符合的使用案例',

  findInDocument: '在此文件中尋找',
  findQuery: '要尋找的文字',
  previousMatch: '上一個相符項目',
  nextMatch: '下一個相符項目',
  closeFind: '關閉尋找',
  noMatch: '找不到',
  matchCount: (count) => `${count}個相符項目`,

  textSizeAndWidth: '文字大小和內文寬度',
  textSize: '文字大小',
  smallerText: '縮小文字',
  largerText: '放大文字',
  textWidth: '內文寬度',
  measures: { narrow: '窄', standard: '標準', wide: '寬' },

  filterList: '過濾列表',
  filterListHint: '依編號、名稱或標籤過濾',
  filterByKind: '依種類過濾',
  showOnlyKind: (kind) => `列表中只顯示「${kind}」`,
  stopShowingOnlyKind: (kind) => `不再只顯示「${kind}」`,
  kindNotPresent: (kind) => `打開的位置中沒有「${kind}」`,
  filteredUseCases: (shown, all) => `${all}個使用案例中的${shown}個`,
  filteredSupportingDocuments: (shown, all) => `${all}份輔助資料中的${shown}份`,
  clearFilter: '清除過濾條件',
  selectedTags: '已選標籤',
  nothingFound: '沒有符合的項目',
  useCasesAndSupportingDocuments: '使用案例和輔助資料',
  unreadable: '無法讀取的項目',

  findTag: '依名稱尋找標籤',
  noTagFound: '沒有符合的標籤',
  filterByTag: (tag) => `依「${tag}」過濾列表`,
  stopFilteringByTag: (tag) => `不再依「${tag}」過濾`,
  tagsUnder: (tag) => `「${tag}」下的標籤`,
  showMoreTags: (count) => `再顯示${count}個`,
  showFewerTags: '只顯示最常用的標籤',

  levels: {
    highSummary: { name: '高層摘要', metaphor: '雲' },
    summary: { name: '摘要', metaphor: '風箏' },
    userGoal: { name: '使用者目標', metaphor: '海平面' },
    subfunction: { name: '子功能', metaphor: '魚' },
    lowSubfunction: { name: '低層子功能', metaphor: '蛤蜊' },
  },
  unknownLevel: '層級不明',

  scope: (name) => `範圍：${name}`,
  actorsAndBoundary: '參與者和邊界',
  showActorsAndBoundary: '以圖顯示參與者和邊界',
  hideActorsAndBoundary: '隱藏參與者和邊界',

  scenarioView: '情境的顯示方式',
  flow: '流程',
  sourceOrder: '原文順序',
  atAnyStep: '在任何步驟',
  shownAsWritten: (reason) => `無法顯示為分支，因此依原文顯示（${reason}）`,
  unparsedReason: (reason) => {
    switch (reason.kind) {
      case 'noSteps':
        return '沒有帶編號的步驟';
      case 'noExtensions':
        return '沒有帶編號的擴充';
      case 'repeatedStep':
        return `步驟${reason.number}出現了多次`;
      case 'repeatedExtension':
        return `${reason.id}出現了多次`;
      case 'missingBranch':
        return `沒有${reason.id}所屬的${reason.branch}`;
      case 'unreadableNumber':
        return `有一行的編號「${reason.number}」無法辨識`;
      case 'paragraphBetweenNumbers':
        return '有編號的行之間有其他段落';
      case 'commentInNumbers':
        return '有編號的行之間有註解';
      case 'unclosedCodeBlock':
        return '無法判斷程式碼區塊的開頭和結尾';
    }
  },

  documentView: '切換內文和圖',
  text: '內文',
  hierarchy: '階層',
  graph: '關聯圖',
  wholeGraph: '完整關聯圖',
  linksAmongDocuments: '文件之間的連結',
  linksOfDocument: '此文件的連結',
  wholeHierarchy: '完整階層',
  parentAndChild: '上層與下層',
  reference: '參照',

  relations: '與其他文件的關係',
  parentsAndChildren: '上層和下層',
  referencedBy: '被以下文件參照',
  reading: '正在閱讀',
  inferredFromStep: '根據步驟中的連結推斷',
  callingNumbers: ({ steps, extensions }) =>
    [...(steps.length > 0 ? [`步驟${steps.join('、')}`] : []), ...(extensions.length > 0 ? [`擴充${extensions.join('、')}`] : [])].join('；'),

  image: { before: '［影像：', after: '］' },
  blockedLinks: {
    outside: { label: '位置之外', explanation: '位於已載入的位置之外，因此無法打開' },
    missing: { label: '失效連結', explanation: '連結的檔案不存在' },
    unverifiable: { label: '未收錄', explanation: '連結的檔案未收錄在此HTML中，或連結寫成絕對路徑，因此無法打開' },
    external: { label: '外部', explanation: '不會打開外部頁面' },
  },
  unavailableLink: '無法使用',
  unavailableReasons: {
    notMarkdown: '不是Markdown，因此無法打開',
    directory: '是目錄，因此無法打開',
    skippedDirectory: '位於不載入的目錄中，因此無法打開',
    unreadable: '無法讀取，原因可能是沒有權限、不是UTF-8文件，或連結指向的檔案不存在',
  },
};
