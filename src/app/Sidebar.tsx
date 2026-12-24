import { useEffect, useRef, useState, type ReactNode } from 'react';
import { topOf } from '../core/model';
import { groupByLevel, groupByScope, type LevelGroup } from '../core/tree';
import { unreadablePaths } from '../core/workspace';
import { Group, indentation } from './Group';
import { DocumentIcon } from './icons';
import { LevelMark, LEVELS } from './level';
import { UNREADABLE_EXPLANATION } from './Markdown';
import { useReader } from './ReaderContext';
import { SegmentedControl } from './SegmentedControl';

type Grouping = 'scope' | 'level';

type SidebarProps = { currentPath: string };

export function Sidebar({ currentPath }: SidebarProps) {
  const { workspace } = useReader();
  const [grouping, setGrouping] = useState<Grouping>('scope');
  const tree = useRef<HTMLElement>(null);
  const unreadable = unreadablePaths(workspace);

  useEffect(() => {
    tree.current?.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest' });
  }, [currentPath, grouping]);

  return (
    <aside className="flex w-[280px] flex-none flex-col border-r border-line bg-side print:hidden">
      {/* macOS の閉じる・しまうボタンは、この帯の左に重なる */}
      <div data-tauri-drag-region className="h-[38px] flex-none" />
      <div className="flex-none px-2.5 pb-2">
        <SegmentedControl
          label="ユースケースの分け方"
          options={[
            { value: 'scope', label: 'スコープ別' },
            { value: 'level', label: 'レベル別' },
          ]}
          selected={grouping}
          onSelect={setGrouping}
        />
      </div>
      <nav ref={tree} aria-label="ユースケースと補助資料" className="min-h-0 flex-1 overflow-auto px-2 pb-3">
        {grouping === 'scope' ? (
          groupByScope(workspace.useCases).map(({ scope, levels }) => (
            <Group key={scope.directory} label={scope.name} indent={0}>
              <LevelGroups levels={levels} indent={1} currentPath={currentPath} />
            </Group>
          ))
        ) : (
          <LevelGroups levels={groupByLevel(workspace.useCases)} indent={0} currentPath={currentPath} showsMetaphor />
        )}
        {workspace.plainDocuments.length > 0 && (
          <Group label="補助資料" indent={0}>
            {workspace.plainDocuments.map(({ path, title }) => (
              <DocumentRow key={path} path={path} indent={1} isCurrent={path === currentPath} mark={<DocumentIcon />}>
                {title}
              </DocumentRow>
            ))}
          </Group>
        )}
        {unreadable.length > 0 && (
          <Group label="読み込めなかったもの" note={String(unreadable.length)} indent={0}>
            {unreadable.map((path) => (
              <p key={path} title={UNREADABLE_EXPLANATION} className="py-[3px] pr-2 text-muted [overflow-wrap:anywhere]" style={{ paddingLeft: indentation(1) }}>
                {path}
              </p>
            ))}
          </Group>
        )}
      </nav>
    </aside>
  );
}

type LevelGroupsProps = { levels: LevelGroup[]; indent: number; currentPath: string; showsMetaphor?: boolean };

function LevelGroups({ levels, indent, currentPath, showsMetaphor = false }: LevelGroupsProps) {
  return levels.map(({ level, useCases }) => {
    const label = level === null ? 'レベル不明' : LEVELS[level].label;
    return (
      <Group key={label} label={label} note={showsMetaphor && level ? LEVELS[level].metaphor : String(useCases.length)} indent={indent}>
        {useCases.map(({ path, id, title }) => (
          <DocumentRow key={path} path={path} indent={indent + 1} isCurrent={path === currentPath} mark={<LevelMark level={level} />}>
            <span className="mr-1.5 text-muted tabular-nums">{id}</span>
            {title}
          </DocumentRow>
        ))}
      </Group>
    );
  });
}

type DocumentRowProps = { path: string; indent: number; isCurrent: boolean; mark: ReactNode; children: ReactNode };

function DocumentRow({ path, indent, isCurrent, mark, children }: DocumentRowProps) {
  const { navigate } = useReader();
  return (
    <button
      type="button"
      title={path}
      aria-current={isCurrent ? 'page' : undefined}
      className="flex min-h-[26px] w-full items-baseline gap-1.5 rounded-md py-[3px] pr-2 leading-[1.55] hover:bg-hover aria-[current]:bg-selected"
      style={{ paddingLeft: indentation(indent) }}
      onClick={() => {
        if (!isCurrent) navigate(topOf(path));
      }}
    >
      <span className="translate-y-px">{mark}</span>
      <span className="min-w-0">{children}</span>
    </button>
  );
}
