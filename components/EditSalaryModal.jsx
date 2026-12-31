"use client";
import { useState } from "react";
import { brl, has13th, monthLabel, salaryAt, salaryItem } from "@/lib/finance.mjs";
import { IconBriefcase, IconX } from "@/components/ui/icons";

export default function EditSalaryModal({ plan, months, month, onSave, onRemoveStep, onClose }) {
  const initial = salaryAt(plan, month);
  const [gross, setGross] = useState(String(initial.gross));
  const [net, setNet] = useState(String(initial.net));
  const [day, setDay] = useState(String(salaryItem(plan)?.day ?? 5));
  const [from, setFrom] = useState(month);
  const steps = plan.salary?.steps || [];

  const handleSubmit = (e) => {
    e.preventDefault();
    const [g, n] = [parseFloat(gross) || 0, parseFloat(net) || 0];
    if (g < 0 || n < 0) return;
    onSave({ from, gross: g, net: n, day: parseInt(day, 10) || 5 });
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="!mt-0 fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm animate-fade-in"
      onClick={onClose}
    >
      <div
        className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400">
              <IconBriefcase className="h-5 w-5" />
            </span>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Editar Salário do Plano
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Plano ativo: <strong>{plan.name}</strong>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <IconX className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Salário Bruto (R$)
            </label>
            <input
              type="number"
              min="0"
              step="0.01"
              required
              value={gross}
              onChange={(e) => setGross(e.target.value)}
              placeholder="Ex.: 4500,00"
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-bold text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
            <span className="mt-1 block text-[11px] text-slate-400">
              Usado para estimar a 1ª parcela do 13º salário (50% do bruto).
            </span>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Salário Líquido Mensal (R$)
            </label>
            <input
              type="number"
              min="0"
              step="0.01"
              required
              value={net}
              onChange={(e) => setNet(e.target.value)}
              placeholder="Ex.: 3800,00"
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-bold text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
            <span className="mt-1 block text-[11px] text-slate-400">
              Entra sozinho nas receitas, todo mês.
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Dia do pagamento
              <input className="field mt-1" type="number" min="1" max="31" required value={day} onChange={(e) => setDay(e.target.value)} />
            </label>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Vale a partir de
              <select className="field mt-1" value={from} onChange={(e) => setFrom(e.target.value)}>
                {months.map((m) => (
                  <option key={m} value={m}>{monthLabel(m)}</option>
                ))}
              </select>
            </label>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Os valores dos meses anteriores não mudam; o dia do pagamento vale para todos.
            {has13th(plan) && " As parcelas do 13º acompanham o novo salário."}
          </p>

          {steps.length > 0 && (
            <div className="rounded-xl border border-slate-200 p-3 text-xs dark:border-slate-700">
              <div className="mb-1.5 font-semibold text-slate-700 dark:text-slate-300">Valores do salário</div>
              <ul className="max-h-32 space-y-1 overflow-y-auto">
                {steps.map((s, i) => (
                  <li key={s.from} className="flex items-center justify-between gap-2 text-slate-600 dark:text-slate-300">
                    <span>
                      Desde {monthLabel(s.from)}: <strong className="tabular-nums">{brl(s.net)}</strong>{" "}
                      <span className="text-slate-400">(bruto {brl(s.gross)})</span>
                    </span>
                    {i > 0 && (
                      <button
                        type="button"
                        onClick={() => onRemoveStep(s.from)}
                        aria-label={`Remover valor de ${monthLabel(s.from)}`}
                        title="Remover: volta a valer o valor anterior"
                        className="rounded-md p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50"
                      >
                        <IconX className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-indigo-700 disabled:opacity-50"
            >
              Salvar Salário
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
