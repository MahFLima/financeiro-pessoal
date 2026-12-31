// Dados iniciais (seed) limpos para novos planos.
import { setSalary } from "./finance.mjs";
import { HORIZON_MONTHS, PLAN_SCHEMA } from "./plan-schema.mjs";

// Planos novos começam no mês atual (no horário do Brasil, já que o servidor pode estar em UTC)
const startMonth = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit" })
    .format(new Date())
    .slice(0, 7);

const PLAN_DEFS = {
  planA: {
    name: "Plano A",
    focus: "Foco Apartamento",
    expenses: () => [],
  },
  planB: {
    name: "Plano B",
    focus: "Foco Carro",
    expenses: () => [],
  },
  planC: {
    name: "Plano C",
    focus: "Foco Básico",
    expenses: () => [],
  },
};

export const SEED_IDS = Object.keys(PLAN_DEFS);

// Plano em branco. salary: { gross, net } opcional, lançado todo mês a partir do primeiro.
export function buildBasePlan({ id, name, focus, salary }) {
  const start = startMonth();
  const plan = {
    schema: PLAN_SCHEMA,
    id,
    name,
    focus: focus || "Personalizado",
    salary: { steps: [] },
    openingBalance: 0,
    accumulate: true,
    startMonth: start,
    monthsCount: HORIZON_MONTHS,
    incomes: [],
    expenses: [],
    reserveBuckets: [
      { id: "principal", name: "Reserva Principal", icon: "🛡️", isDefault: true, target: null }
    ],
    transfers: [],
    closedMonths: [],
    paid: {},
    overrides: {},
  };
  return salary ? setSalary(plan, { from: start, ...salary }) : plan;
}

export function buildSeedPlan(id) {
  const def = PLAN_DEFS[id];
  const plan = buildBasePlan({ id, name: def.name, focus: def.focus });
  plan.expenses.push(...def.expenses());
  return plan;
}
