import type { Destination } from '../core/model';
import { describeExtensionId } from '../core/numbering';

export function branchKey(path: string, branchId: string): string {
  return `${path}\n${branchId}`;
}

export function branchToOpen(destination: Destination): string | null {
  if (destination.kind !== 'extension') return null;
  return branchKey(destination.path, describeExtensionId(destination.id).branch);
}

export function closedBranchContaining(element: Element | null): HTMLElement | null {
  return element?.closest<HTMLElement>('[data-closed]') ?? null;
}

export function togglesBranch(clicked: { closest: (selector: string) => unknown }, selection: { isCollapsed: boolean } | null): boolean {
  if (clicked.closest('a') !== null) return false;
  // キーボードで押したときのクリックは、ボタンに届く。本文のどこかを選択したままでも開閉できるようにする
  if (clicked.closest('button') !== null) return true;
  return selection?.isCollapsed !== false;
}
