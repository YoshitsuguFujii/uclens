import { directoryOf, normalizePath, type DocumentIndex } from './links';
import { parseInlineMarkdown, parseMarkdown, plainText } from './mdast';
import type { Nodes, Root } from 'mdast';
import {
  LEVEL_ORDER,
  type FieldRole,
  type HierarchyRelation,
  type Level,
  type LinkTarget,
  type ParsedDocument,
  type ParsedUseCase,
  type Placement,
  type Problem,
  type Relation,
  type SupportingDocument,
  type UseCase,
} from './model';
import { byNaturalOrder } from './naturalOrder';
import { useCasePrefix } from './numbering';
import { parseDocument } from './parseDocument';
import { collectLinks, type LinkContext, type LinkOccurrence } from './references';
import type { MarkdownFile, WorkspaceSnapshot } from './snapshot';
import { levelFromDirectory } from './vocabulary/vocabulary';

export type Workspace = {
  rootPath: string | null;
  /** 番号の順。 */
  useCases: UseCase[];
  /** UC の形をしていない文書。README が先頭で、残りはパスの順。 */
  plainDocuments: SupportingDocument[];
  relations: Relation[];
  problems: Problem[];
  index: DocumentIndex;
};

export function buildWorkspace(snapshot: WorkspaceSnapshot): Workspace {
  return createWorkspaceBuilder()(snapshot);
}

/**
 * 戻り値を続けて呼ぶと、パスも中身も前と同じファイルでは、前に解析した文書と本文の木を使う。
 * README からスコープの名前を読むときと、階層を決める行を読むときは、毎回解析する。
 */
export function createWorkspaceBuilder(): (snapshot: WorkspaceSnapshot) => Workspace {
  let known: ReadonlyMap<string, ParsedFile> = new Map();
  return (snapshot) => {
    const files = snapshot.files.map((file) => {
      const before = known.get(file.path);
      return before?.text === file.text ? before : parseFile(file);
    });
    known = new Map(files.map((file) => [file.path, file]));
    return connectDocuments(snapshot, files);
  };
}

type ParsedFile = MarkdownFile & { document: ParsedDocument; parseForLinks: typeof parseMarkdown };

function parseFile({ path, text }: MarkdownFile): ParsedFile {
  let tree: Root | undefined;
  return {
    path,
    text,
    document: parseDocument({ path: normalizePath(path), text }),
    // リンクの行き先はほかの文書でも変わるので、リンクそのものは使い回せない。リンクを集める処理は木を書き換えるので、複製を渡す
    parseForLinks: (source) => structuredClone((tree ??= parseMarkdown(source))),
  };
}

function connectDocuments(snapshot: WorkspaceSnapshot, files: ParsedFile[]): Workspace {
  const parsed = files.map(({ document }) => document);
  const index = buildIndex(snapshot, parsed);
  const parsedUseCases = parsed.filter((document) => document.kind === 'useCase');
  const useCases = placeUseCases(parsedUseCases, index.rootPath, contentsByDirectory(parsed));
  const placementByDirectory = placementsByDirectory(useCases);
  const outlinks = files.map(({ document, parseForLinks }) => ({ document, links: collectLinks(document.source, { document, index }, parseForLinks) }));
  return {
    rootPath: index.rootPath,
    useCases: useCases.toSorted((a, b) => byNaturalOrder(a.id, b.id) || byNaturalOrder(a.path, b.path)),
    plainDocuments: parsed
      .filter((document) => document.kind === 'document')
      .map((document) => ({ ...document, placement: nearestPlacement(document.path, placementByDirectory) }))
      .sort((a, b) => Number(isReadme(b.path)) - Number(isReadme(a.path)) || byNaturalOrder(a.path, b.path)),
    relations: [...hierarchyOf(parsedUseCases, index), ...outlinks.flatMap(referencesOf)],
    problems: outlinks.flatMap(problemsOf),
    index,
  };
}

export function entryDocument({ plainDocuments, useCases }: Workspace): UseCase | SupportingDocument | undefined {
  const rootReadme = plainDocuments.find(({ path }) => isReadme(path) && directoryOf(path) === '');
  return rootReadme ?? useCases[0] ?? plainDocuments[0];
}

export function unreadablePaths({ index }: Workspace): string[] {
  return index.unloaded.flatMap(({ path, reason }) => (reason === 'unreadable' ? [path] : []));
}

export function findUseCase(workspace: Workspace, path: string): UseCase | undefined {
  return workspace.useCases.find((useCase) => useCase.path === path);
}

export function findDocument(workspace: Workspace, path: string): UseCase | SupportingDocument | undefined {
  return findUseCase(workspace, path) ?? workspace.plainDocuments.find((document) => document.path === path);
}

/** ある UC の上位・下位と、そのどちらでもない参照元。 */
export type Surroundings = {
  uppers: HierarchyRelation[];
  lowers: HierarchyRelation[];
  referrers: (UseCase | SupportingDocument)[];
};

export function surroundingsOf(workspace: Workspace, path: string): Surroundings {
  const hierarchy = workspace.relations.filter((relation) => relation.kind === 'hierarchy');
  const uppers = hierarchy.filter((relation) => relation.lower === path);
  const lowers = hierarchy.filter((relation) => relation.upper === path);
  const shown = new Set([...uppers.map(({ upper }) => upper), ...lowers.map(({ lower }) => lower)]);
  const referrers = [...workspace.useCases, ...workspace.plainDocuments].filter(
    (document) =>
      !shown.has(document.path) &&
      workspace.relations.some(
        (relation) => relation.kind === 'reference' && relation.to === path && relation.from === document.path,
      ),
  );
  return { uppers, lowers, referrers };
}

function buildIndex(snapshot: WorkspaceSnapshot, parsed: ParsedDocument[]): DocumentIndex {
  const useCaseById = new Map<string, ParsedUseCase>();
  const ambiguous = new Set<string>();
  for (const document of parsed) {
    if (document.kind !== 'useCase') continue;
    if (useCaseById.has(document.id)) ambiguous.add(document.id);
    useCaseById.set(document.id, document);
  }
  ambiguous.forEach((id) => useCaseById.delete(id));
  return {
    rootPath: snapshot.rootPath === null ? null : normalizePath(snapshot.rootPath),
    coverage: snapshot.coverage,
    unloaded: snapshot.unloaded.map((entry) => ({ ...entry, path: normalizePath(entry.path) })),
    byPath: new Map(parsed.map((document) => [document.path, document])),
    useCaseById,
    useCasePrefixes: new Set(['UC', ...parsed.flatMap((document) => (document.kind === 'useCase' ? [useCasePrefix(document.id)] : []))]),
  };
}

type DirectoryContents = { readmes: ReadonlyMap<string, Root>; directoriesWithDocuments: ReadonlySet<string> };

function contentsByDirectory(documents: ParsedDocument[]): DirectoryContents {
  const readmes = documents.filter(({ path }) => isReadme(path));
  return {
    readmes: new Map(readmes.map(({ path, source }) => [directoryOf(path), parseMarkdown(source)])),
    directoriesWithDocuments: new Set(documents.flatMap(({ path }) => withAncestors(directoryParts(path)).map((parts) => parts.join('/')))),
  };
}

/**
 * スコープにするのは、README に名前のあるディレクトリ（レベルのディレクトリを除く）のうち、いちばん外側のもの。
 * 無ければ、UC を直下かレベルのディレクトリに持つディレクトリのうち、いちばん外側のもの。
 */
function placeUseCases(useCases: ParsedUseCase[], rootPath: string | null, contents: DirectoryContents): UseCase[] {
  const holders = new Set(useCases.map(({ path }) => directoryWithoutLevel(path).join('/')));
  return useCases.map((useCase) => {
    const directories = withAncestors(directoryWithoutLevel(useCase.path));
    const outermostHolder = directories.find((parts) => holders.has(parts.join('/')));
    const withoutLevels = directories.filter((parts) => !isLevelDirectory(parts));
    const named = withoutLevels.find((parts) => scopeNameInReadme(parts, contents) !== null);
    const scope = named ?? outermostHolder ?? [];
    const category = withoutLevels.filter((parts) => parts.length > scope.length);
    return {
      ...useCase,
      scope: { directory: scope.join('/'), name: scopeName(scope, rootPath, contents) },
      category: category.map((parts) => ({ directory: parts.join('/'), name: parts.at(-1) ?? '' })),
    };
  });
}

function directoryWithoutLevel(path: string): string[] {
  const parts = directoryParts(path);
  return isLevelDirectory(parts) ? parts.slice(0, -1) : parts;
}

function isLevelDirectory(parts: string[]): boolean {
  return levelFromDirectory(parts.at(-1) ?? '') !== null;
}

function directoryParts(path: string): string[] {
  return directoryOf(path).split('/').filter((part) => part !== '');
}

function withAncestors(parts: string[]): string[][] {
  return [[], ...parts.map((_, index) => parts.slice(0, index + 1))];
}

/** 補助資料の置き場所をさかのぼって探すときに、別のスコープの中へ出ないように、スコープのディレクトリも null で入れる。 */
function placementsByDirectory(useCases: UseCase[]): ReadonlyMap<string, Placement | null> {
  return new Map(
    useCases.flatMap(({ scope, category }) => [
      [scope.directory, null] as const,
      ...category.map(({ directory }, index) => [directory, { scope, category: category.slice(0, index + 1) }] as const),
    ]),
  );
}

function nearestPlacement(path: string, placements: ReadonlyMap<string, Placement | null>): Placement | null {
  const nearest = withAncestors(directoryParts(path)).findLast((parts) => placements.has(parts.join('/')));
  return (nearest && placements.get(nearest.join('/'))) ?? null;
}

function scopeName(parts: string[], rootPath: string | null, contents: DirectoryContents): string | null {
  return scopeNameInReadme(parts, contents) ?? parts.at(-1) ?? rootPath?.split('/').at(-1) ?? null;
}

/** README のすぐ下に、書かれた名前のディレクトリがあれば、その名前はそこだけを指す。 */
function scopeNameInReadme(parts: string[], contents: DirectoryContents): string | null {
  const directoryName = parts.at(-1);
  if (directoryName === undefined) return null;
  for (let depth = parts.length; depth >= 0; depth--) {
    const readmeDirectory = parts.slice(0, depth);
    const child = [...readmeDirectory, directoryName].join('/');
    if (child !== parts.join('/') && contents.directoriesWithDocuments.has(child)) continue;
    const readme = contents.readmes.get(readmeDirectory.join('/'));
    const name = readme && describedName(readme, directoryName);
    if (name) return name;
  }
  return null;
}

/** 「`ディレクトリ名`: 名前（説明）」という段落か箇条書きの項目から、名前を読む。 */
function describedName(node: Nodes, directoryName: string): string | null {
  if (node.type === 'paragraph') {
    const [first, ...rest] = node.children;
    if (first?.type !== 'inlineCode' || first.value.replace(/\/$/, '') !== directoryName) return null;
    return /^\s*[:：]\s*([^（(。]+)/.exec(rest.map(plainText).join(''))?.[1]?.trim() ?? null;
  }
  if (!('children' in node)) return null;
  for (const child of node.children) {
    const name = describedName(child, directoryName);
    if (name) return name;
  }
  return null;
}

function isReadme(path: string): boolean {
  return /(^|\/)readme\.(md|markdown)$/i.test(path);
}

function hierarchyOf(useCases: ParsedUseCase[], index: DocumentIndex): HierarchyRelation[] {
  const stated = mergeRelations(useCases.flatMap((useCase) => statedHierarchy(useCase, index)));
  const statedPairs = new Set(stated.flatMap(({ upper, lower }) => [pairKey(upper, lower), pairKey(lower, upper)]));
  const inferred = mergeRelations(useCases.flatMap((useCase) => inferredHierarchy(useCase, index)));
  const inferredPairs = new Set(inferred.map(({ upper, lower }) => pairKey(upper, lower)));
  // 互いにリンクしている 2 つの UC は、どちらが上位かを決める根拠が無い
  const isMutual = ({ upper, lower }: HierarchyRelation) => inferredPairs.has(pairKey(lower, upper));
  return [...stated, ...inferred.filter((relation) => !statedPairs.has(pairKey(relation.upper, relation.lower)) && !isMutual(relation))];
}

function pairKey(upper: string, lower: string): string {
  return `${upper}\n${lower}`;
}

function statedHierarchy(useCase: ParsedUseCase, index: DocumentIndex): HierarchyRelation[] {
  const linksIn = (role: FieldRole) =>
    useCase.relationFields
      .filter((field) => field.role === role)
      .flatMap((field) => linksOfLine(field, { document: useCase, index }).map(({ target }) => target));

  const upperLinks = linksIn('upperUseCase');
  const uppers = linkedUseCases(upperLinks, useCase, index).map(
    ({ path }): HierarchyRelation => ({
      kind: 'hierarchy',
      upper: path,
      lower: useCase.path,
      evidence: 'stated',
      callingNumbers: upperLinks.flatMap((link) => {
        if (link.kind === 'step' && link.path === path) return [link.number];
        if (link.kind === 'extension' && link.path === path) return [link.id];
        return [];
      }),
    }),
  );
  const lowers = linkedUseCases(linksIn('lowerUseCase'), useCase, index).map(
    ({ path }): HierarchyRelation => ({ kind: 'hierarchy', upper: useCase.path, lower: path, evidence: 'stated', callingNumbers: [] }),
  );
  return [...uppers, ...lowers];
}

function inferredHierarchy(useCase: ParsedUseCase, index: DocumentIndex): HierarchyRelation[] {
  const context: LinkContext = { document: useCase, index };
  const numberedLines = useCase.sections.flatMap((section) => {
    if (section.kind === 'steps') return section.steps.map(({ number, text, detail }) => ({ number, text, detail }));
    if (section.kind === 'extensions') return section.lines.map(({ id, text, detail }) => ({ number: id, text, detail }));
    return [];
  });
  return numberedLines.flatMap(({ number, text, detail }) => {
    // 行ごとの解析は重いので、リンクの書き方が無いことが明らかな行は飛ばす
    if (!`${text}${detail}`.includes(']')) return [];
    const markdownLinks = linksOfLine({ text, detail }, context).filter((link) => link.isMarkdownLink);
    return linkedUseCases(markdownLinks.map(({ target }) => target), useCase, index)
      .filter((target) => canBeLower(target.level, useCase.level))
      .map(({ path }): HierarchyRelation => ({
        kind: 'hierarchy',
        upper: useCase.path,
        lower: path,
        evidence: 'inferred',
        callingNumbers: [number],
      }));
  });
}

function linksOfLine({ text, detail }: { text: string; detail: string }, context: LinkContext): LinkOccurrence[] {
  return [...collectLinks(text, context, parseInlineMarkdown), ...collectLinks(detail, context)];
}

/** ステップの中のリンクでも、相手のレベルの方が高ければ、呼び出しではなくただの参照とみなす。 */
function canBeLower(level: Level | null, upperLevel: Level | null): boolean {
  return level === null || upperLevel === null || LEVEL_ORDER.indexOf(level) >= LEVEL_ORDER.indexOf(upperLevel);
}

function linkedUseCases(targets: LinkTarget[], from: ParsedUseCase, index: DocumentIndex): ParsedUseCase[] {
  const paths = new Set(targets.flatMap((target) => (target.kind === 'document' ? [target.path] : [])));
  paths.delete(from.path);
  return [...paths].map((path) => index.byPath.get(path)).filter((document) => document?.kind === 'useCase');
}

function mergeRelations(relations: HierarchyRelation[]): HierarchyRelation[] {
  const merged = new Map<string, HierarchyRelation>();
  for (const relation of relations) {
    const key = pairKey(relation.upper, relation.lower);
    const callingNumbers = new Set([...(merged.get(key)?.callingNumbers ?? []), ...relation.callingNumbers]);
    merged.set(key, { ...relation, callingNumbers: [...callingNumbers] });
  }
  return [...merged.values()];
}

type Outlinks = { document: ParsedDocument; links: LinkOccurrence[] };

function referencesOf({ document, links }: Outlinks): Relation[] {
  const paths = new Set(links.flatMap(({ target }) => ('path' in target ? [target.path] : [])));
  paths.delete(document.path);
  return [...paths].map((to): Relation => ({ kind: 'reference', from: document.path, to }));
}

function problemsOf({ document, links }: Outlinks): Problem[] {
  const { path } = document;
  const unopenable = links.flatMap(({ target, line }): Problem[] => {
    if (target.kind === 'missing') return [{ kind: 'missingLink', path, line, href: target.href }];
    if (target.kind === 'outside') return [{ kind: 'outsideLink', path, line, href: target.href }];
    return [];
  });
  const sections = document.kind === 'useCase' ? document.sections : [];
  const unparsed = sections.flatMap((section): Problem[] =>
    section.kind === 'markdown' && section.unparsed ? [{ kind: 'unparsedSection', path, ...section.unparsed }] : [],
  );
  return [...unopenable, ...unparsed];
}
