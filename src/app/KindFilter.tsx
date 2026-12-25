import { kindOf, toggleKind, type DocumentKind } from '../core/filter';
import { LEVEL_ORDER } from '../core/model';
import { DocumentIcon } from './icons';
import { LevelMark, LEVELS } from './level';
import { useReader } from './ReaderContext';

const KINDS: { kind: DocumentKind; label: string; look: string }[] = [
  ...LEVEL_ORDER.map((level) => ({ kind: level, label: `${LEVELS[level].label}（${LEVELS[level].metaphor}）`, look: LEVELS[level].tile })),
  { kind: 'document', label: '補助資料', look: 'bg-document-surface text-document' },
];

export function KindFilter() {
  const { workspace, filter, setFilter } = useReader();
  const present = new Set([...workspace.useCases, ...workspace.plainDocuments].map(kindOf));
  return (
    <div role="group" aria-label="種類で絞り込む" className="mt-2 grid grid-cols-3 gap-1">
      {KINDS.map(({ kind, label, look }) => {
        const isSelected = filter.kind === kind;
        // 選んだあとにファイルの変更で無くなっても、押して外せるようにする
        const isAvailable = present.has(kind) || isSelected;
        const description = isSelected ? `「${label}」での絞り込みをやめる` : `「${label}」だけを一覧に出す`;
        return (
          <button
            key={kind}
            type="button"
            disabled={!isAvailable}
            aria-pressed={isSelected}
            title={isAvailable ? description : `「${label}」は、開いている場所にありません`}
            className={`grid min-w-0 justify-items-center gap-[3px] rounded-[10px] pt-2 pb-1.5 text-[10.5px] leading-normal whitespace-nowrap [font-feature-settings:'palt'] inset-ring-current enabled:hover:inset-ring-1 aria-pressed:inset-ring-[2.5px] *:text-inherit ${isAvailable ? look : 'text-faint'}`}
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
