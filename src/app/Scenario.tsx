import type { CSSProperties, MouseEvent } from 'react';
import type { ExtensionLine, Step, UseCase } from '../core/model';
import type { Branch, ScenarioLayout } from '../core/scenario';
import { togglesBranch } from './branches';
import { InlineMarkdown, Markdown } from './Markdown';
import { useMessages } from './MessagesContext';

export type BranchDisclosure = { isOpen: (branchId: string) => boolean; toggle: (branchId: string) => void };

type ScenarioFlowProps = {
  steps: Step[];
  branches: ScenarioLayout['branches'];
  useCase: UseCase;
  disclosure: BranchDisclosure;
};

export function ScenarioFlow({ steps, branches, useCase, disclosure }: ScenarioFlowProps) {
  const messages = useMessages();
  return (
    <>
      <ol>
        {steps.map((step) => {
          const stepBranches = branches?.atStep.get(step.number);
          return (
            <li key={step.number} data-step={step.number} className={`gutter-row pb-[0.7em] ${branches ? 'flow-step' : ''}`}>
              <span className={`z-1 justify-self-end pr-3 tabular-nums ${branches ? 'pt-[calc((1lh-(--spacing(6)))/2)]' : ''}`}>
                {branches ? (
                  <span className="grid size-6 place-items-center rounded-full border-[1.5px] border-accent bg-surface text-xs font-semibold text-accent">
                    {/* flex・grid やボタンの直下に文字を置くと、WebKit は、その文字に検索の色を付けない */}
                    <span>{step.number}</span>
                  </span>
                ) : (
                  <span className="font-semibold text-muted">{step.number}.</span>
                )}
              </span>
              <div className="min-w-0">
                <NumberedText line={step} useCase={useCase} />
                {stepBranches && <BranchList list={stepBranches} useCase={useCase} disclosure={disclosure} />}
              </div>
            </li>
          );
        })}
      </ol>
      {branches && branches.atAnyStep.length > 0 && (
        <div className="gutter-row mt-2 border-t border-dashed border-line pt-3">
          <div className="col-start-2 min-w-0">
            <div data-find-skip className="font-semibold">{messages.atAnyStep}</div>
            <BranchList list={branches.atAnyStep} useCase={useCase} disclosure={disclosure} />
          </div>
        </div>
      )}
    </>
  );
}

function BranchList({ list, useCase, disclosure }: { list: Branch[]; useCase: UseCase; disclosure: BranchDisclosure }) {
  const longestIdLength = Math.max(...list.map(({ condition }) => condition.id.length));
  return (
    <ul className="my-1 ml-[3px]" style={{ '--branch-id-width': `max(1.8em, ${longestIdLength}ch)` } as CSSProperties}>
      {list.map((branch) => (
        <li key={branch.condition.id} className="branch">
          <BranchView branch={branch} useCase={useCase} disclosure={disclosure} />
        </li>
      ))}
    </ul>
  );
}

function BranchView({ branch: { condition, lines }, useCase, disclosure }: { branch: Branch; useCase: UseCase; disclosure: BranchDisclosure }) {
  const isOpen = disclosure.isOpen(condition.id);
  const handleClick = (event: MouseEvent) => {
    if (event.target instanceof Element && togglesBranch(event.target, window.getSelection())) disclosure.toggle(condition.id);
  };
  return (
    <div className={`rounded-md text-[0.94em] ${isOpen ? 'bg-branch-surface pb-2' : ''}`}>
      <div
        data-extension={condition.id}
        className={`flex items-baseline gap-2 rounded-md px-2 py-px hover:bg-branch-surface ${isOpen ? 'font-semibold' : ''}`}
        onClick={handleClick}
      >
        <button type="button" aria-expanded={isOpen} className="min-w-(--branch-id-width) flex-none font-semibold text-branch tabular-nums">
          <span>{condition.id}</span>
        </button>
        <div className="min-w-0">
          <InlineMarkdown source={condition.text} document={useCase} />
        </div>
      </div>
      {/* 閉じていても、中を検索で探せて、紙には出るように、DOM に置く */}
      <div data-branch={condition.id} data-closed={isOpen ? undefined : ''} className={`pr-2.5 pl-1 ${isOpen ? '' : 'hidden print:block'}`}>
        {condition.detail !== '' && (
          <div className="pl-[3.4em]">
            <Markdown source={condition.detail} document={useCase} />
          </div>
        )}
        <ExtensionLines lines={lines} useCase={useCase} />
      </div>
    </div>
  );
}

export function ExtensionLines({ lines, useCase }: { lines: ExtensionLine[]; useCase: UseCase }) {
  const shallowest = Math.min(...lines.map(({ depth }) => depth));
  return lines.map((line, index) => {
    const isCondition = line.kind === 'condition';
    return (
      <div
        key={line.id}
        data-extension={line.id}
        className={`flex ${line.depth === 0 && index > 0 ? 'mt-4' : ''}`}
        style={{ paddingLeft: `${(line.depth - shallowest) * 1.5}em` }}
      >
        <span className={`min-w-[3.4em] flex-none pr-3 text-right tabular-nums ${isCondition ? 'text-branch' : 'text-muted'}`}>
          {line.id}
        </span>
        <div className={`min-w-0 ${isCondition ? 'font-semibold' : ''}`}>
          <NumberedText line={line} useCase={useCase} />
        </div>
      </div>
    );
  });
}

function NumberedText({ line, useCase }: { line: Step | ExtensionLine; useCase: UseCase }) {
  return (
    <>
      {/* 文を、枝の一覧や続きの段落と同じ要素の直下に並べると、WebKit は、その文に検索の色を付けない */}
      <div>
        <InlineMarkdown source={line.text} document={useCase} />
      </div>
      {line.detail !== '' && <Markdown source={line.detail} document={useCase} />}
    </>
  );
}
