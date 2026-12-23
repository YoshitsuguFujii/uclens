/** path はすべてルートからの相対パス（区切りは /）。 */
export type WorkspaceSnapshot = {
  /** null は、書き出した HTML の中にいること。元の場所も、unloaded も渡されていない。 */
  rootPath: string | null;
  /** file は、ファイル 1 つだけを指定して開いた状態。同じディレクトリのほかのファイルも範囲外になる。 */
  coverage: 'directory' | 'file';
  files: MarkdownFile[];
  unloaded: UnloadedEntry[];
};

export type MarkdownFile = { path: string; text: string };

/** 範囲の中に在るが、文書として読み込んでいないもの。リンク切れと区別するために持つ。 */
export type UnloadedEntry = { path: string; reason: UnloadedReason };

export type UnloadedReason = 'notMarkdown' | 'skippedDirectory' | 'outsideRoot' | 'unreadable';
