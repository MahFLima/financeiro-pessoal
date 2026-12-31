import { test } from "node:test";
import assert from "node:assert/strict";
import { createPlanSaver } from "../lib/plan-saver.mjs";

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const httpError = (status, body) => Object.assign(new Error(`HTTP ${status}`), { status, body });

// Servidor falso com o mesmo controle de revisão do real
function setup(options = {}) {
  const server = { plan: { id: "planA", v: 0, rev: 3 }, puts: [], before: null, after: null };
  const statuses = [];
  const conflicts = [];
  const saver = createPlanSaver({
    debounceMs: 5,
    retryMs: [10],
    onStatus: (s) => statuses.push(s),
    onConflict: (p) => conflicts.push(p),
    save: async (plan) => {
      server.puts.push(plan);
      await server.before?.();
      if ((plan.rev ?? 0) !== server.plan.rev) throw httpError(409, { plan: { ...server.plan } });
      server.plan = { ...plan, rev: server.plan.rev + 1 };
      const rev = server.plan.rev;
      await server.after?.();
      return { rev };
    },
    ...options,
  });
  saver.load({ ...server.plan });
  return { server, saver, statuses, conflicts };
}
const once = (fn) => { let done = false; return () => { if (!done) { done = true; return fn(); } }; };
const fail = (e) => () => { throw e; };

test("agrupa edições seguidas em um só envio", async () => {
  const { server, saver, statuses } = setup();
  for (const v of [1, 2, 3]) saver.update({ id: "planA", v });
  await wait(30);
  assert.equal(server.puts.length, 1);
  assert.equal(server.plan.v, 3);
  assert.equal(statuses.at(-1), "saved");
  assert.equal(saver.hasPending(), false);
});

test("edição feita durante um envio também é salva, em sequência", async () => {
  const { server, saver, conflicts } = setup();
  server.before = once(async () => { saver.update({ id: "planA", v: 2 }); await wait(15); });
  saver.update({ id: "planA", v: 1 });
  assert.equal(await saver.flush(), true);
  assert.equal(server.plan.v, 2);
  assert.equal(conflicts.length, 0);
});

test("falha de rede: avisa que há pendência e tenta de novo sozinho", async () => {
  const { server, saver, statuses } = setup();
  server.before = once(fail(new Error("sem rede")));
  saver.update({ id: "planA", v: 1 });
  assert.equal(await saver.flush(), false);
  assert.equal(saver.hasPending(), true);
  assert.equal(statuses.at(-1), "error");
  await wait(40);
  assert.equal(server.plan.v, 1);
  assert.equal(saver.hasPending(), false);
});

test("conexão voltou: salva na hora, sem esperar a próxima tentativa", async () => {
  const { server, saver } = setup({ retryMs: [60000] });
  server.before = once(fail(new Error("sem rede")));
  saver.update({ id: "planA", v: 1 });
  assert.equal(await saver.flush(), false);
  assert.equal(await saver.retryNow(), true);
  assert.equal(server.plan.v, 1);
  assert.equal(saver.hasPending(), false);
  saver.discard();
});

test("sessão expirada não fica repetindo, mas mantém a alteração", async () => {
  const { server, saver } = setup();
  server.before = once(fail(httpError(401)));
  saver.update({ id: "planA", v: 1 });
  assert.equal(await saver.flush(), false);
  await wait(30);
  assert.equal(server.puts.length, 1);
  assert.equal(saver.hasPending(), true);
  assert.equal(await saver.flush(), true);
});

test("plano alterado em outro lugar: não sobrescreve e permite escolher", async () => {
  for (const choice of ["keepMine", "useServer"]) {
    const { server, saver, conflicts } = setup();
    server.plan = { id: "planA", v: 99, rev: 4 };
    saver.update({ id: "planA", v: 1 });
    assert.equal(await saver.flush(), false);
    assert.equal(server.plan.v, 99);
    assert.equal(conflicts[0].v, 99);
    await saver[choice]();
    assert.equal(server.plan.v, choice === "keepMine" ? 1 : 99);
    assert.equal(saver.hasPending(), false);
  }
});

test("resposta perdida depois de gravar não vira falso conflito", async () => {
  const { server, saver, conflicts } = setup();
  server.after = once(fail(new Error("conexão caiu")));
  saver.update({ id: "planA", v: 1 });
  assert.equal(await saver.flush(), false);
  saver.update({ id: "planA", v: 2 });
  assert.equal(await saver.flush(), true);
  assert.equal(server.plan.v, 2);
  assert.equal(conflicts.length, 0);
});

test("resposta atrasada de um plano descartado é ignorada", async () => {
  const { server, saver } = setup();
  server.before = once(() => wait(20));
  saver.update({ id: "planA", v: 1 });
  const old = saver.flush();
  saver.load({ id: "planB", v: 0, rev: 0 });
  await old;
  assert.equal(saver.hasPending(), false);
});
