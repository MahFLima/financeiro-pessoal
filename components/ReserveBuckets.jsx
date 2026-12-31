"use client";
import { useState } from "react";
import { brl, calculateBucketBalances } from "@/lib/finance.mjs";
import { IconPencil, IconX, IconArrowLeftRight, BucketIcon, QUICK_BUCKET_ICON_KEYS } from "@/components/ui/icons";

export default function ReserveBuckets({
  plan,
  month,
  onAddBucket,
  onUpdateBucket,
  onDeleteBucket,
  onOpenTransfer,
}) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingBucket, setEditingBucket] = useState(null);
  const [form, setForm] = useState({ name: "", icon: "target", target: "" });

  const buckets = calculateBucketBalances(plan, month);
  const totalReserve = buckets.reduce((s, b) => s + b.balance, 0);

  const openCreate = () => {
    setEditingBucket(null);
    setForm({ name: "", icon: "target", target: "" });
    setModalOpen(true);
  };

  const openEdit = (b) => {
    setEditingBucket(b);
    setForm({
      name: b.name,
      icon: b.icon || "target",
      target: b.target ? String(b.target) : "",
    });
    setModalOpen(true);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.name.trim()) return;

    if (editingBucket) {
      onUpdateBucket(editingBucket.id, {
        name: form.name.trim(),
        icon: form.icon.trim() || "box",
        target: form.target ? parseFloat(String(form.target).replace(",", ".")) : 0,
      });
    } else {
      onAddBucket({
        name: form.name.trim(),
        icon: form.icon.trim() || "target",
        target: form.target ? parseFloat(String(form.target).replace(",", ".")) : 0,
      });
    }
    setModalOpen(false);
  };

  const handleDelete = (b) => {
    if (
      confirm(
        `Excluir a caixinha "${b.name}"? Se houver saldo acumulado, ele será devolvido para a Reserva Principal.`
      )
    ) {
      onDeleteBucket(b.id);
    }
  };

  return (
    <section className="rounded-2xl border border-slate-200/80 bg-white/90 p-5 shadow-sm backdrop-blur-sm dark:border-slate-800 dark:bg-slate-900/90">
      <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Caixinhas de Reserva
            </h2>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold text-slate-500 dark:bg-slate-800 dark:text-slate-400">
              Total: {brl(totalReserve)}
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Divida sua Reserva Total em objetivos virtuais (Viagem, PS5, Emergência) sem criar novas contas.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onOpenTransfer?.({ mode: "buckets" })}
            className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-xs hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 transition-colors"
          >
            <span className="inline-flex items-center gap-1.5"><IconArrowLeftRight className="h-3.5 w-3.5" /><span>Mover entre Caixinhas</span></span>
          </button>
          <button
            type="button"
            onClick={openCreate}
            className="rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-indigo-700 transition-colors"
          >
            + Nova Caixinha
          </button>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {buckets.map((b) => {
          const target = b.target || 0;
          const hasTarget = target > 0;
          const progress = hasTarget ? Math.min(100, Math.max(0, (b.balance / target) * 100)) : 0;
          const isPrincipal = b.id === "principal";

          return (
            <div
              key={b.id}
              className={`group relative overflow-hidden rounded-2xl border p-4 transition-all ${
                isPrincipal
                  ? "border-indigo-200 bg-indigo-50/40 dark:border-indigo-900/50 dark:bg-indigo-950/20"
                  : "border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700"
              }`}
            >
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-slate-700 shadow-xs ring-1 ring-slate-200/60 dark:bg-slate-800 dark:text-slate-200 dark:ring-slate-700/60">
                    <BucketIcon icon={b.icon} className="h-4.5 w-4.5" />
                  </span>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white leading-tight">
                      {b.name}
                    </h3>
                    <span className="text-[10px] uppercase tracking-wider font-semibold text-slate-400 dark:text-slate-500">
                      {isPrincipal ? "Caixinha Padrão" : "Objetivo"}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                  <button
                    type="button"
                    onClick={() => onOpenTransfer?.({ mode: "buckets", to: b.id })}
                    title={`Mover dinheiro para ${b.name}`}
                    aria-label={`Mover dinheiro para ${b.name}`}
                    className="rounded-md p-1.5 text-slate-400 hover:bg-indigo-50 hover:text-indigo-600 dark:hover:bg-indigo-950/50 dark:hover:text-indigo-400"
                  >
                    <IconArrowLeftRight className="h-4 w-4" />
                  </button>
                  {!isPrincipal && (
                    <>
                      <button
                        type="button"
                        onClick={() => openEdit(b)}
                        title="Editar caixinha"
                        aria-label="Editar caixinha"
                        className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                      >
                        <IconPencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(b)}
                        title="Excluir caixinha"
                        aria-label="Excluir caixinha"
                        className="rounded-md p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50 dark:hover:text-rose-400"
                      >
                        <IconX className="h-4 w-4" />
                      </button>
                    </>
                  )}
                </div>
              </div>

              <div className="mt-4">
                <div className="flex items-baseline justify-between">
                  <span className="text-xl font-extrabold tabular-nums text-slate-900 dark:text-white">
                    {brl(b.balance)}
                  </span>
                  {hasTarget && (
                    <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                      Meta: {brl(target)}
                    </span>
                  )}
                </div>

                {hasTarget ? (
                  <div className="mt-2.5">
                    <div className="flex justify-between text-[10px] font-bold mb-1">
                      <span className={progress >= 100 ? "text-emerald-600 dark:text-emerald-400" : "text-indigo-600 dark:text-indigo-400"}>
                        {progress.toFixed(0)}% atingido
                      </span>
                      {b.balance < target && (
                        <span className="text-slate-400">Faltam {brl(target - b.balance)}</span>
                      )}
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800 ring-1 ring-inset ring-slate-200/50 dark:ring-slate-700/50">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${progress >= 100 ? "bg-emerald-500" : "bg-indigo-500"}`}
                        style={{ width: `${progress}%` }}
                      />
                    </div>
                  </div>
                ) : (
                  <div className="mt-3 h-2 w-full rounded-full bg-slate-100/50 dark:bg-slate-800/50 border border-dashed border-slate-200 dark:border-slate-700/50 flex items-center justify-center">
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Modal de Criar/Editar */}
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {editingBucket ? "Editar Caixinha" : "Nova Caixinha de Reserva"}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)} aria-label="Fechar" className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-300">
                <IconX className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Nome do Objetivo
                </label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Ex.: Viagem Europa, PS5, Emergência..."
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Ícone
                  </label>
                  <div className="mt-1 flex items-center gap-2">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                      <BucketIcon icon={form.icon} className="h-5 w-5" />
                    </div>
                    <input
                      type="text"
                      value={form.icon}
                      onChange={(e) => setForm({ ...form, icon: e.target.value })}
                      placeholder="Ex.: :car: (ou emoji)"
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    />
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1">
                    {QUICK_BUCKET_ICON_KEYS.map((key) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setForm({ ...form, icon: key })}
                        className={`flex h-7 w-7 items-center justify-center rounded-md border text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 ${form.icon === key ? "border-indigo-400 bg-indigo-50 dark:border-indigo-700 dark:bg-indigo-950/40" : "border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800"}`}
                        title="Escolher ícone"
                        aria-label="Escolher ícone"
                      >
                        <BucketIcon icon={key} className="h-4 w-4" />
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Meta (R$) <span className="font-normal text-slate-400">(opcional)</span>
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={form.target}
                    onChange={(e) => setForm({ ...form, target: e.target.value })}
                    placeholder="0,00"
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
              </div>

              <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/50 p-2.5 rounded-lg border border-slate-100 dark:border-slate-800">
                O saldo desta caixinha é calculado automaticamente com base nas transferências (aportes) que você fizer para ela.
              </p>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-indigo-700"
                >
                  {editingBucket ? "Salvar Alterações" : "Criar Caixinha"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
