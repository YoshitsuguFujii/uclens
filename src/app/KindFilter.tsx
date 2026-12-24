import { kindOf, toggleKind, type DocumentKind } from '../core/filter';
import { LEVEL_ORDER } from '../core/model';
import { DocumentIcon } from './icons';
import { LevelMark, LEVELS } from './level';
import { useReader } from './ReaderContext';

const KINDS: { kind: DocumentKind; label: string; look: string }[] = [
  ...LEVEL_ORDER.map((level) => ({ kind: level, label: LEVELS[level].label, look: LEVELS[level].tile })),
  { kind: 'document', label: '補助資料', look: 'bg-document-surface text-document' },
];

export function KindFilter() {
  const { workspace, filter, setFilter } = useReader();
  const present = new Set([...workspace.useCases, ...workspace.plainDocuments].map(kindOf));
  const offered = KINDS.filter(({ kind }) => present.has(kind) || filter.kinds.has(kind));
  if (offered.length < 2) return null;
  return (
    <div role="group" aria-label="種類で絞り込む" className="mt-2 grid auto-cols-fr grid-flow-col gap-1">
      {offered.map(({ kind, label, look }) => {
        const isSelected = filter.kinds.has(kind);
        const isLeftOut = filter.kinds.size > 0 && !isSelected;
        return (
          <button
            key={kind}
            type="button"
            aria-pressed={isSelected}
            title={isSelected ? `「${label}」での絞り込みをやめる` : `「${label}」だけを一覧に出す`}
            className={`grid min-w-0 justify-items-center gap-[3px] rounded-[10px] pt-2 pb-1.5 text-[10.5px] leading-normal tracking-tight whitespace-nowrap inset-ring-current hover:inset-ring-1 aria-pressed:inset-ring-2 ${look} ${isLeftOut ? 'opacity-50' : ''}`}
            onClick={() => setFilter(toggleKind(filter, kind))}
          >
            {kind === 'document' ? <DocumentIcon scale={5 / 3} /> : <LevelMark level={kind} size={20} />}
            {label}
          </button>
        );
      })}
    </div>
  );
}
