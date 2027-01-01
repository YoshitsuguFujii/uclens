import type { Messages } from './messages';

export const ja: Messages = {
  useCases: 'ユースケース',
  supportingDocuments: '補助資料',
  tags: 'タグ',
  close: '閉じる',
  back: '戻る',
  forward: '進む',

  inParentheses: (text) => `（${text}）`,
  list: (items) => items.join('、'),
  fieldLabel: (label) => `${label}：`,
  withLocation: (text, location) => `${text}: ${location}`,

  nothingOpened: {
    title: '読む場所が渡されていません',
    beforeCommand: 'ターミナルで ',
    command: 'uclens <ディレクトリ>',
    afterCommand: ' を実行してください。',
  },
  loadFailed: '読み込めませんでした',
  openFailed: (reason) => `渡された場所を開けませんでした。いまの場所を、そのまま表示しています（${reason}）`,
  reloadFailed: (reason) => `最新の内容を読み込めませんでした。前に読み込んだ内容を表示しています（${reason}）`,
  noMarkdown: 'Markdown のファイルがありません',
  noReadableMarkdown: '読み込めた Markdown のファイルがありません',
  unreadablePaths: (paths) => `読み込めなかったもの: ${paths}`,
  documentGone: (path) => `このファイルは、移動されたか削除されました（${path}）。左の一覧から、ほかの文書を選んでください。`,

  currentLocation: '現在の場所',
  exportHtml: 'HTML として書き出す…',
  findUseCase: 'ユースケースを探す',
  findUseCaseHint: '番号・名前・タグでユースケースを探す',
  noUseCaseFound: '当てはまるユースケースがありません',

  findInDocument: 'この文書の中を探す',
  findQuery: '探す語',
  previousMatch: '前の一致',
  nextMatch: '次の一致',
  closeFind: '検索を閉じる',
  noMatch: '見つかりません',
  matchCount: (count) => `${count} 件`,

  textSizeAndWidth: '文字の大きさと本文の幅',
  textSize: '文字',
  smallerText: '文字を小さくする',
  largerText: '文字を大きくする',
  textWidth: '本文の幅',
  measures: { narrow: '狭い', standard: '標準', wide: '広い' },

  filterList: '一覧を絞り込む',
  filterListHint: '番号・名前・タグで絞り込む',
  filterByKind: '種類で絞り込む',
  showOnlyKind: (kind) => `「${kind}」だけを一覧に出す`,
  stopShowingOnlyKind: (kind) => `「${kind}」での絞り込みをやめる`,
  kindNotPresent: (kind) => `「${kind}」は、開いている場所にありません`,
  filteredUseCases: (shown, all) => `ユースケース ${all} 件中 ${shown} 件`,
  filteredSupportingDocuments: (shown, all) => `補助資料 ${all} 件中 ${shown} 件`,
  clearFilter: '絞り込みを解除',
  selectedTags: '選んでいるタグ',
  nothingFound: '当てはまるものがありません',
  useCasesAndSupportingDocuments: 'ユースケースと補助資料',
  unreadable: '読み込めなかったもの',

  findTag: 'タグを名前で探す',
  noTagFound: '当てはまるタグがありません',
  filterByTag: (tag) => `「${tag}」で一覧を絞り込む`,
  stopFilteringByTag: (tag) => `「${tag}」での絞り込みをやめる`,
  tagsUnder: (tag) => `「${tag}」の下のタグ`,
  showMoreTags: (count) => `ほか ${count} 件を表示`,
  showFewerTags: '件数の多いものだけにする',

  levels: {
    highSummary: { name: '非常に粗い要約', metaphor: '雲' },
    summary: { name: '要約', metaphor: '凧' },
    userGoal: { name: 'ユーザー目的', metaphor: '海面' },
    subfunction: { name: 'サブ機能', metaphor: '魚' },
    lowSubfunction: { name: '下位のサブ機能', metaphor: '貝' },
  },
  unknownLevel: 'レベル不明',

  scope: (name) => `スコープ: ${name}`,
  actorsAndBoundary: 'アクターと境界',
  showActorsAndBoundary: 'アクターと境界を図で見る',
  hideActorsAndBoundary: 'アクターと境界を閉じる',

  scenarioView: 'シナリオの見せ方',
  flow: 'フロー',
  sourceOrder: '原文の並び',
  atAnyStep: 'どのステップでも',
  shownAsWritten: (reason) => `枝の形にできないため、原文のまま表示しています（${reason}）`,
  unparsedReason: (reason) => {
    switch (reason.kind) {
      case 'noSteps':
        return '番号の付いたステップが無い';
      case 'noExtensions':
        return '番号の付いた拡張が無い';
      case 'repeatedStep':
        return `ステップ ${reason.number} が 2 回以上ある`;
      case 'repeatedExtension':
        return `${reason.id} が 2 回以上ある`;
      case 'missingBranch':
        return `${reason.id} の元になる ${reason.branch} が無い`;
      case 'unreadableNumber':
        return `番号「${reason.number}」を読み取れない行がある`;
      case 'paragraphBetweenNumbers':
        return '番号の並びの途中に、別の段落がある';
      case 'commentInNumbers':
        return '番号の並びに、コメントが混ざっている';
      case 'unclosedCodeBlock':
        return 'コードブロックの始まりと終わりを読み取れない';
    }
  },

  documentView: '本文と図の切り替え',
  text: '本文',
  hierarchy: '階層',
  graph: 'グラフ',
  wholeGraph: '全体グラフ',
  linksAmongDocuments: '文書のつながり',
  linksOfDocument: 'この文書のつながり',
  wholeHierarchy: '全体の階層',
  parentAndChild: '上位・下位',
  reference: '参照',

  relations: 'ほかの文書との関係',
  parentsAndChildren: '上位と下位',
  referencedBy: 'ここを参照している',
  reading: '閲覧中',
  inferredFromStep: 'ステップの中のリンクからの推定',
  callingNumbers: ({ steps, extensions }) =>
    [...(steps.length > 0 ? [`ステップ ${steps.join('・')}`] : []), ...(extensions.length > 0 ? [`拡張 ${extensions.join('・')}`] : [])].join('、'),

  image: { before: '［画像: ', after: '］' },
  blockedLinks: {
    outside: { label: '範囲外', explanation: '読み込んだ場所の外にあるため、開けません' },
    missing: { label: 'リンク切れ', explanation: 'リンク先のファイルがありません' },
    unverifiable: { label: '未収録', explanation: 'リンク先は、この HTML に入っていないか、絶対パスで書かれているため、開けません' },
    external: { label: '外部', explanation: '外部のページは開きません' },
  },
  unavailableLink: '対象外',
  unavailableReasons: {
    notMarkdown: 'Markdown ではないため、開けません',
    directory: 'ディレクトリのため、開けません',
    skippedDirectory: '読み込みの対象にしていない場所にあるため、開けません',
    unreadable: '読む権限が無い、UTF-8 の文書ではない、リンク先のファイルが無い、のどれかのため、読み込めませんでした',
  },
};
