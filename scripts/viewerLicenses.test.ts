import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { htmlComment } from './licenseNotices.ts';

const REPOSITORY = join(import.meta.dirname, '..');

describe('書き出す HTML の土台のライセンス表示', () => {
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
    notices = comment.split(`\n\n${'-'.repeat(80)}\n\n`);
  }, 60_000);

  afterAll(() => rmSync(output, { recursive: true }));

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

  it('入っていないパッケージの表示は入らない', () => {
    expect(notices.filter((text) => /^(@tauri-apps\/|vite |typescript )/m.test(text))).toEqual([]);
  });

  it('ビルドした PC の絶対パスが入らない', () => {
    for (const path of [REPOSITORY, homedir()]) expect(html).not.toContain(path);
  });
});

it.each(['a --> b', 'a --!> b', '> a', '-> a', 'a <!-'])('条文に「%s」があっても、HTML のコメントは条文の最後まで続く', (text) => {
  // HTML の仕様でコメントが閉じる綴りは、先頭の「>」「->」と、途中の「-->」「--!>」
  const afterComment = `${htmlComment(text)}<p>`.replace(/<!--(?:-?>|[\s\S]*?--!?>)/, '');

  expect(afterComment).toBe('<p>');
});
