import { test } from "node:test";
import assert from "node:assert/strict";
import * as f from "../lib/finance.mjs";

const base = (extra = {}) => ({
  id: "planA", name: "Teste", startMonth: "2026-11", monthsCount: 14, openingBalance: 0, accumulate: true,
  salary: { gross: 0, net: 0 }, incomes: [], expenses: [], transfers: [], closedMonths: [], paid: {}, overrides: {},
  ...extra,
});
const rec = (id, amount, extra = {}) => ({
  id, description: id, category: "fixo", amount, day: 10, startMonth: "2026-11", installments: null, ...extra,
});
const amounts = (p, m) => f.monthData(p, m).expenses.map((e) => e.amount);
const count = (p, months) => months.map((m) => f.monthData(p, m).expenses.length);

test("meses: soma vira o ano e respeita o fim do mês", () => {
  assert.equal(f.addMonths("2026-12", 1), "2027-01");
  assert.equal(f.addMonths("2027-01", -1), "2026-12");
  assert.equal(f.clampDay("2027-02", 31), 28);
  assert.equal(f.clampDay("2028-02", 31), 29);
});

test("parcelas aparecem só pelo número de meses contratado", () => {
  const p = base({ expenses: [rec("x", 100, { installments: 2 })] });
  assert.deepEqual(count(p, ["2026-11", "2026-12", "2027-01"]), [1, 1, 0]);
  assert.equal(f.monthData(p, "2026-12").expenses[0].installment, 2);
});

test("resumo: sobra dividida em reserva e caixa; déficit não gera reserva", () => {
  const p = base({ incomes: [rec("i", 1000)], expenses: [rec("e", 400)] });
  const s = f.summarize(p, "2026-11");
  assert.deepEqual([s.sobra, s.reserva, s.caixa], [600, 300, 300]);
  const d = f.summarize(base({ expenses: [rec("e", 400)] }), "2026-11");
  assert.deepEqual([d.sobra, d.reserva, d.caixa], [-400, 0, -400]);
});

test("aporte e resgate movem dinheiro entre caixa e reserva", () => {
  let p = base({ incomes: [rec("i", 1000)] });
  p = f.addTransfer(p, { month: "2026-11", day: 15, from: "caixa", to: "principal", amount: 100 });
  const s = f.summarize(p, "2026-11");
  assert.deepEqual([s.reserva, s.caixa], [600, 400]);
  assert.throws(() => f.addTransfer(p, { month: "2026-11", from: "caixa", to: "outra", amount: 1 }));
});

test("fluxo diário: entrada do mesmo dia vem antes da saída e falta de saldo gera alerta", () => {
  const ok = f.simulateCashflow(base({ incomes: [rec("i", 100)], expenses: [rec("e", 100)] }), "2026-11");
  assert.equal(ok.ok, true);
  const bad = f.simulateCashflow(base({ incomes: [rec("i", 100, { day: 20 })], expenses: [rec("e", 100)] }), "2026-11");
  assert.equal(bad.ok, false);
  assert.equal(bad.lowest.balance, -100);
  assert.equal(bad.closing, 0);
});

test("saldo passa de um mês para o outro só quando configurado", () => {
  const p = base({ openingBalance: 50, incomes: [rec("i", 100)] });
  assert.equal(f.openingFor(p, "2027-01"), 250);
  assert.equal(f.openingFor({ ...p, accumulate: false }, "2027-01"), 0);
});

test("editar valor: só este mês ou este e os próximos", () => {
  const p = base({ expenses: [rec("e", 100)] });
  const occ = f.monthData(p, "2026-12").expenses[0];
  const months = ["2026-11", "2026-12", "2027-01"];
  const one = f.applyOverride(p, occ, 150);
  assert.deepEqual(months.map((m) => amounts(one, m)[0]), [100, 150, 100]);
  const fwd = f.applyOverride(p, occ, 150, true);
  assert.deepEqual(months.map((m) => amounts(fwd, m)[0]), [100, 150, 150]);
  assert.deepEqual(f.applyOverride(one, f.monthData(one, "2026-12").expenses[0], 100).overrides, {});
});

test("nova despesa entra no mês da data; 'até Dezembro' termina no mesmo ano", () => {
  const once = f.addCustomExpense(base(), { description: "a", amount: 10, date: "2027-02-28" });
  assert.deepEqual(count(once, ["2026-11", "2027-02", "2027-03"]), [0, 1, 0]);
  const dec = f.addCustomExpense(base(), { description: "a", amount: 10, date: "2026-11-05", recurrence: "untilDec" });
  assert.deepEqual(count(dec, ["2026-11", "2026-12", "2027-01"]), [1, 1, 0]);
});

test("pagar vencidas marca só até o dia informado", () => {
  const p = base({ expenses: [rec("a", 1, { day: 5 }), rec("b", 1, { day: 20 })] });
  const { updatedPlan, count: n } = f.markAllOverduePaid(p, "2026-11", 10);
  assert.equal(n, 1);
  assert.deepEqual(updatedPlan.paid, { "a@2026-11": true });
  assert.equal(f.markAllOverduePaid(p, "2026-11", 0).count, 0);
});

test("13º: duas parcelas todo ano, sem duplicar, acompanhando o salário", () => {
  let p = f.setSalary(base({ monthsCount: 30 }), { from: "2026-11", gross: 5000, net: 4000, day: 5 });
  assert.equal(f.has13th(p), false);
  p = f.add13th(f.add13th(p));
  assert.equal(f.has13th(p), true);
  p = f.setSalary(p, { from: "2027-03", gross: 6000, net: 4800 });
  const in13 = (m) => f.monthData(p, m).incomes.filter((o) => o.rule !== "salario").map((o) => o.amount);
  assert.deepEqual(["2026-11", "2026-12", "2027-06", "2027-11", "2027-12", "2028-11"].map(in13), [
    [2500], [1500], [], [3000], [1800], [3000],
  ]);
});

test("13º: remover um ano mantém os outros", () => {
  let p = f.add13th(f.setSalary(base({ monthsCount: 30 }), { from: "2026-11", gross: 5000, net: 4000 }));
  p = f.removeItem(p, "inc-13-1", "2027-11", "single");
  const n = (x, m) => f.monthData(x, m).incomes.length;
  assert.deepEqual([n(p, "2026-11"), n(p, "2027-11"), n(p, "2028-11")], [2, 1, 2]);
  p = f.removeItem(p, "inc-13-1", "2028-11", "forward");
  assert.deepEqual([n(p, "2026-11"), n(p, "2028-11")], [2, 1]);
});

const nets = (p, months) => months.map((m) => f.summarize(p, m).entradas);

test("salário entra todo mês e o reajuste não muda os meses anteriores", () => {
  let p = f.setSalary(base(), { from: "2026-12", gross: 5000, net: 4000, day: 7 });
  p = f.setSalary(p, { from: "2027-02", gross: 5500, net: 4400 });
  assert.equal(p.incomes.length, 1);
  assert.equal(p.incomes[0].day, 7);
  assert.deepEqual(nets(p, ["2026-11", "2026-12", "2027-01", "2027-02", "2027-12"]), [0, 4000, 4000, 4400, 4400]);
  assert.deepEqual(nets(f.removeSalaryStep(p, "2027-02"), ["2027-01", "2027-02"]), [4000, 4000]);
  assert.equal(f.removeSalaryStep(p, "2026-12"), p);
});

test("salário: editar um mês, editar em diante, encerrar e retomar", () => {
  const p = f.setSalary(base(), { from: "2026-11", gross: 5000, net: 4000 });
  const occ = f.monthData(p, "2027-01").incomes[0];
  const months = ["2026-12", "2027-01", "2027-02", "2027-03", "2027-04"];
  assert.deepEqual(nets(f.applyOverride(p, occ, 3000), months), [4000, 3000, 4000, 4000, 4000]);
  const fwd = f.applyOverride(p, occ, 4500, true);
  assert.deepEqual(nets(fwd, months), [4000, 4500, 4500, 4500, 4500]);
  assert.equal(f.salaryAt(fwd, "2027-01").gross, 5000);
  const ended = f.removeItem(p, occ.itemId, "2027-01", "forward");
  assert.deepEqual(nets(ended, months), [4000, 0, 0, 0, 0]);
  assert.deepEqual(nets(f.setSalary(ended, { from: "2027-03", gross: 1, net: 100 }), months), [4000, 0, 0, 100, 100]);
});

test("valor 'este e os próximos' continua valendo quando o horizonte avança", () => {
  const p = base({ expenses: [rec("e", 100)] });
  const fwd = f.applyOverride(p, f.monthData(p, "2027-01").expenses[0], 150, true);
  assert.deepEqual(["2026-12", "2027-01", "2029-06"].map((m) => amounts(fwd, m)[0]), [100, 150, 150]);
});

test("comparação começa no mês pedido", () => {
  const p = base({ incomes: [rec("i", 100)] });
  assert.equal(f.calculatePlanMetrics(p).totalIncomes, 1400);
  assert.equal(f.calculatePlanMetrics(p, "2027-01").totalIncomes, 1200);
});

const removable = () =>
  base({
    expenses: [rec("a", 1), rec("e", 100), rec("z", 1)],
    paid: { "e@2026-11": true, "e@2027-01": true, "a@2027-01": true },
    overrides: { "e@2027-01": 90 },
  });

test("remover só um mês mantém os outros", () => {
  const p = f.removeItem(removable(), "e", "2027-01", "single");
  assert.deepEqual(count(p, ["2026-12", "2027-01", "2027-02"]), [3, 2, 3]);
  assert.deepEqual(p.paid, { "e@2026-11": true, "a@2027-01": true });
});

test("remover este e os próximos mantém os anteriores; no primeiro mês, remove tudo", () => {
  const p = f.removeItem(removable(), "e", "2027-01", "forward");
  assert.deepEqual(count(p, ["2026-12", "2027-01", "2027-12"]), [3, 2, 2]);
  assert.equal(f.removeItem(removable(), "e", "2026-11", "forward").expenses.length, 2);
});

for (const [name, month, scope] of [
  ["um mês", "2027-01", "single"],
  ["este e os próximos", "2027-01", "forward"],
  ["lançamento inteiro", "2026-11", "forward"],
]) {
  test(`desfazer exclusão (${name}) devolve o plano original`, () => {
    const before = removable();
    assert.deepEqual(f.restoreRemoved(f.removeItem(before, "e", month, scope), before, "e"), before);
  });
}

test("desfazer mantém edições feitas depois da exclusão", () => {
  const before = removable();
  let p = f.removeItem(before, "e", "2027-01", "single");
  p = f.updateItem(p, "e", { description: "novo nome" });
  p = f.togglePaid(p, "z@2026-11");
  const undone = f.restoreRemoved(p, before, "e");
  assert.equal(undone.expenses[1].description, "novo nome");
  assert.equal(undone.paid["z@2026-11"], true);
  assert.equal(undone.paid["e@2027-01"], true);
  assert.deepEqual(count(undone, ["2027-01"]), [3]);
});

test("desfazer exclusão de movimentação e de caixinha recupera os saldos", () => {
  let p = f.addReserveBucket(base({ incomes: [rec("i", 1000)] }), { name: "Viagem", icon: "plane", target: 500 });
  const id = p.reserveBuckets[1].id;
  p = f.addTransfer(p, { month: "2026-11", from: "principal", to: id, amount: 200 });
  const balances = (x) => f.calculateBucketBalances(x, "2026-11").map((b) => b.balance);
  assert.deepEqual(balances(p), [300, 200]);

  const noBucket = f.deleteReserveBucket(p, id);
  assert.deepEqual(balances(noBucket), [500]);
  assert.deepEqual(balances(f.restoreRemoved(noBucket, p, id)), [300, 200]);

  const t = p.transfers[0].id;
  assert.deepEqual(f.restoreRemoved(f.removeTransfer(p, t), p, t).transfers, p.transfers);
});
