import { useMemo, type ReactNode } from 'react';
import { actorsOf } from '../core/actors';
import { layOutScenario, type ScenarioLayout, type ScenarioView } from '../core/scenario';
import { fieldsOf, type Field, type Section, type UseCase } from '../core/model';
import { ActorDiagram } from './ActorDiagram';
import { DocumentTags } from './DocumentTags';
import { ExtensionLines, ScenarioFlow, type BranchDisclosure } from './Scenario';
import { headlineFields } from './headlineFields';
import { LevelMark, LEVELS } from './level';
import { InlineMarkdown, Markdown } from './Markdown';
import { useMessages } from './MessagesContext';
import { scopeName } from './scopeName';
import { SegmentedControl } from './SegmentedControl';
import { ViewSwitch, type PaneChoice } from './ViewSwitch';

export type UseCaseViewProps = {
  useCase: UseCase;
  view: ScenarioView;
  onViewChange: (view: ScenarioView) => void;
  disclosure: BranchDisclosure;
  diagramDisclosure: { isOpen: boolean; toggle: () => void };
  pane: PaneChoice;
};

export function UseCaseView({ useCase, view, onViewChange, disclosure, diagramDisclosure, pane }: UseCaseViewProps) {
  const messages = useMessages();
  const layout = useMemo(() => layOutScenario(useCase, view), [useCase, view]);
  const headline = headlineFields(useCase);
  const actors = actorsOf(useCase);
  const hasActors = actors.primary.length + actors.secondary.length > 0;
  return (
    <article className="min-w-0">
      <header className="gutter-row mb-3">
        <div className="col-start-2">
          <div className="flex items-center gap-3">
            <div className="text-[0.8em] text-muted tabular-nums">{useCase.id}</div>
            <ViewSwitch choice={pane} />
          </div>
          <h1 className="mb-2 text-[1.8em] leading-[1.4] font-semibold">{useCase.title}</h1>
          <Headline useCase={useCase} fields={headline}>
            {hasActors && (
              <button
                type="button"
                data-find-skip
                aria-expanded={diagramDisclosure.isOpen}
                className="text-accent underline decoration-accent/35 underline-offset-3 hover:decoration-accent"
                onClick={diagramDisclosure.toggle}
              >
                {diagramDisclosure.isOpen ? messages.hideActorsAndBoundary : messages.showActorsAndBoundary}
              </button>
            )}
          </Headline>
          <DocumentTags document={useCase} />
          {diagramDisclosure.isOpen && hasActors && <ActorDiagram useCase={useCase} actors={actors} />}
        </div>
      </header>
      <div className={pane.shown !== 'text' ? 'hidden print:block' : undefined}>
        {bodySections(useCase.sections, headline).map((section, index) => (
          <SectionView
            key={index}
            section={section}
            layout={layout}
            useCase={useCase}
            view={view}
            onViewChange={onViewChange}
            disclosure={disclosure}
          />
        ))}
      </div>
    </article>
  );
}

/** 題名の下に出した属性を除く。何も残らない節は、見出しの無い続きの文章が後ろに無ければ、見出しごと除く。 */
function bodySections(sections: Section[], headline: Field[]): Section[] {
  return sections.flatMap((section, index): Section[] => {
    if (section.kind !== 'fields') return [section];
    const fields = section.fields.filter((field) => !headline.includes(field));
    const isContinued = sections[index + 1]?.heading === null;
    return fields.length > 0 || isContinued ? [{ ...section, fields }] : [];
  });
}

function Headline({ useCase, fields, children }: { useCase: UseCase; fields: Field[]; children: ReactNode }) {
  const messages = useMessages();
  const level = fields.find(({ role }) => role === 'level');
  const primaryActor = fields.find(({ role }) => role === 'primaryActor');
  const hasScopeField = fieldsOf(useCase.sections).some(({ role }) => role === 'scope');
  return (
    <div className="flex flex-wrap items-center gap-x-4 text-[0.8em] text-muted">
      {(level || useCase.level) && (
        <span className={`inline-flex items-center gap-1.5 ${useCase.level ? LEVELS[useCase.level].color : ''}`}>
          <LevelMark level={useCase.level} />
          {level ? (
            // flex の直下に文字を置くと、WebKit は、その文字に検索の色を付けない
            <span>
              <InlineMarkdown source={level.text} document={useCase} />
            </span>
          ) : (
            useCase.level && <span data-find-skip>{messages.levels[useCase.level].name}</span>
          )}
        </span>
      )}
      {primaryActor && (
        <span>
          {primaryActor.label}: <InlineMarkdown source={primaryActor.text} document={useCase} />
        </span>
      )}
      {!hasScopeField && <span data-find-skip>{messages.scope(scopeName(useCase.scope, messages))}</span>}
      {children}
    </div>
  );
}

type SectionViewProps = Omit<UseCaseViewProps, 'diagramDisclosure' | 'pane'> & { section: Section; layout: ScenarioLayout };

function SectionView({ section, layout, useCase, view, onViewChange, disclosure }: SectionViewProps) {
  const messages = useMessages();
  const hasExtensions = useCase.extensionIds.size > 0;

  switch (section.kind) {
    case 'fields':
      return (
        <section>
          {section.heading !== null && <SectionHeading heading={section.heading} useCase={useCase} />}
          {section.fields.length > 0 && <Fields fields={section.fields} useCase={useCase} />}
        </section>
      );
    case 'steps':
      return (
        <section>
          <SectionHeading heading={section.heading} useCase={useCase}>
            {hasExtensions && (
              <SegmentedControl
                label={messages.scenarioView}
                options={[
                  { value: 'flow', label: messages.flow },
                  { value: 'source', label: messages.sourceOrder },
                ]}
                selected={view}
                onSelect={onViewChange}
              />
            )}
          </SectionHeading>
          <Prose source={section.lead} useCase={useCase} />
          <ScenarioFlow steps={section.steps} branches={layout.branches} useCase={useCase} disclosure={disclosure} />
          <Prose source={section.tail} useCase={useCase} />
        </section>
      );
    case 'extensions':
      if (layout.extensionLines === null) return null;
      return (
        <section>
          <SectionHeading heading={section.heading} useCase={useCase} />
          <Prose source={section.lead} useCase={useCase} />
          <div className="gutter-row">
            <div className="col-start-2">
              <ExtensionLines lines={layout.extensionLines} useCase={useCase} />
            </div>
          </div>
          <Prose source={section.tail} useCase={useCase} />
        </section>
      );
    case 'markdown':
      return (
        <section>
          {section.heading !== null && <SectionHeading heading={section.heading} useCase={useCase} />}
          {section.unparsed && (
            <p data-find-skip className="gutter-row text-muted">
              <span className="col-start-2 text-[0.8em]">{messages.shownAsWritten(messages.unparsedReason(section.unparsed.reason))}</span>
            </p>
          )}
          <Prose source={section.markdown} useCase={useCase} keepsLineBreaks={section.unparsed !== null} />
        </section>
      );
  }
}

function SectionHeading({ heading, useCase, children }: { heading: string; useCase: UseCase; children?: ReactNode }) {
  return (
    <div className="gutter-row mt-[2.6em] mb-[0.8em] items-center border-b border-line pb-1.5">
      <div className="col-start-2 flex items-center gap-3">
        <h2 className="text-[1.25em] leading-normal font-semibold">
          <InlineMarkdown source={heading} document={useCase} />
        </h2>
        <span data-find-skip className="ml-auto">{children}</span>
      </div>
    </div>
  );
}

function Fields({ fields, useCase }: { fields: Field[]; useCase: UseCase }) {
  const messages = useMessages();
  return (
    <dl className="gutter-row">
      {fields.map((field, index) => (
        <div key={index} className="use-case-field col-start-2 min-w-0 py-[0.55em]">
          {field.label !== null && <dt className="font-semibold">{messages.fieldLabel(field.label)}</dt>}
          <dd className="markdown">
            {field.text !== '' && (
              <p>
                <InlineMarkdown source={field.text} document={useCase} />
              </p>
            )}
            {field.detail !== '' && <Markdown source={field.detail} document={useCase} />}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function Prose({ source, useCase, keepsLineBreaks = false }: { source: string; useCase: UseCase; keepsLineBreaks?: boolean }) {
  if (source === '') return null;
  return (
    <div className={`gutter-row py-2 ${keepsLineBreaks ? 'keep-line-breaks' : ''}`}>
      <div className="col-start-2 min-w-0">
        <Markdown source={source} document={useCase} />
      </div>
    </div>
  );
}
