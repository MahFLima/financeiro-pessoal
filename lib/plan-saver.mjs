// Fila de salvamento de um plano (sem React, para poder ser testada).
// - agrupa edições seguidas (debounce) e nunca envia dois salvamentos ao mesmo tempo
// - tenta de novo sozinha quando a rede ou o servidor falham
// - detecta quando o plano mudou em outro lugar: `rev` é a revisão em que esta aba se baseia
//
// save(plan) deve devolver { rev } ou lançar um erro com `status` (HTTP) e, no 409, `body.plan`.

const sameContent = (a, b) => JSON.stringify({ ...a, rev: 0 }) === JSON.stringify({ ...b, rev: 0 });
const isTemporary = (e) => !e.status || e.status >= 500;

export function createPlanSaver({
  save,
  onStatus = () => {},
  onConflict = () => {},
  debounceMs = 350,
  retryMs = [2000, 5000, 15000, 30000],
}) {
  let current = null;
  let rev = 0;
  let dirty = false;
  let conflict = null; // versão do servidor, enquanto a pessoa não decide
  let running = null;
  let timer = null;
  let failures = 0;
  let unconfirmed = []; // envios sem resposta: podem ter sido gravados mesmo assim
  let session = 0; // muda a cada load/discard, para ignorar respostas atrasadas

  const reset = (plan) => {
    clearTimeout(timer);
    session++;
    running = null;
    current = plan;
    rev = plan?.rev ?? 0;
    dirty = false;
    conflict = null;
    failures = 0;
    unconfirmed = [];
  };

  const schedule = (ms) => {
    clearTimeout(timer);
    timer = setTimeout(flush, ms);
  };

  async function run() {
    const mine = session;
    while (dirty && current && !conflict) {
      const snapshot = current;
      dirty = false;
      onStatus("saving");
      try {
        const res = await save({ ...snapshot, rev });
        if (mine !== session) return false;
        rev = res.rev;
        failures = 0;
        unconfirmed = [];
      } catch (e) {
        if (mine !== session) return false;
        dirty = true;
        if (e.status === 409 && e.body?.plan) {
          const server = e.body.plan;
          if (unconfirmed.some((p) => sameContent(p, server))) {
            // A "outra versão" é um envio nosso cuja resposta se perdeu: segue a partir dela
            rev = server.rev ?? 0;
            unconfirmed = [];
            continue;
          }
          conflict = server;
          onStatus("conflict");
          onConflict(server);
          return false;
        }
        const retry = isTemporary(e);
        if (retry) {
          unconfirmed.push(snapshot);
          schedule(retryMs[Math.min(failures, retryMs.length - 1)]);
          failures++;
        }
        onStatus("error", e.message, retry);
        return false;
      }
    }
    if (conflict) return false;
    if (current && mine === session) onStatus("saved");
    return true;
  }

  // Salva o que estiver pendente. Devolve true se não sobrou nada por salvar.
  function flush() {
    clearTimeout(timer);
    if (running) return running;
    if (conflict) return Promise.resolve(false);
    if (!dirty) return Promise.resolve(true);
    const p = run().finally(() => {
      if (running === p) running = null;
    });
    running = p;
    return p;
  }

  return {
    flush,
    // A conexão voltou: tenta já, e recomeça a contagem de espera se ainda falhar
    retryNow() {
      failures = 0;
      return flush();
    },
    load: reset,
    discard: () => reset(null),
    update(plan) {
      current = plan;
      dirty = true;
      if (conflict) return;
      onStatus("saving");
      schedule(debounceMs);
    },
    hasPending: () => dirty || running !== null,
    // Resolução de conflito
    keepMine() {
      if (!conflict) return Promise.resolve(true);
      rev = conflict.rev ?? 0;
      conflict = null;
      dirty = true;
      return flush();
    },
    useServer() {
      const server = conflict;
      if (server) reset(server);
      return server;
    },
  };
}
