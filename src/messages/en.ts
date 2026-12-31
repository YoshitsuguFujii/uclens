import type { UnparsedReason } from '../core/model';

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

/** 訳の無い言語にも出す。ここの項目が、どの言語にも要る文言になる。 */
export const en = {
  useCases: 'Use cases',
  supportingDocuments: 'Supporting documents',
  tags: 'Tags',
  close: 'Close',
  back: 'Back',
  forward: 'Forward',

  /** 前の言葉に続けて書く。 */
  inParentheses: (text: string) => ` (${text})`,
  list: (items: string[]) => items.join(', '),
  /** 文書に書かれた項目名の後ろに、区切りを付ける。 */
  fieldLabel: (label: string) => `${label}:`,

  nothingOpened: {
    title: 'No location to read was given',
    beforeCommand: 'Run ',
    command: 'uclens <directory>',
    afterCommand: ' in Terminal.',
  },
  loadFailed: 'Could not load',
  openFailed: (reason: string) => `Could not open the location you gave. The current location is still shown (${reason})`,
  reloadFailed: (reason: string) => `Could not load the latest content. The content loaded before is shown (${reason})`,
  noMarkdown: 'There are no Markdown files',
  noReadableMarkdown: 'None of the Markdown files could be read',
  unreadablePaths: (paths: string) => `Could not read: ${paths}`,
  documentGone: (path: string) => `This file was moved or deleted (${path}). Choose another document from the list on the left.`,

  currentLocation: 'Current location',
  exportHtml: 'Export to HTML…',
  findUseCase: 'Find a use case',
  findUseCaseHint: 'Find a use case by number, name, or tag',
  noUseCaseFound: 'No use cases match',

  findInDocument: 'Find in this document',
  findQuery: 'Text to find',
  previousMatch: 'Previous match',
  nextMatch: 'Next match',
  closeFind: 'Close find',
  noMatch: 'Not found',
  matchCount: (count: number) => plural(count, 'match', 'matches'),

  textSizeAndWidth: 'Text size and width',
  textSize: 'Text size',
  smallerText: 'Make text smaller',
  largerText: 'Make text larger',
  textWidth: 'Text width',
  measures: { narrow: 'Narrow', standard: 'Standard', wide: 'Wide' },

  filterList: 'Filter the list',
  filterListHint: 'Filter by number, name, or tag',
  filterByKind: 'Filter by kind',
  showOnlyKind: (kind: string) => `Show only “${kind}” in the list`,
  stopShowingOnlyKind: (kind: string) => `Stop showing only “${kind}”`,
  kindNotPresent: (kind: string) => `There is no “${kind}” in the open location`,
  filteredUseCases: (shown: number, all: number) => `${shown} of ${plural(all, 'use case', 'use cases')}`,
  filteredSupportingDocuments: (shown: number, all: number) => `${shown} of ${plural(all, 'supporting document', 'supporting documents')}`,
  clearFilter: 'Clear filters',
  selectedTags: 'Selected tags',
  nothingFound: 'Nothing matches',
  useCasesAndSupportingDocuments: 'Use cases and supporting documents',
  unreadable: 'Could not be read',

  findTag: 'Find a tag by name',
  noTagFound: 'No tags match',
  filterByTag: (tag: string) => `Filter the list by “${tag}”`,
  stopFilteringByTag: (tag: string) => `Stop filtering by “${tag}”`,
  tagsUnder: (tag: string) => `Tags under “${tag}”`,
  showMoreTags: (count: number) => `Show ${count} more`,
  showFewerTags: 'Show only the most used',

  levels: {
    highSummary: { name: 'Very high summary', metaphor: 'cloud' },
    summary: { name: 'Summary', metaphor: 'kite' },
    userGoal: { name: 'User goal', metaphor: 'sea level' },
    subfunction: { name: 'Subfunction', metaphor: 'fish' },
    lowSubfunction: { name: 'Lower subfunction', metaphor: 'clam' },
  },
  unknownLevel: 'Unknown level',

  scope: (name: string) => `Scope: ${name}`,
  actorsAndBoundary: 'Actors and boundary',
  showActorsAndBoundary: 'Show actors and boundary in a diagram',
  hideActorsAndBoundary: 'Hide actors and boundary',

  scenarioView: 'How to show the scenario',
  flow: 'Flow',
  sourceOrder: 'As written',
  atAnyStep: 'At any step',
  shownAsWritten: (reason: string) => `Shown as written because it cannot be shown as branches (${reason})`,
  unparsedReason: (reason: UnparsedReason): string => {
    switch (reason.kind) {
      case 'noSteps':
        return 'there are no numbered steps';
      case 'noExtensions':
        return 'there are no numbered extensions';
      case 'repeatedStep':
        return `step ${reason.number} appears more than once`;
      case 'repeatedExtension':
        return `${reason.id} appears more than once`;
      case 'missingBranch':
        return `${reason.id} has no ${reason.branch} to belong to`;
      case 'unreadableNumber':
        return `a line has the number “${reason.number}”, which cannot be read`;
      case 'paragraphBetweenNumbers':
        return 'another paragraph comes between the numbered lines';
      case 'commentInNumbers':
        return 'there is a comment among the numbered lines';
      case 'unclosedCodeBlock':
        return 'the start and end of a code block cannot be determined';
    }
  },

  documentView: 'Switch between text and figures',
  text: 'Text',
  hierarchy: 'Hierarchy',
  graph: 'Graph',
  wholeGraph: 'Whole graph',
  linksAmongDocuments: 'Links among the documents',
  linksOfDocument: 'Links of this document',
  wholeHierarchy: 'Whole hierarchy',
  parentAndChild: 'Parent and child',
  reference: 'Reference',

  relations: 'Relations with other documents',
  parentsAndChildren: 'Parents and children',
  referencedBy: 'Referenced by',
  reading: 'Reading',
  inferredFromStep: 'inferred from a link in a step',
  callingNumbers: ({ steps, extensions }: { steps: string[]; extensions: string[] }) =>
    [
      ...(steps.length > 0 ? [`${steps.length === 1 ? 'Step' : 'Steps'} ${steps.join(', ')}`] : []),
      ...(extensions.length > 0 ? [`${extensions.length === 1 ? 'Extension' : 'Extensions'} ${extensions.join(', ')}`] : []),
    ].join('; '),

  image: { before: '[Image: ', after: ']' },
  blockedLinks: {
    outside: { label: 'Out of range', explanation: 'It is outside the loaded location, so it cannot be opened' },
    missing: { label: 'Broken link', explanation: 'The linked file does not exist' },
    unverifiable: { label: 'Not included', explanation: 'It is not included in this HTML, or it is written as an absolute path, so it cannot be opened' },
    external: { label: 'External', explanation: 'External pages are not opened' },
  },
  unavailableLink: 'Unavailable',
  unavailableReasons: {
    notMarkdown: 'It is not Markdown, so it cannot be opened',
    directory: 'It is a directory, so it cannot be opened',
    skippedDirectory: 'It is in a directory that is not loaded, so it cannot be opened',
    unreadable: 'It could not be read because you do not have permission, it is not a UTF-8 document, or the file it links to does not exist',
  },
};
