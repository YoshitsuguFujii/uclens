import { Cloud, Diamond, Fish, Shell, Waves, type LucideIcon } from 'lucide-react';
import type { Level } from '../core/model';

export const LEVELS: Record<Level, { label: string; metaphor: string; Icon: LucideIcon; color: string; tile: string }> = {
  highSummary: { label: '非常に粗い要約', metaphor: '雲', Icon: Cloud, color: 'text-high-summary', tile: 'bg-high-summary-surface text-high-summary' },
  summary: { label: '要約', metaphor: '凧', Icon: Diamond, color: 'text-summary', tile: 'bg-summary-surface text-summary' },
  userGoal: { label: 'ユーザー目的', metaphor: '海面', Icon: Waves, color: 'text-user-goal', tile: 'bg-user-goal-surface text-user-goal' },
  subfunction: { label: 'サブ機能', metaphor: '魚', Icon: Fish, color: 'text-subfunction', tile: 'bg-subfunction-surface text-subfunction' },
  lowSubfunction: { label: '下位のサブ機能', metaphor: '貝', Icon: Shell, color: 'text-low-subfunction', tile: 'bg-low-subfunction-surface text-low-subfunction' },
};

export function LevelMark({ level, size = 13 }: { level: Level | null; size?: number }) {
  if (!level) return <span className="w-3 flex-none" />;
  const { Icon, color } = LEVELS[level];
  return <Icon className={`flex-none ${color}`} size={size} aria-hidden />;
}
