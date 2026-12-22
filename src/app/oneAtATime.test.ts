import { expect, it } from 'vitest';
import { oneAtATime } from './oneAtATime';

it('同時には 1 回だけ実行し、実行中の求めは、終わったあとの 1 回にまとめる', async () => {
  const finish: (() => void)[] = [];
  const request = oneAtATime(() => new Promise((resolve) => finish.push(resolve)));

  const all = request();
  await request();
  await request();
  expect(finish).toHaveLength(1);

  finish[0]?.();
  await Promise.resolve();
  expect(finish).toHaveLength(2);

  finish[1]?.();
  await all;
  expect(finish).toHaveLength(2);

  void request();
  expect(finish).toHaveLength(3);
});
