import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { buildWorkspace } from '../core/workspace';
import type { Host } from './host';
import { Markdown } from './Markdown';
import { ReaderContext } from './ReaderContext';

function render(source: string, host: Host): string {
  const files = [{ path: 'README.md', text: source }, { path: 'hut/UC-001.md', text: '# UC-001: 小屋を開ける' }];
  const workspace = buildWorkspace({ rootPath: 'use-cases', coverage: 'directory', files, unloaded: [] });
  const [document] = workspace.plainDocuments;
  if (!document) throw new Error('文書として読めていない');
  return renderToStaticMarkup(createElement(ReaderContext, { value: { workspace, host, navigate: () => {} } }, createElement(Markdown, { source, document })));
}

const markOf = (html: string) => ({
  title: html.match(/title="([^"]*)"/)?.[1],
  label: html.match(/<small[^>]*>([^<]*)/)?.[1],
  isShownAsBad: html.includes('text-bad'),
});

describe('開けないリンクの印と説明', () => {
  it('アプリでは、リンク先のファイルが無いことを、リンク切れとして目立たせる', () => {
    expect(markOf(render('[見積](images/a.png)', 'app'))).toEqual({
      title: 'リンク先のファイルがありません: images/a.png',
      label: 'リンク切れ',
      isShownAsBad: true,
    });
  });

  it('書き出した HTML では、ファイルが無いとは言わず、HTML に入っていないことだけを示す', () => {
    expect(markOf(render('[見積](images/a.png)', 'exportedHtml'))).toEqual({
      title: 'リンク先は、この HTML に入っていません: images/a.png',
      label: '未収録',
      isShownAsBad: false,
    });
  });

  it.each([
    ['読み込んだ場所の外へのリンク', '../外.md', '範囲外', '読み込んだ場所の外にあるため、開けません'],
    ['外部のページへのリンク', 'https://example.com/', '外部', '外部のページは開きません'],
    ['文書のあるディレクトリへのリンク', './hut/', '対象外', 'ディレクトリのため、開けません'],
  ])('%sは、アプリでも書き出した HTML でも同じに示す', (_, href, label, explanation) => {
    for (const host of ['app', 'exportedHtml'] as const) {
      expect(markOf(render(`[a](${href})`, host))).toEqual({ title: `${explanation}: ${href}`, label, isShownAsBad: false });
    }
  });
});
