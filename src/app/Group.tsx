import { useState, type ReactNode } from 'react';
import { DisclosureIcon } from './icons';

type GroupHeaderProps = { label: ReactNode; note?: string; indent: number; isOpen: boolean; onToggle: () => void };

export function GroupHeader({ label, note, indent, isOpen, onToggle }: GroupHeaderProps) {
  return (
    <button
      type="button"
      aria-expanded={isOpen}
      className="flex h-[26px] w-full items-center gap-1.5 rounded-md pr-2 text-muted hover:bg-hover"
      style={{ paddingLeft: indentation(indent) }}
      onClick={onToggle}
    >
      <DisclosureIcon isOpen={isOpen} />
      <span className="truncate">{label}</span>
      {note && <span className="text-faint tabular-nums">{note}</span>}
    </button>
  );
}

export function Group({ label, note, indent, children }: { label: ReactNode; note?: string; indent: number; children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(true);
  return (
    <div>
      <GroupHeader label={label} note={note} indent={indent} isOpen={isOpen} onToggle={() => setIsOpen(!isOpen)} />
      {isOpen && children}
    </div>
  );
}

export function indentation(indent: number): string {
  return `${8 + indent * 14}px`;
}
