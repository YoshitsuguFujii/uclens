import { Cloud, Diamond, Fish, Shell, Waves, type LucideIcon } from 'lucide-react';
import type { Level } from '../core/model';

export const LEVELS: Record<Level, { Icon: LucideIcon; color: string; tile: string }> = {
  highSummary: { Icon: Cloud, color: 'text-high-summary', tile: 'bg-high-summary-surface text-high-summary' },
  summary: { Icon: Diamond, color: 'text-summary', tile: 'bg-summary-surface text-summary' },
  userGoal: { Icon: Waves, color: 'text-user-goal', tile: 'bg-user-goal-surface text-user-goal' },
  subfunction: { Icon: Fish, color: 'text-subfunction', tile: 'bg-subfunction-surface text-subfunction' },
  lowSubfunction: { Icon: Shell, color: 'text-low-subfunction', tile: 'bg-low-subfunction-surface text-low-subfunction' },
};

export function LevelMark({ level, size = 13 }: { level: Level | null; size?: number }) {
  if (!level) return <span className="w-3 flex-none" />;
  const { Icon, color } = LEVELS[level];
  return <Icon className={`flex-none ${color}`} size={size} aria-hidden />;
}
