/** path はすべてルートからの相対パス（区切りは /）。 */
export type WorkspaceSnapshot = {
  rootPath: string;
  /** file は、ファイル 1 つだけを指定して開いた状態。同じディレクトリのほかのファイルも範囲外になる。 */
  coverage: 'directory' | 'file';
  files: MarkdownFile[];
  /** null は、一覧が渡されていないこと。範囲の中に在るファイルを指すリンクかどうかを、決められない。 */
  unloaded: UnloadedEntry[] | null;
};

export type MarkdownFile = { path: string; text: string };

/** 範囲の中に在るが、文書として読み込んでいないもの。リンク切れと区別するために持つ。 */
export type UnloadedEntry = { path: string; reason: UnloadedReason };

export type UnloadedReason = 'notMarkdown' | 'skippedDirectory' | 'outsideRoot' | 'unreadable';
