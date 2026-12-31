import type { ReactNode } from 'react';
import { DocumentIcon, GraphIcon } from './icons';
import { SegmentedControl } from './SegmentedControl';

export type GraphDisclosure = { isOpen: boolean; open: () => void; close: () => void };

export function ViewSwitch({ graph }: { graph: GraphDisclosure }) {
  return (
    <div data-find-skip className="flex flex-none print:hidden">
      <SegmentedControl
        label="本文とグラフの切り替え"
        options={[
          { value: 'text', label: <ViewLabel icon={<DocumentIcon />} name="本文" /> },
          { value: 'graph', label: <ViewLabel icon={<GraphIcon />} name="グラフ" /> },
        ]}
        selected={graph.isOpen ? 'graph' : 'text'}
        onSelect={(shown) => (shown === 'graph' ? graph.open() : graph.close())}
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
