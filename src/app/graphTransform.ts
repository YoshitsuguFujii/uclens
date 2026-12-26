import type { GraphPoint } from '../core/graphLayout';

/** 図の中の点 p は、画面では p * scale + (x, y) に出る。 */
export type GraphTransform = { x: number; y: number; scale: number };

const MIN_SCALE = 0.03;
const MAX_SCALE = 4;
/** 点の下と左右にはみ出す名前の分も空ける。 */
const MARGIN = { x: 90, y: 50 };

export function fitInto({ width, height }: { width: number; height: number }, points: GraphPoint[]): GraphTransform {
  const xs = points.map(({ x }) => x);
  const ys = points.map(({ y }) => y);
  const [left, right, top, bottom] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const widthScale = (width - MARGIN.x * 2) / Math.max(right - left, 1);
  const heightScale = (height - MARGIN.y * 2) / Math.max(bottom - top, 1);
  const scale = withinLimits(Math.min(widthScale, heightScale, 1));
  return { x: width / 2 - ((left + right) / 2) * scale, y: height / 2 - ((top + bottom) / 2) * scale, scale };
}

/** pointer は、領域の左上からの位置。 */
export function zoomAt({ x, y, scale }: GraphTransform, pointer: GraphPoint, factor: number): GraphTransform {
  const zoomed = withinLimits(scale * factor);
  const ratio = zoomed / scale;
  return { x: pointer.x - (pointer.x - x) * ratio, y: pointer.y - (pointer.y - y) * ratio, scale: zoomed };
}

/**
 * ピンチは ctrlKey の付いた wheel として届き、1 回の deltaY がスクロールより小さい。
 * Ctrl を押したマウスのホイールも同じ形で届くが、deltaY はスクロールと同じ大きさなので、スクロールの 1 刻み分までに抑える。
 */
export function zoomFactorOf({ deltaY, ctrlKey }: Pick<WheelEvent, 'deltaY' | 'ctrlKey'>): number {
  const scrolled = ctrlKey ? Math.max(-100, Math.min(100, deltaY * 10)) : deltaY;
  return 2 ** (-scrolled * 0.002);
}

function withinLimits(scale: number): number {
  return Math.min(Math.max(scale, MIN_SCALE), MAX_SCALE);
}
