export function DurationField({ label, value, onChange, disabled, max = 90 }) {
  const displayLabel =
    value >= 60
      ? `${Math.floor(value / 60)}h${value % 60 > 0 ? ` ${value % 60}min` : ""}`
      : `${value} min`;

  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-xs font-medium text-zinc-600 dark:text-zinc-300">{label}</span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={disabled || value <= 1}
          onClick={() => onChange(Math.max(1, value - 1))}
          className="h-10 w-10 shrink-0 rounded-xl border border-black/10 bg-white text-xl font-bold transition hover:bg-black/5 active:scale-95 disabled:opacity-40 dark:border-white/10 dark:bg-zinc-950 dark:hover:bg-white/10 flex items-center justify-center select-none"
        >
          −
        </button>
        <span className="flex-1 text-center text-sm font-bold tabular-nums">{displayLabel}</span>
        <button
          type="button"
          disabled={disabled || value >= max}
          onClick={() => onChange(Math.min(max, value + 1))}
          className="h-10 w-10 shrink-0 rounded-xl border border-black/10 bg-white text-xl font-bold transition hover:bg-black/5 active:scale-95 disabled:opacity-40 dark:border-white/10 dark:bg-zinc-950 dark:hover:bg-white/10 flex items-center justify-center select-none"
        >
          +
        </button>
      </div>
      <input
        type="range"
        min={1}
        max={max}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-zinc-900 dark:accent-white disabled:opacity-40 cursor-pointer"
      />
    </div>
  );
}
