import type { ReactNode } from 'react';

function Icon({ width, scale = 1, children }: { width: number; scale?: number; children: ReactNode }) {
  return (
    <svg
      className="flex-none"
      width={width * scale}
      height={12 * scale}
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

export const DocumentIcon = ({ scale }: { scale?: number }) => (
  <Icon width={12} scale={scale}>
    <path strokeWidth="1.1" strokeLinecap="round" strokeLinejoin="round" d="M3.5 1h4l2 2v7a1 1 0 0 1-1 1h-5a1 1 0 0 1-1-1V2a1 1 0 0 1 1-1ZM4.5 5h3M4.5 7.5h3" />
  </Icon>
);

export const TagIcon = () => (
  <Icon width={12}>
    <path strokeWidth="1.1" strokeLinejoin="round" d="M1.5 1.5H6L10.8 6.3 6.3 10.8 1.5 6ZM4 4h.01" />
  </Icon>
);

export const DisclosureIcon = ({ isOpen }: { isOpen: boolean }) => (
  <Icon width={10}>
    <path fill="currentColor" stroke="none" d={isOpen ? 'M1.5 4 5 8.5 8.5 4Z' : 'M3 2.5 7.5 6 3 9.5Z'} />
  </Icon>
);

export const FindIcon = () => (
  <Icon width={12}>
    <path d="M8.5 5A3.5 3.5 0 1 1 1.5 5a3.5 3.5 0 0 1 7 0ZM7.6 7.6 11 11" />
  </Icon>
);

export const ExportIcon = () => (
  <Icon width={12}>
    <path d="M6 7.5V1.2M3.6 3.4 6 1l2.4 2.4M1.5 6.5V11h9V6.5" />
  </Icon>
);

export const GraphIcon = () => (
  <Icon width={12}>
    <path strokeWidth="1.2" d="M4.6 4.1 7 7.4M7.6 2.6 5 2.8M5 2.8a1.7 1.7 0 1 1-3.4 0 1.7 1.7 0 0 1 3.4 0ZM10.4 2.4a1.4 1.4 0 1 1-2.8 0 1.4 1.4 0 0 1 2.8 0ZM9.8 9a1.9 1.9 0 1 1-3.8 0 1.9 1.9 0 0 1 3.8 0Z" />
  </Icon>
);

export const HierarchyIcon = () => (
  <Icon width={12}>
    <path strokeWidth="1.2" d="M4.4 1.4h3.2v2.8H4.4zM1 7.8h3.2v2.8H1zM7.8 7.8H11v2.8H7.8zM6 4.2V6M2.6 7.8V6h6.8v1.8" />
  </Icon>
);

export const PreviousMatchIcon = () => (
  <Icon width={12}>
    <path d="M2 8l4-4 4 4" />
  </Icon>
);

export const NextMatchIcon = () => (
  <Icon width={12}>
    <path d="M2 4l4 4 4-4" />
  </Icon>
);

export const RemoveIcon = () => (
  <Icon width={8}>
    <path strokeWidth="1.2" d="M1.5 3.5l5 5M6.5 3.5l-5 5" />
  </Icon>
);

export const CloseIcon = () => (
  <Icon width={12}>
    <path d="M2.5 2.5l7 7M9.5 2.5l-7 7" />
  </Icon>
);
