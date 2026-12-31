"use client";
import { useState } from "react";
import { brl, daysInMonth, fmtDate } from "@/lib/finance.mjs";
import AmountCell from "./AmountCell";
import DeleteItemDialog from "./DeleteItemDialog";
import { IconPencil, IconX, IconSparkles, IconWarning, IconMoney } from "@/components/ui/icons";

export default function IncomeList({
  month,
  incomes,
  onEditAmount,
  onEditItem,
  onAddIncome,
  onRemove,
  onGenerate13th,
}) {
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState({});
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [form, setForm] = useState({
    description: "",
    amount: "",
    date: "",
    recurrence: "once",
    note: "",
  });

  const date = form.date && form.date.startsWith(month) ? form.date : `${month}-01`;

  const submit = (e) => {
    e.preventDefault();
    const amount = parseFloat(String(form.amount).replace(",", "."));
    if (!form.description.trim() || !(amount > 0)) return;

    if (onAddIncome) {
      onAddIncome({
        description: form.description.trim(),
        amount,
        date,
        recurrence: form.recurrence,
        note: form.note,
      });
    }

    setForm({ description: "", amount: "", date: "", recurrence: "once", note: "" });
    setShowForm(false);
  };

  const total = incomes.reduce((s, o) => s + o.amount, 0);
  const isVariable = (o) => o.note?.toLowerCase().includes("vari");

  const openEdit = (o) => {
    setEditingId(o.key);
    setEditForm({
      description: o.description,
      amount: String(o.amount),
      day: String(o.day),
      note: o.note || "",
    });
  };

  const saveEdit = (o) => {
    if (onEditItem && editForm.description?.trim()) {
      const amount = parseFloat(String(editForm.amount).replace(",", "."));
      const day = parseInt(editForm.day, 10);
      onEditItem(o, {
        description: editForm.description.trim(),
        amount: Number.isFinite(amount) && amount >= 0 ? amount : o.amount,
        day: Number.isFinite(day) ? Math.min(Math.max(day, 1), 31) : o.day,
        note: editForm.note.trim() || undefined,
      });
    }
    setEditingId(null);
  };

  return (
    <div className="card overflow-hidden">
      <div className="flex flex-col gap-3 border-b border-slate-200/60 px-4 py-4 dark:border-slate-800 sm:flex-row sm:items-start sm:justify-between sm:px-5">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-emerald-600 dark:text-emerald-400"><IconMoney className="h-5 w-5" /></span>
            <h2 className="text-base font-bold tracking-tight">
              Entradas / Receitas do Mês
            </h2>
            <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300 tabular-nums">
              {incomes.length}
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Salários, reembolsos e outras entradas. Clique no valor para editar.
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {onGenerate13th && (
            <button
              type="button"
              onClick={onGenerate13th}
              className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-700 hover:bg-amber-100 dark:border-amber-800/50 dark:bg-amber-950/30 dark:text-amber-300 dark:hover:bg-amber-900/50 transition-colors flex items-center gap-1.5"
              title="Adicionar 1ª parcela em Novembro e 2ª em Dezembro"
            >
              <IconSparkles className="h-3.5 w-3.5" /> Adicionar 13º (Nov/Dez)
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowForm(!showForm)}
            className="rounded-xl bg-teal-600 px-3 py-2 text-xs font-semibold text-white hover:bg-teal-700 dark:bg-teal-700 dark:hover:bg-teal-600 transition-colors shadow-xs"
          >
            {showForm ? "Fechar" : "+ Nova Receita"}
          </button>
        </div>
      </div>

      {/* Dica sobre o 13º */}
      {onGenerate13th && <div className="px-4 sm:px-5 py-2 bg-amber-50/50 dark:bg-amber-950/20 border-b border-amber-100 dark:border-amber-900/30 text-[11px] text-amber-700 dark:text-amber-400 flex items-start gap-2">
        <IconWarning className="h-3.5 w-3.5 shrink-0 mt-0.5" />
        <div>As parcelas do 13º salário são opcionais. Use o botão acima para adicioná-las ao plano. Ative apenas se fizer sentido no seu cenário (elas não são automáticas).</div>
      </div>}

      {/* Formulário para Adicionar Receita */}
      {showForm && (
        <form
          onSubmit={submit}
          className="grid gap-3 border-b border-slate-200/60 bg-slate-50/80 p-4 dark:border-slate-800 dark:bg-slate-900/40 sm:grid-cols-2 lg:grid-cols-6"
        >
          <label className="block text-xs lg:col-span-2">
            <span className="mb-1 block font-semibold">Descrição</span>
            <input
              className="field"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Ex.: Salário extra, bônus, reembolso..."
              required
            />
          </label>
          <label className="block text-xs">
            <span className="mb-1 block font-semibold">Valor (R$)</span>
            <input
              className="field"
              type="number"
              min="0"
              step="0.01"
              inputMode="decimal"
              value={form.amount}
              onChange={(e) => setForm({ ...form, amount: e.target.value })}
              required
            />
          </label>
          <label className="block text-xs">
            <span className="mb-1 block font-semibold">Dia / Data</span>
            <input
              className="field"
              type="date"
              min={`${month}-01`}
              max={`${month}-${daysInMonth(month)}`}
              value={date}
              onChange={(e) => setForm({ ...form, date: e.target.value })}
            />
          </label>
          <label className="block text-xs">
            <span className="mb-1 block font-semibold">Recorrência</span>
            <select
              className="field"
              value={form.recurrence}
              onChange={(e) => setForm({ ...form, recurrence: e.target.value })}
            >
              <option value="once">Somente neste mês</option>
              <option value="monthly">Todo mês</option>
              <option value="untilDec">Todo mês, até Dezembro</option>
            </select>
          </label>
          <label className="block text-xs sm:col-span-2 lg:col-span-6">
            <span className="mb-1 block font-semibold">Observação (opcional)</span>
            <input
              className="field"
              value={form.note}
              onChange={(e) => setForm({ ...form, note: e.target.value })}
              placeholder="Ex.: valor variável — ajuste conforme necessário"
            />
          </label>
          <div className="sm:col-span-2 lg:col-span-6">
            <button
              type="submit"
              className="rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700 transition-colors"
            >
              Adicionar Receita
            </button>
          </div>
        </form>
      )}

      {/* Barra de Busca (Pesquisa) */}
      <div className="flex flex-col gap-2 border-b border-slate-200/60 bg-white/50 px-4 py-3 dark:border-slate-800 dark:bg-slate-900/20 sm:flex-row sm:items-center">
        <input
          className="field sm:max-w-xs"
          placeholder="Buscar por nome ou observação..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        {search && (
          <button
            type="button"
            onClick={() => setSearch("")}
            className="self-start rounded-lg px-2 py-1.5 text-xs font-medium text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            Limpar
          </button>
        )}
      </div>

      {/* Tabela de Entradas */}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[560px] text-sm">
          <thead>
            <tr className="border-b border-slate-200/60 bg-slate-50/80 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-400">
              <th className="py-2.5 px-3">Descrição</th>
              <th className="py-2.5 px-3">Dia</th>
              <th className="py-2.5 px-3 text-right">Valor</th>
              <th className="py-2.5 px-3 text-right">Ações</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {incomes
              .filter((o) => {
                if (!search.trim()) return true;
                const q = search.toLowerCase();
                return o.description.toLowerCase().includes(q) || (o.note || "").toLowerCase().includes(q);
              })
              .map((o) => {
              if (editingId === o.key) {
                return (
                  <tr key={o.key} className="bg-teal-50/40 dark:bg-teal-950/10">
                    <td className="py-3 px-3" colSpan={4}>
                      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
                        <label className="block text-xs lg:col-span-2">
                          <span className="mb-0.5 block font-semibold text-slate-600 dark:text-slate-400">Descrição</span>
                          <input
                            className="field"
                            value={editForm.description}
                            onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                          />
                        </label>
                        <label className="block text-xs">
                          <span className="mb-0.5 block font-semibold text-slate-600 dark:text-slate-400">Valor só deste mês (R$)</span>
                          <input
                            className="field"
                            type="number"
                            step="0.01"
                            value={editForm.amount}
                            onChange={(e) => setEditForm({ ...editForm, amount: e.target.value })}
                          />
                        </label>
                        <label className="block text-xs">
                          <span className="mb-0.5 block font-semibold text-slate-600 dark:text-slate-400">Dia</span>
                          <input
                            className="field"
                            type="number"
                            min="1"
                            max="31"
                            value={editForm.day}
                            onChange={(e) => setEditForm({ ...editForm, day: e.target.value })}
                          />
                        </label>
                        <label className="block text-xs lg:col-span-5">
                          <span className="mb-0.5 block font-semibold text-slate-600 dark:text-slate-400">Observação</span>
                          <input
                            className="field"
                            value={editForm.note}
                            onChange={(e) => setEditForm({ ...editForm, note: e.target.value })}
                          />
                        </label>
                      </div>
                      <div className="mt-3 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => saveEdit(o)}
                          className="rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-700 transition-colors"
                        >
                          Salvar
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="rounded-lg px-3 py-1.5 text-xs font-medium text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                        >
                          Cancelar
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              }

              return (
                <tr key={o.key} className="group hover:bg-slate-50/80 dark:hover:bg-slate-800/30 transition-colors">
                  <td className="py-3 px-3">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-medium">{o.description}</span>
                      {o.rule === "salario" && (
                        <span className="rounded-md bg-indigo-50 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-700 ring-1 ring-inset ring-indigo-200/50 dark:bg-indigo-950/40 dark:text-indigo-300 dark:ring-indigo-800/50">
                          salário
                        </span>
                      )}
                      {isVariable(o) && (
                        <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700 dark:bg-amber-950/40 dark:text-amber-300 ring-1 ring-inset ring-amber-200/50 dark:ring-amber-800/50">
                          variável
                        </span>
                      )}
                    </div>
                    {o.note && (
                      <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                        {o.note}
                      </div>
                    )}
                  </td>
                  <td className="py-3 px-3 text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
                    {fmtDate(o.month, o.day)}
                  </td>
                  <td className="py-3 px-3 text-right">
                    <AmountCell
                      occ={o}
                      onChange={onEditAmount}
                      className="text-emerald-700 dark:text-emerald-400"
                    />
                  </td>
                  <td className="py-3 px-3 text-right">
                    <div className="flex items-center justify-end gap-1">
                      {onEditItem && (
                        <button
                          type="button"
                          onClick={() => openEdit(o)}
                          title="Editar lançamento"
                          aria-label="Editar lançamento"
                          className="rounded-lg px-2 py-1 text-slate-500 hover:bg-slate-200/70 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white transition-colors"
                        >
                          <IconPencil className="h-3.5 w-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(o)}
                        title="Remover lançamento"
                        aria-label="Remover lançamento"
                        className="rounded-lg px-2 py-1 text-slate-500 hover:bg-rose-100 hover:text-rose-600 dark:text-slate-400 dark:hover:bg-rose-950/40 dark:hover:text-rose-400 transition-colors"
                      >
                        <IconX className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr className="border-t-2 border-slate-200/80 bg-slate-50/50 dark:border-slate-700 dark:bg-slate-900/30">
              <td className="py-3 px-3 font-semibold" colSpan={2}>
                Total de Entradas
              </td>
              <td className="py-3 px-3 text-right font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                {brl(total)}
              </td>
              <td></td>
            </tr>
          </tfoot>
        </table>
      </div>

      {deleteTarget && (
        <DeleteItemDialog occ={deleteTarget} onRemove={onRemove} onClose={() => setDeleteTarget(null)} />
      )}
    </div>
  );
}
