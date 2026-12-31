"use client";
import { brl, fmtDate, monthLabel } from "@/lib/finance.mjs";
import { IconX } from "@/components/ui/icons";

// Confirmação de exclusão de uma ocorrência (receita ou despesa).
// onRemove(itemId, scope): scope = "single" (só este mês) | "forward" (este e os próximos).
export default function DeleteItemDialog({ occ, onRemove, onClose }) {
  const repeats = occ.recurring || occ.installments > 1;
  const remove = (scope) => {
    onRemove(occ.itemId, scope);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-item-title"
    >
      <button
        type="button"
        className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm"
        aria-label="Fechar"
        onClick={onClose}
      />
      <div className="relative z-10 w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-700 dark:bg-slate-900">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-600 dark:bg-rose-950/50 dark:text-rose-400">
            <IconX className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h3 id="delete-item-title" className="text-base font-bold tracking-tight text-slate-900 dark:text-white">
              Remover lançamento
            </h3>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
              <span className="font-semibold text-slate-800 dark:text-slate-100">{occ.description}</span>
              {` (${fmtDate(occ.month, occ.day)}, ${brl(occ.amount)})`}
            </p>
            <p className="mt-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              {repeats && "Escolha como deseja remover. "}Você poderá desfazer por 10 segundos.
            </p>
          </div>
        </div>

        <div className="mt-4 space-y-2">
          <button
            type="button"
            onClick={() => remove("single")}
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-left text-sm font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            {repeats ? "Remover só este mês" : "Remover"}
            <span className="mt-0.5 block text-[11px] font-normal text-slate-500 dark:text-slate-400">
              Exclui apenas este lançamento em {monthLabel(occ.month)}.
            </span>
          </button>
          {repeats && (
            <button
              type="button"
              onClick={() => remove("forward")}
              className="w-full rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-left text-sm font-semibold text-rose-700 hover:bg-rose-100 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-300 dark:hover:bg-rose-950/50 transition-colors"
            >
              Remover este e os próximos
              <span className="mt-0.5 block text-[11px] font-normal text-rose-600/80 dark:text-rose-300/80">
                Os meses anteriores são mantidos.
              </span>
            </button>
          )}
        </div>

        <div className="mt-4 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl px-3 py-2 text-xs font-semibold text-slate-500 hover:bg-slate-100 hover:text-slate-700 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200 transition-colors"
          >
            Cancelar
          </button>
        </div>
      </div>
    </div>
  );
}
