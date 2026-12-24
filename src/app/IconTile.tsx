import type { ReactNode } from 'react';

type IconTileProps = { color: string | null; children: ReactNode };

/** color が null なら、地の色を付けず、並びをそろえる幅だけを取る。 */
export function IconTile({ color, children }: IconTileProps) {
  return (
    <span aria-hidden className={`grid size-[18px] flex-none place-items-center rounded-[5px] ${color ? `${color} bg-current/15` : ''}`}>
      {children}
    </span>
  );
}
