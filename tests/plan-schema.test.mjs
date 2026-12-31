import { test } from "node:test";
import assert from "node:assert/strict";
import * as f from "../lib/finance.mjs";
import * as s from "../lib/plan-schema.mjs";
import { buildBasePlan } from "../lib/seed.mjs";

const months = f.monthList("2026-11", 14);
const forward = (id, from, v) => Object.fromEntries(months.filter((m) => m >= from).map((m) => [`${id}@${m}`, v]));

// Plano no formato antigo, com um pouco de tudo
const old = (extra = {}) => ({
  id: "planA", name: "Antigo", startMonth: "2026-11", monthsCount: 14, openingBalance: 100, accumulate: true,
  salary: { gross: 5000, net: 4000 },
  incomes: [
    { id: "i1", description: "Trabalho", startMonth: "2026-11", day: 5, amount: 3900, installments: null, endMonth: "2026-12" },
    { id: "i2", description: "Bônus", schedule: [{ month: "2026-12", day: 9, amount: 300 }] },
    { id: "inc-13-1", description: "13º 1", schedule: [{ month: "2026-11", day: 30, amount: 2500 }, { month: "2027-11", day: 30, amount: 2500 }] },
    { id: "inc-13-2", description: "13º 2", schedule: [{ month: "2026-12", day: 20, amount: 1234 }] },
  ],
  expenses: [
    { id: "e1", description: "Aluguel", category: "fixo", startMonth: "2026-11", day: 10, amount: 1500, installments: null },
    { id: "e2", description: "Carro", category: "divida", startMonth: "2026-11", day: 12, amount: 800, installments: 48 },
  ],
  overrides: { "e1@2026-12": 1450, ...forward("e1", "2027-02", 1600), ...forward("e2", "2027-05", 850), "inc-13-1@2026-11": 2400 },
  paid: { "e1@2026-11": true, "inc-13-1@2026-11": true },
  transfers: [], closedMonths: [],
  ...extra,
});
const totals = (p) => months.map((m) => { const x = f.summarize(p, m); return [x.entradas, x.saidas, x.pagas]; });

test("converter não muda nenhum total de nenhum mês nem o plano original", () => {
  const before = old();
  const copy = structuredClone(before);
  const p = s.migratePlan(before);
  assert.deepEqual(totals(p), totals(before));
  assert.deepEqual(before, copy);
  assert.equal(p.schema, 2);
  assert.equal(p.salarySetup, "pending");
  assert.equal(s.migratePlan(p), p);
});

test("'este e os próximos' antigo continua depois do último mês antigo", () => {
  const p = s.withHorizon(s.migratePlan(old()), "2027-06");
  assert.deepEqual(f.monthData(p, "2028-03").expenses.map((e) => e.amount), [1600, 850]);
  assert.deepEqual(p.overrides, { "e1@2026-12": 1450, "inc-13-1@2026-11": 2400, "inc-13-2@2026-12": 1234 });
});

test("horizonte: hoje + 12 meses, mantendo o histórico", () => {
  const range = (today, start = "2026-11") => {
    const p = s.withHorizon({ startMonth: start }, today);
    const l = f.monthList(p.startMonth, p.monthsCount);
    return [l[0], l.at(-1)];
  };
  assert.deepEqual(range("2026-12"), ["2026-11", "2027-12"]);
  assert.deepEqual(range("2027-01"), ["2026-11", "2028-01"]);
  assert.deepEqual(range("2029-07"), ["2026-11", "2030-07"]);
});

test("receita escolhida vira o salário, sem contar em dobro e sem data final", () => {
  const p = s.markAsSalary(s.preparePlan(old(), "2026-12"), "i1");
  const entradas = (m) => f.monthData(p, m).incomes.filter((o) => o.itemId === "i1").map((o) => o.amount);
  assert.deepEqual(["2026-11", "2026-12", "2027-01", "2027-12"].map(entradas), [[3900], [3900], [3900], [3900]]);
  assert.equal(p.incomes.filter((i) => i.rule === "salario").length, 1);
  assert.equal(p.salarySetup, undefined);
  assert.equal(f.salaryAt(p, "2027-01").gross, 5000);
});

test("receita com valores editados mantém cada mês ao virar salário", () => {
  const base = old({ overrides: { ...forward("i1", "2027-03", 4200), "i1@2026-12": 3000 } });
  delete base.incomes[0].endMonth;
  const migrated = s.migratePlan(base);
  const of = (p) => months.map((m) => f.monthData(p, m).incomes.find((o) => o.itemId === "i1").amount);
  assert.deepEqual(of(s.markAsSalary(migrated, "i1")), of(base));
});

test("salário novo começa só no mês escolhido", () => {
  const p = s.startSalary(s.migratePlan(old({ incomes: [] })), { from: "2027-01", gross: 5000, net: 4000, day: 6 });
  assert.deepEqual(["2026-12", "2027-01"].map((m) => f.summarize(p, m).entradas), [0, 4000]);
  assert.equal(p.salarySetup, undefined);
});

test("plano vazio não gera pergunta; plano novo já nasce no formato atual", () => {
  const empty = s.migratePlan(old({ incomes: [], salary: { gross: 0, net: 0 }, overrides: {} }));
  assert.equal(empty.salarySetup, undefined);
  const p = buildBasePlan({ id: "planD", name: "Novo", salary: { gross: 5000, net: 4000 } });
  assert.equal(p.schema, s.PLAN_SCHEMA);
  assert.equal(f.summarize(p, p.startMonth).entradas, 4000);
  assert.equal(buildBasePlan({ id: "planD", name: "Novo" }).incomes.length, 0);
});
