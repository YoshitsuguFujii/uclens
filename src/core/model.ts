import type { UnloadedReason } from './snapshot';

/** 高い目的から順に並べる。コーバーンの雲・凧・海面・魚・貝に当たる。 */
export const LEVEL_ORDER = ['highSummary', 'summary', 'userGoal', 'subfunction', 'lowSubfunction'] as const;

export type Level = (typeof LEVEL_ORDER)[number];

export type FieldRole = 'level' | 'primaryActor' | 'secondaryActor' | 'scope' | 'upperUseCase' | 'lowerUseCase';

/**
 * 「ラベル: 値」の箇条書きの 1 項目。text はラベルと同じ行から続く文、detail はその下の箇条書きや段落（Markdown）。
 * ラベルの無い項目は、全体が detail に入る。
 */
export type Field = { label: string | null; role: FieldRole | null; text: string; detail: string };

/** detail は、本文の後ろに字下げで続く箇条書きや段落（Markdown）。無ければ空文字列。 */
export type Step = { number: string; text: string; detail: string };

export type ExtensionLine = {
  id: string;
  kind: 'condition' | 'step';
  /** 主成功シナリオの番号。どのステップでも起きる拡張は '*'。 */
  anchor: string;
  /** 根元の条件の番号（2b2a1 なら 2b）。 */
  branch: string;
  /** 根元の条件が 0、その直下のステップが 1。 */
  depth: number;
  text: string;
  detail: string;
};

/** heading・lead・tail は Markdown。lead と tail は、番号の付いた行の前後にある文章。 */
export type Section =
  | { kind: 'fields'; heading: string | null; fields: Field[] }
  | { kind: 'steps'; heading: string; lead: string; steps: Step[]; tail: string }
  | { kind: 'extensions'; heading: string; lead: string; lines: ExtensionLine[]; tail: string }
  | { kind: 'markdown'; heading: string | null; markdown: string; unparsed: UnparsedSection | null };

export function fieldsOf(sections: Section[]): Field[] {
  return sections.flatMap((section) => (section.kind === 'fields' ? section.fields : []));
}

/** ステップか拡張として読めなかった理由。 */
export type UnparsedReason =
  | { kind: 'noSteps' | 'noExtensions' | 'paragraphBetweenNumbers' | 'commentInNumbers' | 'unclosedCodeBlock' }
  | { kind: 'repeatedStep' | 'unreadableNumber'; number: string }
  | { kind: 'repeatedExtension'; id: string }
  | { kind: 'missingBranch'; id: string; branch: string };

export type UnparsedSection = { reason: UnparsedReason; line: number };

/** タグの名前の各部分を、上の階層から、書かれたままの文字で並べたもの。 */
export type TagPath = readonly string[];

type DocumentBase = {
  path: string;
  title: string;
  /** Front Matter に書かれた順。同じタグは 1 つにまとめてある。 */
  tags: TagPath[];
  /** Front Matter の行は、読み取れたなら空行に、読み取れなければコードに置き換えてある。行数は、ファイルと同じ。 */
  source: string;
  /** 節ごとに描くときに、節の外にあるリンクの定義を補う。 */
  linkDefinitions: string;
};

export type PlainDocument = DocumentBase & { kind: 'document' };

export type ParsedUseCase = DocumentBase & {
  kind: 'useCase';
  id: string;
  level: Level | null;
  sections: Section[];
  /** 「上位の UC」「下位の UC」の欄。節を Markdown のまま見せるときも、その中の欄を含む。 */
  relationFields: Field[];
  stepNumbers: ReadonlySet<string>;
  extensionIds: ReadonlySet<string>;
};

export type ParsedDocument = PlainDocument | ParsedUseCase;

/** directory は、読み込んだ場所からの相対パス。 */
export type NamedDirectory = { directory: string; name: string };

/** name は、読み込んだ場所の名前が分からず、スコープの名前も書かれていなければ null。 */
export type Scope = { directory: string; name: string | null };

/** category は、スコープより下のディレクトリを、外側から並べたもの。レベルのディレクトリは含まない。 */
export type Placement = { scope: Scope; category: NamedDirectory[] };

export type UseCase = ParsedUseCase & Placement;

/** placement は、UC のあるカテゴリの中に置かれていなければ null。 */
export type SupportingDocument = PlainDocument & { placement: Placement | null };

export type Destination =
  | { kind: 'document'; path: string; fragment: string | null }
  | { kind: 'step'; path: string; number: string }
  | { kind: 'extension'; path: string; id: string };

export function topOf(path: string): Destination {
  return { kind: 'document', path, fragment: null };
}

export type BlockedLink =
  | { kind: 'outside'; href: string }
  | { kind: 'missing'; href: string }
  /** 行き先が読み込んだ文書かどうか、元の場所に在るかどうかを、確かめられない。 */
  | { kind: 'unverifiable'; href: string }
  | { kind: 'external'; href: string }
  | { kind: 'unavailable'; href: string; reason: Exclude<UnloadedReason, 'outsideRoot'> | 'directory' };

export type LinkTarget = Destination | BlockedLink;

/** callingNumbers は、上位の UC で下位を呼ぶステップか拡張の番号。書かれていなければ空。 */
export type HierarchyRelation = {
  kind: 'hierarchy';
  upper: string;
  lower: string;
  evidence: 'stated' | 'inferred';
  callingNumbers: string[];
};

export type ReferenceRelation = { kind: 'reference'; from: string; to: string };

export type Relation = HierarchyRelation | ReferenceRelation;

export type Problem =
  | { kind: 'missingLink' | 'outsideLink'; path: string; line: number; href: string }
  | { kind: 'unparsedSection'; path: string; line: number; reason: UnparsedReason };
