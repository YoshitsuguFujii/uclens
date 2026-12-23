import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, readlinkSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const INSTALL = join(import.meta.dirname, 'install.sh');
const REPOSITORY_COMMAND = join(import.meta.dirname, '../cli/uclens');
const ZIP = 'uclens-macos-arm64.zip';

let work: string;
let home: string;
let script: string;

beforeEach(() => {
  work = realpathSync(mkdtempSync(join(tmpdir(), 'uclens-install-')));
  home = join(work, 'home');
  script = INSTALL;
  mkdirSync(home);
  writeExecutable(join(work, 'bin/sysctl'), 'echo "$FAKE_ARM64"');
  writeExecutable(join(work, 'bin/codesign'), 'exit 0');
  writeExecutable(join(work, 'bin/open'), 'printf "%s\\n" "$@"');
  // curl -fsSL -o <保存先> <URL> の URL の末尾を、配布物のディレクトリから渡す
  writeExecutable(join(work, 'bin/curl'), 'echo "$4" >>"$HOME/urls"; cp "$RELEASE_DIR/${4##*/}" "$3"');
  publish('1.0.0');
});

afterEach(() => rmSync(work, { recursive: true }));

function writeExecutable(path: string, body: string) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `#!/bin/bash\n${body}\n`);
  chmodSync(path, 0o755);
}

function publish(version: string) {
  const app = join(work, 'package/UC Lens.app');
  mkdirSync(join(app, 'Contents/Resources/cli'), { recursive: true });
  cpSync(REPOSITORY_COMMAND, join(app, 'Contents/Resources/cli/uclens'));
  writeFileSync(join(app, 'version'), version);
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
const installedApp = () => join(home, 'Applications/UC Lens.app');
const commandEnvironment = (variables: Record<string, string>) => ({ PATH: `${work}/bin:/usr/bin:/bin`, ...variables });
const installedVersion = () => readFileSync(join(installedApp(), 'version'), 'utf8');

describe.runIf(process.platform === 'darwin')('install.sh', () => {
  it('アプリをホームの Applications に入れ、uclens コマンドをアプリの中のコマンドにつなぐ', () => {
    const { status, output } = install();

    expect(status, output).toBe(0);
    expect(installedVersion()).toBe('1.0.0');
    expect(readlinkSync(command())).toBe(join(installedApp(), 'Contents/Resources/cli/uclens'));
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

  it('アプリの署名が壊れていれば、前の版を残して止まる', () => {
    install();
    publish('2.0.0');
    writeExecutable(join(work, 'bin/codesign'), 'exit 1');

    expect(install().status).not.toBe(0);
    expect(installedVersion()).toBe('1.0.0');
  });

  it('新しい版を置くのに失敗したら、前の版に戻す', () => {
    install();
    publish('2.0.0');
    writeExecutable(join(work, 'bin/mv'), 'case "$1" in *.new) exit 1 ;; esac\nexec /bin/mv "$@"');

    expect(install().status).not.toBe(0);
    expect(installedVersion()).toBe('1.0.0');
    expect(readdirSync(join(home, 'Applications'))).toEqual(['UC Lens.app']);
  });

  it('新しい版を置く直前に強制終了され、次の実行も新しい版の複製で失敗したら、前の版に戻っている', () => {
    install();
    publish('2.0.0');
    writeExecutable(join(work, 'bin/mv'), 'case "$1" in *.new) kill -9 $PPID; exit 1 ;; esac\nexec /bin/mv "$@"');
    install();
    expect(existsSync(installedApp())).toBe(false);
    writeExecutable(join(work, 'bin/ditto'), 'case "$2" in *.app.new) exit 1 ;; esac\nexec /usr/bin/ditto "$@"');

    expect(install().status).not.toBe(0);
    expect(installedVersion()).toBe('1.0.0');
    expect(readdirSync(join(home, 'Applications'))).toEqual(['UC Lens.app']);
  });

  it('uclens という名前の別のコマンドがあれば、上書きせずに止まる', () => {
    writeExecutable(command(), 'echo other');

    expect(install().status).not.toBe(0);
    expect(execFileSync(command(), { encoding: 'utf8' })).toBe('other\n');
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

describe.runIf(process.platform === 'darwin')('uclens コマンドが開くアプリ', () => {
  const openArguments = (path: string, variables: Record<string, string> = {}) =>
    execFileSync(path, [work], { env: commandEnvironment(variables), encoding: 'utf8' }).trim().split('\n');

  it('UCLENS_APP が無ければ、入れたコマンドは一緒に入れたアプリで開く', () => {
    install();

    expect(openArguments(command())).toEqual(['-a', installedApp(), work]);
  });

  it('UCLENS_APP があれば、入れたコマンドでもそのアプリで開く', () => {
    install();

    expect(openArguments(command(), { UCLENS_APP: '/other/UC Lens.app' })).toEqual(['-a', '/other/UC Lens.app', work]);
  });

  it('UCLENS_APP が無ければ、アプリに同梱していないコマンドは Bundle ID で開く', () => {
    expect(openArguments(REPOSITORY_COMMAND)).toEqual(['-b', 'com.yoshitsugufujii.uclens', work]);
  });

  describe('シンボリックリンクの先の文書を開くとき', () => {
    beforeEach(() => {
      mkdirSync(join(work, '実体'));
      writeFileSync(join(work, '実体/UC-001.md'), '');
      symlinkSync(join(work, '実体'), join(work, 'shared'));
      symlinkSync(join(work, '実体/UC-001.md'), join(work, '予約.md'));
    });
    const openedPath = (given: string, cwd = work) =>
      execFileSync(REPOSITORY_COMMAND, [given], { cwd, env: commandEnvironment({ PWD: cwd }), encoding: 'utf8' }).trim().split('\n').at(-1);

    it.each(['shared', 'shared/UC-001.md', '予約.md'])('%s を渡すと、リンクを解かずに、アプリに絶対パスを渡す', (given) => {
      expect(openedPath(given)).toBe(join(work, given));
    });

    it('リンクから入った場所で「.」を渡すと、実体の絶対パスを渡す', () => {
      expect(openedPath('.', join(work, 'shared'))).toBe(join(work, '実体'));
    });
  });
});

describe.runIf(process.platform === 'darwin')('uclens export', () => {
  const runUclens = (args: string[], { path = command(), variables = {} as Record<string, string> } = {}) => {
    const { status, stdout, stderr } = spawnSync(path, args, { cwd: work, env: commandEnvironment(variables), encoding: 'utf8' });
    return { status, stdout, stderr };
  };
  const writeApp = (app: string, body: string) => writeExecutable(join(app, 'Contents/MacOS/uclens'), body);

  beforeEach(() => {
    install();
    writeApp(installedApp(), 'printf "%s\\n" "$@"');
  });

  it.each([
    ['後ろ', ['export', '-下書き/use cases', '-o', 'out put.html']],
    ['前', ['export', '-o', 'out put.html', '-下書き/use cases']],
  ])('-o を場所の%sに書いても、場所と出力をそのままアプリに渡す', (_, args) => {
    expect(runUclens(args)).toEqual({ status: 0, stdout: '--export\n-下書き/use cases\nout put.html\n', stderr: '' });
  });

  it('export という名前のディレクトリがある場所でも、場所と出力を渡せば書き出す', () => {
    mkdirSync(join(work, 'export'));

    expect(runUclens(['export', 'docs', '-o', 'out.html']).stdout).toBe('--export\ndocs\nout.html\n');
  });

  it('アプリが書き出しに失敗したら、アプリの終了コードと理由を返す', () => {
    writeApp(installedApp(), 'echo "uclens: 見つかりません: docs" >&2; exit 1');

    expect(runUclens(['export', 'docs', '-o', 'out.html'])).toEqual({ status: 1, stdout: '', stderr: 'uclens: 見つかりません: docs\n' });
  });

  it('UCLENS_APP があれば、入れたアプリの代わりに使う', () => {
    writeApp(join(work, 'other.app'), 'echo other');

    expect(runUclens(['export', 'docs', '-o', 'out.html'], { variables: { UCLENS_APP: join(work, 'other.app') } }).stdout).toBe('other\n');
  });

  it.each([
    ['UCLENS_APP の場所にアプリが無い', { UCLENS_APP: '/無い.app' }],
    ['アプリに同梱していないコマンドで、UCLENS_APP も無い', {}],
  ])('%sときは、理由を出して失敗する', (_, variables) => {
    const { status, stderr } = runUclens(['export', 'docs', '-o', 'out.html'], { path: REPOSITORY_COMMAND, variables });

    expect(status).toBe(69);
    expect(stderr).toMatch(/^uclens: .*(UCLENS_APP|\/無い\.app)/);
  });

  it.each([
    ['export という名前の場所が無いときに、export だけを渡す', ['export']],
    ['出力の指定が無い', ['export', 'docs']],
    ['-o の後ろに出力が無い', ['export', 'docs', '-o']],
    ['-o が無い', ['export', 'docs', 'out.html']],
    ['-o の代わりに知らないオプションがある', ['export', 'docs', '-x', 'out.html']],
    ['場所が空', ['export', '', '-o', 'out.html']],
    ['出力が空', ['export', 'docs', '-o', '']],
    ['出力が 2 つある', ['export', 'docs', '-o', 'a.html', 'b.html']],
  ])('%sと、使い方を出して失敗する', (_, args) => {
    const { status, stdout, stderr } = runUclens(args);

    expect(status).toBe(64);
    expect(stdout).toBe('');
    expect(stderr).toContain('uclens export <');
  });

  it('export という名前のディレクトリも、これだけを渡せば開ける', () => {
    mkdirSync(join(work, 'export'));

    expect(runUclens(['export']).stdout.trim().split('\n')).toEqual(['-a', installedApp(), join(work, 'export')]);
  });
});
