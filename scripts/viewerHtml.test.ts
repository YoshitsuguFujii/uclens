// @vitest-environment jsdom
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { stubMissingInJsdom } from '../src/app/testing.ts';
import type { WorkspaceSnapshot } from '../src/core/snapshot';
import { NOTICE_SEPARATOR } from './licenseNotices.ts';

const REPOSITORY = join(import.meta.dirname, '..');

describe('書き出す HTML の土台', () => {
  let output: string;
  let html: string;
  let notices: string[];

  beforeAll(() => {
    output = mkdtempSync(join(tmpdir(), 'uclens-viewer-'));
    execFileSync('npm', ['run', 'build:viewer', '--', '--outDir', output, '--emptyOutDir'], {
      cwd: REPOSITORY,
      env: { ...process.env, NODE_ENV: 'production' },
      stdio: 'pipe',
    });
    html = readFileSync(join(output, 'viewer.html'), 'utf8');
    const comment = html.slice(html.lastIndexOf('<!--'), html.lastIndexOf('-->'));
    notices = comment.split(NOTICE_SEPARATOR);
  }, 60_000);

  afterAll(() => rmSync(output, { recursive: true }));

  function openHtml(snapshot: WorkspaceSnapshot, preferredLanguages: string[]) {
    stubMissingInJsdom();
    vi.spyOn(navigator, 'languages', 'get').mockReturnValue(preferredLanguages);
    // 前に開いた HTML で読んでいた文書が、URL に残っている
    window.history.replaceState(null, '', '/');
    document.open();
    document.write(html.replace('__UCLENS_SNAPSHOT__', () => JSON.stringify(snapshot)));
    document.close();

    // jsdom は、type="module" のスクリプトを実行しない
    new Function(document.querySelector('script[type="module"]')?.textContent ?? '')();
  }

  it('文書を埋め込んで開くと、タブと画面に題名を出し、本文を表示し、カテゴリ別の一覧をタグで絞り込める', async () => {
    const snapshot: WorkspaceSnapshot = {
      rootPath: null,
      coverage: 'directory',
      files: [
        { path: 'hut/UC-010.md', text: '# UC-010: 荷上げを頼む\n\n## 主成功シナリオ\n\n1. 小屋番が日程を示す。' },
        { path: 'hut/予約/UC-011.md', text: '---\ntags: [窓口/電話]\n---\n# UC-011: 宿泊を予約する\n\n- レベル: 要約' },
      ],
      unloaded: [],
    };
    const labelsOf = (selector: string) => [...document.querySelectorAll(selector)].map(({ textContent }) => textContent);
    openHtml(snapshot, ['ja-JP', 'en-US']);

    await vi.waitFor(() => expect(document.querySelector('main h1')?.textContent).toBe('荷上げを頼む'));
    expect(document.querySelector('main [data-step="1"]')?.textContent).toBe('1小屋番が日程を示す。');
    expect(document.title).toBe('ユースケース - UC Lens');

    expect(labelsOf('aside nav button[title]')).toEqual(['hut', 'UC-010荷上げを頼む', '予約', 'UC-011宿泊を予約する']);
    document.querySelector<HTMLElement>('aside [title="「窓口」で一覧を絞り込む"]')?.click();
    await vi.waitFor(() => expect(labelsOf('aside nav button[title]')).toEqual(['hut', '予約', 'UC-011宿泊を予約する']));
  });

  it.each([
    ['日本語', ['ja-JP', 'en-US'], 'ja', 'ユースケース - UC Lens', 'スコープ: ユースケース'],
    ['英語', ['en-US', 'ja-JP'], 'en', 'Use cases - UC Lens', 'Scope: Use cases'],
    ['繁体字の中国語', ['zh-TW', 'en-US'], 'zh-Hant', '使用案例 - UC Lens', '範圍：使用案例'],
    ['対応していない言語だけなら、英語', ['it-IT'], 'en', 'Use cases - UC Lens', 'Scope: Use cases'],
  ])('ブラウザの言語に合わせて表示する: %s', async (_, languages, lang, title, scope) => {
    openHtml({ rootPath: null, coverage: 'directory', files: [{ path: 'UC-010.md', text: '# UC-010: 荷上げを頼む\n\n- レベル: 要約' }], unloaded: [] }, languages);

    await vi.waitFor(() => expect(document.querySelector('main header')?.textContent).toContain(scope));
    expect(document.title).toBe(title);
    expect(document.documentElement.lang).toBe(lang);
  });

  it('CSP で、通信と、埋め込んだスクリプトのほかの実行を止める', () => {
    const policy = html.match(/<meta http-equiv="Content-Security-Policy" content="([^"]*)" \/>/)?.[1]?.split('; ');
    const scriptHashes = [...html.matchAll(/<script type="module">([\s\S]*?)<\/script>/g)].map(([, code = '']) => createHash('sha256').update(code).digest('base64'));

    expect(scriptHashes).toHaveLength(1);
    expect(policy).toEqual([
      "default-src 'none'",
      `script-src 'sha256-${scriptHashes[0]}'`,
      "style-src 'unsafe-inline'",
      "base-uri 'none'",
      "form-action 'none'",
    ]);
  });

  it.each([
    ['UC Lens', 'uclens', 'Copyright (c) 2026 Yoshitsugu Fujii'],
    ['画面が直接使う', 'react', 'Copyright (c) Meta Platforms, Inc. and affiliates.'],
    ['ほかのパッケージを通して入る', 'scheduler', 'Copyright (c) Meta Platforms, Inc. and affiliates.'],
    ['名前にスコープが付く', '@ungap/structured-clone', 'Copyright (c) 2021, Andrea Giammarchi, @WebReflection'],
    ['CSS だけが入る', 'tailwindcss', 'Copyright (c) Tailwind Labs, Inc.'],
    ['補助のコードが入るバンドラーの', 'rolldown', 'Copyright (c) 2024-present VoidZero Inc. & Contributors'],
  ])('%sパッケージ（%s）の著作権表示と条文が入る', (_, name, copyright) => {
    const notice = notices.find((text) => new RegExp(`^${name} \\d`, 'm').test(text));

    expect(notice).toContain(copyright);
    expect(notice).toMatch(/Permission (is hereby granted|to use, copy, modify)/);
  });

  it('使っていない Tauri と、ビルドだけに使う Vite・TypeScript の表示は入らない', () => {
    expect(notices.filter((text) => /^(@tauri-apps\/|vite |typescript )/m.test(text))).toEqual([]);
  });

  it('ビルドした PC の絶対パスが入らない', () => {
    for (const path of [REPOSITORY, homedir()]) expect(html).not.toContain(path);
  });
});
