// 配布する .app に入る依存（クレートと npm のパッケージ）のライセンスを、引数のファイルに書き出す。
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { distributionConcern } from './licensePolicy.ts';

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
  const texts = readdirSync(dependency.directory, { withFileTypes: true })
    .filter((entry) => entry.isFile() && /^(licen[cs]e|copying|notice)/i.test(entry.name))
    .map((entry) => readFileSync(join(dependency.directory, entry.name), 'utf8').trim());
  return { ...dependency, texts };
}

function licenseNotice({ name, version, license, repository, authors = [], texts }) {
  const body =
    texts.length > 0
      ? texts
      : [`Copyright: ${authors.join(', ') || `the ${name} contributors`}`, 'The package ships no license file. See the standard license texts at the end.'];
  return [`${name} ${version}`, `License: ${license}`, `Source: ${repository}`, ...body].join('\n\n');
}

const STANDARD_TEXTS = `Standard license texts

MIT

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

BSD-3-Clause

Redistribution and use in source and binary forms, with or without modification, are permitted provided that the following conditions are met:

1. Redistributions of source code must retain the above copyright notice, this list of conditions and the following disclaimer.

2. Redistributions in binary form must reproduce the above copyright notice, this list of conditions and the following disclaimer in the documentation and/or other materials provided with the distribution.

3. Neither the name of the copyright holder nor the names of its contributors may be used to endorse or promote products derived from this software without specific prior written permission.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS" AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.

MPL-2.0

https://www.mozilla.org/en-US/MPL/2.0/`;

const dependencies = [...linkedCrates(), ...bundledPackages()].map(withLicenseTexts).sort((a, b) => a.name.localeCompare(b.name));
const concerns = dependencies.flatMap(({ name, license, texts }) => {
  const concern = distributionConcern(license, texts.length > 0);
  return concern ? [`${name} (${license}): ${concern}`] : [];
});
if (concerns.length > 0) throw new Error(`配布してよいかを確かめる必要がある依存があります\n${concerns.join('\n')}`);
writeFileSync(process.argv[2], `${[...dependencies.map(licenseNotice), STANDARD_TEXTS].join(`\n\n${'-'.repeat(80)}\n\n`)}\n`);
