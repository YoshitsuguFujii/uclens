import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { bundledPackagePaths, htmlComment, licenseNotices, type Dependency } from './licenseNotices.ts';

describe('依存のライセンスの文章', () => {
  let work: string;
  beforeEach(() => {
    work = mkdtempSync(join(tmpdir(), 'uclens-licenses-'));
  });
  afterEach(() => rmSync(work, { recursive: true }));

  const dependency = (name: string, license: string, files: Record<string, string>): Dependency => {
    const directory = join(work, name);
    mkdirSync(directory);
    for (const [file, text] of Object.entries(files)) writeFileSync(join(directory, file), text);
    return { name, version: '1.0.0', license, repository: null, directory };
  };
  const withText = () => dependency('with-text', 'MIT', { LICENSE: 'Copyright (c) 小屋番' });
  const withoutText = () => dependency('without-text', 'MIT', { 'README.md': '説明' });

  it('どの依存も条文を同梱していれば、標準の条文を添えない', () => {
    const notices = licenseNotices([withText()]);

    expect(notices).toContain('Copyright (c) 小屋番');
    expect(notices).not.toContain('Standard license text: MIT');
  });

  it('条文を同梱していない依存が 1 つでもあれば、標準の条文を添える', () => {
    expect(licenseNotices([withText(), withoutText()])).toMatch(/Standard license text: MIT\n\nPermission is hereby granted/);
  });

  it('配布してよいと言い切れない依存があれば、その名前と理由を挙げて失敗する', () => {
    const copyleft = dependency('copyleft', 'GPL-3.0', { LICENSE: '条文' });

    expect(() => licenseNotices([withText(), copyleft])).toThrow(/copyleft \(GPL-3\.0\): ソースの公開などの条件がある$/);
  });
});

it.each(['a --> b', 'a --!> b', '> a', '-> a', 'a <!-'])('条文に「%s」があっても、HTML のコメントは条文の最後まで続く', (text) => {
  // HTML の仕様でコメントが閉じる綴りは、先頭の「>」「->」と、途中の「-->」「--!>」
  const afterComment = `${htmlComment(text)}<p>`.replace(/<!--(?:-?>|[\s\S]*?--!?>)/, '');

  expect(afterComment).toBe('<p>');
});

it('アプリの表示に入れるパッケージは、実行用の依存と、コードが配布物に入る開発用の依存だけにする', () => {
  const packages = { '': {}, 'node_modules/react': {}, 'node_modules/rolldown': { dev: true }, 'node_modules/vite': { dev: true } };

  expect(bundledPackagePaths(packages)).toEqual(['node_modules/react', 'node_modules/rolldown']);
});
