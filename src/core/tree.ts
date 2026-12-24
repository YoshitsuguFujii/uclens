import { LEVEL_ORDER, type Level, type NamedDirectory, type UseCase } from './model';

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
