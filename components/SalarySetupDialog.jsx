"use client";
import { useState } from "react";
import { brl, monthLabel, salaryAt } from "@/lib/finance.mjs";
import { salaryCandidates } from "@/lib/plan-schema.mjs";
import { IconBriefcase } from "@/components/ui/icons";

// Pergunta feita uma vez por plano antigo: qual receita já é o salário (para não contar em dobro).
export default function SalarySetupDialog({ plan, months, today, onChooseIncome, onStartSalary, onSkip, onLater }) {
  const candidates = salaryCandidates(plan);
  const current = salaryAt(plan, today);
  const [choice, setChoice] = useState(candidates[0]?.id ?? "new");
  const [form, setForm] = useState({
    gross: String(current.gross),
    net: String(current.net),
    day: "5",
    from: today,
  });
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  const submit = (e) => {
    e.preventDefault();
    if (choice === "new") onStartSalary(form);
    else if (choice === "none") onSkip();
    else onChooseIncome(choice);
  };

  const option = (value, title, detail) => (
    <label
      key={value}
      className={`flex cursor-pointer items-start gap-2.5 rounded-xl border p-3 text-sm transition-colors ${
        choice === value
          ? "border-indigo-500 bg-indigo-50/60 dark:border-indigo-500 dark:bg-indigo-950/30"
          : "border-slate-200 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
      }`}
    >
      <input
        type="radio"
        name="salary-choice"
        value={value}
        checked={choice === value}
        onChange={() => setChoice(value)}
        className="mt-1 accent-indigo-600"
      />
      <span>
        <span className="font-semibold text-slate-900 dark:text-white">{title}</span>
        <span className="block text-xs text-slate-500 dark:text-slate-400">{detail}</span>
      </span>
    </label>
  );

  return (
    <div
      className="!mt-0 fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="salary-setup-title"
    >
      <form
        onSubmit={submit}
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-700 dark:bg-slate-900"
      >
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400">
            <IconBriefcase className="h-5 w-5" />
          </span>
          <div>
            <h3 id="salary-setup-title" className="text-base font-bold text-slate-900 dark:text-white">
              Qual receita é o seu salário?
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              Agora o salário entra sozinho todo mês. Em &ldquo;{plan.name}&rdquo;, escolha a receita que já é o salário,
              para ele não ser contado em dobro.
            </p>
          </div>
        </div>

        <div className="mt-4 space-y-2">
          {candidates.map((i) =>
            option(i.id, i.description, `${brl(i.amount)}, dia ${i.day}. Passa a repetir todo mês, sem data final.`)
          )}
          {option("new", candidates.length ? "Nenhuma dessas: lançar um salário novo" : "Lançar o salário todo mês", "Entra a partir do mês que você escolher.")}
          {choice === "new" && (
            <div className="grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-3 text-xs dark:bg-slate-800/50">
              <label>
                <span className="mb-1 block font-semibold">Líquido (R$)</span>
                <input className="field" type="number" min="0.01" step="0.01" required value={form.net} onChange={set("net")} />
              </label>
              <label>
                <span className="mb-1 block font-semibold">Bruto (R$)</span>
                <input className="field" type="number" min="0" step="0.01" value={form.gross} onChange={set("gross")} />
              </label>
              <label>
                <span className="mb-1 block font-semibold">Dia do pagamento</span>
                <input className="field" type="number" min="1" max="31" required value={form.day} onChange={set("day")} />
              </label>
              <label>
                <span className="mb-1 block font-semibold">A partir de</span>
                <select className="field" value={form.from} onChange={set("from")}>
                  {months.map((m) => (
                    <option key={m} value={m}>{monthLabel(m)}</option>
                  ))}
                </select>
              </label>
            </div>
          )}
          {option("none", "Não lançar salário neste plano", "Você pode ativar depois em Salário, Alterar.")}
        </div>

        <p className="mt-3 text-[11px] text-slate-500 dark:text-slate-400">
          Se o plano tiver 13º, as parcelas passam a acompanhar esse salário. Uma cópia do plano como estava fica guardada
          em Dados &amp; Backup.
        </p>

        <div className="mt-4 flex justify-end gap-2">
          <button
            type="button"
            onClick={onLater}
            className="rounded-xl px-4 py-2 text-xs font-semibold text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            Decidir depois
          </button>
          <button type="submit" className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700">
            Confirmar
          </button>
        </div>
      </form>
    </div>
  );
}
