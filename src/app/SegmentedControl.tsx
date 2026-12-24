type SegmentedControlProps<Value extends string> = {
  label: string;
  options: { value: Value; label: string }[];
  selected: Value;
  onSelect: (value: Value) => void;
  fillsWidth?: boolean;
};

export function SegmentedControl<Value extends string>({ label, options, selected, onSelect, fillsWidth = false }: SegmentedControlProps<Value>) {
  return (
    <span
      role="group"
      aria-label={label}
      className={`${fillsWidth ? 'flex *:flex-1 *:text-center' : 'inline-flex'} overflow-hidden rounded-md border border-line bg-surface text-xs leading-normal font-normal`}
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === selected}
          className="px-2.5 py-0.5 text-muted not-first:border-l not-first:border-line aria-pressed:bg-selected aria-pressed:text-ink"
          onClick={() => onSelect(option.value)}
        >
          {option.label}
        </button>
      ))}
    </span>
  );
}
