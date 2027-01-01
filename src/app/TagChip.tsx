import { isTagSelected, toggleTag } from '../core/filter';
import type { TagPath } from '../core/model';
import { tagName } from '../core/tags';
import { RemoveIcon } from './icons';
import { useMessages } from './MessagesContext';
import { useReader } from './ReaderContext';

type TagChipProps = { tag: TagPath };

export function TagChip({ tag }: TagChipProps) {
  const messages = useMessages();
  const { filter, setFilter } = useReader();
  const name = tagName(tag);
  const isSelected = isTagSelected(filter, tag);
  return (
    <button
      type="button"
      title={isSelected ? messages.stopFilteringByTag(name) : messages.filterByTag(name)}
      aria-pressed={isSelected}
      className="inline-flex max-w-full items-baseline gap-1.5 rounded-md border border-line bg-surface px-2 py-0.5 text-xs leading-normal text-muted hover:bg-hover aria-pressed:border-accent aria-pressed:bg-selected aria-pressed:text-ink"
      onClick={() => setFilter(toggleTag(filter, tag))}
    >
      <span className="truncate">{name}</span>
      {isSelected && (
        <span className="self-center">
          <RemoveIcon />
        </span>
      )}
    </button>
  );
}
