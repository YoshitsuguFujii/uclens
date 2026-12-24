import { useMemo, useState } from 'react';
import { withoutTags } from '../core/filter';
import { buildTagTree, flattenTagTree, isSameTag, searchTagTree, tagKey, tagName, type TagNode } from '../core/tags';
import { GroupHeader } from './Group';
import { useReader } from './ReaderContext';
import { TagChip } from './TagChip';

const MAX_TAGS_WITHOUT_SEARCH = 12;

export function TagList() {
  const { workspace, filter, setFilter } = useReader();
  const [isOpen, setIsOpen] = useState(true);
  const [query, setQuery] = useState('');
  const tree = useMemo(() => buildTagTree(workspace), [workspace]);
  const allTags = flattenTagTree(tree);
  const tagCount = allTags.length;
  const selectedCount = filter.selectedTags.length;
  if (tagCount === 0 && selectedCount === 0) return null;

  const isSearchable = tagCount > MAX_TAGS_WITHOUT_SEARCH;
  const shown = isSearchable ? searchTagTree(tree, query) : tree;
  // 検索で外れたタグと、ファイルから消えたタグも、選んでいる間は外せるように出す
  const selectedButNotShown = filter.selectedTags.filter((selected) => !flattenTagTree(shown).some(({ tag }) => isSameTag(tag, selected)));
  return (
    <section aria-label="タグ" className="flex-none border-t border-line px-2 py-1.5">
      <div className="flex items-center">
        <GroupHeader
          label="タグ"
          look="section"
          note={selectedCount > 0 ? `${selectedCount} 件を選択中` : String(tagCount)}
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
          {selectedButNotShown.length > 0 && (
            <ul className="mt-1.5 flex flex-wrap gap-1 p-0.5">
              {selectedButNotShown.map((selected) => (
                <li key={tagKey(selected)} className="flex max-w-full">
                  <TagChip tag={selected} count={allTags.find(({ tag }) => isSameTag(tag, selected))?.count ?? 0} />
                </li>
              ))}
            </ul>
          )}
          <ul className="mt-1.5 flex max-h-36 flex-wrap gap-1 overflow-auto p-0.5">
            {shown
              .filter(({ children }) => children.length === 0)
              .map(({ tag, count }) => (
                <li key={tagKey(tag)} className="flex max-w-full">
                  <TagChip tag={tag} count={count} />
                </li>
              ))}
            {shown
              .filter(({ children }) => children.length > 0)
              .map((parent) => (
                <TagGroup key={tagKey(parent.tag)} parent={parent} />
              ))}
            {isSearchable && shown.length === 0 && <li className="text-muted">当てはまるタグがありません</li>}
          </ul>
        </div>
      )}
    </section>
  );
}

// 孫より下のタグは、見出しにしない。狭い幅で字下げを重ねると、名前が入らない
function TagGroup({ parent }: { parent: TagNode }) {
  return (
    <li className="w-full">
      <TagChip tag={parent.tag} count={parent.count} look="heading" />
      <ul className="mt-0.5 ml-2 flex flex-wrap gap-1 border-l border-line pl-2">
        {flattenTagTree(parent.children).map(({ tag, count }) => (
          <li key={tagKey(tag)} className="flex max-w-full">
            <TagChip tag={tag} label={tagName(tag.slice(parent.tag.length))} count={count} />
          </li>
        ))}
      </ul>
    </li>
  );
}
