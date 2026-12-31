import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { NO_FILTER } from '../core/filter';
import { hasHierarchy } from '../core/hierarchy';
import { topOf, type Destination } from '../core/model';
import type { ScenarioView } from '../core/scenario';
import { findDocument, type Workspace } from '../core/workspace';
import { branchKey, branchesToOpen } from './branches';
import { DocumentView } from './DocumentView';
import { FindBar } from './FindBar';
import { LocalGraph, WholeGraph } from './GraphView';
import { HierarchyView } from './HierarchyView';
import { arrivalOf, goBack, goForward, startHistory, visit, type History } from './history';
import type { Host } from './host';
import { QuickOpen } from './QuickOpen';
import { ReaderContext } from './ReaderContext';
import { ReadingMenu } from './ReadingMenu';
import { resized } from './readingSettings';
import { reveal, visibleDestination } from './reveal';
import { shortcutOf, type KeyEnvironment, type Shortcut } from './shortcuts';
import { Sidebar } from './Sidebar';
import { toggled } from './toggled';
import { TopBar } from './TopBar';
import { destinationInBrowser, useBrowserHistory } from './useBrowserHistory';
import { UseCasePage } from './UseCasePage';
import type { DocumentPane, PaneChoice } from './ViewSwitch';
import { useFindInPage } from './useFindInPage';
import { useReadingSettings } from './useReadingSettings';

const RESIZES = { largerText: 'larger', smallerText: 'smaller', defaultText: 'reset' } as const;

type GraphKind = 'whole' | Exclude<DocumentPane, 'text'>;

/** children は、本文の上に出す知らせ。 */
type ReaderProps = { workspace: Workspace; entryPath: string; host: Host; onExport: (() => void) | null; children: ReactNode };

export function Reader({ workspace, entryPath, host, onExport, children }: ReaderProps) {
  const usesBrowserHistory = host === 'exportedHtml';
  const [history, setHistory] = useState(() => startHistory((usesBrowserHistory ? destinationInBrowser() : null) ?? topOf(entryPath)));
  const [view, setView] = useState<ScenarioView>('flow');
  const [openBranches, setOpenBranches] = useState<ReadonlySet<string>>(() => new Set(branchesToOpen(history.current.destination)));
  const [openDiagrams, setOpenDiagrams] = useState<ReadonlySet<string>>(new Set());
  const [filter, setFilter] = useState(NO_FILTER);
  const [openPanel, setOpenPanel] = useState<'quickOpen' | 'readingMenu' | null>(null);
  const [openedGraph, setOpenedGraph] = useState<{ kind: GraphKind; openedAt: History } | null>(null);
  const [readingSettings, setReadingSettings] = useReadingSettings();
  const main = useRef<HTMLElement>(null);
  const keyEnvironment = { host, isMac: navigator.userAgent.includes('Mac') };

  const { path } = history.current.destination;
  const document = findDocument(workspace, path);
  // 文書を移ると履歴が変わるので、どの移り方でもグラフは閉じる
  const chosenGraph = openedGraph?.openedAt === history ? openedGraph.kind : null;
  const isWholeGraphOpen = chosenGraph === 'whole';
  const isInHierarchy = hasHierarchy(workspace.relations, path);
  const shownPane = paneOf(document ? chosenGraph : null, isInHierarchy);
  const openBranch = useCallback((key: string) => setOpenBranches((current) => new Set(current).add(key)), []);
  const find = useFindInPage(main, (id) => openBranch(branchKey(path, id)));

  // 開いた枝と図の分だけ高さが変わるので、開いた状態が DOM に反映されてから、画面に出る前に位置を合わせる
  useLayoutEffect(() => {
    if (!main.current) return;
    const arrival = arrivalOf(history);
    if (arrival.kind === 'restore') main.current.scrollTop = arrival.scrollTop;
    else if (!reveal(main.current, arrival.destination) && arrival.whenNotFound === 'top') main.current.scrollTop = 0;
    // 検索の欄を使いながら移ったときは、続けて次の一致へ移れるように、欄にフォーカスを残す
    if (!(main.current.ownerDocument.activeElement instanceof HTMLInputElement)) main.current.focus({ preventScroll: true });
  }, [history]);

  const closeGraph = useCallback(() => {
    // 本文の inert が外れてからでないと、フォーカスを移せない
    flushSync(() => setOpenedGraph(null));
    main.current?.focus({ preventScroll: true });
  }, []);

  const context = useMemo(() => {
    const navigate = (destination: Destination) => {
      branchesToOpen(destination).forEach(openBranch);
      const leavingScrollTop = main.current?.scrollTop ?? 0;
      const visible = visibleDestination(destination, findDocument(workspace, destination.path), view);
      setHistory((current) => visit(current, visible, leavingScrollTop));
    };
    const openDocument = (selected: string) => {
      if (selected !== path) navigate(topOf(selected));
      else closeGraph();
    };
    return { workspace, navigate, openDocument, filter, setFilter };
  }, [workspace, view, openBranch, filter, path, closeGraph]);

  const closePanel = useCallback(() => {
    setOpenPanel(null);
    main.current?.focus({ preventScroll: true });
  }, []);

  useBrowserHistory(usesBrowserHistory, history, topOf(entryPath), main, (arrived: History) => {
    branchesToOpen(arrived.current.destination).forEach(openBranch);
    setHistory(arrived);
  });

  const travel = (step: -1 | 1) => {
    // ブラウザの履歴を動かすと、その知らせを受けて、こちらの履歴も同じ位置へ移る
    if (usesBrowserHistory) return window.history.go(step);
    const leavingScrollTop = main.current?.scrollTop ?? 0;
    setHistory((current) => (step < 0 ? goBack : goForward)(current, leavingScrollTop));
  };
  const openFind = () => {
    setOpenPanel(null);
    setOpenedGraph(null);
    find.open();
  };
  const openGraph = (kind: GraphKind) => {
    find.close();
    setOpenedGraph({ kind, openedAt: history });
  };
  useShortcuts(keyEnvironment, (shortcut) => {
    // 欄を開いたまま移ると、本文へフォーカスが移り、欄に文字を打てなくなる
    if (openPanel === 'quickOpen' && shortcut !== 'find') return;
    if (shortcut === 'back') travel(-1);
    else if (shortcut === 'forward') travel(1);
    else if (shortcut === 'quickOpen') setOpenPanel('quickOpen');
    else if (shortcut === 'find') openFind();
    else setReadingSettings(resized(readingSettings, RESIZES[shortcut]));
  });

  const branchDisclosure = {
    isOpen: (id: string) => openBranches.has(branchKey(path, id)),
    toggle: (id: string) => setOpenBranches((current) => toggled(current, branchKey(path, id))),
  };

  const diagramDisclosure = {
    isOpen: openDiagrams.has(path),
    toggle: () => setOpenDiagrams((current) => toggled(current, path)),
  };

  const pane: PaneChoice = {
    shown: shownPane,
    show: (selected) => (selected === 'text' ? closeGraph() : openGraph(selected)),
    hasHierarchy: isInHierarchy,
  };

  return (
    <ReaderContext value={context}>
      <div className="flex h-full print:block">
        <Sidebar currentPath={path} host={host} isWholeGraphOpen={isWholeGraphOpen} onOpenWholeGraph={() => openGraph('whole')} onCloseWholeGraph={closeGraph} />
        <div className="flex min-w-0 flex-1 flex-col">
          <TopBar
            document={document}
            keyEnvironment={keyEnvironment}
            onBack={history.back.length > 0 ? () => travel(-1) : null}
            onForward={history.forward.length > 0 ? () => travel(1) : null}
            onFind={openFind}
            onExport={onExport}
            onQuickOpen={() => setOpenPanel('quickOpen')}
            readingMenu={
              <ReadingMenu
                keyEnvironment={keyEnvironment}
                settings={readingSettings}
                onChange={setReadingSettings}
                isOpen={openPanel === 'readingMenu'}
                onOpen={() => setOpenPanel('readingMenu')}
                onClose={closePanel}
              />
            }
          />
          {children}
          <div className="relative min-h-0 flex-1">
            <main
              ref={main}
              tabIndex={-1}
              inert={isWholeGraphOpen}
              // スクロールバーの分をいつも空けないと、本文とグラフを切り替えたときに、題名が横へ動く
              className={`h-full overflow-auto px-7 pt-6 [scrollbar-gutter:stable] outline-none print:block print:overflow-visible print:p-0 ${shownPane === 'text' ? 'pb-24' : 'flex flex-col'}`}
            >
              {document?.kind === 'useCase' && (
                <UseCasePage
                  key={path}
                  useCase={document}
                  view={view}
                  onViewChange={setView}
                  disclosure={branchDisclosure}
                  diagramDisclosure={diagramDisclosure}
                  pane={pane}
                />
              )}
              {document?.kind === 'document' && <DocumentView key={path} document={document} pane={pane} />}
              {!document && (
                <p className="pt-10 text-center text-muted">
                  このファイルは、移動されたか削除されました（{path}）。左の一覧から、ほかの文書を選んでください。
                </p>
              )}
              {shownPane !== 'text' && (
                <div className="relative -mx-7 min-h-80 flex-1 print:hidden">
                  {shownPane === 'graph' ? (
                    <LocalGraph currentPath={path} isBehindPanel={openPanel !== null} onClose={closeGraph} />
                  ) : (
                    <HierarchyView currentPath={path} isBehindPanel={openPanel !== null} onClose={closeGraph} />
                  )}
                </div>
              )}
            </main>
            {isWholeGraphOpen && <WholeGraph currentPath={path} isBehindPanel={openPanel !== null} onClose={closeGraph} />}
            {find.isOpen && <FindBar find={find} isBehindPanel={openPanel !== null} />}
          </div>
        </div>
      </div>
      {openPanel === 'quickOpen' && <QuickOpen onClose={closePanel} />}
    </ReaderContext>
  );
}

/** 開いている間に上位・下位の関係が無くなると、見せる階層も無くなる。 */
function paneOf(chosenGraph: GraphKind | null, isInHierarchy: boolean): DocumentPane {
  if (chosenGraph === 'graph') return 'graph';
  return chosenGraph === 'hierarchy' && isInHierarchy ? 'hierarchy' : 'text';
}

function useShortcuts(environment: KeyEnvironment, run: (shortcut: Shortcut) => void) {
  useEffect(() => {
    const handle = (event: KeyboardEvent) => {
      const shortcut = shortcutOf(event, environment);
      if (!shortcut) return;
      event.preventDefault();
      run(shortcut);
    };
    window.addEventListener('keydown', handle);
    return () => window.removeEventListener('keydown', handle);
  });
}
