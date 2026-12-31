import { describe, expect, it } from 'vitest';
import type { Destination } from '../core/model';
import { arrivalOf, goBack, goForward, leaveFigure, startHistory, travelTo, visit, type Figure } from './history';

const page = (path: string): Destination => ({ kind: 'document', path, fragment: null });

it('戻ると前の文書を、離れたときのスクロール位置とともに示し、進むと元の文書の位置に戻る', () => {
  const visited = visit(visit(startHistory(page('a.md')), page('b.md'), 120), page('c.md'), 300);

  const back = goBack(visited, 40);
  expect(back.current).toEqual({ place: page('b.md'), scrollTop: 300 });
  expect(goBack(back, 310).current).toEqual({ place: page('a.md'), scrollTop: 120 });
  expect(goForward(back, 310).current).toEqual({ place: page('c.md'), scrollTop: 40 });
});

it('戻ったあとに別の文書へ移ると、進む先が無くなる', () => {
  const back = goBack(visit(startHistory(page('a.md')), page('b.md'), 0), 0);
  const moved = visit(back, page('c.md'), 0);

  expect(goForward(moved, 0).current.place).toEqual(page('c.md'));
  expect(goBack(moved, 0).current.place).toEqual(page('a.md'));
});

it('最初の文書より前へは戻らない', () => {
  const history = startHistory(page('a.md'));

  expect(goBack(history, 50)).toEqual(history);
});

it('2 つ前の位置へ一度に移っても、移った先・途中・移る前の文書のスクロール位置を残す', () => {
  const visited = visit(visit(startHistory(page('a.md')), page('b.md'), 120), page('c.md'), 300);

  const atFirst = travelTo(visited, 0, 40);
  expect(atFirst?.current).toEqual({ place: page('a.md'), scrollTop: 120 });
  expect(atFirst && goForward(atFirst, 0).current).toEqual({ place: page('b.md'), scrollTop: 300 });
  expect(atFirst && travelTo(atFirst, 2, 0)?.current).toEqual({ place: page('c.md'), scrollTop: 40 });
});

it('履歴に無い位置へは移らない', () => {
  expect(travelTo(startHistory(page('a.md')), 1, 0)).toBeNull();
});

describe('図から本文に戻る', () => {
  const figure = (kind: Figure['kind'], path: string): Figure => ({ kind, path });

  it.each<[Figure['kind'], Figure['kind']]>([
    ['graph', 'hierarchy'],
    ['hierarchy', 'wholeGraph'],
    ['wholeGraph', 'graph'],
  ])('図（%s、%s）を続けて見たあとでも、その文書を読んでいた場所と位置に戻し、図は戻る先に残す', (first, last) => {
    const step: Destination = { kind: 'step', path: 'b.md', number: '3' };
    const reading = visit(startHistory(page('a.md')), step, 50);
    const figures = visit(visit(reading, figure(first, 'b.md'), 120), figure(last, 'b.md'), 0);

    const left = leaveFigure(figures, 0);

    expect(left.current).toEqual({ place: step, scrollTop: 120 });
    expect(goBack(left, 120).current.place).toEqual(figure(last, 'b.md'));
  });

  it('図から見始めた文書は、前に読んだことがあっても、間にほかの文書を見ていれば、先頭から見せる', () => {
    const readBefore = visit(startHistory(page('a.md')), page('b.md'), 120);

    const returned = leaveFigure(visit(readBefore, figure('graph', 'a.md'), 0), 0);

    expect(arrivalOf(returned)).toEqual({ kind: 'reveal', destination: page('a.md'), whenNotFound: 'top' });
  });
});

describe('移った先で見せる位置', () => {
  const heading = (path: string): Destination => ({ kind: 'document', path, fragment: '拡張' });
  const from = startHistory(page('a.md'));

  it('戻った先では、離れたときの位置に戻す', () => {
    expect(arrivalOf(goBack(visit(from, page('b.md'), 120), 0))).toEqual({ kind: 'restore', scrollTop: 120 });
    expect(arrivalOf(goBack(visit(from, page('b.md'), 0), 0))).toEqual({ kind: 'restore', scrollTop: 0 });
  });

  it.each([
    ['ほかの文書の見出しが無ければ、先頭', heading('b.md'), 'top'],
    ['読んでいる文書の見出しが無ければ、いまの位置', heading('a.md'), 'stay'],
    ['読んでいる文書そのものなら、先頭', page('a.md'), 'top'],
  ])('%sを見せる', (_, destination, whenNotFound) => {
    expect(arrivalOf(visit(from, destination, 120))).toEqual({ kind: 'reveal', destination, whenNotFound });
  });

  it.each<Figure['kind']>(['graph', 'hierarchy', 'wholeGraph'])('図（%s）は、本文を読み進めた位置を持ち越さず、先頭から見せる', (kind) => {
    expect(arrivalOf(visit(startHistory(page('a.md')), { kind, path: 'a.md' }, 120))).toEqual({ kind: 'restore', scrollTop: 0 });
  });

  it('最初の文書は、先頭から見せる', () => {
    expect(arrivalOf(from)).toEqual({ kind: 'reveal', destination: page('a.md'), whenNotFound: 'top' });
  });
});
