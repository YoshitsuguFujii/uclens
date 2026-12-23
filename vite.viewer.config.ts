import { createHash } from 'node:crypto';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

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

/** JS と CSS を HTML の中に移し、CSP で通信と、ここで移した JS のほかの実行を止める。 */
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
      const code = script.code.replaceAll('</script', '<\\/script').replaceAll('<!--', '<\\!--');
      const policy = [
        "default-src 'none'",
        `script-src 'sha256-${createHash('sha256').update(code).digest('base64')}'`,
        "style-src 'unsafe-inline'",
        "base-uri 'none'",
        "form-action 'none'",
      ].join('; ');
      const source = String(html.source)
        .replace(/<script type="module"[^>]*><\/script>/, '')
        .replace(/<link rel="stylesheet"[^>]*>/, () => `<style>${String(style.source)}</style>`)
        .replace('<meta charset="utf-8" />', (charset) => `${charset}\n    <meta http-equiv="Content-Security-Policy" content="${policy}" />`)
        .replace('</body>', () => `<script type="module">${code}</script>\n  </body>`);
      if (/<(?:script|link)[^>]*(?:src|href)=/.test(source.replace(code, ''))) this.error('HTML に、ほかのファイルの読み込みが残っています');
      html.source = source;
      delete bundle[script.fileName];
      delete bundle[style.fileName];
    },
  };
}
