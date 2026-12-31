import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import type { GraphPoint } from '../core/graphLayout';
import { zoomAt, zoomFactorOf, type GraphTransform } from './graphTransform';

const DRAG_THRESHOLD = 4;

/** fit は、全体を領域に収める位置と倍率。contentKey が変わると、収め直す。 */
export function usePanAndZoom<Area extends Element & GlobalEventHandlers>(fit: (area: DOMRect) => GraphTransform, contentKey: string) {
  const area = useRef<Area>(null);
  const [transform, setTransform] = useState<GraphTransform | null>(null);
  const drag = useDrag((dx, dy) => setTransform((current) => current && { ...current, x: current.x + dx, y: current.y + dy }));

  const showWhole = useEffectEvent(() => {
    if (area.current) setTransform(fit(area.current.getBoundingClientRect()));
  });
  useLayoutEffect(() => showWhole(), [contentKey]);

  // React の onWheel では preventDefault が効かず、ブラウザ自身の拡大を止められない
  useEffect(() => {
    const element = area.current;
    if (!element) return;
    const zoom = (event: WheelEvent) => {
      event.preventDefault();
      const { left, top } = element.getBoundingClientRect();
      const pointer = { x: event.clientX - left, y: event.clientY - top };
      setTransform((current) => current && zoomAt(current, pointer, zoomFactorOf(event)));
    };
    // Safari は、これを止めないと、ピンチでページ全体を拡大し、wheel を届けない
    const keepPageSize = (event: Event) => event.preventDefault();
    element.addEventListener('wheel', zoom, { passive: false });
    element.addEventListener('gesturestart', keepPageSize);
    return () => {
      element.removeEventListener('wheel', zoom);
      element.removeEventListener('gesturestart', keepPageSize);
    };
  }, []);

  return { area, transform, ...drag };
}

function useDrag(onMove: (dx: number, dy: number) => void) {
  const [grabbedAt, setGrabbedAt] = useState<GraphPoint | null>(null);
  const hasDragged = useRef(false);
  const moveBy = useEffectEvent(onMove);

  // pointer capture を使うと、click が、押した点ではなく capture した要素に届く
  useEffect(() => {
    if (!grabbedAt) return;
    let last = grabbedAt;
    const stop = () => setGrabbedAt(null);
    const release = ({ isPrimary }: PointerEvent) => {
      if (isPrimary) stop();
    };
    const move = ({ isPrimary, buttons, clientX: x, clientY: y }: PointerEvent) => {
      if (!isPrimary) return;
      // メニューが開いたときや、ほかのボタンも押しているときは、離した知らせが届かないことがある
      if (!(buttons & 1)) return stop();
      if (!hasDragged.current && Math.hypot(x - last.x, y - last.y) < DRAG_THRESHOLD) return;
      hasDragged.current = true;
      moveBy(x - last.x, y - last.y);
      last = { x, y };
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', release);
    window.addEventListener('pointercancel', release);
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', release);
      window.removeEventListener('pointercancel', release);
    };
  }, [grabbedAt]);

  return {
    grabbedAt,
    grab: ({ isPrimary, button, ctrlKey, clientX: x, clientY: y }: ReactPointerEvent) => {
      if (!isPrimary) return;
      hasDragged.current = false;
      // macOS の Control+クリックは、左ボタンのまま、コンテキストメニューを開く
      if (button !== 0 || ctrlKey) return;
      setGrabbedAt({ x, y });
    },
    /** 離した直後の click からも、ドラッグの終わりかどうかが分かる。 */
    wasDragged: () => hasDragged.current,
  };
}
