import { isTagSelected, toggleTag } from '../core/filter';
import type { TagPath } from '../core/model';
import { tagName } from '../core/tags';
import { useReader } from './ReaderContext';

type TagChipProps = {
  tag: TagPath;
  /** 見出しの下に並べるときに、見出しと重なる部分を省いた名前。 */
  label?: string;
  count?: number;
  look?: 'chip' | 'heading';
};

const LOOKS = { chip: 'border-line bg-surface px-2 text-muted', heading: 'border-transparent px-1 text-ink' };

export function TagChip({ tag, label, count, look = 'chip' }: TagChipProps) {
  const { filter, setFilter } = useReader();
  const name = tagName(tag);
  const isSelected = isTagSelected(filter, tag);
  return (
    <button
      type="button"
      title={isSelected ? `「${name}」での絞り込みをやめる` : `「${name}」で一覧を絞り込む`}
      aria-pressed={isSelected}
      className={`inline-flex max-w-full items-baseline gap-1.5 rounded-md border py-0.5 text-xs leading-normal hover:bg-hover aria-pressed:border-accent aria-pressed:bg-selected aria-pressed:text-ink ${LOOKS[look]}`}
      onClick={() => setFilter(toggleTag(filter, tag))}
    >
      <span className="truncate">{label ?? name}</span>
      {count !== undefined && <span className="text-faint tabular-nums">{count}</span>}
    </button>
  );
}
