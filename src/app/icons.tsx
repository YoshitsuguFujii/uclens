import type { ReactNode } from 'react';

function Icon({ width, children }: { width: number; children: ReactNode }) {
  return (
    <svg
      className="flex-none"
      width={width}
      height="12"
      viewBox={`0 0 ${width} 12`}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      aria-hidden
    >
      {children}
    </svg>
  );
}

export const BackIcon = () => (
  <Icon width={14}>
    <path d="M6 1 1.5 6 6 11M2 6h11" />
  </Icon>
);

export const ForwardIcon = () => (
  <Icon width={14}>
    <path d="M8 1l4.5 5L8 11M12 6H1" />
  </Icon>
);

export const DocumentIcon = () => (
  <Icon width={12}>
    <path strokeWidth="1.1" d="M2.5 1h5l2 2v8h-7ZM4.5 5h3M4.5 7.5h3" />
  </Icon>
);

export const DisclosureIcon = ({ isOpen }: { isOpen: boolean }) => (
  <Icon width={10}>
    <path fill="currentColor" stroke="none" d={isOpen ? 'M1.5 4 5 8.5 8.5 4Z' : 'M3 2.5 7.5 6 3 9.5Z'} />
  </Icon>
);
