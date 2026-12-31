// Lógica financeira PURA (sem fs). Usada no servidor, no cliente e nos scripts.
// Modelo: itens (receitas/despesas) geram "ocorrências" por mês, em duas formas:
//   - recorrência: { startMonth:'YYYY-MM', day, amount, installments:null|n,
//                    endMonth?:'YYYY-MM' (último mês, inclusive), skipMonths?:['YYYY-MM'] }
//     Mudança de valor de um mês em diante: steps?:[{ from:'YYYY-MM', amount }]
//     Valor calculado a partir do salário: rule?:'salario'|'13-1'|'13-2' (sem amount)
//   - agenda explícita: schedule:[{ month:'YYYY-MM', day, amount }]
// Status de pago e valores editados vivem em plan.paid e plan.overrides,
// ambos indexados pela chave da ocorrência: "<itemId>@<YYYY-MM>".

export const CATEGORIES = { fixo: "Fixos", variavel: "Variáveis", divida: "Dívidas" };
export const MARGIN_WARN = 100; // abaixo disso (e >= 0) o app avisa "margem apertada"

/* ---------- utilidades ---------- */
export const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

export const brl = (n) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(Number(n) || 0);

const pad = (n) => String(n).padStart(2, "0");
const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

export function parseMonth(ym) {
  const [y, m] = ym.split("-").map(Number);
  return { y, m };
}
export function monthIndex(ym) {
  const { y, m } = parseMonth(ym);
  return y * 12 + (m - 1);
}
export function addMonths(ym, n) {
  const t = monthIndex(ym) + n;
  return `${Math.floor(t / 12)}-${pad((t % 12) + 1)}`;
}
export function monthList(start, count) {
  return Array.from({ length: count }, (_, i) => addMonths(start, i));
}
export function daysInMonth(ym) {
  const { y, m } = parseMonth(ym);
  return new Date(y, m, 0).getDate();
}
export function clampDay(ym, day) {
  return Math.min(Math.max(1, Number(day) || 1), daysInMonth(ym));
}
export function monthLabel(ym) {
  const { y, m } = parseMonth(ym);
  return `${MESES[m - 1]}/${y}`;
}
export function fmtDate(ym, day) {
  return `${pad(day)}/${ym.slice(5, 7)}`;
}
export function newId(prefix) {
  return `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}
export const currentMonth = (now = new Date()) => `${now.getFullYear()}-${pad(now.getMonth() + 1)}`;

/* ---------- valores que mudam a partir de um mês ---------- */
// Último degrau que já começou em ym (steps em ordem crescente de from)
const stepAt = (steps, ym) => (steps || []).findLast((s) => s.from <= ym);

// Põe um degrau em `from`. dropLater descarta os seguintes ("este e os próximos").
const putStep = (steps, step, dropLater) =>
  [...(steps || []).filter((s) => (dropLater ? s.from < step.from : s.from !== step.from)), step].sort((a, b) =>
    a.from < b.from ? -1 : 1
  );

/* ---------- salário e 13º ---------- */
// plan.salary.steps:[{ from:'YYYY-MM', gross, net }] guarda os valores e reajustes. O lançamento
// mensal é uma receita comum com rule:'salario', que pode ser editada e removida como as outras.
const NO_SALARY = { gross: 0, net: 0 };
export const salaryAt = (plan, ym) => stepAt(plan.salary?.steps, ym) || NO_SALARY;
export const salaryItem = (plan) => plan.incomes.find((i) => i.rule === "salario");

export function setSalary(plan, { from, gross, net, day }, dropLater = false) {
  const amounts = { gross: round2(Math.max(0, Number(gross) || 0)), net: round2(Math.max(0, Number(net) || 0)) };
  let steps = plan.salary?.steps || [];
  const item = salaryItem(plan);
  let incomes = plan.incomes;

  if (item) {
    const next = { ...item, startMonth: from < item.startMonth ? from : item.startMonth };
    if (day) next.day = Number(day);
    if (item.endMonth && item.endMonth < from) {
      // O salário tinha sido encerrado: volta em `from`, sem preencher os meses parados
      delete next.endMonth;
      steps = steps.filter((s) => s.from <= item.endMonth);
      steps = putStep(steps, { from: addMonths(item.endMonth, 1), ...NO_SALARY });
    }
    incomes = incomes.map((i) => (i === item ? next : i));
  } else if (amounts.net > 0) {
    incomes = [
      ...incomes,
      { id: newId("sal"), description: "Salário", rule: "salario", day: Number(day) || 5, startMonth: from, installments: null },
    ];
  }
  return { ...plan, incomes, salary: { ...plan.salary, steps: putStep(steps, { from, ...amounts }, dropLater) } };
}

// Desfaz um reajuste: volta a valer o valor anterior. O primeiro valor não pode ser removido.
export function removeSalaryStep(plan, from) {
  const steps = plan.salary?.steps || [];
  if (steps[0]?.from === from) return plan;
  return { ...plan, salary: { ...plan.salary, steps: steps.filter((s) => s.from !== from) } };
}

// 1ª parcela (até 30/11): 50% do bruto, sem descontos.
// 2ª parcela (até 20/12): líquido estimado − 1ª parcela (já com INSS/IR).
// É uma ESTIMATIVA que acompanha o salário: para usar o valor do holerite, edite o mês.
const THIRTEENTH = [
  { rule: "13-1", id: "inc-13-1", day: 30, description: "13º Salário — 1ª parcela", note: "Estimativa: 50% do bruto, pago até 30/11" },
  { rule: "13-2", id: "inc-13-2", day: 20, description: "13º Salário — 2ª parcela", note: "Estimativa: líquido − 1ª parcela, pago até 20/12" },
];
const isThirteenth = (item) => item.rule === "13-1" || item.rule === "13-2";
export const has13th = (plan) => THIRTEENTH.every((t) => plan.incomes.some((i) => i.rule === t.rule));

export function add13th(plan) {
  const missing = THIRTEENTH.filter((t) => !plan.incomes.some((i) => i.rule === t.rule));
  return { ...plan, incomes: [...plan.incomes, ...missing.map((t) => ({ ...t, startMonth: plan.startMonth }))] };
}

// Valor do item em ym, antes de edições do mês; null se ele não ocorre nesse mês
function baseAmountAt(item, ym, salary) {
  const at = (m) => salaryAt({ salary }, m);
  const first = (nov) => round2(at(nov).gross / 2);
  if (item.rule === "salario") return at(ym).net || null;
  if (item.rule === "13-1") return ym.endsWith("-11") ? first(ym) : null;
  if (item.rule === "13-2") {
    return ym.endsWith("-12") ? round2(Math.max(at(ym).net - first(addMonths(ym, -1)), 0)) : null;
  }
  return stepAt(item.steps, ym)?.amount ?? item.amount;
}

/* ---------- ocorrências ---------- */
export function occurrencesOf(item, ym, overrides = {}, salary = null) {
  const out = [];
  const make = (base, day, extra = {}) => {
    const key = out.length === 0 ? `${item.id}@${ym}` : `${item.id}@${ym}#${out.length}`;
    const has = overrides[key] !== undefined;
    out.push({
      key,
      itemId: item.id,
      month: ym,
      day: clampDay(ym, day),
      amount: round2(has ? overrides[key] : base),
      baseAmount: round2(base),
      overridden: has,
      ...extra,
    });
  };
  if (Array.isArray(item.schedule)) {
    item.schedule.forEach((s, i) => {
      if (s.month === ym) {
        make(s.amount, s.day ?? item.day ?? 1, {
          installment: item.schedule.length > 1 ? i + 1 : null,
          installments: item.schedule.length > 1 ? item.schedule.length : null,
        });
      }
    });
  }
  const ended = item.endMonth && monthIndex(ym) > monthIndex(item.endMonth);
  if (item.startMonth && !ended && !item.skipMonths?.includes(ym)) {
    const idx = monthIndex(ym) - monthIndex(item.startMonth);
    const amount = baseAmountAt(item, ym, salary);
    if (idx >= 0 && amount !== null && (item.installments == null || idx < item.installments)) {
      make(amount, item.day, {
        installment: item.installments ? idx + 1 : null,
        installments: item.installments ?? null,
        recurring: !isThirteenth(item),
        repeats: true,
        ...(item.rule ? { rule: item.rule } : {}),
      });
    }
  }
  return out;
}

export function monthData(plan, ym) {
  const overrides = plan.overrides || {};
  const paidMap = plan.paid || {};
  const byDay = (a, b) => a.day - b.day || a.description.localeCompare(b.description);
  const incomes = (plan.incomes || [])
    .flatMap((i) =>
      occurrencesOf(i, ym, overrides, plan.salary).map((o) => ({ ...o, description: i.description, note: i.note }))
    )
    .sort(byDay);
  const expenses = (plan.expenses || [])
    .flatMap((e) =>
      occurrencesOf(e, ym, overrides, plan.salary).map((o) => ({
        ...o,
        description: e.description,
        category: e.category,
        note: e.note,
        editable: !!e.editable,
        paid: !!paidMap[o.key],
      }))
    )
    .sort(byDay);
  return { incomes, expenses };
}

const sum = (arr) => round2(arr.reduce((s, x) => s + x.amount, 0));

/* ---------- resumo do mês ---------- */
// Sobra = Entradas − Saídas. Reserva = 50% da sobra + aportes − resgates.
// Caixa = 50% da sobra − aportes + resgates.
export function summarize(plan, ym) {
  const { incomes, expenses } = monthData(plan, ym);
  const entradas = sum(incomes);
  const saidas = sum(expenses);
  const pagas = sum(expenses.filter((e) => e.paid));
  const sobra = round2(entradas - saidas);
  const baseReserva = sobra > 0 ? round2(sobra * 0.5) : 0;
  const baseCaixa = round2(sobra - baseReserva);

  // Movimentações entre caixa e reserva (exclusivamente com a reserva principal)
  const allTransfers = plan.transfers || [];
  const transfersInMonth = allTransfers.filter((t) => t.month === ym);
  const isReserve = (x) => x === "reserva" || x === "principal";
  const transferredToReserve = sum(transfersInMonth.filter((t) => t.from === "caixa" && isReserve(t.to)));
  const transferredToCash = sum(transfersInMonth.filter((t) => isReserve(t.from) && t.to === "caixa"));
  const netToReserve = round2(transferredToReserve - transferredToCash);

  const reserva = round2(baseReserva + netToReserve);
  const caixa = round2(baseCaixa - netToReserve);

  const porCategoria = Object.fromEntries(
    Object.keys(CATEGORIES).map((c) => [c, sum(expenses.filter((e) => e.category === c))])
  );
  return {
    entradas,
    saidas,
    pagas,
    aPagar: round2(saidas - pagas),
    sobra,
    baseReserva,
    baseCaixa,
    transferredToReserve,
    transferredToCash,
    netToReserve,
    transfers: transfersInMonth,
    reserva,
    caixa,
    porCategoria,
  };
}

/* ---------- fluxo de caixa dia a dia ---------- */
export function openingFor(plan, ym) {
  const start = plan.startMonth;
  const initial = Number(plan.openingBalance) || 0;
  if (monthIndex(ym) <= monthIndex(start)) return initial;
  if (plan.accumulate === false) return 0;
  let bal = initial;
  for (let m = start; monthIndex(m) < monthIndex(ym); m = addMonths(m, 1)) {
    const s = summarize(plan, m);
    bal += (s.entradas - s.saidas) + (s.transferredToCash - s.transferredToReserve);
  }
  return round2(bal);
}

// Simula o saldo em conta dia a dia. No mesmo dia, as entradas são aplicadas
// antes das saídas (ex.: salário e boleto no dia 30).
export function simulateCashflow(plan, ym) {
  const opening = openingFor(plan, ym);
  const { incomes, expenses } = monthData(plan, ym);

  // Eventos de transferência do mês que afetam o caixa da conta corrente
  const monthTransfers = (plan.transfers || []).filter(
    (t) => t.month === ym && (t.from === "caixa" || t.to === "caixa")
  );
  const transferEvents = monthTransfers.map((t) => ({
    key: t.id,
    day: clampDay(ym, t.day || 1),
    type: t.to === "caixa" ? "in" : "out",
    amount: t.amount,
    description:
      t.to === "caixa"
        ? `Resgate da Reserva${t.note ? `: ${t.note}` : ""}`
        : `Aporte na Reserva${t.note ? `: ${t.note}` : ""}`,
    isTransfer: true,
  }));

  const events = [
    ...incomes.map((i) => ({ ...i, type: "in" })),
    ...expenses.map((e) => ({ ...e, type: "out" })),
    ...transferEvents,
  ].sort((a, b) => a.day - b.day || (a.type === b.type ? 0 : a.type === "in" ? -1 : 1));

  let balance = opening;
  let lowest = { balance: opening, day: 1 };
  const alerts = [];
  const balanceAfter = {};
  const days = [];

  if (opening < -0.005) {
    alerts.push({
      level: "danger",
      day: 1,
      message: `O mês já começa com saldo negativo de ${brl(opening)} (herdado dos meses anteriores).`,
    });
  }

  for (let d = 1; d <= daysInMonth(ym); d++) {
    const dayEvents = events.filter((e) => e.day === d);
    for (const e of dayEvents) {
      balance = round2(balance + (e.type === "in" ? e.amount : -e.amount));
      balanceAfter[e.key] = balance;
      if (balance < lowest.balance) lowest = { balance, day: d };
      if (e.type !== "out") continue;
      if (balance < -0.005) {
        const next = incomes.find((i) => i.day > d);
        alerts.push({
          level: "danger",
          day: d,
          key: e.key,
          message:
            `Dia ${pad(d)}: saldo insuficiente para pagar "${e.description}" (${brl(e.amount)}). ` +
            `Faltam ${brl(-balance)}. ` +
            (next
              ? `A próxima entrada só ocorre no dia ${pad(next.day)} (${brl(next.amount)}).`
              : "Não há novas entradas previstas neste mês."),
        });
      } else if (balance < MARGIN_WARN) {
        alerts.push({
          level: "warn",
          day: d,
          key: e.key,
          message: `Dia ${pad(d)}: margem apertada após pagar "${e.description}" — sobram só ${brl(balance)}.`,
        });
      }
    }
    days.push({ day: d, events: dayEvents, closing: balance });
  }

  return {
    opening,
    closing: balance,
    days,
    alerts,
    balanceAfter,
    lowest,
    ok: !alerts.some((a) => a.level === "danger"),
  };
}

/* ---------- mutações imutáveis do plano ---------- */
const splitDate = (date) => ({ month: date.slice(0, 7), day: Number(date.slice(8, 10)) });

export function findItem(plan, id) {
  return plan.incomes.find((i) => i.id === id) || plan.expenses.find((e) => e.id === id);
}

export function renamePlan(plan, { name, focus }) {
  return {
    ...plan,
    ...(name !== undefined ? { name: name.trim() || plan.name } : {}),
    ...(focus !== undefined ? { focus: focus.trim() } : {}),
  };
}

export function addVariableExpense(plan, { description, amount, date, paid }) {
  const { month, day } = splitDate(date);
  const id = newId("var");
  const item = {
    id,
    description,
    category: "variavel",
    custom: true,
    schedule: [{ month, day, amount: round2(amount) }],
  };
  return {
    ...plan,
    expenses: [...plan.expenses, item],
    paid: paid ? { ...(plan.paid || {}), [`${id}@${month}`]: true } : plan.paid || {},
  };
}

export function addIncomeEntry(plan, { description, amount, date }) {
  const { month, day } = splitDate(date);
  const item = {
    id: newId("inc"),
    description,
    custom: true,
    schedule: [{ month, day, amount: round2(amount) }],
  };
  return { ...plan, incomes: [...plan.incomes, item] };
}

// Remove um lançamento. scope:
//   "single"  -> só a ocorrência do mês ym
//   "forward" -> ym e os meses seguintes (os anteriores são mantidos)
export function removeItem(plan, id, ym, scope) {
  const affected = (m) => (scope === "forward" ? m >= ym : m === ym);

  const mapList = (list) =>
    (list || []).flatMap((item) => {
      if (item.id !== id) return [item];
      const next = { ...item };
      if (Array.isArray(item.schedule)) {
        next.schedule = item.schedule.filter((s) => !affected(s.month));
      }
      if (item.startMonth) {
        if (scope === "forward") next.endMonth = addMonths(ym, -1);
        else next.skipMonths = [...(item.skipMonths || []), ym];
      }
      // Descarta o item se não sobrou nenhuma ocorrência no horizonte do plano
      const alive = monthList(plan.startMonth, plan.monthsCount).some(
        (m) => occurrencesOf(next, m, {}, plan.salary).length > 0
      );
      return alive ? [next] : [];
    });

  // Chaves: "<itemId>@<YYYY-MM>" (com "#n" se houver mais de uma no mês)
  const clean = (map) =>
    Object.fromEntries(
      Object.entries(map || {}).filter(
        ([k]) => !(k.startsWith(`${id}@`) && affected(k.slice(id.length + 1, id.length + 8)))
      )
    );

  return {
    ...plan,
    incomes: mapList(plan.incomes),
    expenses: mapList(plan.expenses),
    overrides: clean(plan.overrides),
    paid: clean(plan.paid),
  };
}

// Desfaz uma exclusão (lançamento, movimentação ou caixinha), dado o plano de antes dela.
// Devolve só o que foi excluído: outras edições feitas depois são mantidas.
export function restoreRemoved(plan, before, id) {
  // Recoloca o registro na posição original; se ele ainda existe, usa merge(atual, antigo)
  const putBack = (now, old, merge) => {
    const index = (old || []).findIndex((x) => x.id === id);
    if (index < 0) return now;
    const list = now || [];
    if (list.some((x) => x.id === id)) return list.map((x) => (x.id === id ? merge(x, old[index]) : x));
    return [...list.slice(0, index), old[index], ...list.slice(index)];
  };
  // Exclusão parcial (um mês ou "este e os próximos") só mexe nestes campos
  const mergeItem = (now, old) => {
    const { schedule, skipMonths, endMonth, ...rest } = now;
    const next = { ...rest };
    for (const k of ["schedule", "skipMonths", "endMonth"]) if (old[k] !== undefined) next[k] = old[k];
    return next;
  };
  const putBackKeys = (now, old) => ({
    ...Object.fromEntries(Object.entries(old || {}).filter(([k]) => k.startsWith(`${id}@`))),
    ...(now || {}),
  });

  const next = {
    ...plan,
    incomes: putBack(plan.incomes, before.incomes, mergeItem),
    expenses: putBack(plan.expenses, before.expenses, mergeItem),
    overrides: putBackKeys(plan.overrides, before.overrides),
    paid: putBackKeys(plan.paid, before.paid),
  };
  if (before.transfers?.some((t) => t.id === id)) {
    next.transfers = putBack(plan.transfers, before.transfers, (now) => now);
  }
  if (before.reserveBuckets?.some((b) => b.id === id)) {
    next.reserveBuckets = putBack(plan.reserveBuckets, before.reserveBuckets, (now) => now);
    // Excluir a caixinha redireciona (ou descarta) as movimentações dela
    const own = (before.transfers || []).filter((t) => t.from === id || t.to === id);
    const ownIds = new Set(own.map((t) => t.id));
    next.transfers = [...(plan.transfers || []).filter((t) => !ownIds.has(t.id)), ...own];
  }
  return next;
}

export function togglePaid(plan, key) {
  const paid = { ...(plan.paid || {}) };
  if (paid[key]) delete paid[key];
  else paid[key] = true;
  return { ...plan, paid };
}

// Edita o valor de uma ocorrência (ex.: juros do financiamento mudaram).
// forward=true muda o valor do item deste mês em diante, inclusive além do horizonte atual.
export function applyOverride(plan, occ, amount, forward = false) {
  const value = round2(amount);
  if (!forward) {
    const overrides = { ...(plan.overrides || {}) };
    if (Math.abs(occ.baseAmount - value) < 0.005) delete overrides[occ.key];
    else overrides[occ.key] = value;
    return { ...plan, overrides };
  }

  // Edições avulsas deste mês em diante dão lugar ao novo valor
  const overrides = Object.fromEntries(
    Object.entries(plan.overrides || {}).filter(
      ([k]) => !(k.startsWith(`${occ.itemId}@`) && k.slice(occ.itemId.length + 1, occ.itemId.length + 8) >= occ.month)
    )
  );
  if (occ.rule === "salario") {
    const { gross } = salaryAt(plan, occ.month);
    return setSalary({ ...plan, overrides }, { from: occ.month, gross, net: value }, true);
  }
  const change = (item) =>
    item.id === occ.itemId ? { ...item, steps: putStep(item.steps, { from: occ.month, amount: value }, true) } : item;
  return { ...plan, overrides, incomes: plan.incomes.map(change), expenses: plan.expenses.map(change) };
}

/* ---------- adição flexível de lançamentos ---------- */
export function addCustomExpense(
  plan,
  { description, category = "variavel", amount, day, date, recurrence = "once", installments = 1, paid = false, note = "" }
) {
  const d = date ? splitDate(date) : { month: plan.startMonth, day: clampDay(plan.startMonth, day || 1) };
  const targetDay = clampDay(d.month, day || d.day || 1);
  const id = newId(category.slice(0, 3));
  const parsedAmount = round2(amount);

  let item;
  if (recurrence === "monthly" || recurrence === "untilDec") {
    item = {
      id,
      description,
      category,
      amount: parsedAmount,
      day: targetDay,
      startMonth: d.month,
      installments: null,
      ...(recurrence === "untilDec" ? { endMonth: `${d.month.slice(0, 4)}-12` } : {}),
      custom: true,
      note: note.trim() || undefined,
    };
  } else if (recurrence === "installments") {
    item = {
      id,
      description,
      category,
      amount: parsedAmount,
      day: targetDay,
      startMonth: d.month,
      installments: Math.max(1, Number(installments) || 1),
      custom: true,
      note: note.trim() || undefined,
    };
  } else {
    // "once" (avulso no mês específico)
    item = {
      id,
      description,
      category,
      custom: true,
      note: note.trim() || undefined,
      schedule: [{ month: d.month, day: targetDay, amount: parsedAmount }],
    };
  }

  const updatedPaid = paid ? { ...(plan.paid || {}), [`${id}@${d.month}`]: true } : plan.paid || {};
  return {
    ...plan,
    expenses: [...plan.expenses, item],
    paid: updatedPaid,
  };
}

export function addCustomIncome(
  plan,
  { description, amount, day, date, recurrence = "once", note = "" }
) {
  const d = date ? splitDate(date) : { month: plan.startMonth, day: clampDay(plan.startMonth, day || 1) };
  const targetDay = clampDay(d.month, day || d.day || 1);
  const id = newId("inc");
  const parsedAmount = round2(amount);

  let item;
  if (recurrence === "monthly" || recurrence === "untilDec") {
    item = {
      id,
      description,
      amount: parsedAmount,
      day: targetDay,
      startMonth: d.month,
      installments: null,
      ...(recurrence === "untilDec" ? { endMonth: `${d.month.slice(0, 4)}-12` } : {}),
      custom: true,
      note: note.trim() || undefined,
    };
  } else {
    item = {
      id,
      description,
      custom: true,
      note: note.trim() || undefined,
      schedule: [{ month: d.month, day: targetDay, amount: parsedAmount }],
    };
  }

  return { ...plan, incomes: [...plan.incomes, item] };
}

export function updateItem(plan, id, changes) {
  const mapList = (list) =>
    list.map((item) => {
      if (item.id !== id) return item;
      const updated = { ...item, ...changes };
      if (changes.day !== undefined && Array.isArray(updated.schedule)) {
        updated.schedule = updated.schedule.map((s) => ({ ...s, day: changes.day }));
      }
      return updated;
    });
  return {
    ...plan,
    incomes: mapList(plan.incomes),
    expenses: mapList(plan.expenses),
  };
}


// Marca como pagas todas as contas de um mês cujo dia de vencimento seja <= targetDay
export function markAllOverduePaid(plan, ym, targetDay) {
  const { expenses } = monthData(plan, ym);
  const paid = { ...(plan.paid || {}) };
  let count = 0;
  expenses.forEach((e) => {
    if (e.day <= targetDay && !e.paid) {
      paid[e.key] = true;
      count++;
    }
  });
  return { updatedPlan: { ...plan, paid }, count };
}

/* ---------- métricas e comparativo de planos ---------- */
// from: primeiro mês considerado (para comparar planos que começaram em meses diferentes)
export function calculatePlanMetrics(plan, from = plan?.startMonth) {
  if (!plan) return null;
  const months = monthList(plan.startMonth, plan.monthsCount).filter((m) => m >= from);
  let totalIncomes = 0;
  let totalExpenses = 0;
  let totalSurplus = 0;
  let totalReserve = 0;
  let totalFreeCash = 0;
  let dangerMonthCount = 0;
  let totalFixed = 0;
  let totalVariable = 0;
  let totalDebts = 0;

  months.forEach((m) => {
    const s = summarize(plan, m);
    const sim = simulateCashflow(plan, m);
    totalIncomes += s.entradas;
    totalExpenses += s.saidas;
    totalSurplus += s.sobra;
    totalReserve += s.reserva;
    totalFreeCash += s.caixa;
    totalFixed += s.porCategoria.fixo || 0;
    totalVariable += s.porCategoria.variavel || 0;
    totalDebts += s.porCategoria.divida || 0;
    if (sim.alerts.some((a) => a.level === "danger")) {
      dangerMonthCount++;
    }
  });

  const lastMonth = months[months.length - 1];
  const lastSim = simulateCashflow(plan, lastMonth);

  return {
    id: plan.id,
    name: plan.name,
    focus: plan.focus,
    monthsCount: months.length,
    totalIncomes: round2(totalIncomes),
    totalExpenses: round2(totalExpenses),
    totalSurplus: round2(totalSurplus),
    totalReserve: round2(totalReserve),
    totalFreeCash: round2(totalFreeCash),
    avgMonthlySurplus: round2(totalSurplus / months.length),
    finalClosing: round2(lastSim.closing),
    dangerMonthCount,
    totalFixed: round2(totalFixed),
    totalVariable: round2(totalVariable),
    totalDebts: round2(totalDebts),
  };
}

/* ---------- progresso da reserva de emergência ---------- */
export function calculateReserveProgress(plan, currentMonth) {
  if (!plan || !currentMonth) return { accumulatedReserve: 0, monthlyFixed: 0, target6Months: 0, progressPct: 0, monthsCovered: 0 };
  const months = monthList(plan.startMonth, plan.monthsCount);
  let accumulatedReserve = 0;
  for (const m of months) {
    if (monthIndex(m) > monthIndex(currentMonth)) break;
    const s = summarize(plan, m);
    accumulatedReserve += s.reserva;
  }
  const currentSummary = summarize(plan, currentMonth);
  const monthlyFixed = currentSummary.porCategoria.fixo || 1;
  const target6Months = round2(monthlyFixed * 6);
  const progressPct = target6Months > 0 ? Math.min(Math.round((accumulatedReserve / target6Months) * 100), 100) : 100;
  const monthsCovered = monthlyFixed > 0 ? round2(accumulatedReserve / monthlyFixed) : 0;

  return {
    accumulatedReserve: round2(accumulatedReserve),
    monthlyFixed: round2(monthlyFixed),
    target6Months,
    progressPct,
    monthsCovered,
  };
}

/* ---------- fechamento de mês ---------- */
/**
 * Registra o fechamento do mês: todas as despesas foram pagas.
 * Armazena o caixa livre no momento do fechamento para exibição.
 * OBS: o carry-forward para o mês seguinte já acontece automaticamente
 * via openingFor (acumula entradas - saídas). Este registro é auditável.
 */
export function closeMonth(plan, ym) {
  const s = summarize(plan, ym);
  const record = {
    month: ym,
    caixaLivre: s.caixa,
    sobra: s.sobra,
    closedAt: new Date().toISOString(),
  };
  const existing = (plan.closedMonths || []).filter((c) => c.month !== ym);
  return { ...plan, closedMonths: [...existing, record] };
}

export function reopenMonth(plan, ym) {
  return {
    ...plan,
    closedMonths: (plan.closedMonths || []).filter((c) => c.month !== ym),
  };
}

export function isMonthClosed(plan, ym) {
  return (plan.closedMonths || []).some((c) => c.month === ym);
}

export function getClosedMonthData(plan, ym) {
  return (plan.closedMonths || []).find((c) => c.month === ym) || null;
}

/* ---------- transferências entre caixa e caixinhas da reserva ---------- */
export function addTransfer(plan, { month, day, from, to, amount, note = "" }) {
  const parsedAmount = round2(amount);
  if (!(parsedAmount > 0)) return plan;

  // Normaliza 'reserva' legada para 'principal'
  let normalizedFrom = from === "reserva" ? "principal" : from;
  let normalizedTo = to === "reserva" ? "principal" : to;

  if (normalizedFrom === normalizedTo) return plan;

  // REGRA: Movimentação do Caixa Livre APENAS com a Reserva Principal
  if (normalizedFrom === "caixa" && normalizedTo !== "principal") {
    throw new Error("O Caixa Livre só pode movimentar saldo com a Reserva Principal.");
  }
  if (normalizedTo === "caixa" && normalizedFrom !== "principal") {
    throw new Error("O resgate para o Caixa Livre só pode ser feito a partir da Reserva Principal.");
  }

  const buckets = getPlanBuckets(plan);
  const validIds = ["caixa", ...buckets.map((b) => b.id)];
  if (!validIds.includes(normalizedFrom) || !validIds.includes(normalizedTo)) {
    return plan;
  }

  const targetDay = clampDay(month, day || 1);
  const transfer = {
    id: newId("trf"),
    month,
    day: targetDay,
    from: normalizedFrom,
    to: normalizedTo,
    amount: parsedAmount,
    note: note.trim() || undefined,
    createdAt: new Date().toISOString(),
  };

  return {
    ...plan,
    transfers: [...(plan.transfers || []), transfer],
  };
}

export function removeTransfer(plan, id) {
  return {
    ...plan,
    transfers: (plan.transfers || []).filter((t) => t.id !== id),
  };
}

/* ---------- caixinhas de reserva (sub-reservas por plano) ---------- */
export const DEFAULT_BUCKET = {
  id: "principal",
  name: "Reserva Principal",
  icon: "🛡️",
  isDefault: true,
  target: null,
};

export function getPlanBuckets(plan) {
  if (Array.isArray(plan?.reserveBuckets) && plan.reserveBuckets.length > 0) {
    const hasPrincipal = plan.reserveBuckets.some((b) => b.id === "principal");
    if (!hasPrincipal) {
      return [DEFAULT_BUCKET, ...plan.reserveBuckets];
    }
    return plan.reserveBuckets;
  }
  return [DEFAULT_BUCKET];
}

export function addReserveBucket(plan, { name, icon, target }) {
  const trimmed = name?.trim();
  if (!trimmed) return plan;
  const buckets = getPlanBuckets(plan);
  const id = newId("bkt");
  const parsedTarget =
    target !== undefined && target !== null && target !== ""
      ? Math.max(0, parseFloat(String(target).replace(",", ".")) || 0)
      : null;

  const newBucket = {
    id,
    name: trimmed,
    icon: icon?.trim() || "🎯",
    target: parsedTarget,
    isDefault: false,
    createdAt: new Date().toISOString(),
  };

  return {
    ...plan,
    reserveBuckets: [...buckets, newBucket],
  };
}

export function updateReserveBucket(plan, id, changes) {
  const buckets = getPlanBuckets(plan);
  const updated = buckets.map((b) => {
    if (b.id !== id) return b;
    const res = { ...b };
    if (changes.name && changes.name.trim()) res.name = changes.name.trim();
    if (changes.icon && changes.icon.trim()) res.icon = changes.icon.trim();
    if (changes.target !== undefined) {
      res.target =
        changes.target === null || changes.target === ""
          ? null
          : Math.max(0, parseFloat(String(changes.target).replace(",", ".")) || 0);
    }
    return res;
  });

  return {
    ...plan,
    reserveBuckets: updated,
  };
}

export function deleteReserveBucket(plan, id) {
  if (id === "principal") return plan; // Não pode excluir o Hub Central
  const buckets = getPlanBuckets(plan).filter((b) => b.id !== id);

  // Redireciona transferências órfãs para a Reserva Principal
  const transfers = (plan.transfers || [])
    .map((t) => {
      let from = t.from === id ? "principal" : t.from;
      let to = t.to === id ? "principal" : t.to;
      return { ...t, from, to };
    })
    .filter((t) => t.from !== t.to);

  return {
    ...plan,
    reserveBuckets: buckets,
    transfers,
  };
}

/**
 * Calcula os saldos acumulados de cada caixinha até o mês indicado.
 * - Reserva Principal: recebe 50% da sobra automática de todos os meses + transferências recebidas - enviadas.
 * - Outras Caixinhas: transferências recebidas - transferências enviadas.
 */
export function calculateBucketBalances(plan, upToMonth) {
  if (!plan) return [];
  const buckets = getPlanBuckets(plan);
  const months = monthList(plan.startMonth, plan.monthsCount);
  const targetIdx = upToMonth ? monthIndex(upToMonth) : Infinity;

  // 1. Acumula baseReserva (50% da sobra) gerada até upToMonth
  let totalBaseReserva = 0;
  for (const m of months) {
    if (monthIndex(m) > targetIdx) break;
    const s = summarize(plan, m);
    totalBaseReserva += s.baseReserva;
  }

  // 2. Transações realizadas até upToMonth
  const transfers = (plan.transfers || []).filter((t) => monthIndex(t.month) <= targetIdx);

  return buckets.map((b) => {
    let balance = b.id === "principal" ? totalBaseReserva : 0;

    for (const t of transfers) {
      const from = t.from === "reserva" ? "principal" : t.from;
      const to = t.to === "reserva" ? "principal" : t.to;

      if (to === b.id) balance += t.amount;
      if (from === b.id) balance -= t.amount;
    }

    const rounded = round2(balance);
    const target = b.target || null;
    const progressPct = target && target > 0 ? Math.min(Math.round((rounded / target) * 100), 100) : null;

    return {
      ...b,
      balance: rounded,
      progressPct,
    };
  });
}

