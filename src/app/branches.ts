import type { Destination } from '../core/model';
import { describeExtensionId } from '../core/numbering';

export function branchKey(path: string, branchId: string): string {
  return `${path}\n${branchId}`;
}

export function branchToOpen(destination: Destination): string | null {
  if (destination.kind !== 'extension') return null;
  return branchKey(destination.path, describeExtensionId(destination.id).branch);
}

/** 閉じた枝の中身は、検索のために、隠したまま DOM に置かれることがある。 */
export function closedBranchContaining(element: Element | null): HTMLElement | null {
  return element?.closest<HTMLElement>('[hidden]') ?? null;
}

export function togglesBranch(clicked: { closest: (selector: string) => unknown }, selection: { isCollapsed: boolean } | null): boolean {
  if (clicked.closest('a') !== null) return false;
  // キーボードで押したときのクリックは、ボタンに届く。本文のどこかを選択したままでも開閉できるようにする
  if (clicked.closest('button') !== null) return true;
  return selection?.isCollapsed !== false;
}
