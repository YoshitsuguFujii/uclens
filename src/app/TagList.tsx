import { useMemo, useState } from 'react';
import { withoutTags } from '../core/filter';
import { countTags, searchTags, tagKey } from '../core/tags';
import { GroupHeader } from './Group';
import { useReader } from './ReaderContext';
import { TagChip } from './TagChip';

/** タグがこれより多いときに、名前で探す欄を出す。 */
const GLANCEABLE_COUNT = 12;

export function TagList() {
  const { workspace, filter, setFilter } = useReader();
  const [isOpen, setIsOpen] = useState(true);
  const [query, setQuery] = useState('');
  const tags = useMemo(() => countTags(workspace.useCases), [workspace]);
  const selectedCount = filter.tags.length;
  // 選んだあとにファイルからタグが消えても、解除できるようにする
  if (tags.length === 0 && selectedCount === 0) return null;

  const isSearchable = tags.length > GLANCEABLE_COUNT;
  const shown = isSearchable ? searchTags(tags, query) : tags;
  return (
    <section aria-label="タグ" className="flex-none border-t border-line px-2 py-1.5">
      <div className="flex items-center">
        <GroupHeader
          label="タグ"
          note={selectedCount > 0 ? `${selectedCount} 件を選択中` : String(tags.length)}
          indent={0}
          isOpen={isOpen}
          onToggle={() => setIsOpen(!isOpen)}
        />
        {selectedCount > 0 && (
          <button type="button" className="flex-none rounded-md px-1.5 text-accent hover:bg-hover" onClick={() => setFilter(withoutTags(filter))}>
            解除
          </button>
        )}
      </div>
      {isOpen && (
        <div className="px-0.5 pb-1">
          {isSearchable && (
            <input
              type="search"
              value={query}
              aria-label="タグを名前で探す"
              placeholder="タグを名前で探す"
              className="mt-1 w-full rounded-md border border-line bg-surface px-2 py-0.5"
              onChange={(event) => setQuery(event.target.value)}
            />
          )}
          <ul className="mt-1.5 flex max-h-36 flex-wrap gap-1 overflow-auto p-0.5">
            {shown.map(({ tag, count }) => (
              <li key={tagKey(tag)} className="flex max-w-full">
                <TagChip tag={tag} count={count} />
              </li>
            ))}
            {shown.length === 0 && <li className="text-muted">当てはまるタグがありません</li>}
          </ul>
        </div>
      )}
    </section>
  );
}
