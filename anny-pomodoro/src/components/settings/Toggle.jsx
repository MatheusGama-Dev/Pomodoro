import { classNames } from "../../utils/classNames";

export function Toggle({ label, desc, value, onChange }) {
  return (
    <button
      onClick={() => onChange(!value)}
      className={classNames(
        "w-full rounded-2xl border p-3 sm:p-4 text-left shadow-sm transition",
        "border-black/10 bg-white hover:bg-black/5 active:scale-[0.99]",
        "dark:border-white/10 dark:bg-zinc-900 dark:hover:bg-white/10",
        value ? "ring-2 ring-black/20 dark:ring-white/20" : ""
      )}
      aria-pressed={value}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold">{label}</p>
          <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-300 leading-snug">{desc}</p>
        </div>
        <span
          className={classNames(
            "text-sm font-semibold shrink-0",
            value ? "text-zinc-900 dark:text-zinc-50" : "text-zinc-400 dark:text-zinc-500"
          )}
        >
          {value ? "On" : "Off"}
        </span>
      </div>
    </button>
  );
}
