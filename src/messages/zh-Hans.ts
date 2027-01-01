import type { Messages } from './messages';

export const zhHans: Messages = {
  useCases: '用例',
  supportingDocuments: '辅助资料',
  tags: '标签',
  close: '关闭',
  back: '后退',
  forward: '前进',

  inParentheses: (text) => `（${text}）`,
  list: (items) => items.join('、'),
  fieldLabel: (label) => `${label}：`,
  withLocation: (text, location) => `${text}：${location}`,

  nothingOpened: {
    title: '未指定要阅读的位置',
    beforeCommand: '请在终端中运行 ',
    command: 'uclens <目录>',
    afterCommand: '。',
  },
  loadFailed: '无法载入',
  openFailed: (reason) => `无法打开指定的位置。仍在显示当前位置（${reason}）`,
  reloadFailed: (reason) => `无法载入最新内容。正在显示之前载入的内容（${reason}）`,
  noMarkdown: '没有Markdown文件',
  noReadableMarkdown: '所有Markdown文件都无法读取',
  unreadablePaths: (paths) => `无法读取：${paths}`,
  documentGone: (path) => `此文件已被移动或删除（${path}）。请从左侧列表中选择其他文档。`,

  currentLocation: '当前位置',
  exportHtml: '导出为HTML…',
  findUseCase: '查找用例',
  findUseCaseHint: '按编号、名称或标签查找用例',
  noUseCaseFound: '没有匹配的用例',

  findInDocument: '在此文档中查找',
  findQuery: '要查找的文字',
  previousMatch: '上一个匹配项',
  nextMatch: '下一个匹配项',
  closeFind: '关闭查找',
  noMatch: '未找到',
  matchCount: (count) => `${count}个匹配项`,

  textSizeAndWidth: '文字大小和正文宽度',
  textSize: '文字大小',
  smallerText: '缩小文字',
  largerText: '放大文字',
  textWidth: '正文宽度',
  measures: { narrow: '窄', standard: '标准', wide: '宽' },

  filterList: '过滤列表',
  filterListHint: '按编号、名称或标签过滤',
  filterByKind: '按种类过滤',
  showOnlyKind: (kind) => `列表中仅显示“${kind}”`,
  stopShowingOnlyKind: (kind) => `不再仅显示“${kind}”`,
  kindNotPresent: (kind) => `打开的位置中没有“${kind}”`,
  filteredUseCases: (shown, all) => `${all}个用例中的${shown}个`,
  filteredSupportingDocuments: (shown, all) => `${all}份辅助资料中的${shown}份`,
  clearFilter: '清除过滤条件',
  selectedTags: '已选标签',
  nothingFound: '没有匹配的内容',
  useCasesAndSupportingDocuments: '用例和辅助资料',
  unreadable: '无法读取的内容',

  findTag: '按名称查找标签',
  noTagFound: '没有匹配的标签',
  filterByTag: (tag) => `按“${tag}”过滤列表`,
  stopFilteringByTag: (tag) => `不再按“${tag}”过滤`,
  tagsUnder: (tag) => `“${tag}”下的标签`,
  showMoreTags: (count) => `再显示${count}个`,
  showFewerTags: '仅显示最常用的标签',

  levels: {
    highSummary: { name: '高层概要', metaphor: '云朵' },
    summary: { name: '概要', metaphor: '风筝' },
    userGoal: { name: '用户目标', metaphor: '海平面' },
    subfunction: { name: '子功能', metaphor: '鱼' },
    lowSubfunction: { name: '低层子功能', metaphor: '蛤' },
  },
  unknownLevel: '层次不明',

  scope: (name) => `范围：${name}`,
  actorsAndBoundary: '参与者和边界',
  showActorsAndBoundary: '用图显示参与者和边界',
  hideActorsAndBoundary: '隐藏参与者和边界',

  scenarioView: '场景的显示方式',
  flow: '流程',
  sourceOrder: '原文顺序',
  atAnyStep: '在任意步骤',
  shownAsWritten: (reason) => `无法显示为分支，因此按原文显示（${reason}）`,
  unparsedReason: (reason) => {
    switch (reason.kind) {
      case 'noSteps':
        return '没有带编号的步骤';
      case 'noExtensions':
        return '没有带编号的扩展';
      case 'repeatedStep':
        return `步骤${reason.number}出现了多次`;
      case 'repeatedExtension':
        return `${reason.id}出现了多次`;
      case 'missingBranch':
        return `没有${reason.id}所属的${reason.branch}`;
      case 'unreadableNumber':
        return `有一行的编号“${reason.number}”无法识别`;
      case 'paragraphBetweenNumbers':
        return '带编号的行之间有其他段落';
      case 'commentInNumbers':
        return '带编号的行之间有注释';
      case 'unclosedCodeBlock':
        return '无法确定代码块的开头和结尾';
    }
  },

  documentView: '切换正文和图',
  text: '正文',
  hierarchy: '层级',
  graph: '图谱',
  wholeGraph: '完整图谱',
  linksAmongDocuments: '文档之间的链接',
  linksOfDocument: '此文档的链接',
  wholeHierarchy: '完整层级',
  parentAndChild: '上级与下级',
  reference: '引用',

  relations: '与其他文档的关系',
  parentsAndChildren: '上级和下级',
  referencedBy: '被以下文档引用',
  reading: '正在阅读',
  inferredFromStep: '根据步骤中的链接推断',
  callingNumbers: ({ steps, extensions }) =>
    [...(steps.length > 0 ? [`步骤${steps.join('、')}`] : []), ...(extensions.length > 0 ? [`扩展${extensions.join('、')}`] : [])].join('；'),

  image: { before: '［图像：', after: '］' },
  blockedLinks: {
    outside: { label: '位置之外', explanation: '位于已载入的位置之外，因此无法打开' },
    missing: { label: '失效链接', explanation: '链接的文件不存在' },
    unverifiable: { label: '未收录', explanation: '链接的文件未收录在此HTML中，或者链接写成了绝对路径，因此无法打开' },
    external: { label: '外部', explanation: '不会打开外部页面' },
  },
  unavailableLink: '不可用',
  unavailableReasons: {
    notMarkdown: '不是Markdown，因此无法打开',
    directory: '是目录，因此无法打开',
    skippedDirectory: '位于不载入的目录中，因此无法打开',
    unreadable: '无法读取，原因可能是没有权限、不是UTF-8文档，或者链接指向的文件不存在',
  },
};
