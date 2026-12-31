import type { ReactNode } from 'react';
import { DocumentIcon, GraphIcon, HierarchyIcon } from './icons';
import { SegmentedControl } from './SegmentedControl';

export type DocumentPane = 'text' | 'graph' | 'hierarchy';
export type PaneChoice = { shown: DocumentPane; show: (pane: DocumentPane) => void; hasHierarchy: boolean };

export function ViewSwitch({ choice: { shown, show, hasHierarchy } }: { choice: PaneChoice }) {
  return (
    <div data-find-skip className="flex flex-none print:hidden">
      <SegmentedControl
        label="本文と図の切り替え"
        options={[
          { value: 'text', label: <ViewLabel icon={<DocumentIcon />} name="本文" /> },
          ...(hasHierarchy ? [{ value: 'hierarchy' as const, label: <ViewLabel icon={<HierarchyIcon />} name="階層" /> }] : []),
          { value: 'graph', label: <ViewLabel icon={<GraphIcon />} name="グラフ" /> },
        ]}
        selected={shown}
        onSelect={show}
      />
    </div>
  );
}

function ViewLabel({ icon, name }: { icon: ReactNode; name: string }) {
  return (
    <span className="-mx-1 flex items-center gap-[3px]">
      {icon}
      {name}
    </span>
  );
}
