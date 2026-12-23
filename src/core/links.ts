import type { BlockedLink, LinkTarget, ParsedDocument, ParsedUseCase } from './model';
import type { WorkspaceSnapshot } from './snapshot';

export type DocumentIndex = {
  rootPath: WorkspaceSnapshot['rootPath'];
  coverage: WorkspaceSnapshot['coverage'];
  unloaded: WorkspaceSnapshot['unloaded'];
  byPath: ReadonlyMap<string, ParsedDocument>;
  /** 同じ番号の UC が複数あるときは、どれを指すか決められないので入れない。 */
  useCaseById: ReadonlyMap<string, ParsedUseCase>;
  /** 読み込んでいない UC の番号を、規格や用紙の番号（UTF-8・A4）と見分けるのに使う。 */
  useCasePrefixes: ReadonlySet<string>;
};

export function resolveHref(href: string, from: string, index: DocumentIndex): LinkTarget {
  if (/^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(href)) return { kind: 'external', href };

  const [location = '', encodedFragment] = href.split('#', 2);
  const fragment = encodedFragment ? decode(encodedFragment) : null;
  const target = normalizePath(decode(location.replace(/\?.*$/, '')));
  if (target === '') return { kind: 'document', path: from, fragment };

  const isAbsolute = target.startsWith('/');
  if (isAbsolute && index.rootPath === null) return { kind: 'unverifiable', href };
  const rootPath = index.rootPath ?? '';
  const joined = isAbsolute ? target : `${rootPath}/${directoryOf(from)}/${target}`;
  const path = relativeToRoot(joined, rootPath);
  if (path === null) return { kind: 'outside', href };
  if (index.byPath.has(path)) return { kind: 'document', path, fragment };
  if (index.coverage === 'file') return { kind: 'outside', href };

  const unloaded = index.unloaded.find((entry) => path === entry.path || path.startsWith(`${entry.path}/`));
  if (unloaded?.reason === 'outsideRoot') return { kind: 'outside', href };
  if (unloaded) return { kind: 'unavailable', href, reason: unloaded.reason };
  if (isDirectory(path, index)) return { kind: 'unavailable', href, reason: 'directory' };
  return { kind: index.rootPath === null ? 'unverifiable' : 'missing', href };
}

/** 濁点を分けて表すファイル名（NFD）と、合成した文字で書かれたリンクを、同じパスにする。 */
export function normalizePath(path: string): string {
  return path.normalize('NFC');
}

/** 開けない行き先が、読み込んでいない UC の文書でありうるか。 */
export function mayBeUseCase(link: BlockedLink): boolean {
  if (link.kind === 'external' || (link.kind === 'unavailable' && link.reason === 'directory')) return false;
  const extension = /\.([a-z\d]+)(?:[?#].*)?$/i.exec(link.href)?.[1];
  return extension === undefined || /^(?:md|markdown)$/i.test(extension);
}

export function directoryOf(path: string): string {
  return path.split('/').slice(0, -1).join('/');
}

/** ルートの絶対パスが分からないときは、rootPath に空文字を渡す。上の階層の名前も分からないので、上へ出たら範囲外とする。 */
function relativeToRoot(joined: string, rootPath: string): string | null {
  const parts: string[] = [];
  for (const part of joined.split('/')) {
    if (part === '..' && parts.length === 0) return null;
    if (part === '..') parts.pop();
    else if (part !== '' && part !== '.') parts.push(part);
  }
  const root = rootPath.split('/').filter((part) => part !== '');
  return root.every((part, index) => parts[index] === part) ? parts.slice(root.length).join('/') : null;
}

function isDirectory(path: string, { byPath, unloaded }: DocumentIndex): boolean {
  const isAncestorOf = (child: string) => path === '' || child.startsWith(`${path}/`);
  return [...byPath.keys()].some(isAncestorOf) || unloaded.some((entry) => isAncestorOf(entry.path));
}

function decode(text: string): string {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
}
