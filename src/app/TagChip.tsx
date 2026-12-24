import { isTagSelected, toggleTag } from '../core/filter';
import type { TagPath } from '../core/model';
import { tagName } from '../core/tags';
import { useReader } from './ReaderContext';

export function TagChip({ tag, count }: { tag: TagPath; count?: number }) {
  const { filter, setFilter } = useReader();
  const name = tagName(tag);
  const isSelected = isTagSelected(filter, tag);
  return (
    <button
      type="button"
      title={isSelected ? `「${name}」での絞り込みをやめる` : `「${name}」で一覧を絞り込む`}
      aria-pressed={isSelected}
      className="inline-flex max-w-full items-baseline gap-1.5 rounded-md border border-line bg-surface px-2 py-0.5 text-xs leading-normal text-muted hover:bg-hover aria-pressed:border-accent aria-pressed:bg-selected aria-pressed:text-ink"
      onClick={() => setFilter(toggleTag(filter, tag))}
    >
      <span className="truncate">{name}</span>
      {count !== undefined && <span className="text-faint tabular-nums">{count}</span>}
    </button>
  );
}
