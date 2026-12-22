import type { WorkspaceSnapshot } from '../src/core/snapshot';

const texts = import.meta.glob<string>('./**/*.md', { query: '?raw', import: 'default', eager: true });

export const fixtureSnapshot: WorkspaceSnapshot = {
  rootPath: '/demo/docs/use-cases',
  coverage: 'directory',
  files: Object.entries(texts).map(([path, text]) => ({ path: path.replace(/^\.\//, ''), text })),
  unloaded: [],
};
