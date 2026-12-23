// 配布する .app に入る依存（クレートと npm のパッケージ）のライセンスを、引数のファイルに書き出す。
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { BUNDLED_DEV_PACKAGES, licenseNotices, npmPackage } from './licenseNotices.ts';

const root = join(import.meta.dirname, '..');
const cargo = (...args) =>
  execFileSync('cargo', [...args, '--locked'], { cwd: join(root, 'src-tauri'), encoding: 'utf8', maxBuffer: 1 << 28 });

function linkedCrates() {
  const target = execFileSync('rustc', ['-vV'], { encoding: 'utf8' }).match(/^host: (.+)$/m)[1];
  const tree = cargo('tree', '-e', 'normal', '--target', target, '--prefix', 'none', '--format', '{p}');
  const linked = new Set(tree.split('\n').map((line) => line.split(' ').slice(0, 2).join(' ')));
  return JSON.parse(cargo('metadata', '--format-version', '1'))
    .packages.filter(({ name, version, source }) => source !== null && linked.has(`${name} v${version}`))
    .map(({ manifest_path, ...crate }) => ({ ...crate, directory: dirname(manifest_path) }));
}

function bundledPackages() {
  const { packages } = JSON.parse(readFileSync(join(root, 'package-lock.json'), 'utf8'));
  const bundledDevPaths = BUNDLED_DEV_PACKAGES.map((name) => `node_modules/${name}`);
  return Object.entries(packages)
    .filter(([path, { dev }]) => path !== '' && (!dev || bundledDevPaths.includes(path)))
    .map(([path]) => npmPackage(join(root, path)));
}

writeFileSync(process.argv[2], licenseNotices([...linkedCrates(), ...bundledPackages()]));
