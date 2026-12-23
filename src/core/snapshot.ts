/** path はすべてルートからの相対パス（区切りは /）。 */
export type WorkspaceSnapshot = {
  rootPath: string;
  /** file は、ファイル 1 つだけを指定して開いた状態。同じディレクトリのほかのファイルも範囲外になる。 */
  coverage: 'directory' | 'file';
  files: MarkdownFile[];
  unloaded: UnloadedEntry[];
};

export type MarkdownFile = { path: string; text: string };

/** 範囲の中に在るが、文書として読み込んでいないもの。リンク切れと区別するために持つ。書き出した HTML では、名前が渡らないように空になる。 */
export type UnloadedEntry = { path: string; reason: UnloadedReason };

export type UnloadedReason = 'notMarkdown' | 'skippedDirectory' | 'outsideRoot' | 'unreadable';
