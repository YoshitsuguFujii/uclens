import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { distributionConcern, STANDARD_TEXTS } from './licensePolicy.ts';

export interface Dependency {
  name: string;
  version: string;
  license: string | null;
  repository: string | null;
  authors?: string[];
  directory: string;
}

/** rolldown は補助のコードを JS に足し、tailwindcss は CSS の元になる。 */
export const BUNDLED_DEV_PACKAGES = ['rolldown', 'tailwindcss'];

/** 配布物に入るパッケージの、package-lock.json の packages のキー。 */
export function bundledPackagePaths(packages: Record<string, { dev?: boolean }>): string[] {
  const bundledDevPaths = BUNDLED_DEV_PACKAGES.map((name) => `node_modules/${name}`);
  return Object.entries(packages).flatMap(([path, { dev }]) => (path !== '' && (!dev || bundledDevPaths.includes(path)) ? [path] : []));
}

export const NOTICE_SEPARATOR = `\n\n${'-'.repeat(80)}\n\n`;

export function licenseNotices(dependencies: Dependency[]): string {
  const licensed = dependencies.map(withLicenseTexts).sort((a, b) => a.name.localeCompare(b.name));
  const concerns = licensed.flatMap(({ name, license, licenseTexts }) => {
    const concern = distributionConcern(license, licenseTexts.length > 0);
    return concern ? [`${name} (${license}): ${concern}`] : [];
  });
  if (concerns.length > 0) throw new Error(`配布してよいかを確かめる必要がある依存があります\n${concerns.join('\n')}`);
  const needsStandardTexts = licensed.some(({ licenseTexts }) => licenseTexts.length === 0);
  const standardTexts = Object.entries(needsStandardTexts ? STANDARD_TEXTS : {}).map(([name, text]) => `Standard license text: ${name}\n\n${text}`);
  return `${[...licensed.map(licenseNotice), ...standardTexts].join(NOTICE_SEPARATOR)}\n`;
}

/** 文章の中の綴りでコメントが閉じないように、「--」と「>」の間を空ける。 */
export function htmlComment(text: string): string {
  return `<!--\n${text.replaceAll(/--(!?)>/g, '-- $1>')}\n-->`;
}

export function npmPackage(directory: string): Dependency {
  const { name, version, license, repository } = JSON.parse(readFileSync(join(directory, 'package.json'), 'utf8'));
  return { name, version, license, repository: repository?.url ?? repository, directory };
}

function withLicenseTexts(dependency: Dependency) {
  const names = readdirSync(dependency.directory, { withFileTypes: true }).flatMap((entry) => (entry.isFile() ? [entry.name] : []));
  const read = (pattern: RegExp) =>
    names.filter((name) => pattern.test(name)).map((name) => readFileSync(join(dependency.directory, name), 'utf8').trim());
  return { ...dependency, licenseTexts: read(/^((un)?licen[cs]e|copying)/i), notices: read(/^notice/i) };
}

function licenseNotice({ name, version, license, repository, authors = [], licenseTexts, notices }: ReturnType<typeof withLicenseTexts>) {
  const body =
    licenseTexts.length > 0
      ? licenseTexts
      : [`Copyright: ${authors.join(', ') || `the ${name} contributors`}`, 'The package ships no license file. See the standard license texts at the end.'];
  return [`${name} ${version}`, `License: ${license}`, `Source: ${repository}`, ...body, ...notices].join('\n\n');
}
