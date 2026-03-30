import { useRef, useState } from "react";
import { classNames } from "../../utils/classNames";

export function PlanRow({ item, onToggle, onRename, onNotes, onDelete }) {
  const [openNotes, setOpenNotes] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(item.title);
  const inputRef = useRef(null);

  function startEdit() {
    setDraft(item.title);
    setEditing(true);
    setTimeout(() => {
      inputRef.current?.focus();
      inputRef.current?.select();
    }, 50);
  }

  function confirmEdit() {
    const trimmed = draft.trim();
    if (trimmed) onRename(trimmed);
    setEditing(false);
  }

  return (
    <div
      className={classNames(
        "rounded-2xl border bg-white shadow-sm dark:bg-zinc-950 transition",
        editing
          ? "border-zinc-400 dark:border-zinc-500 ring-2 ring-zinc-200 dark:ring-zinc-700"
          : "border-black/10 dark:border-white/10"
      )}
    >
      <div className="flex items-center gap-2 p-3">
        <button
          onClick={onToggle}
          className={classNames(
            "h-6 w-6 rounded-lg border flex items-center justify-center transition shrink-0",
            item.done
              ? "bg-zinc-900 border-zinc-900 text-white dark:bg-white dark:border-white dark:text-zinc-900"
              : "border-black/15 bg-white hover:bg-black/5 dark:border-white/15 dark:bg-zinc-950 dark:hover:bg-white/10"
          )}
          aria-label={item.done ? "Marcar como pendente" : "Marcar como concluído"}
        >
          {item.done && (
            <svg width="14" height="14" viewBox="0 0 24 24">
              <path fill="currentColor" d="M9 16.2l-3.5-3.5L4 14.2l5 5L20 8.2l-1.5-1.5z" />
            </svg>
          )}
        </button>

        {editing ? (
          <input
            ref={inputRef}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") confirmEdit();
              if (e.key === "Escape") setEditing(false);
            }}
            onBlur={confirmEdit}
            className="min-w-0 flex-1 rounded-xl border border-zinc-300 dark:border-zinc-600 bg-zinc-50 dark:bg-zinc-900 px-3 py-1.5 text-sm font-medium outline-none focus:ring-2 focus:ring-zinc-400 dark:focus:ring-zinc-500"
          />
        ) : (
          <span
            className={classNames(
              "min-w-0 flex-1 text-sm font-medium truncate",
              item.done ? "line-through text-zinc-400 dark:text-zinc-500" : "text-zinc-900 dark:text-zinc-50"
            )}
          >
            {item.title}
          </span>
        )}

        {editing ? (
          <button
            onClick={confirmEdit}
            className="shrink-0 rounded-xl bg-zinc-900 dark:bg-white px-3 py-1.5 text-xs font-semibold text-white dark:text-zinc-900 hover:opacity-80 transition"
          >
            Salvar
          </button>
        ) : (
          <button
            onClick={startEdit}
            className="shrink-0 h-8 w-8 rounded-xl border border-black/10 dark:border-white/10 bg-white dark:bg-zinc-900 flex items-center justify-center text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-50 hover:bg-black/5 dark:hover:bg-white/10 transition"
            title="Renomear tópico"
            aria-label="Editar nome"
          >
            <svg width="13" height="13" viewBox="0 0 24 24">
              <path
                fill="currentColor"
                d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75zM20.71 7.04a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75z"
              />
            </svg>
          </button>
        )}

        <button
          onClick={() => setOpenNotes((v) => !v)}
          className="shrink-0 rounded-xl px-2 py-1 text-xs text-zinc-500 dark:text-zinc-400 hover:bg-black/5 dark:hover:bg-white/10 transition"
        >
          {openNotes ? "Fechar" : "Notas"}
        </button>

        <button
          onClick={onDelete}
          className="shrink-0 h-8 w-8 rounded-xl flex items-center justify-center text-zinc-400 hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-950/30 dark:hover:text-red-400 transition"
          aria-label="Remover item"
        >
          <svg width="14" height="14" viewBox="0 0 24 24">
            <path fill="currentColor" d="M9,3V4H4V6H5V19A2,2 0 0,0 7,21H17A2,2 0 0,0 19,19V6H20V4H15V3H9M7,6H17V19H7V6Z" />
          </svg>
        </button>
      </div>

      {openNotes && (
        <div className="px-3 pb-3">
          <textarea
            value={item.notes || ""}
            onChange={(e) => onNotes(e.target.value)}
            placeholder="Anotações rápidas… (ex: pontos fracos, o que revisar, link de aula)"
            className="min-h-[80px] w-full resize-y rounded-2xl border border-black/10 bg-zinc-50 px-3 py-2 text-sm shadow-sm outline-none focus:ring-2 focus:ring-black/20 dark:border-white/10 dark:bg-zinc-900 dark:focus:ring-white/20"
          />
          <p className="mt-1 text-xs text-zinc-400 dark:text-zinc-500">Essas notas ficam salvas e ajudam muito na revisão.</p>
        </div>
      )}
    </div>
  );
}
