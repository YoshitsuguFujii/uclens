import { LEVEL_ORDER, type Level, type NamedDirectory, type SupportingDocument, type UseCase } from './model';

export type LevelGroup = { level: Level | null; useCases: UseCase[] };

/** レベルの高い順。レベルの分からない UC は最後に置く。 */
export function groupByLevel(useCases: UseCase[]): LevelGroup[] {
  return [...LEVEL_ORDER, null]
    .map((level) => ({ level, useCases: useCases.filter((useCase) => useCase.level === level) }))
    .filter((group) => group.useCases.length > 0);
}

export type ScopeGroup = { scope: NamedDirectory; levels: LevelGroup[] };

export function groupByScope(useCases: UseCase[]): ScopeGroup[] {
  return [...Map.groupBy(useCases, ({ scope }) => scope.directory).values()].flatMap((members) =>
    members[0] ? [{ scope: members[0].scope, levels: groupByLevel(members) }] : [],
  );
}

/** スコープかカテゴリ。levels と documents は直下のもので、下のカテゴリの分は children に入る。 */
export type CategoryNode = NamedDirectory & { levels: LevelGroup[]; documents: SupportingDocument[]; children: CategoryNode[] };

/** documents のうち、カテゴリに置かれていないものは入れない。 */
export function groupByCategory(useCases: UseCase[], documents: SupportingDocument[]): CategoryNode[] {
  return nodesAt(0, useCases, documents);
}

export function hasCategories(useCases: UseCase[]): boolean {
  return useCases.some(({ category }) => category.length > 0);
}

function nodesAt(depth: number, useCases: UseCase[], documents: SupportingDocument[]): CategoryNode[] {
  const found = [...useCases, ...documents].flatMap((document) => directoriesTo(document).slice(depth, depth + 1));
  return [...new Map(found.map((directory) => [directory.directory, directory])).values()].map((directory) => {
    const isInside = (document: UseCase | SupportingDocument) => directoriesTo(document)[depth]?.directory === directory.directory;
    const isDirectlyInside = (document: UseCase | SupportingDocument) => isInside(document) && directoriesTo(document).length === depth + 1;
    return {
      ...directory,
      levels: groupByLevel(useCases.filter(isDirectlyInside)),
      documents: documents.filter(isDirectlyInside),
      children: nodesAt(depth + 1, useCases.filter(isInside), documents.filter(isInside)),
    };
  });
}

/** スコープから、文書のあるカテゴリまで。 */
function directoriesTo(document: UseCase | SupportingDocument): NamedDirectory[] {
  const placement = document.kind === 'useCase' ? document : document.placement;
  return placement ? [placement.scope, ...placement.category] : [];
}
