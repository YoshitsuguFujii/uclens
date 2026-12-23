import { createHash } from 'node:crypto';
import { join } from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';
import { htmlComment, licenseNotices, npmPackage, STYLE_PACKAGES } from './scripts/licenseNotices.ts';

const PACKAGES = join(import.meta.dirname, 'node_modules');
/** これがそのまま入った HTML を、文字化けとみなして受け付けない置き場がある。 */
const REPLACEMENT_CHARACTER = '\uFFFD';

/** 書き出す HTML の土台を作る。Rust が、これに読み込んだ文書を埋め込む。 */
export default defineConfig({
  plugins: [react(), tailwindcss(), singleHtml()],
  build: {
    outDir: 'dist-viewer',
    rolldownOptions: { input: 'viewer.html' },
    modulePreload: false,
    assetsInlineLimit: Number.MAX_SAFE_INTEGER,
  },
});

/** JS と CSS を HTML の中に移し、CSP で通信と、ここで移した JS のほかの実行を止める。中に入るパッケージのライセンスも添える。 */
function singleHtml(): Plugin {
  return {
    name: 'uclens-single-html',
    enforce: 'post',
    generateBundle(_, bundle) {
      const outputs = Object.values(bundle);
      const html = outputs.find((output) => output.type === 'asset' && output.fileName === 'viewer.html');
      const [script, ...otherScripts] = outputs.filter((output) => output.type === 'chunk');
      const [style, ...otherAssets] = outputs.filter((output) => output.type === 'asset' && output !== html);
      if (html?.type !== 'asset' || !script || style?.type !== 'asset' || otherScripts.length + otherAssets.length > 0) {
        this.error(`HTML・JS・CSS が 1 つずつになりません: ${Object.keys(bundle).join(', ')}`);
      }
      const code = script.code
        .replaceAll('</script', '<\\/script')
        .replaceAll('<!--', '<\\!--')
        .replaceAll(REPLACEMENT_CHARACTER, '\\uFFFD');
      const css = String(style.source).replaceAll(REPLACEMENT_CHARACTER, '\\FFFD ');
      const policy = [
        "default-src 'none'",
        `script-src 'sha256-${createHash('sha256').update(code).digest('base64')}'`,
        "style-src 'unsafe-inline'",
        "base-uri 'none'",
        "form-action 'none'",
      ].join('; ');
      const source = String(html.source)
        .replace(/<script type="module"[^>]*><\/script>/, '')
        .replace(/<link rel="stylesheet"[^>]*>/, () => `<style>${css}</style>`)
        .replace('<meta charset="utf-8" />', (charset) => `${charset}\n    <meta http-equiv="Content-Security-Policy" content="${policy}" />`)
        .replace('</body>', () => `<script type="module">${code}</script>\n  </body>\n  ${htmlComment(viewerLicenses(script.moduleIds))}`);
      if (!source.includes(`content="${policy}"`)) this.error('HTML に CSP が入っていません。viewer.html の <meta charset="utf-8" /> の後ろに入れます');
      if (/<(?:script|link)[^>]*(?:src|href)=/.test(source.replace(code, ''))) this.error('HTML に、ほかのファイルの読み込みが残っています');
      if (source.includes(REPLACEMENT_CHARACTER)) this.error('HTML に、置き換え文字 U+FFFD が残っています');
      html.source = source;
      delete bundle[script.fileName];
      delete bundle[style.fileName];
    },
  };
}

/** UC Lens と、JS に入ったモジュールのパッケージと、CSS に入るパッケージのライセンス。 */
function viewerLicenses(moduleIds: string[]): string {
  const scriptPackages = moduleIds.flatMap((id) => {
    // バンドラーが足す補助のコードは「\0rolldown/runtime.js」のように、パッケージの名前から始まる
    const path = id.replace(/^\0/, `${PACKAGES}/`);
    return path.match(/^.*\/node_modules\/(?:@[^/]+\/)?[^/]+/)?.[0] ?? [];
  });
  const stylePackages = STYLE_PACKAGES.map((name) => join(PACKAGES, name));
  const directories = new Set([import.meta.dirname, ...scriptPackages, ...stylePackages]);
  return `この HTML を表示するプログラム（UC Lens）と、その中に入っているパッケージのライセンス\n\n${licenseNotices([...directories].map(npmPackage))}`;
}
