import { useState, type ReactNode } from 'react';
import { DisclosureIcon } from './icons';

type GroupHeaderProps = {
  label: ReactNode;
  title?: string;
  note?: string;
  indent: number;
  isOpen: boolean;
  onToggle: () => void;
  /** 目立たせる度合い。major は大きなまとまり、named は名前で探すまとまり、minor はその中の区分け。 */
  weight?: 'major' | 'named' | 'minor';
  icon?: ReactNode;
};

const WEIGHTS = { major: 'font-semibold text-ink', named: 'text-ink', minor: 'text-xs text-muted' };

export function GroupHeader({ label, title, note, indent, isOpen, onToggle, weight = 'minor', icon }: GroupHeaderProps) {
  return (
    <button
      type="button"
      title={title}
      aria-expanded={isOpen}
      className={`flex h-[26px] w-full items-center gap-1.5 rounded-md pr-2 hover:bg-hover [&>svg]:text-muted ${WEIGHTS[weight]}`}
      style={{ paddingLeft: indentation(indent) }}
      onClick={onToggle}
    >
      <DisclosureIcon isOpen={isOpen} />
      {icon}
      <span className="truncate">{label}</span>
      {note && <span className="text-xs font-normal text-faint tabular-nums">{note}</span>}
    </button>
  );
}

type GroupProps = { label: ReactNode; title?: string; note?: string; indent: number; icon?: ReactNode; children: ReactNode };

/** いちばん外のまとまりは、太字と区切りの線で分ける。中のまとまりは、アイコンがあれば名前で探すもの、無ければ区分け。 */
export function Group({ label, title, note, indent, icon, children }: GroupProps) {
  const [isOpen, setIsOpen] = useState(true);
  const isOutermost = indent === 0;
  return (
    <div className={isOutermost ? 'mt-1.5 border-t border-line pt-1.5 first:mt-0 first:border-t-0 first:pt-0' : undefined}>
      <GroupHeader
        label={label}
        title={title}
        note={note}
        indent={indent}
        icon={icon}
        weight={isOutermost ? 'major' : icon ? 'named' : 'minor'}
        isOpen={isOpen}
        onToggle={() => setIsOpen(!isOpen)}
      />
      {isOpen && (
        <div className="relative">
          <span aria-hidden className="absolute inset-y-0 w-px bg-line" style={{ left: guidePosition(indent) }} />
          {children}
        </div>
      )}
    </div>
  );
}

export function indentation(indent: number): string {
  return `${8 + indent * 14}px`;
}

/** 開閉の三角の中心の下。 */
function guidePosition(indent: number): string {
  return `calc(${indentation(indent)} + 4.5px)`;
}
