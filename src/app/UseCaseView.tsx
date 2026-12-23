import { useMemo, type ReactNode } from 'react';
import { layOutScenario, type ScenarioLayout, type ScenarioView } from '../core/scenario';
import { fieldsOf, type Field, type Section, type UseCase } from '../core/model';
import { ExtensionLines, ScenarioFlow, type BranchDisclosure } from './Scenario';
import { headlineFields } from './headlineFields';
import { LevelMark, LEVELS } from './level';
import { InlineMarkdown, Markdown } from './Markdown';
import { SegmentedControl } from './SegmentedControl';

export type UseCaseViewProps = {
  useCase: UseCase;
  view: ScenarioView;
  onViewChange: (view: ScenarioView) => void;
  disclosure: BranchDisclosure;
};

export function UseCaseView({ useCase, view, onViewChange, disclosure }: UseCaseViewProps) {
  const layout = useMemo(() => layOutScenario(useCase, view), [useCase, view]);
  const headline = headlineFields(useCase);
  return (
    <article className="min-w-0">
      <header className="gutter-row mb-3">
        <div className="col-start-2">
          <div className="text-[0.8em] text-muted tabular-nums">{useCase.id}</div>
          <h1 className="mb-2 text-[1.6em] leading-normal font-semibold">{useCase.title}</h1>
          <Headline useCase={useCase} fields={headline} />
        </div>
      </header>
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

function Headline({ useCase, fields }: { useCase: UseCase; fields: Field[] }) {
  const level = fields.find(({ role }) => role === 'level');
  const primaryActor = fields.find(({ role }) => role === 'primaryActor');
  const hasScopeField = fieldsOf(useCase.sections).some(({ role }) => role === 'scope');
  return (
    <div className="flex flex-wrap items-center gap-x-4 text-[0.8em] text-muted">
      {(level || useCase.level) && (
        <span className={`inline-flex items-center gap-1.5 ${useCase.level ? LEVELS[useCase.level].color : ''}`}>
          <LevelMark level={useCase.level} />
          {level ? <InlineMarkdown source={level.text} document={useCase} /> : useCase.level && LEVELS[useCase.level].label}
        </span>
      )}
      {primaryActor && (
        <span>
          {primaryActor.label}: <InlineMarkdown source={primaryActor.text} document={useCase} />
        </span>
      )}
      {!hasScopeField && <span>スコープ: {useCase.scope.name}</span>}
    </div>
  );
}

function SectionView({ section, layout, useCase, view, onViewChange, disclosure }: UseCaseViewProps & { section: Section; layout: ScenarioLayout }) {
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
                label="シナリオの見せ方"
                options={[
                  { value: 'flow', label: 'フロー' },
                  { value: 'source', label: '原文の並び' },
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
            <p className="gutter-row text-muted">
              <span className="col-start-2 text-[0.8em]">枝の形にできないため、原文のまま表示しています（{section.unparsed.reason}）</span>
            </p>
          )}
          <Prose source={section.markdown} useCase={useCase} keepsLineBreaks={section.unparsed !== null} />
        </section>
      );
  }
}

function SectionHeading({ heading, useCase, children }: { heading: string; useCase: UseCase; children?: ReactNode }) {
  return (
    <HeadingRow>
      <h2 className={HEADING_TEXT}>
        <InlineMarkdown source={heading} document={useCase} />
      </h2>
      <span className="ml-auto">{children}</span>
    </HeadingRow>
  );
}

function Fields({ fields, useCase }: { fields: Field[]; useCase: UseCase }) {
  return (
    <dl>
      {fields.map((field, index) => (
        <div key={index}>
          <dt>
            <HeadingRow>
              <span className={HEADING_TEXT}>{field.label}</span>
            </HeadingRow>
          </dt>
          <dd className="gutter-row">
            <div className="markdown col-start-2 min-w-0">
              {field.text !== '' && (
                <p>
                  <InlineMarkdown source={field.text} document={useCase} />
                </p>
              )}
              {field.detail !== '' && <Markdown source={field.detail} document={useCase} />}
            </div>
          </dd>
        </div>
      ))}
    </dl>
  );
}

const HEADING_TEXT = 'text-[1.25em] leading-normal font-semibold';

function HeadingRow({ children }: { children: ReactNode }) {
  return (
    <div className="gutter-row mt-[2.6em] mb-[0.8em] items-center border-b border-line pb-1.5">
      <div className="col-start-2 flex items-center gap-3">{children}</div>
    </div>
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
