"use client";
import { useState } from "react";
import { IconWarning } from "@/components/ui/icons";

// O plano foi salvo em outra aba ou aparelho depois que esta tela o carregou.
export default function ConflictDialog({ planName, onKeepMine, onUseServer }) {
  const [busy, setBusy] = useState(false);
  const keepMine = async () => {
    setBusy(true);
    await onKeepMine();
    setBusy(false);
  };

  return (
    <div
      className="!mt-0 fixed inset-0 z-[80] flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="conflict-title"
      aria-describedby="conflict-text"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-700 dark:bg-slate-900">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700 dark:bg-amber-950/50 dark:text-amber-400">
            <IconWarning className="h-5 w-5" />
          </div>
          <div>
            <h3 id="conflict-title" className="text-base font-bold tracking-tight text-slate-900 dark:text-white">
              Este plano mudou em outro lugar
            </h3>
            <p id="conflict-text" className="mt-1 text-sm text-slate-600 dark:text-slate-300">
              &ldquo;{planName}&rdquo; foi salvo em outra aba ou aparelho. Suas últimas alterações nesta tela ainda não
              foram salvas. Qual versão você quer manter?
            </p>
          </div>
        </div>

        <div className="mt-4 space-y-2">
          <button
            type="button"
            disabled={busy}
            onClick={onUseServer}
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-left text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            Carregar a versão mais nova
            <span className="mt-0.5 block text-[11px] font-normal text-slate-500 dark:text-slate-400">
              Descarta as alterações desta tela que não foram salvas.
            </span>
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={keepMine}
            className="w-full rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-left text-sm font-semibold text-amber-800 hover:bg-amber-100 disabled:opacity-60 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-300 dark:hover:bg-amber-950/50 transition-colors"
          >
            Manter a minha versão
            <span className="mt-0.5 block text-[11px] font-normal opacity-80">
              Substitui o que foi salvo no outro lugar.
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
