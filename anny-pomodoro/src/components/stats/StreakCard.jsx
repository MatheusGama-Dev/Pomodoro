import { classNames } from "../../utils/classNames";

export function StreakCard({ streak, todayDone }) {
  const flames = streak >= 30 ? "🔥🔥🔥" : streak >= 7 ? "🔥🔥" : "🔥";
  const msg =
    streak >= 30
      ? "Consistência lendária 🏆"
      : streak >= 14
        ? "Você é imparável!"
        : streak >= 7
          ? "Uma semana ininterrupta!"
          : streak >= 3
            ? "Tá pegando fogo 🚀"
            : streak === 1
              ? "Continue amanhã pra manter!"
              : todayDone
                ? "Ótimo começo hoje!"
                : null;

  if (streak === 0 && !todayDone) {
    return (
      <div className="w-full rounded-2xl border border-dashed border-black/10 dark:border-white/10 p-4 text-center">
        <p className="text-2xl mb-1">🔥</p>
        <p className="text-sm font-semibold text-zinc-700 dark:text-zinc-200">Nenhuma sequência ainda</p>
        <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">Complete um foco hoje para começar!</p>
      </div>
    );
  }

  return (
    <div className="w-full rounded-2xl border border-amber-200 bg-gradient-to-br from-amber-50 to-orange-50 p-4 dark:border-amber-500/25 dark:from-amber-500/10 dark:to-orange-500/10">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wide text-amber-600 dark:text-amber-400">Sequência</p>
          <div className="mt-0.5 flex items-baseline gap-1.5">
            <span className="text-4xl font-bold tabular-nums text-amber-800 dark:text-amber-300 leading-none">{streak}</span>
            <span className="text-sm text-amber-700 dark:text-amber-400">dia{streak !== 1 ? "s" : ""}</span>
          </div>
          {msg && <p className="mt-1 text-xs text-amber-700 dark:text-amber-400 leading-snug">{msg}</p>}
        </div>
        <div className="text-4xl leading-none select-none shrink-0">{flames}</div>
      </div>
      {streak >= 7 && (
        <div className="mt-3 flex gap-1 flex-wrap">
          {[7, 14, 30, 60, 100].map((m) => (
            <span
              key={m}
              className={classNames(
                "rounded-full px-2 py-0.5 text-[10px] font-semibold border",
                streak >= m
                  ? "bg-amber-500 border-amber-500 text-white dark:bg-amber-400 dark:border-amber-400 dark:text-zinc-900"
                  : "border-amber-200 text-amber-400 dark:border-amber-500/30 dark:text-amber-600"
              )}
            >
              {m}d
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
