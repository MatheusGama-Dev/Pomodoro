import { useEffect, useState } from "react";
import { classNames } from "../../utils/classNames";

export function Toast({ show, title, message, onClose }) {
  const [progress, setProgress] = useState(100);
  const duration = 4200;

  useEffect(() => {
    if (!show) {
      setProgress(100);
      return;
    }

    setProgress(100);
    const start = Date.now();
    const interval = setInterval(() => {
      const elapsed = Date.now() - start;
      const pct = Math.max(0, 100 - (elapsed / duration) * 100);
      setProgress(pct);
      if (pct <= 0) clearInterval(interval);
    }, 30);

    const t = setTimeout(onClose, duration);
    return () => {
      clearTimeout(t);
      clearInterval(interval);
    };
  }, [show, onClose]);

  const isSuccess = /conclu|sessão|foco|pausa|aplicad|preset|adicionad/i.test(title);
  const isWarning = /limpo|removid/i.test(title);

  return (
    <div
      className={classNames(
        "fixed left-1/2 top-5 z-50 w-[92%] max-w-sm -translate-x-1/2 transition-all duration-500",
        show
          ? "opacity-100 translate-y-0 scale-100"
          : "pointer-events-none opacity-0 -translate-y-4 scale-95"
      )}
      role="status"
      aria-live="polite"
    >
      <div className="relative overflow-hidden rounded-2xl shadow-2xl border border-white/20 bg-zinc-900 dark:bg-zinc-800 text-white">
        <div className="flex items-center gap-3 px-4 py-3.5">
          <div
            className={classNames(
              "h-8 w-8 shrink-0 rounded-xl flex items-center justify-center text-base",
              isWarning ? "bg-amber-500/20 text-amber-300" : "bg-emerald-500/20 text-emerald-300"
            )}
          >
            {isWarning ? "⚠️" : "✓"}
          </div>

          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold leading-tight text-white">{title}</p>
            {message && <p className="mt-0.5 text-xs text-zinc-300 leading-snug">{message}</p>}
          </div>

          <button
            onClick={onClose}
            className="ml-1 h-7 w-7 shrink-0 rounded-lg flex items-center justify-center text-zinc-400 hover:text-white hover:bg-white/10 transition text-xs"
            aria-label="Fechar"
          >
            ✕
          </button>
        </div>

        <div className="h-0.5 w-full bg-white/10">
          <div
            className={classNames("h-full transition-all ease-linear", isWarning ? "bg-amber-400" : "bg-emerald-400")}
            style={{ width: `${progress}%`, transitionDuration: "30ms" }}
          />
        </div>
      </div>
    </div>
  );
}
