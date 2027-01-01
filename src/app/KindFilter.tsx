import { kindOf, toggleKind, type DocumentKind } from '../core/filter';
import { LEVEL_ORDER } from '../core/model';
import { DocumentIcon } from './icons';
import { LevelMark, LEVELS } from './level';
import { useMessages } from './MessagesContext';
import { useReader } from './ReaderContext';

const KINDS: { kind: DocumentKind; look: string }[] = [
  ...LEVEL_ORDER.map((level) => ({ kind: level, look: LEVELS[level].tile })),
  { kind: 'document', look: 'bg-document-surface text-document' },
];

export function KindFilter() {
  const messages = useMessages();
  const { workspace, filter, setFilter } = useReader();
  const present = new Set([...workspace.useCases, ...workspace.plainDocuments].map(kindOf));
  return (
    <div role="group" aria-label={messages.filterByKind} className="mt-2 grid grid-cols-3 gap-1">
      {KINDS.map(({ kind, look }) => {
        const { name, metaphor } = kind === 'document' ? { name: messages.supportingDocuments, metaphor: '' } : messages.levels[kind];
        const note = metaphor && messages.inParentheses(metaphor);
        const label = name + note;
        const isSelected = filter.kind === kind;
        // 選んだあとにファイルの変更で無くなっても、押して外せるようにする
        const isAvailable = present.has(kind) || isSelected;
        const description = isSelected ? messages.stopShowingOnlyKind(label) : messages.showOnlyKind(label);
        return (
          <button
            key={kind}
            type="button"
            disabled={!isAvailable}
            aria-pressed={isSelected}
            title={isAvailable ? description : messages.kindNotPresent(label)}
            className={`grid min-w-0 content-start justify-items-center gap-[3px] rounded-[10px] pt-2 pb-1.5 text-center text-[10.5px] leading-normal [font-feature-settings:'palt'] inset-ring-current enabled:hover:inset-ring-1 aria-pressed:inset-ring-[2.5px] *:text-inherit ${isAvailable ? look : 'text-faint'}`}
            onClick={() => setFilter(toggleKind(filter, kind))}
          >
            {kind === 'document' ? <DocumentIcon scale={5 / 3} /> : <LevelMark level={kind} size={20} />}
            <span>
              {name}
              <wbr />
              {note && <span className="whitespace-nowrap">{note}</span>}
            </span>
          </button>
        );
      })}
    </div>
  );
}
