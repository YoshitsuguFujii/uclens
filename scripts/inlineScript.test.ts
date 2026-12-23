import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';
import { inlineScript } from './inlineScript.ts';

describe('HTML の中に移す JS', () => {
  it.each([
    ['文字列', "'<!-- </script> </SCRIPT> \uFFFD'", '<!-- </script> </SCRIPT> \uFFFD'],
    ['テンプレート', '`<!-- ${1 + 1} </script>`', '<!-- 2 </script>'],
    ['正規表現', "'a<!--b'.replace(/<!--/, '')", 'ab'],
    ['u の付いた正規表現', "'a<!--b'.replace(/<!--/u, '')", 'ab'],
    ['v の付いた正規表現', "'a<!--b'.replace(/<!--/v, '')", 'ab'],
  ])('%sに、要素を閉じる綴りやコメントの始まりがあっても、意味を変えずに、その綴りを無くす', (_, code, value) => {
    const inlined = inlineScript(code);

    expect(inlined).not.toMatch(/<!--|<\/script|\uFFFD/i);
    expect(runInNewContext(inlined)).toBe(value);
  });

  it('置き換えると構文が壊れる JS では、失敗する', () => {
    expect(() => inlineScript('let b = 1; 0<!--b;')).toThrow(SyntaxError);
  });

  it('正規表現の中だけが誤っている JS でも、失敗する', () => {
    expect(() => inlineScript('const never = () => /\\!/u;')).toThrow(SyntaxError);
  });
});
