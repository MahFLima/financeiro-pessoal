// Persistência no banco SQLite/libSQL por usuário.
import { buildBasePlan, SEED_IDS } from "./seed.mjs";
import {
  deleteUserPlan,
  listUserPlans,
  readUserPlan,
  writeUserPlan,
} from "./db.mjs";

const ID_RE = /^plan[A-Za-z0-9]+$/;
const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

export const PROTECTED_IDS = SEED_IDS;

function assertUserId(userId) {
  if (typeof userId !== "string" || !userId.trim()) {
    throw new Error("Usuário inválido.");
  }
}

function assertPlanId(id) {
  if (!ID_RE.test(id)) throw new Error("ID de plano inválido");
}

export async function readPlan(userId, id) {
  assertUserId(userId);
  assertPlanId(id);
  return await readUserPlan(userId, id);
}

export async function listPlans(userId) {
  assertUserId(userId);
  return await listUserPlans(userId);
}

export async function writePlan(userId, plan) {
  assertUserId(userId);
  if (!plan || typeof plan !== "object") throw new Error("Plano inválido.");
  assertPlanId(plan.id);
  return await writeUserPlan(userId, plan);
}

export async function createPlan(userId, { name, copyFrom, gross, net } = {}) {
  assertUserId(userId);

  const existing = (await listPlans(userId)).map((p) => p.id);
  let id = null;
  let label = null;
  for (const l of LETTERS) {
    if (!existing.includes(`plan${l}`)) {
      id = `plan${l}`;
      label = l;
      break;
    }
  }
  if (!id) {
    let n = 1;
    while (existing.includes(`plan${n}`)) n++;
    id = `plan${n}`;
    label = String(n);
  }
  const finalName = (name && String(name).trim()) || `Plano ${label}`;

  let salary = undefined;
  if ((gross !== undefined && gross !== null && gross !== "") || (net !== undefined && net !== null && net !== "")) {
    salary = {
      gross: Math.max(0, parseFloat(String(gross).replace(",", ".")) || 0),
      net: Math.max(0, parseFloat(String(net).replace(",", ".")) || 0),
    };
  }

  let plan;
  if (copyFrom) {
    assertPlanId(copyFrom);
    const src = await readPlan(userId, copyFrom);
    if (!src) throw new Error("Plano de origem não encontrado");
    plan = {
      ...structuredClone(src),
      id,
      name: finalName,
      focus: `Cópia de ${src.name}`,
      ...(salary ? { salary } : {}),
    };
  } else {
    plan = buildBasePlan({ id, name: finalName, focus: "Personalizado", salary, clean: true });
  }
  await writePlan(userId, plan);
  return plan;
}

export async function deletePlan(userId, id) {
  assertUserId(userId);
  assertPlanId(id);
  if (PROTECTED_IDS.includes(id)) {
    throw new Error("Este plano base não pode ser excluído.");
  }
  await deleteUserPlan(userId, id);
}
