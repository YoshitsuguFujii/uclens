import { describe, expect, it } from 'vitest';
import type { GraphPoint } from '../core/graphLayout';
import { fitInto, zoomAt, zoomFactorOf, type FigureTransform } from './figureTransform';

const onScreen = ({ x, y, scale }: FigureTransform, point: GraphPoint) => ({ x: point.x * scale + x, y: point.y * scale + y });

describe('全体を領域に収める', () => {
  const area = { width: 800, height: 600 };

  it.each([
    ['横に長い図', [{ x: -3000, y: 0 }, { x: 1000, y: 200 }]],
    ['縦に長い図', [{ x: 0, y: -500 }, { x: 100, y: 4000 }]],
  ])('%sは、縮小して、すべての点を領域の中に置く', (_, points) => {
    const transform = fitInto(area, points);

    expect(transform.scale).toBeLessThan(1);
    for (const point of points) {
      const { x, y } = onScreen(transform, point);
      expect(x).toBeGreaterThan(0);
      expect(x).toBeLessThan(area.width);
      expect(y).toBeGreaterThan(0);
      expect(y).toBeLessThan(area.height);
    }
  });

  it('点が 1 つだけなら、拡大せずに中央に置く', () => {
    const transform = fitInto(area, [{ x: 70, y: -20 }]);

    expect(transform.scale).toBe(1);
    expect(onScreen(transform, { x: 70, y: -20 })).toEqual({ x: 400, y: 300 });
  });
});

describe('拡大と縮小', () => {
  const transform = { x: 120, y: -40, scale: 0.5 };
  const pointer = { x: 300, y: 200 };

  it.each([
    ['拡大', 1.6, 0.8],
    ['縮小', 0.5, 0.25],
  ])('%sしても、ポインターの下にある図の位置は動かない', (_, factor, scale) => {
    const under = { x: (pointer.x - transform.x) / transform.scale, y: (pointer.y - transform.y) / transform.scale };

    const zoomed = zoomAt(transform, pointer, factor);

    expect(zoomed.scale).toBeCloseTo(scale);
    expect(onScreen(zoomed, under).x).toBeCloseTo(pointer.x);
    expect(onScreen(zoomed, under).y).toBeCloseTo(pointer.y);
  });

  it.each([
    ['上限', 1000, 4],
    ['下限', 0.001, 0.03],
  ])('倍率が%sに達したら、続けても図は動かない', (_, factor, limit) => {
    const atLimit = zoomAt(transform, pointer, factor);

    expect(atLimit.scale).toBe(limit);
    expect(zoomAt(atLimit, { x: 0, y: 0 }, factor)).toEqual(atLimit);
  });

  it('ホイールを上へ回すと拡大し、下へ回すと縮小する', () => {
    expect(zoomFactorOf({ deltaY: -10, ctrlKey: false })).toBeGreaterThan(1);
    expect(zoomFactorOf({ deltaY: 10, ctrlKey: false })).toBeLessThan(1);
  });

  it('Ctrl を押したホイールで deltaY の大きさが 100 のときは、Ctrl を押さないときと同じだけ倍率を変える', () => {
    expect(zoomFactorOf({ deltaY: -100, ctrlKey: true })).toBeCloseTo(zoomFactorOf({ deltaY: -100, ctrlKey: false }));
    expect(zoomFactorOf({ deltaY: 100, ctrlKey: true })).toBeCloseTo(zoomFactorOf({ deltaY: 100, ctrlKey: false }));
  });

  it('deltaY が -10 のピンチは、同じ量のスクロールより、倍率を大きく変える', () => {
    expect(zoomFactorOf({ deltaY: -10, ctrlKey: true })).toBeGreaterThan(zoomFactorOf({ deltaY: -10, ctrlKey: false }));
  });
});
