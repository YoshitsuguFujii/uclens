import { createElement } from 'react';
import { describe, expect, it } from 'vitest';
import type { WorkspaceSnapshot } from '../core/snapshot';
import { buildWorkspace } from '../core/workspace';
import type { Language } from '../messages/messages';
import { Markdown } from './Markdown';
import { renderInReader } from './testing';

type Place = Pick<WorkspaceSnapshot, 'rootPath' | 'unloaded'>;

const IN_APP: Place = { rootPath: '/work/use-cases', unloaded: [] };
const IN_EXPORTED_HTML: Place = { rootPath: null, unloaded: [] };

function markOf(href: string, place: Place, language?: Language) {
  const source = `[a](${href})`;
  const files = [{ path: 'README.md', text: source }, { path: 'hut/UC-001.md', text: '# UC-001: 小屋を開ける' }];
  const workspace = buildWorkspace({ coverage: 'directory', files, ...place });
  const [document] = workspace.plainDocuments;
  if (!document) throw new Error('文書として読めていない');
  const html = renderInReader(workspace, createElement(Markdown, { source, document }), language);
  return {
    title: html.match(/title="([^"]*)"/)?.[1],
    label: html.match(/<small[^>]*>([^<]*)/)?.[1],
    isShownAsBad: html.includes('text-bad'),
  };
}

describe('開けないリンクの印と説明', () => {
  it('アプリでは、リンク先のファイルが無いことを、リンク切れとして目立たせる', () => {
    expect(markOf('images/a.png', IN_APP)).toEqual({ title: 'リンク先のファイルがありません: images/a.png', label: 'リンク切れ', isShownAsBad: true });
  });

  it.each([
    ['HTML に入っていないファイルへの', 'images/a.png'],
    ['HTML に入っている文書を絶対パスで指す', '/work/use-cases/hut/UC-001.md'],
  ])('書き出した HTML では、%sリンクを、ファイルが無いとも範囲外とも言わずに示す', (_, href) => {
    expect(markOf(href, IN_EXPORTED_HTML)).toEqual({
      title: `リンク先は、この HTML に入っていないか、絶対パスで書かれているため、開けません: ${href}`,
      label: '未収録',
      isShownAsBad: false,
    });
  });

  it.each([
    ['読み込んだ場所の外を指す相対パスのリンク', '../外.md', '範囲外', '読み込んだ場所の外にあるため、開けません'],
    ['外部のページへのリンク', 'https://example.com/', '外部', '外部のページは開きません'],
    ['文書のあるディレクトリへのリンク', './hut/', '対象外', 'ディレクトリのため、開けません'],
  ])('%sは、アプリでも書き出した HTML でも同じに示す', (_, href, label, explanation) => {
    for (const place of [IN_APP, IN_EXPORTED_HTML]) {
      expect(markOf(href, place)).toEqual({ title: `${explanation}: ${href}`, label, isShownAsBad: false });
    }
  });

  it.each<[Language, string]>([
    ['fr', 'Le fichier lié n’existe pas\u00a0: images/a.png'],
    ['zh-Hans', '链接的文件不存在：images/a.png'],
    ['zh-Hant', '連結的檔案不存在：images/a.png'],
  ])('説明とリンク先を、画面の言語の句読点でつなぐ: %s', (language, title) => {
    expect(markOf('images/a.png', IN_APP, language).title).toBe(title);
  });
});
