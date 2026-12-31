import { topOf, type PlainDocument, type UseCase } from '../core/model';
import type { Surroundings } from '../core/workspace';
import { HierarchyMap } from './HierarchyMap';
import { DocumentTile } from './IconTile';
import { useMessages } from './MessagesContext';
import { useReader } from './ReaderContext';

type RelationsRailProps = { useCase: UseCase; surroundings: Surroundings; isHidden: boolean };

export function RelationsRail({ useCase, surroundings: { uppers, lowers, referrers }, isHidden }: RelationsRailProps) {
  const messages = useMessages();
  return (
    <aside
      aria-label={messages.relations}
      // 横に並ぶ幅では、幅ごと無くすと、本文の列が中央へ寄り直して、題名が横へ動く
      className={`grid w-[295px] flex-none content-start gap-6 border-l border-line pl-[18px] text-[12.5px] xl:sticky xl:top-0 xl:max-h-[calc(100vh-86px)] xl:overflow-auto print:static print:max-h-none print:overflow-visible ${isHidden ? 'invisible h-0 max-xl:hidden print:visible print:grid print:h-auto' : ''}`}
    >
      {uppers.length + lowers.length > 0 && (
        <section>
          <h2 className="mb-1.5 text-xs text-muted">{messages.parentsAndChildren}</h2>
          <HierarchyMap current={useCase} uppers={uppers} lowers={lowers} />
        </section>
      )}
      {referrers.length > 0 && (
        <section>
          <h2 className="mb-1 text-xs text-muted">{messages.referencedBy}</h2>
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
      className="-ml-1.5 flex w-full items-start gap-1.5 rounded-md px-1.5 py-[3px] leading-5 hover:bg-hover"
      onClick={() => navigate(topOf(document.path))}
    >
      <span className="mt-px flex-none">
        <DocumentTile document={document} />
      </span>
      <span>
        {document.kind === 'useCase' && <span className="mr-1.5 text-muted tabular-nums">{document.id}</span>}
        {document.title}
      </span>
    </button>
  );
}
