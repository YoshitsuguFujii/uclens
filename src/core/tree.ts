import { LEVEL_ORDER, type Level, type NamedDirectory, type Scope, type SupportingDocument, type UseCase } from './model';

export type LevelGroup = { level: Level | null; useCases: UseCase[] };

export function groupByLevel(useCases: UseCase[]): LevelGroup[] {
  return [...LEVEL_ORDER, null]
    .map((level) => ({ level, useCases: useCases.filter((useCase) => useCase.level === level) }))
    .filter((group) => group.useCases.length > 0);
}

type PlacedDirectory = Scope | NamedDirectory;

/** useCases はレベルの高い順。useCases と documents は直下のもので、下のカテゴリの分は children に入る。 */
export type DirectoryNode = PlacedDirectory & { useCases: UseCase[]; documents: SupportingDocument[]; children: DirectoryNode[] };

/** いちばん上はスコープ。documents のうち、カテゴリに置かれていないものは入れない。 */
export function buildDirectoryTree(useCases: UseCase[], documents: SupportingDocument[]): DirectoryNode[] {
  return nodesAt(0, useCases, documents);
}

/** 絞り込んでから木を作ると、残った UC の番号でまとまりの順が変わるので、作った木から外す。 */
export function pruneDirectoryTree(nodes: DirectoryNode[], kept: ReadonlySet<UseCase | SupportingDocument>): DirectoryNode[] {
  return nodes
    .map((node) => ({
      ...node,
      useCases: node.useCases.filter((useCase) => kept.has(useCase)),
      documents: node.documents.filter((document) => kept.has(document)),
      children: pruneDirectoryTree(node.children, kept),
    }))
    .filter(({ useCases, documents, children }) => useCases.length + documents.length + children.length > 0);
}

export function hasCategories(useCases: UseCase[]): boolean {
  return useCases.some(({ category }) => category.length > 0);
}

function nodesAt(depth: number, useCases: UseCase[], documents: SupportingDocument[]): DirectoryNode[] {
  const found = [...useCases, ...documents].flatMap((document) => directoriesTo(document).slice(depth, depth + 1));
  return [...new Map(found.map((directory) => [directory.directory, directory])).values()].map((directory) => {
    const isInside = (document: UseCase | SupportingDocument) => directoriesTo(document)[depth]?.directory === directory.directory;
    const isDirectlyInside = (document: UseCase | SupportingDocument) => isInside(document) && directoriesTo(document).length === depth + 1;
    return {
      ...directory,
      useCases: groupByLevel(useCases.filter(isDirectlyInside)).flatMap((group) => group.useCases),
      documents: documents.filter(isDirectlyInside),
      children: nodesAt(depth + 1, useCases.filter(isInside), documents.filter(isInside)),
    };
  });
}

function directoriesTo(document: UseCase | SupportingDocument): PlacedDirectory[] {
  const placement = document.kind === 'useCase' ? document : document.placement;
  return placement ? [placement.scope, ...placement.category] : [];
}
