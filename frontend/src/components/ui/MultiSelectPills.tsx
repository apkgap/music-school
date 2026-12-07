"use client";

interface MultiSelectPillsProps {
  idPrefix: string;
  options: readonly string[];
  selected: string[];
  onChange: (next: string[]) => void;
  disabled?: boolean;
}

export default function MultiSelectPills({
  idPrefix,
  options,
  selected,
  onChange,
  disabled = false,
}: MultiSelectPillsProps) {
  const selectedSet = new Set(selected);

  const toggle = (item: string) => {
    if (disabled) return;
    if (selectedSet.has(item)) {
      onChange(selected.filter((x) => x !== item));
    } else {
      onChange([...selected, item]);
    }
  };

  return (
    <div
      id={`${idPrefix}-pills`}
      className="music-school-multi-select-pills mt-1.5 flex flex-wrap gap-1.5"
    >
      {options.map((opt, idx) => {
        const active = selectedSet.has(opt);
        return (
          <button
            key={opt}
            id={`${idPrefix}-pill-${idx}`}
            type="button"
            disabled={disabled}
            aria-pressed={active}
            onClick={() => toggle(opt)}
            className={`music-school-multi-select-pills__btn inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs lg:text-sm font-normal transition ${
              active
                ? "border-[#1b84ff] bg-[#1b84ff] text-white"
                : "border-[#1e2028] bg-[#16181f] text-[#f5f5f5] hover:border-[#1b84ff]/60"
            } disabled:opacity-50`}
          >
            {active && (
              <i id={`music-school-multi-select-pills-icon-${idx}`} className="music-school-multi-select-pills__icon ri-check-line text-xs lg:text-sm" aria-hidden="true" />
            )}
            {opt}
          </button>
        );
      })}
    </div>
  );
}
