import { topOf, type PlainDocument, type UseCase } from '../core/model';
import type { Surroundings } from '../core/workspace';
import { HierarchyMap } from './HierarchyMap';
import { DocumentIcon } from './icons';
import { LevelMark } from './level';
import { useReader } from './ReaderContext';

type RelationsRailProps = { useCase: UseCase; surroundings: Surroundings };

export function RelationsRail({ useCase, surroundings: { uppers, lowers, referrers } }: RelationsRailProps) {
  return (
    <aside
      aria-label="ほかの文書との関係"
      className="grid w-[295px] flex-none content-start gap-6 border-l border-line pl-[18px] text-[12.5px] xl:sticky xl:top-0 xl:max-h-[calc(100vh-86px)] xl:overflow-auto print:static print:max-h-none print:overflow-visible"
    >
      {uppers.length + lowers.length > 0 && (
        <section>
          <h2 className="mb-1.5 text-xs text-muted">上位と下位</h2>
          <HierarchyMap current={useCase} uppers={uppers} lowers={lowers} />
        </section>
      )}
      {referrers.length > 0 && (
        <section>
          <h2 className="mb-1 text-xs text-muted">ここを参照している</h2>
          <ul>
            {referrers.map((referrer) => (
              <li key={referrer.path}>
                <Referrer document={referrer} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </aside>
  );
}

function Referrer({ document }: { document: UseCase | PlainDocument }) {
  const { navigate } = useReader();
  return (
    <button
      type="button"
      title={document.path}
      className="-ml-1.5 flex w-full items-baseline gap-1.5 rounded-md px-1.5 py-[3px] hover:bg-hover"
      onClick={() => navigate(topOf(document.path))}
    >
      <span className="translate-y-px">{document.kind === 'useCase' ? <LevelMark level={document.level} /> : <DocumentIcon />}</span>
      <span>
        {document.kind === 'useCase' && <span className="mr-1.5 text-muted tabular-nums">{document.id}</span>}
        {document.title}
      </span>
    </button>
  );
}
