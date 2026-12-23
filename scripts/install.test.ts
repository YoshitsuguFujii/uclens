import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, readlinkSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const INSTALL = join(import.meta.dirname, 'install.sh');
const ZIP = 'uclens-macos-arm64.zip';

let work: string;
let home: string;
let script: string;

beforeEach(() => {
  work = realpathSync(mkdtempSync(join(tmpdir(), 'uclens-install-')));
  home = join(work, 'home');
  script = INSTALL;
  mkdirSync(home);
  executable(join(work, 'bin/sysctl'), 'echo "$FAKE_ARM64"');
  executable(join(work, 'bin/codesign'), 'exit 0');
  // curl -fsSL -o <保存先> <URL> の URL の末尾を、配布物のディレクトリから渡す
  executable(join(work, 'bin/curl'), 'echo "$4" >>"$HOME/urls"; cp "$RELEASE_DIR/${4##*/}" "$3"');
  publish('1.0.0');
});

afterEach(() => rmSync(work, { recursive: true }));

function executable(path: string, body: string) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `#!/bin/bash\n${body}\n`);
  chmodSync(path, 0o755);
}

function publish(version: string) {
  const app = join(work, 'package/UC Lens.app');
  executable(join(app, 'Contents/Resources/uclens'), `# com.yoshitsugufujii.uclens\necho ${version}`);
  const dist = join(work, 'dist');
  mkdirSync(dist, { recursive: true });
  rmSync(join(dist, ZIP), { force: true });
  execFileSync('ditto', ['-c', '-k', '--keepParent', app, join(dist, ZIP)]);
  writeFileSync(join(dist, `${ZIP}.sha256`), `${createHash('sha256').update(readFileSync(join(dist, ZIP))).digest('hex')}  ${ZIP}\n`);
}

function install({ args = [] as string[], isAppleSilicon = true } = {}) {
  const { status, stdout, stderr } = spawnSync('/bin/bash', [script, ...args], {
    env: { HOME: home, PATH: `${work}/bin:/usr/bin:/bin:/usr/sbin:/sbin`, FAKE_ARM64: isAppleSilicon ? '1' : '', RELEASE_DIR: join(work, 'dist') },
    encoding: 'utf8',
  });
  return { status, output: stdout + stderr };
}

const command = () => join(home, '.local/bin/uclens');
const installedVersion = () => execFileSync(command(), { encoding: 'utf8' }).trim();

describe.runIf(process.platform === 'darwin')('install.sh', () => {
  it('アプリをホームの Applications に入れ、uclens コマンドをアプリの中のコマンドにつなぐ', () => {
    const { status, output } = install();

    expect(status, output).toBe(0);
    expect(installedVersion()).toBe('1.0.0');
    expect(readlinkSync(command())).toBe(join(home, 'Applications/UC Lens.app/Contents/Resources/uclens'));
  });

  it('もう一度実行すると、新しい版だけが残る', () => {
    install();
    publish('2.0.0');

    expect(install().status).toBe(0);
    expect(installedVersion()).toBe('2.0.0');
    expect(readdirSync(join(home, 'Applications'))).toEqual(['UC Lens.app']);
  });

  it('ダウンロードした中身が照合と合わなければ、前の版を残して止まる', () => {
    install();
    publish('2.0.0');
    writeFileSync(join(work, 'dist', `${ZIP}.sha256`), `${'0'.repeat(64)}  ${ZIP}\n`);

    expect(install().status).not.toBe(0);
    expect(installedVersion()).toBe('1.0.0');
  });

  it.each([
    ['失敗したら', 'exit 1'],
    ['強制終了されたら、次に実行したときに', 'kill -9 $PPID; exit 1'],
  ])('新しい版を置く直前に%s、前の版に戻す', (_, interruption) => {
    install();
    publish('2.0.0');
    executable(join(work, 'bin/mv'), `case "$1" in *.new) ${interruption} ;; esac\nexec /bin/mv "$@"`);
    expect(install().status).not.toBe(0);
    writeFileSync(join(work, 'dist', `${ZIP}.sha256`), `${'0'.repeat(64)}  ${ZIP}\n`);
    install();

    expect(installedVersion()).toBe('1.0.0');
    expect(readdirSync(join(home, 'Applications'))).toEqual(['UC Lens.app']);
  });

  it('uclens という名前の別のコマンドがあれば、上書きせずに止まる', () => {
    executable(command(), 'echo other');

    expect(install().status).not.toBe(0);
    expect(installedVersion()).toBe('other');
    expect(existsSync(join(home, 'Applications'))).toBe(false);
  });

  it('Apple シリコンでなければ取りに行かずに止まり、手元の zip を渡せば入れる', () => {
    const { status, output } = install({ isAppleSilicon: false });
    expect(status).not.toBe(0);
    expect(output).toContain('package-release.sh');
    expect(existsSync(join(home, 'urls'))).toBe(false);

    expect(install({ isAppleSilicon: false, args: [join(work, 'dist', ZIP)] }).status).toBe(0);
    expect(installedVersion()).toBe('1.0.0');
  });

  it('版を埋め込んだ写しは、zip も照合用のファイルもその版から取る', () => {
    script = join(work, 'install.sh');
    writeFileSync(script, readFileSync(INSTALL, 'utf8').replace(/^release=.*$/m, 'release=download/v1.0.0'));
    install();

    const base = 'https://github.com/YoshitsuguFujii/uclens/releases/download/v1.0.0';
    expect(readFileSync(join(home, 'urls'), 'utf8').trim().split('\n')).toEqual([`${base}/${ZIP}`, `${base}/${ZIP}.sha256`]);
  });
});
