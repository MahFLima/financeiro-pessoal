// Formato dos planos salvos: conversão de versões antigas e horizonte móvel.
//   1: salário { gross, net }, 13º com valores fixos por ano, "este e os próximos" gravado mês a mês
//   2: salário com reajustes (salary.steps), lançado sozinho; 13º calculado; valores com steps
import { monthIndex, monthList, occurrencesOf, round2, salaryAt, setSalary } from "./finance.mjs";

export const PLAN_SCHEMA = 2;
export const HORIZON_MONTHS = 13; // o mês atual e os 12 seguintes

export const schemaOf = (plan) => plan?.schema ?? 1;

// O plano vai do início dele (os meses passados são o histórico) até 12 meses depois de hoje
export function withHorizon(plan, today) {
  const elapsed = Math.max(0, monthIndex(today) - monthIndex(plan.startMonth));
  return { ...plan, monthsCount: elapsed + HORIZON_MONTHS };
}

// Deixa um plano salvo pronto para uso na tela
export const preparePlan = (plan, today) => withHorizon(migratePlan(plan), today);

export function migratePlan(old) {
  if (schemaOf(old) >= PLAN_SCHEMA) return old;
  const months = monthList(old.startMonth, old.monthsCount);
  const overrides = { ...(old.overrides || {}) };
  const { gross = 0, net = 0 } = old.salary || {};
  const salary = { steps: [{ from: old.startMonth, gross, net }] };

  // "Este e os próximos" era o mesmo valor repetido até o último mês: vira uma mudança permanente
  const toSteps = (item) => {
    if (!item.startMonth) return item;
    const key = (m) => `${item.id}@${m}`;
    const value = overrides[key(months.at(-1))];
    if (value === undefined || occurrencesOf(item, months.at(-1)).length === 0) return item;
    let i = months.length;
    while (i > 0 && overrides[key(months[i - 1])] === value) i--;
    const run = months.slice(i);
    if (run.length < 2) return item;
    run.forEach((m) => delete overrides[key(m)]);
    return { ...item, steps: [{ from: run[0], amount: value }] };
  };

  // 13º: passa a ser calculado; valores diferentes do cálculo e meses removidos são mantidos
  const to13th = (item) => {
    const rule = item.id === "inc-13-1" ? "13-1" : "13-2";
    const { schedule, ...rest } = item;
    const next = { ...rest, rule, day: schedule[0]?.day ?? 20, startMonth: old.startMonth };
    const byMonth = new Map(schedule.map((s) => [s.month, s]));
    const expected = months.filter((m) => occurrencesOf(next, m, {}, salary).length > 0);
    const present = expected.filter((m) => byMonth.has(m));
    if (present.length === 0) return [];
    const last = present.at(-1);
    if (last !== expected.at(-1)) next.endMonth = last;
    const skip = expected.filter((m) => m < last && !byMonth.has(m));
    if (skip.length) next.skipMonths = skip;
    for (const m of present) {
      const amount = round2(byMonth.get(m).amount);
      const [occ] = occurrencesOf({ ...next, skipMonths: undefined, endMonth: undefined }, m, {}, salary);
      if (overrides[occ.key] === undefined && occ.baseAmount !== amount) overrides[occ.key] = amount;
    }
    return [next];
  };

  const is13th = (i) => (i.id === "inc-13-1" || i.id === "inc-13-2") && Array.isArray(i.schedule);
  const plan = {
    ...old,
    schema: PLAN_SCHEMA,
    salary,
    incomes: (old.incomes || []).flatMap((i) => (is13th(i) ? to13th(i) : [toSteps(i)])),
    expenses: (old.expenses || []).map(toSteps),
    overrides,
  };
  // Só a pessoa sabe qual receita já é o salário; até ela responder, nada é lançado sozinho
  if (net > 0 || salaryCandidates(plan).length > 0) plan.salarySetup = "pending";
  return plan;
}

/* ---------- pergunta sobre o salário (uma vez por plano) ---------- */
export const salaryCandidates = (plan) =>
  plan.incomes.filter((i) => i.startMonth && !i.rule && i.installments == null);

const answered = ({ salarySetup, ...plan }) => plan;

// Uma receita existente passa a ser o salário: mantém valores, dia e edições, e segue sem data final
export function markAsSalary(plan, itemId) {
  const { amount, steps = [], endMonth, ...item } = plan.incomes.find((i) => i.id === itemId);
  const values = [{ from: item.startMonth, amount }, ...steps];
  return answered({
    ...plan,
    incomes: plan.incomes.map((i) => (i.id === itemId ? { ...item, rule: "salario" } : i)),
    salary: { steps: values.map((s) => ({ from: s.from, gross: salaryAt(plan, s.from).gross, net: s.amount })) },
  });
}

// Lança um salário novo; antes de `from` ele não existe
export const startSalary = (plan, { from, gross, net, day }) =>
  answered(setSalary({ ...plan, salary: { steps: [] } }, { from, gross, net, day }));

export const skipSalarySetup = answered;
