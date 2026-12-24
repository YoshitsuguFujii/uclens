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
    <path strokeWidth="1.1" d="M2.5 1h5l2 2v8h-7ZM4.5 5h3M4.5 7.5h3" />
  </Icon>
);

export const FolderIcon = () => (
  <Icon width={13}>
    <path strokeWidth="1.1" d="M1 2.5h3.8l1.2 1.5h6v6.5H1Z" />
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
