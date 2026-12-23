import { expect, it } from 'vitest';
import { htmlComment } from './licenseNotices.ts';

it.each(['a --> b', 'a --!> b', '> a', '-> a', 'a <!-'])('条文に「%s」があっても、HTML のコメントは条文の最後まで続く', (text) => {
  // HTML の仕様でコメントが閉じる綴りは、先頭の「>」「->」と、途中の「-->」「--!>」
  const afterComment = `${htmlComment(text)}<p>`.replace(/<!--(?:-?>|[\s\S]*?--!?>)/, '');

  expect(afterComment).toBe('<p>');
});
