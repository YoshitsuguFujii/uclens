import type { Actor, Actors } from '../core/actors';
import type { UseCase } from '../core/model';
import { InlineMarkdown, Markdown } from './Markdown';
import { useMessages } from './MessagesContext';
import { scopeName } from './scopeName';

type ActorDiagramProps = { useCase: UseCase; actors: Actors };

/** 点線の枠がシステムの境界。 */
export function ActorDiagram({ useCase, actors: { primary, secondary } }: ActorDiagramProps) {
  const messages = useMessages();
  return (
    <figure
      data-find-skip
      aria-label={messages.actorsAndBoundary}
      className="my-4 grid min-h-[9em] grid-cols-[minmax(0,1fr)_3.5em_minmax(0,1.5fr)_3.5em_minmax(0,1fr)] text-[0.8em] leading-normal"
    >
      <div className="relative col-span-3 col-start-2 row-start-1 mx-[1.5em] rounded-lg border border-dashed border-muted">
        <span className="absolute top-1 left-2.5 text-muted">{scopeName(useCase.scope, messages)}</span>
      </div>
      <ActorList actors={primary} useCase={useCase} className="col-start-1 text-right" />
      <Connectors count={primary.length} side="left" />
      <div className="col-start-3 row-start-1 my-[2.6em] self-center rounded-[50%] border-[1.5px] border-accent bg-surface px-[1.6em] py-[0.9em] text-center font-semibold">
        {useCase.title}
      </div>
      <Connectors count={secondary.length} side="right" />
      <ActorList actors={secondary} useCase={useCase} className="col-start-5" />
    </figure>
  );
}

function ActorList({ actors, useCase, className }: { actors: Actor[]; useCase: UseCase; className: string }) {
  return (
    <ul className={`row-start-1 grid auto-rows-fr ${className}`}>
      {actors.map(({ text, detail }, index) => (
        <li key={index} className="markdown self-center px-2 py-1">
          {text !== '' && <InlineMarkdown source={text} document={useCase} />}
          {detail !== '' && <Markdown source={detail} document={useCase} />}
        </li>
      ))}
    </ul>
  );
}

/** アクターは同じ高さの行に並ぶので、線の端は行の中央に来る。 */
function Connectors({ count, side }: { count: number; side: 'left' | 'right' }) {
  const [actorEnd, useCaseEnd] = side === 'left' ? ['0', '100%'] : ['100%', '0'];
  return (
    <svg className={`row-start-1 size-full ${side === 'left' ? 'col-start-2' : 'col-start-4'}`} aria-hidden>
      {Array.from({ length: count }, (_, index) => (
        <line key={index} x1={actorEnd} y1={`${((index + 0.5) / count) * 100}%`} x2={useCaseEnd} y2="50%" className="stroke-muted" strokeWidth="1.3" />
      ))}
    </svg>
  );
}
