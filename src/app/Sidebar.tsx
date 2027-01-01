import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { filterDocuments, isFiltering, NO_FILTER } from '../core/filter';
import type { SupportingDocument, UseCase } from '../core/model';
import { buildDirectoryTree, groupByLevel, hasCategories, pruneDirectoryTree, type DirectoryNode } from '../core/tree';
import { tagKey } from '../core/tags';
import { unreadablePaths } from '../core/workspace';
import { Group, indentation } from './Group';
import { GroupDisclosureContext, useDisclosureUnderFilter } from './groupDisclosure';
import { GraphIcon } from './icons';
import { DocumentTile, FolderTile } from './IconTile';
import type { Host } from './host';
import { KindFilter } from './KindFilter';
import { LEVELS } from './level';
import { Logo } from './Logo';
import { useMessages } from './MessagesContext';
import { useReader } from './ReaderContext';
import { scopeName } from './scopeName';
import { TagChip } from './TagChip';
import { TagList } from './TagList';
import { TitleWithoutOrphan } from './TitleWithoutOrphan';

type SidebarProps = { currentPath: string; host: Host; isWholeGraphOpen: boolean; onOpenWholeGraph: () => void; onCloseWholeGraph: () => void };

export function Sidebar({ currentPath, host, isWholeGraphOpen, onOpenWholeGraph, onCloseWholeGraph }: SidebarProps) {
  const messages = useMessages();
  const { workspace, filter, setFilter } = useReader();
  const tree = useRef<HTMLElement>(null);
  const isCategorized = hasCategories(workspace.useCases);
  const fullTree = useMemo(() => buildDirectoryTree(workspace.useCases, workspace.plainDocuments), [workspace]);
  const isFiltered = isFiltering(filter);
  const useCases = filterDocuments(workspace.useCases, filter);
  const supportingDocuments = filterDocuments(workspace.plainDocuments, filter);
  const scopes = pruneDirectoryTree(fullTree, new Set([...useCases, ...supportingDocuments]));
  const unreadable = unreadablePaths(workspace);
  const disclosure = useDisclosureUnderFilter(filter);

  useEffect(() => showCurrentRow(tree.current), [currentPath, isCategorized]);

  // 条件を変える前のスクロールの位置が残ると、残ったものの先頭が隠れる
  useLayoutEffect(() => {
    if (!isFiltering(filter)) showCurrentRow(tree.current);
    else if (tree.current) tree.current.scrollTop = 0;
  }, [filter]);

  return (
    <aside className="flex w-[330px] flex-none flex-col border-r border-line bg-side print:hidden">
      {/* アプリでは、macOS の閉じる・しまうボタンが、この帯の左に重なる。macOS のボタンは帯の中央より少し上にあるので、ロゴも上げて高さをそろえる。「全体グラフ」は上げずに、右の帯のボタンと高さをそろえる */}
      <div data-tauri-drag-region className={`flex h-[38px] flex-none items-center pr-2.5 ${host === 'app' ? 'pb-1.5 pl-[82px]' : 'pl-2.5'}`}>
        <Logo />
        <span className={`ml-auto flex ${host === 'app' ? 'mt-1.5' : ''}`}>
          <button
            type="button"
            aria-pressed={isWholeGraphOpen}
            className="flex h-6 items-center gap-1 rounded-md border border-line bg-surface px-2 text-xs whitespace-nowrap text-muted hover:bg-hover aria-pressed:bg-selected aria-pressed:text-ink"
            onClick={isWholeGraphOpen ? onCloseWholeGraph : onOpenWholeGraph}
          >
            <GraphIcon />
            {messages.wholeGraph}
          </button>
        </span>
      </div>
      <div className="flex-none border-b border-line px-2.5 pb-2.5">
        <input
          type="search"
          value={filter.text}
          aria-label={messages.filterList}
          placeholder={messages.filterListHint}
          className="w-full rounded-md border border-line bg-surface px-2 py-1"
          onChange={(event) => setFilter({ ...filter, text: event.target.value })}
        />
        <KindFilter />
        {isFiltered && (
          <div className="mt-2 flex flex-wrap items-center gap-1 px-0.5 text-xs text-muted tabular-nums">
            <p role="status" className="mr-auto">
              {filter.kind === 'document' || (useCases.length === 0 && supportingDocuments.length > 0)
                ? messages.filteredSupportingDocuments(supportingDocuments.length, workspace.plainDocuments.length)
                : messages.filteredUseCases(useCases.length, workspace.useCases.length)}
            </p>
            <button type="button" className="rounded-md px-1.5 text-accent hover:bg-hover" onClick={() => setFilter(NO_FILTER)}>
              {messages.clearFilter}
            </button>
            {filter.selectedTags.length > 0 && (
              <ul aria-label={messages.selectedTags} className="flex max-h-20 w-full flex-wrap gap-1 overflow-auto">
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
      <nav ref={tree} aria-label={messages.useCasesAndSupportingDocuments} className="min-h-28 flex-1 overflow-auto px-2 pt-1.5 pb-3">
        <GroupDisclosureContext value={disclosure}>
          {isFiltered && useCases.length + supportingDocuments.length === 0 && <p className="px-2 py-1 text-muted">{messages.nothingFound}</p>}
          {isCategorized ? (
            <CategorizedScopes scopes={scopes} currentPath={currentPath} />
          ) : (
            scopes.map(({ useCases, ...scope }) => (
              <Group key={scope.directory} id={scope.directory} label={scopeName(scope, messages)} title={directoryTitle(scope.directory)} indent={0}>
                <LevelGroups directory={scope.directory} useCases={useCases} currentPath={currentPath} />
              </Group>
            ))
          )}
          <SupportingDocuments
            documents={supportingDocuments.filter(({ placement }) => placement === null)}
            currentPath={currentPath}
          />
          {unreadable.length > 0 && (
            <Group id={groupId('', 'unreadable')} label={messages.unreadable} note={String(unreadable.length)} indent={0}>
              {unreadable.map((path) => (
                <p key={path} title={messages.unavailableReasons.unreadable} className="py-[3px] pr-2 text-muted [overflow-wrap:anywhere]" style={{ paddingLeft: indentation(1) }}>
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

function showCurrentRow(tree: HTMLElement | null) {
  tree?.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest' });
}

function CategorizedScopes({ scopes, currentPath }: { scopes: DirectoryNode[]; currentPath: string }) {
  const messages = useMessages();
  return scopes.map(({ useCases, children, ...scope }) => (
    <Group key={scope.directory} id={scope.directory} label={scopeName(scope, messages)} title={directoryTitle(scope.directory)} indent={0}>
      <DocumentRows documents={useCases} indent={1} currentPath={currentPath} />
      {children.map((category) => (
        <div key={category.directory} className="py-[3px] pl-[20px] [--arm:7px] [--joint:16px]">
          <div className="overflow-hidden rounded-lg bg-category">
            <CategoryGroup category={category} indent={0} currentPath={currentPath} />
          </div>
        </div>
      ))}
    </Group>
  ));
}

type CategoryGroupProps = { category: DirectoryNode; indent: number; currentPath: string };

/**
 * レベルや補助資料の見出しは挟まない。並びとアイコンで見分けられ、1 件ごとに見出しが付くと、業務領域のまとまりが読み取れなくなる。
 * indent は、カテゴリを囲む面の左端から数える。
 */
function CategoryGroup({ category, indent, currentPath }: CategoryGroupProps) {
  const { directory, name, useCases, documents, children } = category;
  return (
    <Group id={directory} label={name} title={directoryTitle(directory)} indent={indent} look={indent === 0 ? 'folder' : 'subfolder'} icon={<FolderTile />}>
      <DocumentRows documents={[...useCases, ...documents]} indent={indent + 1} currentPath={currentPath} />
      {children.map((child) => (
        <CategoryGroup key={child.directory} category={child} indent={indent + 1} currentPath={currentPath} />
      ))}
    </Group>
  );
}

/** 同じ名前のカテゴリのパスと重ならないように、パスに現れない改行でつなぐ。 */
function groupId(directory: string, group: string): string {
  return `${directory}\n${group}`;
}

/** 読み込んだ場所そのものは、示せる相対パスが無い。 */
function directoryTitle(directory: string): string | undefined {
  return directory === '' ? undefined : directory;
}

type DocumentRowsProps = { documents: (UseCase | SupportingDocument)[]; indent: number; currentPath: string };

function SupportingDocuments({ documents, currentPath }: Omit<DocumentRowsProps, 'indent'>) {
  const messages = useMessages();
  if (documents.length === 0) return null;
  return (
    <Group id={groupId('', 'supportingDocuments')} label={messages.supportingDocuments} indent={0}>
      <DocumentRows documents={documents} indent={1} currentPath={currentPath} />
    </Group>
  );
}

type LevelGroupsProps = { directory: string; useCases: UseCase[]; currentPath: string };

function LevelGroups({ directory, useCases, currentPath }: LevelGroupsProps) {
  const messages = useMessages();
  return groupByLevel(useCases).map(({ level, useCases }) => {
    const id = groupId(directory, level ?? 'unknownLevel');
    const label = level === null ? messages.unknownLevel : messages.levels[level].name;
    return (
      <Group key={id} id={id} label={label} note={String(useCases.length)} indent={1}>
        <DocumentRows documents={useCases} indent={2} currentPath={currentPath} />
      </Group>
    );
  });
}

function DocumentRows({ documents, indent, currentPath }: DocumentRowsProps) {
  const { openDocument } = useReader();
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
        onClick={() => openDocument(path)}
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
