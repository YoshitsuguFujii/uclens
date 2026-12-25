import type { CSSProperties, ReactNode } from 'react';
import { useGroupDisclosure } from './groupDisclosure';
import { DisclosureIcon } from './icons';

type GroupHeaderProps = {
  label: ReactNode;
  title?: string;
  note?: string;
  indent: number;
  isOpen: boolean;
  onToggle: () => void;
  look?: keyof typeof LOOKS;
  icon?: ReactNode;
};

const LOOKS = { section: 'font-semibold text-ink', folder: 'font-semibold text-ink', subfolder: 'text-ink', sub: 'text-xs text-muted' };

export function GroupHeader({ label, title, note, indent, isOpen, onToggle, look = 'sub', icon }: GroupHeaderProps) {
  return (
    <button
      type="button"
      title={title}
      aria-expanded={isOpen}
      className={`flex h-[26px] w-full flex-none items-center gap-1.5 rounded-md pr-2 hover:bg-hover [&>svg]:text-muted ${LOOKS[look]}`}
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

type GroupProps = Pick<GroupHeaderProps, 'label' | 'title' | 'note' | 'indent' | 'icon' | 'look'> & { id: string; children: ReactNode };

export function Group({ id, label, title, note, indent, icon, look = indent === 0 ? 'section' : 'sub', children }: GroupProps) {
  const disclosure = useGroupDisclosure();
  const isOpen = disclosure.isOpen(id);
  return (
    <div className={look === 'section' ? 'mt-1.5 border-t border-line pt-1.5 first:mt-0 first:border-t-0 first:pt-0' : undefined}>
      <GroupHeader
        label={label}
        title={title}
        note={note}
        indent={indent}
        icon={icon}
        look={look}
        isOpen={isOpen}
        onToggle={() => disclosure.toggle(id)}
      />
      {isOpen && (
        <div className="tree-branch" style={treeBranchStyle(indent)}>
          {children}
        </div>
      )}
    </div>
  );
}

export function indentation(indent: number): string {
  return `${8 + indent * 20}px`;
}

/** 枝の幹を、indent の深さにある見出しの、開閉の三角の中心の下に置く。 */
export function treeBranchStyle(indent: number): CSSProperties {
  return { '--trunk': `calc(${indentation(indent)} + 4.5px)` } as CSSProperties;
}
