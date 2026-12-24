import type { ReactNode } from 'react';
import type { Level } from '../core/model';

export const LEVELS: Record<Level, { label: string; metaphor: string; color: string; tile: string }> = {
  summary: { label: '要約', metaphor: '雲・凧', color: 'text-summary', tile: 'bg-summary-surface text-summary' },
  userGoal: { label: 'ユーザー目的', metaphor: '海面', color: 'text-user-goal', tile: 'bg-user-goal-surface text-user-goal' },
  subfunction: { label: 'サブ機能', metaphor: '魚', color: 'text-subfunction', tile: 'bg-subfunction-surface text-subfunction' },
};

const METAPHOR_SHAPES: Record<Level, ReactNode> = {
  summary: <path fill="currentColor" d="M6 .8 10 5 6 11.2 2 5Z" />,
  userGoal: (
    <path
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      d="M1 5c1.6-2 2.6-2 4 0s2.6 2 4.2 0M1 9c1.6-2 2.6-2 4 0s2.6 2 4.2 0"
    />
  ),
  subfunction: <path fill="currentColor" d="M.8 6c2-3.2 5-3.2 7 0-2 3.2-5 3.2-7 0Zm6.6 0 3.8-2.6v5.2Z" />,
};

export function LevelMark({ level, size = 12 }: { level: Level | null; size?: number }) {
  if (!level) return <span className="w-3 flex-none" />;
  return (
    <svg className={`flex-none ${LEVELS[level].color}`} width={size} height={size} viewBox="0 0 12 12" aria-hidden>
      {METAPHOR_SHAPES[level]}
    </svg>
  );
}
