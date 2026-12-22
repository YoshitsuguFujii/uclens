import { hasProse } from './mdast';
import type { ExtensionLine, ParsedUseCase } from './model';

export type ScenarioView = 'flow' | 'source';

/** lines は入れ子の拡張も含み、原文の順に並ぶ。 */
export type Branch = { condition: ExtensionLine; lines: ExtensionLine[] };

/** 拡張のどの行も、branches か extensionLines のどちらか一方に、ちょうど 1 回入る。 */
export type ScenarioLayout = {
  /** null のときは、ステップに枝を付けない。 */
  branches: { atStep: ReadonlyMap<string, Branch[]>; atAnyStep: Branch[] } | null;
  /** 拡張の節に並べる行。節そのものを出さないときは null。 */
  extensionLines: ExtensionLine[] | null;
};

export function layOutScenario(useCase: ParsedUseCase, view: ScenarioView): ScenarioLayout {
  const extensions = useCase.sections.find((section) => section.kind === 'extensions');
  const lines = extensions?.lines ?? [];
  const canBranch = useCase.sections.some((section) => section.kind === 'steps');
  if (view === 'source' || !canBranch) return { branches: null, extensionLines: lines };

  const isAttached = ({ anchor }: ExtensionLine) => anchor === '*' || useCase.stepNumbers.has(anchor);
  const byAnchor = Map.groupBy(branchesOf(lines.filter(isAttached)), ({ condition }) => condition.anchor);
  const atAnyStep = byAnchor.get('*') ?? [];
  byAnchor.delete('*');

  const unattached = lines.filter((line) => !isAttached(line));
  const isSectionShown = unattached.length > 0 || (extensions !== undefined && [extensions.lead, extensions.tail].some(hasProse));
  return { branches: { atStep: byAnchor, atAnyStep }, extensionLines: isSectionShown ? unattached : null };
}

function branchesOf(lines: ExtensionLine[]): Branch[] {
  return lines
    .filter(({ depth }) => depth === 0)
    .map((condition) => ({
      condition,
      lines: lines.filter((line) => line.branch === condition.id && line !== condition),
    }));
}
