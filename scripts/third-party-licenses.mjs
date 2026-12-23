// 配布する .app に入る依存（クレートと npm のパッケージ）のライセンスを、引数のファイルに書き出す。
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { distributionConcern, STANDARD_TEXTS } from './licensePolicy.ts';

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
  return Object.entries(packages)
    // tailwindcss は開発用の依存だが、その CSS が画面に入る
    .filter(([path, { dev }]) => path !== '' && (!dev || path === 'node_modules/tailwindcss'))
    .map(([path]) => {
      const directory = join(root, path);
      const { name, version, license, repository } = JSON.parse(readFileSync(join(directory, 'package.json'), 'utf8'));
      return { name, version, license, repository: repository?.url ?? repository, directory };
    });
}

function withLicenseTexts(dependency) {
  const names = readdirSync(dependency.directory, { withFileTypes: true }).flatMap((entry) => (entry.isFile() ? [entry.name] : []));
  const read = (pattern) =>
    names.filter((name) => pattern.test(name)).map((name) => readFileSync(join(dependency.directory, name), 'utf8').trim());
  return { ...dependency, licenseTexts: read(/^((un)?licen[cs]e|copying)/i), notices: read(/^notice/i) };
}

function licenseNotice({ name, version, license, repository, authors = [], licenseTexts, notices }) {
  const body =
    licenseTexts.length > 0
      ? licenseTexts
      : [`Copyright: ${authors.join(', ') || `the ${name} contributors`}`, 'The package ships no license file. See the standard license texts at the end.'];
  return [`${name} ${version}`, `License: ${license}`, `Source: ${repository}`, ...body, ...notices].join('\n\n');
}

const dependencies = [...linkedCrates(), ...bundledPackages()].map(withLicenseTexts).sort((a, b) => a.name.localeCompare(b.name));
const concerns = dependencies.flatMap(({ name, license, licenseTexts }) => {
  const concern = distributionConcern(license, licenseTexts.length > 0);
  return concern ? [`${name} (${license}): ${concern}`] : [];
});
if (concerns.length > 0) throw new Error(`配布してよいかを確かめる必要がある依存があります\n${concerns.join('\n')}`);
const standardTexts = Object.entries(STANDARD_TEXTS).map(([name, text]) => `Standard license text: ${name}\n\n${text}`);
writeFileSync(process.argv[2], `${[...dependencies.map(licenseNotice), ...standardTexts].join(`\n\n${'-'.repeat(80)}\n\n`)}\n`);
