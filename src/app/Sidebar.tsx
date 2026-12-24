import { useEffect, useRef, useState } from 'react';
import { filterDocuments, isFiltering, NO_FILTER } from '../core/filter';
import { topOf, type SupportingDocument, type UseCase } from '../core/model';
import { groupByCategory, groupByLevel, groupByScope, hasCategories, type DirectoryNode, type LevelGroup } from '../core/tree';
import { tagKey } from '../core/tags';
import { unreadablePaths } from '../core/workspace';
import { Group, indentation } from './Group';
import { GroupDisclosureContext, useDisclosureUnderFilter } from './groupDisclosure';
import { DocumentTile, FolderTile } from './IconTile';
import { KindFilter } from './KindFilter';
import { LEVELS } from './level';
import { UNREADABLE_EXPLANATION } from './Markdown';
import { useReader } from './ReaderContext';
import { SegmentedControl } from './SegmentedControl';
import { TagChip } from './TagChip';
import { TagList } from './TagList';
import { TitleWithoutOrphan } from './TitleWithoutOrphan';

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
    <aside className="flex w-[300px] flex-none flex-col border-r border-line bg-side print:hidden">
      {/* macOS の閉じる・しまうボタンは、この帯の左に重なる */}
      <div data-tauri-drag-region className="h-[38px] flex-none" />
      <div className="flex-none px-2.5 pb-2">
        <SegmentedControl
          label="ユースケースの分け方"
          options={GROUPINGS.filter(({ value }) => value !== 'category' || offersCategory)}
          selected={grouping}
          onSelect={setChosenGrouping}
          fillsWidth
        />
        <input
          type="search"
          value={filter.text}
          aria-label="一覧を絞り込む"
          placeholder="番号・名前・タグで絞り込む"
          className="mt-2 w-full rounded-md border border-line bg-surface px-2 py-1"
          onChange={(event) => setFilter({ ...filter, text: event.target.value })}
        />
        <KindFilter />
        {isFiltered && (
          <div className="mt-2 flex flex-wrap items-center gap-1 px-0.5 text-xs text-muted tabular-nums">
            <p role="status" className="mr-auto">
              ユースケース {workspace.useCases.length} 件中 {useCases.length} 件
            </p>
            <button type="button" className="rounded-md px-1.5 text-accent hover:bg-hover" onClick={() => setFilter(NO_FILTER)}>
              絞り込みを解除
            </button>
            {filter.selectedTags.length > 0 && (
              <ul aria-label="選んでいるタグ" className="flex w-full flex-wrap gap-1">
                {filter.selectedTags.map((tag) => (
                  <li key={tagKey(tag)} className="flex max-w-full">
                    <TagChip tag={tag} />
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
      {/* 絞り込む前のスクロールの位置が残ると、残ったものの先頭が隠れるので、絞り込みを始めたら作り直す */}
      <nav key={String(isFiltered)} ref={tree} aria-label="ユースケースと補助資料" className="min-h-0 flex-1 overflow-auto px-2 pb-3">
        <GroupDisclosureContext value={disclosure}>
          {isFiltered && useCases.length + documents.length === 0 && <p className="px-2 py-1 text-muted">当てはまるものがありません</p>}
          {grouping === 'category' && <CategorizedScopes scopes={groupByCategory(useCases, documents)} currentPath={currentPath} />}
          {grouping === 'scope' &&
            groupByScope(useCases).map(({ scope, levels }) => (
              <Group key={scope.directory} id={scope.directory} label={scope.name} title={directoryTitle(scope.directory)} indent={0}>
                <LevelGroups directory={scope.directory} levels={levels} indent={1} currentPath={currentPath} />
              </Group>
            ))}
          {grouping === 'level' && <LevelGroups directory="" levels={groupByLevel(useCases)} indent={0} currentPath={currentPath} showsMetaphor />}
          <SupportingDocuments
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
      <DocumentRows documents={levels.flatMap(({ useCases }) => useCases)} indent={1} currentPath={currentPath} />
      {children.map((category) => (
        <div key={category.directory} className="py-[3px] pl-[20px] [--arm:7px] [--joint:16px]">
          <div className="overflow-hidden rounded-lg bg-category">
            <CategoryGroup category={category} indent={0} look="folder" currentPath={currentPath} />
          </div>
        </div>
      ))}
    </Group>
  ));
}

type CategoryGroupProps = { category: DirectoryNode; indent: number; look: 'folder' | 'subfolder'; currentPath: string };

/**
 * レベルや補助資料の見出しは挟まない。並びとアイコンで見分けられ、1 件ごとに見出しが付くと、業務領域のまとまりが読み取れなくなる。
 * indent は、カテゴリを囲む面の左端から数える。
 */
function CategoryGroup({ category, indent, look, currentPath }: CategoryGroupProps) {
  const { directory, name, levels, documents, children } = category;
  return (
    <Group id={directory} label={name} title={directoryTitle(directory)} indent={indent} look={look} icon={<FolderTile />}>
      <DocumentRows documents={[...levels.flatMap(({ useCases }) => useCases), ...documents]} indent={indent + 1} currentPath={currentPath} />
      {children.map((child) => (
        <CategoryGroup key={child.directory} category={child} indent={indent + 1} look="subfolder" currentPath={currentPath} />
      ))}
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

type DocumentRowsProps = { documents: (UseCase | SupportingDocument)[]; indent: number; currentPath: string };

function SupportingDocuments({ documents, indent, currentPath }: DocumentRowsProps) {
  if (documents.length === 0) return null;
  return (
    <Group id={groupId('', '補助資料')} label="補助資料" indent={indent}>
      <DocumentRows documents={documents} indent={indent + 1} currentPath={currentPath} />
    </Group>
  );
}

type LevelGroupsProps = { directory: string; levels: LevelGroup[]; indent: number; currentPath: string; showsMetaphor?: boolean };

function LevelGroups({ directory, levels, indent, currentPath, showsMetaphor = false }: LevelGroupsProps) {
  return levels.map(({ level, useCases }) => {
    const label = level === null ? 'レベル不明' : LEVELS[level].label;
    return (
      <Group key={label} id={groupId(directory, label)} label={label} note={showsMetaphor && level ? LEVELS[level].metaphor : String(useCases.length)} indent={indent}>
        <DocumentRows documents={useCases} indent={indent + 1} currentPath={currentPath} />
      </Group>
    );
  });
}

function DocumentRows({ documents, indent, currentPath }: DocumentRowsProps) {
  const { navigate } = useReader();
  return documents.map((document) => {
    const { path, title } = document;
    const isCurrent = path === currentPath;
    return (
      <button
        key={path}
        type="button"
        title={path}
        aria-current={isCurrent ? 'page' : undefined}
        className="flex min-h-[26px] w-full items-start gap-1.5 rounded-md py-[3px] pr-1 leading-5 hover:bg-hover aria-[current]:bg-selected"
        style={{ paddingLeft: indentation(indent) }}
        onClick={() => {
          if (!isCurrent) navigate(topOf(path));
        }}
      >
        <span className="mt-px flex-none">
          <DocumentTile document={document} />
        </span>
        <span className="min-w-0">
          {document.kind === 'useCase' && (
            <span className={`mr-1.5 tabular-nums ${document.level ? LEVELS[document.level].color : 'text-muted'}`}>{document.id}</span>
          )}
          <TitleWithoutOrphan title={title} />
        </span>
      </button>
    );
  });
}
