/** ライセンスの本文を同梱していない依存のために、代わりに載せる条文か、その場所。 */
export const STANDARD_TEXTS: Record<string, string> = {
  MIT: `Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.`,
  'BSD-3-Clause': `Redistribution and use in source and binary forms, with or without modification, are permitted provided that the following conditions are met:

1. Redistributions of source code must retain the above copyright notice, this list of conditions and the following disclaimer.

2. Redistributions in binary form must reproduce the above copyright notice, this list of conditions and the following disclaimer in the documentation and/or other materials provided with the distribution.

3. Neither the name of the copyright holder nor the names of its contributors may be used to endorse or promote products derived from this software without specific prior written permission.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS" AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.`,
  'MPL-2.0': 'https://www.mozilla.org/en-US/MPL/2.0/',
};

/** 配布してよいと言い切れない依存なら、その理由を返す。 */
export function distributionConcern(license: string | null | undefined, hasLicenseText: boolean): string | null {
  if (!license) return 'ライセンスの表記が無い';
  if (!canComply(license, (name) => !/GPL|EPL/.test(name))) return 'ソースの公開などの条件がある';
  if (!hasLicenseText && !canComply(license, (name) => name in STANDARD_TEXTS)) return 'ライセンスの本文が無い';
  return null;
}

/** 「MIT OR (Apache-2.0 AND ISC)」のような式を、受け入れるライセンスだけで満たせるか。「/」は OR の古い書き方。 */
function canComply(expression: string, accepts: (name: string) => boolean): boolean {
  const holds = (term: string) => term === 'true' || (term !== 'false' && accepts(term));
  const evaluate = (flat: string) => flat.split(' OR ').some((option) => option.split(' AND ').every((term) => holds(term.trim())));
  let rest = expression.replaceAll('/', ' OR ');
  while (rest.includes('(')) {
    const reduced = rest.replace(/\(([^()]*)\)/, (_, inner: string) => String(evaluate(inner)));
    if (reduced === rest) return false;
    rest = reduced;
  }
  return evaluate(rest);
}
