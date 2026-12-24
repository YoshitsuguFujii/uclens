import { useEffect, useRef, useState, type ReactNode } from 'react';
import { filterDocuments, isFiltering } from '../core/filter';
import { topOf, type SupportingDocument } from '../core/model';
import { groupByCategory, groupByLevel, groupByScope, hasCategories, type DirectoryNode, type LevelGroup } from '../core/tree';
import { unreadablePaths } from '../core/workspace';
import { Group, indentation } from './Group';
import { GroupDisclosureContext, useDisclosureUnderFilter } from './groupDisclosure';
import { IconTile } from './IconTile';
import { DocumentIcon, FolderIcon } from './icons';
import { LevelMark, LEVELS } from './level';
import { UNREADABLE_EXPLANATION } from './Markdown';
import { useReader } from './ReaderContext';
import { SegmentedControl } from './SegmentedControl';
import { TagList } from './TagList';

type Grouping = 'category' | 'scope' | 'level';

const GROUPINGS: { value: Grouping; label: string }[] = [
  { value: 'category', label: 'カテゴリ別' },
  { value: 'scope', label: 'スコープ別' },
  { value: 'level', label: 'レベル別' },
];

type SidebarProps = { currentPath: string };

export function Sidebar({ currentPath }: SidebarProps) {
  const { workspace, filter, setFilter } = useReader();
  const [chosenGrouping, setChosenGrouping] = useState<Grouping | null>(null);
  const tree = useRef<HTMLElement>(null);
  const offersCategory = hasCategories(workspace.useCases);
  // カテゴリ別を選んだあとに、ファイルの変更でカテゴリが無くなることがある
  const isChosenOffered = chosenGrouping !== null && (chosenGrouping !== 'category' || offersCategory);
  const grouping = isChosenOffered ? chosenGrouping : offersCategory ? 'category' : 'scope';
  const isFiltered = isFiltering(filter);
  const useCases = filterDocuments(workspace.useCases, filter);
  const documents = filterDocuments(workspace.plainDocuments, filter);
  const unreadable = unreadablePaths(workspace);
  const { isOpen, toggle } = useDisclosureUnderFilter(filter);
  const idInGrouping = (id: string) => `${grouping}\n${id}`;
  const disclosure = { isOpen: (id: string) => isOpen(idInGrouping(id)), toggle: (id: string) => toggle(idInGrouping(id)) };

  useEffect(() => {
    tree.current?.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest' });
  }, [currentPath, grouping, isFiltered]);

  return (
    <aside className="flex w-[280px] flex-none flex-col border-r border-line bg-side print:hidden">
      {/* macOS の閉じる・しまうボタンは、この帯の左に重なる */}
      <div data-tauri-drag-region className="h-[38px] flex-none" />
      <div className="flex-none px-2.5 pb-2">
        <SegmentedControl
          label="ユースケースの分け方"
          options={GROUPINGS.filter(({ value }) => value !== 'category' || offersCategory)}
          selected={grouping}
          onSelect={setChosenGrouping}
        />
        <input
          type="search"
          value={filter.text}
          aria-label="一覧を絞り込む"
          placeholder="番号・名前・タグで絞り込む"
          className="mt-2 w-full rounded-md border border-line bg-surface px-2 py-1"
          onChange={(event) => setFilter({ ...filter, text: event.target.value })}
        />
        {isFiltered && (
          <p role="status" className="mt-2 px-0.5 text-xs text-muted tabular-nums">
            絞り込み中: ユースケース {workspace.useCases.length} 件中 {useCases.length} 件
          </p>
        )}
      </div>
      {/* 絞り込む前のスクロールの位置が残ると、残ったものの先頭が隠れるので、絞り込みを始めたら作り直す */}
      <nav key={String(isFiltered)} ref={tree} aria-label="ユースケースと補助資料" className="min-h-0 flex-1 overflow-auto px-2 pb-3">
        <GroupDisclosureContext value={disclosure}>
          {isFiltered && useCases.length === 0 && <p className="px-2 py-1 text-muted">当てはまるユースケースがありません</p>}
          {grouping === 'category' && <CategorizedScopes scopes={groupByCategory(useCases, documents)} currentPath={currentPath} />}
          {grouping === 'scope' &&
            groupByScope(useCases).map(({ scope, levels }) => (
              <Group key={scope.directory} id={scope.directory} label={scope.name} title={directoryTitle(scope.directory)} indent={0}>
                <LevelGroups directory={scope.directory} levels={levels} indent={1} currentPath={currentPath} />
              </Group>
            ))}
          {grouping === 'level' && <LevelGroups directory="" levels={groupByLevel(useCases)} indent={0} currentPath={currentPath} showsMetaphor />}
          <SupportingDocuments
            directory=""
            documents={grouping === 'category' ? documents.filter(({ placement }) => placement === null) : documents}
            indent={0}
            currentPath={currentPath}
          />
          {unreadable.length > 0 && (
            <Group id={groupId('', '読み込めなかったもの')} label="読み込めなかったもの" note={String(unreadable.length)} indent={0}>
              {unreadable.map((path) => (
                <p key={path} title={UNREADABLE_EXPLANATION} className="py-[3px] pr-2 text-muted [overflow-wrap:anywhere]" style={{ paddingLeft: indentation(1) }}>
                  {path}
                </p>
              ))}
            </Group>
          )}
        </GroupDisclosureContext>
      </nav>
      <TagList />
    </aside>
  );
}

function CategorizedScopes({ scopes, currentPath }: { scopes: DirectoryNode[]; currentPath: string }) {
  return scopes.map(({ directory, name, levels, children }) => (
    <Group key={directory} id={directory} label={name} title={directoryTitle(directory)} indent={0}>
      <LevelGroups directory={directory} levels={levels} indent={1} currentPath={currentPath} />
      {children.map((category) => (
        <div key={category.directory} className="my-1.5 ml-4 rounded-lg bg-category py-0.5">
          <CategoryGroup category={category} indent={0} currentPath={currentPath} />
        </div>
      ))}
    </Group>
  ));
}

/** indent は、カテゴリを囲む面の左端から数える。 */
function CategoryGroup({ category, indent, currentPath }: { category: DirectoryNode; indent: number; currentPath: string }) {
  const { directory, name, levels, documents, children } = category;
  return (
    <Group id={directory} label={name} title={directoryTitle(directory)} indent={indent} icon={<IconTile color="text-folder"><FolderIcon /></IconTile>}>
      <LevelGroups directory={directory} levels={levels} indent={indent + 1} currentPath={currentPath} />
      {children.map((child) => (
        <CategoryGroup key={child.directory} category={child} indent={indent + 1} currentPath={currentPath} />
      ))}
      <SupportingDocuments directory={directory} documents={documents} indent={indent + 1} currentPath={currentPath} />
    </Group>
  );
}

/** ディレクトリの中の区分けの id。同じ名前のカテゴリのパスと重ならないように、パスに現れない改行でつなぐ。 */
function groupId(directory: string, label: string): string {
  return `${directory}\n${label}`;
}

/** 読み込んだ場所そのものは、示せる相対パスが無い。 */
function directoryTitle(directory: string): string | undefined {
  return directory === '' ? undefined : directory;
}

type SupportingDocumentsProps = { directory: string; documents: SupportingDocument[]; indent: number; currentPath: string };

function SupportingDocuments({ directory, documents, indent, currentPath }: SupportingDocumentsProps) {
  if (documents.length === 0) return null;
  return (
    <Group id={groupId(directory, '補助資料')} label="補助資料" indent={indent}>
      {documents.map(({ path, title }) => (
        <DocumentRow key={path} path={path} indent={indent + 1} isCurrent={path === currentPath} mark={<IconTile color="text-document"><DocumentIcon /></IconTile>}>
          {title}
        </DocumentRow>
      ))}
    </Group>
  );
}

type LevelGroupsProps = { directory: string; levels: LevelGroup[]; indent: number; currentPath: string; showsMetaphor?: boolean };

function LevelGroups({ directory, levels, indent, currentPath, showsMetaphor = false }: LevelGroupsProps) {
  return levels.map(({ level, useCases }) => {
    const label = level === null ? 'レベル不明' : LEVELS[level].label;
    return (
      <Group key={label} id={groupId(directory, label)} label={label} note={showsMetaphor && level ? LEVELS[level].metaphor : String(useCases.length)} indent={indent}>
        {useCases.map(({ path, id, title }) => (
          <DocumentRow key={path} path={path} indent={indent + 1} isCurrent={path === currentPath} mark={<IconTile color={level ? LEVELS[level].color : null}><LevelMark level={level} /></IconTile>}>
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
      className="flex min-h-[26px] w-full items-start gap-1.5 rounded-md py-[3px] pr-2 leading-5 hover:bg-hover aria-[current]:bg-selected"
      style={{ paddingLeft: indentation(indent) }}
      onClick={() => {
        if (!isCurrent) navigate(topOf(path));
      }}
    >
      <span className="mt-px flex-none">{mark}</span>
      <span className="min-w-0">{children}</span>
    </button>
  );
}
