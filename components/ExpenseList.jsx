"use client";
import { useState } from "react";
import { brl, CATEGORIES, daysInMonth, fmtDate } from "@/lib/finance.mjs";
import AmountCell from "./AmountCell";
import DeleteItemDialog from "./DeleteItemDialog";
import { IconHome, IconCart, IconCard, IconPencil, IconX, IconWarning, IconChevronRight } from "@/components/ui/icons";

const CATEGORY_META = {
  fixo: { label: "Fixos", Icon: IconHome, badge: "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800" },
  variavel: { label: "Variáveis", Icon: IconCart, badge: "bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300 border-amber-200 dark:border-amber-800" },
  divida: { label: "Dívidas & Cartão", Icon: IconCard, badge: "bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300 border-rose-200 dark:border-rose-800" },
};

const ORDER = ["fixo", "variavel", "divida"];
const CATEGORY_OPTIONS = Object.entries(CATEGORIES).map(([key, label]) => ({ key, label }));

function Row({ month, o, balanceAfter, onTogglePaid, onEditAmount, onEditItem, onConfirmDelete }) {
  const [editing, setEditing] = useState(false);
  const [editForm, setEditForm] = useState({});

  const short = balanceAfter !== undefined && balanceAfter < -0.005 && !o.paid;

  const openEdit = () => {
    setEditForm({
      description: o.description,
      note: o.note || "",
      day: String(o.day),
      category: o.category,
      amount: String(o.amount),
    });
    setEditing(true);
  };

  const saveEdit = () => {
    if (onEditItem && editForm.description?.trim()) {
      const amount = parseFloat(String(editForm.amount).replace(",", "."));
      const day = parseInt(editForm.day, 10);
      onEditItem(o, {
        description: editForm.description.trim(),
        amount: Number.isFinite(amount) && amount >= 0 ? amount : o.amount,
        day: Number.isFinite(day) ? Math.min(Math.max(day, 1), 31) : o.day,
        category: editForm.category || o.category,
        note: editForm.note.trim() || undefined,
      });
    }
    setEditing(false);
  };

  if (editing) {
    return (
      <tr className="bg-teal-50/40 dark:bg-teal-950/10">
        <td className="py-2 px-3" colSpan={6}>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-6">
            <label className="block text-xs lg:col-span-2">
              <span className="mb-0.5 block font-semibold text-slate-600 dark:text-slate-400">Descrição</span>
              <input
                className="field"
                value={editForm.description}
                onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
              />
            </label>
            <label className="block text-xs">
              <span className="mb-0.5 block font-semibold text-slate-600 dark:text-slate-400">Categoria</span>
              <select
                className="field"
                value={editForm.category}
                onChange={(e) => setEditForm({ ...editForm, category: e.target.value })}
              >
                {CATEGORY_OPTIONS.map((c) => (
                  <option key={c.key} value={c.key}>{c.label}</option>
                ))}
              </select>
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
            <label className="block text-xs">
              <span className="mb-0.5 block font-semibold text-slate-600 dark:text-slate-400">Valor só deste mês (R$)</span>
              <input
                className="field"
                type="number"
                min="0"
                step="0.01"
                value={editForm.amount}
                onChange={(e) => setEditForm({ ...editForm, amount: e.target.value })}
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
            <div className="flex items-end gap-2">
              <button
                type="button"
                onClick={saveEdit}
                className="rounded-lg bg-teal-600 px-3 py-2 text-xs font-semibold text-white hover:bg-teal-700 transition-colors"
              >
                Salvar
              </button>
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="rounded-lg px-3 py-2 text-xs font-medium text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                Cancelar
              </button>
            </div>
          </div>
        </td>
      </tr>
    );
  }

  return (
    <tr className={`group transition-colors ${o.paid ? "opacity-60" : ""} ${short ? "bg-amber-50/60 dark:bg-amber-950/15" : "hover:bg-slate-50/80 dark:hover:bg-slate-800/30"}`}>
      <td className="py-3 px-3">
        <label className="inline-flex cursor-pointer items-center gap-3">
          <input
            type="checkbox"
            className="h-4 w-4 cursor-pointer rounded border-slate-300 text-teal-600 focus:ring-teal-500 dark:border-slate-600 dark:bg-slate-800"
            checked={!!o.paid}
            onChange={() => onTogglePaid(o.key)}
          />
          <div>
            <span className={`font-medium ${o.paid ? "line-through text-slate-500 dark:text-slate-500" : ""}`}>
              {o.description}
            </span>
            {o.note && (
              <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                {o.note}
              </div>
            )}
            {short && (
              <div className="mt-1 text-[11px] font-medium text-amber-700 dark:text-amber-400 flex items-center gap-1">
                <IconWarning className="h-3 w-3 shrink-0" />
                <span>Saldo insuficiente nesta data (saldo após: {brl(balanceAfter)})</span>
              </div>
            )}
          </div>
        </label>
      </td>
      <td className="py-3 px-3 text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
        {fmtDate(o.month, o.day)}
      </td>
      <td className="py-3 px-3 text-right">
        <AmountCell
          occ={o}
          onChange={onEditAmount}
          className="text-rose-700 dark:text-rose-400"
        />
      </td>
      <td className={`py-3 px-3 text-right tabular-nums whitespace-nowrap font-semibold ${balanceAfter !== undefined && balanceAfter < -0.005 ? "text-rose-600 dark:text-rose-400" : "text-emerald-700 dark:text-emerald-400"}`} title={balanceAfter !== undefined ? `Saldo após este item: ${brl(balanceAfter)}` : undefined}>
        {balanceAfter !== undefined ? brl(balanceAfter) : "—"}
      </td>
      <td className="py-3 px-3 text-center">
        <span
          className={`inline-flex rounded-md px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
            o.paid
              ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400"
              : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
          }`}
        >
          {o.paid ? "Pago" : "Pendente"}
        </span>
      </td>
      <td className="py-3 px-3 text-right">
        <div className="flex items-center justify-end gap-1">
          {onEditItem && (
            <button
              type="button"
              onClick={openEdit}
              title="Editar lançamento"
              aria-label="Editar lançamento"
              className="rounded-lg px-2 py-1 text-slate-500 hover:bg-slate-200/70 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white transition-colors"
            >
              <IconPencil className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => onConfirmDelete(o)}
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
}

export default function ExpenseList({
  month,
  expenses,
  balanceAfter = {},
  onTogglePaid,
  onEditAmount,
  onEditItem,
  onAddExpense,
  onRemove,
  onPayOverdue,
  overdueCount = 0,
}) {
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("todas");
  const [showForm, setShowForm] = useState(false);
  const [collapsedGroups, setCollapsedGroups] = useState({});
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [form, setForm] = useState({
    description: "",
    amount: "",
    day: "1",
    category: "variavel",
    note: "",
    recurrence: "once",
    installments: "2",
  });

  const submit = (e) => {
    e.preventDefault();
    const amount = parseFloat(String(form.amount).replace(",", "."));
    const day = Math.min(Math.max(parseInt(form.day, 10) || 1, 1), daysInMonth(month));
    if (!form.description.trim() || !(amount > 0)) return;

    onAddExpense({
      description: form.description.trim(),
      amount,
      date: `${month}-${String(day).padStart(2, "0")}`,
      category: form.category,
      note: form.note,
      recurrence: form.recurrence,
      installments:
        form.recurrence === "installments"
          ? Math.min(Math.max(parseInt(form.installments || "2", 10), 2), 36)
          : 1,
    });

    setForm({
      description: "",
      amount: "",
      day: "1",
      category: form.category,
      note: "",
      recurrence: "once",
      installments: "2",
    });
    setShowForm(false);
  };

  const normalizedSearch = search.trim().toLowerCase();
  const filtered = expenses.filter((o) => {
    const matchesSearch =
      !normalizedSearch ||
      o.description.toLowerCase().includes(normalizedSearch) ||
      (o.note || "").toLowerCase().includes(normalizedSearch);
    const matchesCategory = categoryFilter === "todas" || o.category === categoryFilter;
    return matchesSearch && matchesCategory;
  });

  const grouped = ORDER.map((cat) => ({
    cat,
    items: filtered.filter((o) => o.category === cat),
    total: filtered.filter((o) => o.category === cat).reduce((s, o) => s + o.amount, 0),
  })).filter((g) => g.items.length > 0);

  const maxInstallmentsForMonth = (monthStr) => {
    const m = parseInt(monthStr.split("-")[1], 10);
    return Math.max(1, 12 - m + 1);
  };

  return (
    <div className="card overflow-hidden">
      <div className="flex flex-col gap-3 border-b border-slate-200/60 px-4 py-4 dark:border-slate-800 sm:flex-row sm:items-start sm:justify-between sm:px-5">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-rose-600 dark:text-rose-400"><IconCard className="h-5 w-5" /></span>
            <h2 className="text-base font-bold tracking-tight">
              Despesas do Mês
            </h2>
            <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300 tabular-nums">
              {expenses.length}
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Fixos, variáveis e dívidas/cartão. Marque como pago e clique no valor para editar.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {onPayOverdue && overdueCount > 0 && (
            <button
              type="button"
              onClick={onPayOverdue}
              className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-300 dark:hover:bg-rose-900/50 transition-colors"
            >
              Pagar dívidas atrasadas ({overdueCount})
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowForm(!showForm)}
            className="rounded-xl bg-teal-600 px-3 py-2 text-xs font-semibold text-white hover:bg-teal-700 dark:bg-teal-700 dark:hover:bg-teal-600 transition-colors shadow-xs"
          >
            {showForm ? "Fechar" : "+ Nova Despesa"}
          </button>
        </div>
      </div>

      {/* Formulário para Adicionar Despesa */}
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
              placeholder="Ex.: Internet, Cartão Nubank..."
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
            <span className="mb-1 block font-semibold">Dia do Vencimento</span>
            <input
              className="field"
              type="number"
              min="1"
              max="31"
              value={form.day}
              onChange={(e) => setForm({ ...form, day: e.target.value })}
            />
          </label>
          <label className="block text-xs">
            <span className="mb-1 block font-semibold">Categoria</span>
            <select
              className="field"
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
            >
              {CATEGORY_OPTIONS.map((c) => (
                <option key={c.key} value={c.key}>
                  {c.label}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs">
            <span className="mb-1 block font-semibold">Recorrência</span>
            <select
              className="field"
              value={form.recurrence}
              onChange={(e) => setForm({ ...form, recurrence: e.target.value })}
            >
              <option value="once">Somente neste mês</option>
              <option value="untilDec">Todo mês (até Dezembro)</option>
              <option value="installments" disabled={maxInstallmentsForMonth(month) < 2}>Parcelado (N meses, até Dez)</option>
            </select>
          </label>
          {form.recurrence === "installments" && (
            <label className="block text-xs">
              <span className="mb-1 block font-semibold">Nº de parcelas</span>
              <input
                className="field"
                type="number"
                min="2"
                max={String(maxInstallmentsForMonth(month))}
                value={form.installments}
                onChange={(e) => setForm({ ...form, installments: e.target.value })}
              />
              <span className="mt-1 block text-[10px] text-slate-500 dark:text-slate-400">
                Repetirá até Dezembro (máx. {maxInstallmentsForMonth(month)} meses a partir de {month.split("-")[1]}/{month.split("-")[0]}).
              </span>
            </label>
          )}
          <label className="block text-xs sm:col-span-2 lg:col-span-6">
            <span className="mb-1 block font-semibold">Observação (opcional)</span>
            <input
              className="field"
              value={form.note}
              onChange={(e) => setForm({ ...form, note: e.target.value })}
              placeholder="Ex.: pagar no Pix, cartão final 1234..."
            />
          </label>
          <div className="sm:col-span-2 lg:col-span-6">
            <button
              type="submit"
              className="rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700 transition-colors"
            >
              Adicionar Despesa
            </button>
          </div>
        </form>
      )}

      {/* Barra de Busca e Filtros */}
      <div className="flex flex-col gap-2 border-b border-slate-200/60 bg-white/50 px-4 py-3 dark:border-slate-800 dark:bg-slate-900/20 sm:flex-row sm:items-center">
        <input
          className="field sm:max-w-xs"
          placeholder="Buscar por nome ou observação..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select
          className="field sm:w-44"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
        >
          <option value="todas">Todas as categorias</option>
          {CATEGORY_OPTIONS.map((c) => (
            <option key={c.key} value={c.key}>
              {c.label}
            </option>
          ))}
        </select>
        {(search || categoryFilter !== "todas") && (
          <button
            type="button"
            onClick={() => {
              setSearch("");
              setCategoryFilter("todas");
            }}
            className="self-start rounded-lg px-2 py-1.5 text-xs font-medium text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            Limpar
          </button>
        )}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[760px] text-sm">
          <thead>
            <tr className="border-b border-slate-200/60 bg-slate-50/80 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-400">
              <th className="py-2.5 px-3">Descrição</th>
              <th className="py-2.5 px-3">Vencimento</th>
              <th className="py-2.5 px-3 text-right">Valor</th>
              <th className="py-2.5 px-3 text-right">Saldo após</th>
              <th className="py-2.5 px-3 text-center">Status</th>
              <th className="py-2.5 px-3 text-right">Ações</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {grouped.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-8 px-3 text-center text-sm text-slate-400 dark:text-slate-500">
                  Nenhuma despesa encontrada. Adicione uma despesa ou limpe a busca/filtro.
                </td>
              </tr>
            ) : (
              grouped.map(({ cat, items, total }) => {
                const meta = CATEGORY_META[cat] || { label: cat, Icon: null, badge: "" };
                const GroupIcon = meta.Icon;
                const isCollapsed = !!collapsedGroups[cat];
                return (
                  <GroupRows
                    key={cat}
                    cat={cat}
                    meta={meta}
                    GroupIcon={GroupIcon}
                    items={items}
                    total={total}
                    isCollapsed={isCollapsed}
                    onToggleCollapse={() => setCollapsedGroups((p) => ({ ...p, [cat]: !p[cat] }))}
                    month={month}
                    balanceAfter={balanceAfter}
                    onTogglePaid={onTogglePaid}
                    onEditAmount={onEditAmount}
                    onEditItem={onEditItem}
                    onConfirmDelete={(o) => setDeleteTarget(o)}
                  />
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {deleteTarget && (
        <DeleteItemDialog occ={deleteTarget} onRemove={onRemove} onClose={() => setDeleteTarget(null)} />
      )}
    </div>
  );
}

function GroupRows({ cat, meta, GroupIcon, items, total, isCollapsed, onToggleCollapse, month, balanceAfter, onTogglePaid, onEditAmount, onEditItem, onConfirmDelete }) {
  return (
    <>
      <tr className="bg-slate-50/70 dark:bg-slate-900/40">
        <td colSpan={6} className="py-2 px-3">
          <button
            type="button"
            onClick={onToggleCollapse}
            className="flex w-full items-center justify-between gap-3 text-left"
            aria-expanded={!isCollapsed}
            aria-label={`${isCollapsed ? "Expandir" : "Recolher"} grupo ${meta.label}`}
          >
            <span className="inline-flex items-center gap-2">
              <IconChevronRight className={`h-3.5 w-3.5 transition-transform ${isCollapsed ? "" : "rotate-90"}`} />
              <span className={`inline-flex items-center gap-2 rounded-lg border px-2.5 py-1 text-xs font-semibold ${meta.badge}`}>
                {GroupIcon && <GroupIcon className="h-3.5 w-3.5" />}
                {meta.label}
                <span className="ml-1 opacity-75">({items.length})</span>
              </span>
            </span>
            <span className="text-xs font-bold tabular-nums text-slate-700 dark:text-slate-200">
              Total: {brl(total)}
            </span>
          </button>
        </td>
      </tr>
      {!isCollapsed && items.map((o) => (
        <Row
          key={o.key}
          month={month}
          o={o}
          balanceAfter={balanceAfter[o.key]}
          onTogglePaid={onTogglePaid}
          onEditAmount={onEditAmount}
          onEditItem={onEditItem}
          onConfirmDelete={onConfirmDelete}
        />
      ))}
    </>
  );
}
