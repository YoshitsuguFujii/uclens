import { useMemo, useState } from 'react';
import { isTagSelected, toggleTag } from '../core/filter';
import { buildTagTree, flattenTagTree, searchTagTree, tagKey, tagName, type TagNode } from '../core/tags';
import { GroupHeader, indentation, treeBranchStyle } from './Group';
import { DisclosureIcon, TagIcon } from './icons';
import { useMessages } from './MessagesContext';
import { useReader } from './ReaderContext';

const MAX_TAGS_AT_A_GLANCE = 12;
const UNGROUPED_TAGS_SHOWN_FIRST = 8;

export function TagList() {
  const messages = useMessages();
  const { workspace } = useReader();
  const [isOpen, setIsOpen] = useState(true);
  const [query, setQuery] = useState('');
  const [groupOpenStates, setGroupOpenStates] = useState<ReadonlyMap<string, boolean>>(new Map());
  const [showsAllUngrouped, setShowsAllUngrouped] = useState(false);
  const tree = useMemo(() => buildTagTree(workspace), [workspace]);
  const tagCount = flattenTagTree(tree).length;
  if (tagCount === 0) return null;

  const isMany = tagCount > MAX_TAGS_AT_A_GLANCE;
  const isSearching = isMany && query.trim() !== '';
  const found = isSearching ? searchTagTree(tree, query) : tree;
  const isGroupOpen = ({ tag }: TagNode) => isSearching || (groupOpenStates.get(tagKey(tag)) ?? !isMany);
  const groups = found.filter(({ children }) => children.length > 0);
  const ungrouped = found.filter(({ children }) => children.length === 0);
  const canShorten = isMany && !isSearching && ungrouped.length > UNGROUPED_TAGS_SHOWN_FIRST;
  const shown = [...groups, ...(canShorten && !showsAllUngrouped ? ungrouped.slice(0, UNGROUPED_TAGS_SHOWN_FIRST) : ungrouped)];

  return (
    <section aria-label={messages.tags} className="flex min-h-0 flex-col border-t border-line px-2 py-1.5">
      <GroupHeader label={messages.tags} look="section" note={String(tagCount)} indent={0} isOpen={isOpen} onToggle={() => setIsOpen(!isOpen)} />
      {isOpen && (
        <>
          {isMany && (
            <input
              type="search"
              value={query}
              aria-label={messages.findTag}
              placeholder={messages.findTag}
              className="my-1 w-full flex-none rounded-md border border-line bg-surface px-2 py-0.5"
              onChange={(event) => setQuery(event.target.value)}
            />
          )}
          <div className="max-h-[40vh] min-h-0 overflow-auto">
            {found.length === 0 ? (
              <p className="px-2 py-1 text-muted">{messages.noTagFound}</p>
            ) : (
              <TagRows
                nodes={shown}
                indent={1}
                isGroupOpen={isGroupOpen}
                onToggleGroup={isSearching ? null : (node) => setGroupOpenStates(new Map(groupOpenStates).set(tagKey(node.tag), !isGroupOpen(node)))}
              />
            )}
            {canShorten && (
              <button
                type="button"
                className="h-[26px] w-full rounded-md text-xs text-accent hover:bg-hover"
                style={{ paddingLeft: indentation(1) }}
                onClick={() => setShowsAllUngrouped(!showsAllUngrouped)}
              >
                {showsAllUngrouped ? messages.showFewerTags : messages.showMoreTags(ungrouped.length - UNGROUPED_TAGS_SHOWN_FIRST)}
              </button>
            )}
          </div>
        </>
      )}
    </section>
  );
}

type TagRowsProps = {
  nodes: TagNode[];
  indent: number;
  isGroupOpen: (node: TagNode) => boolean;
  onToggleGroup: ((node: TagNode) => void) | null;
};

function TagRows({ nodes, indent, isGroupOpen, onToggleGroup }: TagRowsProps) {
  const messages = useMessages();
  const { filter, setFilter } = useReader();
  return (
    <ul className="tree-branch" style={treeBranchStyle(indent - 1)}>
      {nodes.map((node) => {
        const { tag, count, children } = node;
        const name = tagName(tag);
        const isSelected = isTagSelected(filter, tag);
        const isOpen = isGroupOpen(node);
        return (
          <li key={tagKey(tag)}>
            <div
              className="flex h-[26px] items-center rounded-md hover:bg-hover has-[[aria-pressed=true]]:bg-selected"
              style={{ paddingLeft: indentation(indent) }}
            >
              {children.length > 0 && (
                <button
                  type="button"
                  disabled={onToggleGroup === null}
                  aria-expanded={isOpen}
                  aria-label={messages.tagsUnder(name)}
                  className="grid h-full w-4 flex-none items-center text-muted"
                  onClick={() => onToggleGroup?.(node)}
                >
                  <DisclosureIcon isOpen={isOpen} />
                </button>
              )}
              <button
                type="button"
                title={isSelected ? messages.stopFilteringByTag(name) : messages.filterByTag(name)}
                aria-pressed={isSelected}
                className="flex h-full min-w-0 flex-1 items-center gap-1.5 pr-2"
                onClick={() => setFilter(toggleTag(filter, tag))}
              >
                <span className="flex-none text-muted">
                  <TagIcon />
                </span>
                <span className="truncate">{tag.at(-1)}</span>
                <span className="ml-auto flex-none text-xs text-faint tabular-nums">{count}</span>
              </button>
            </div>
            {children.length > 0 && isOpen && <TagRows nodes={children} indent={indent + 1} isGroupOpen={isGroupOpen} onToggleGroup={onToggleGroup} />}
          </li>
        );
      })}
    </ul>
  );
}
