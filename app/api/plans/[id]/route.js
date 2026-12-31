import { NextResponse } from "next/server";
import { deletePlan, listPlans, readPlan, savePlan } from "@/lib/storage.mjs";
import { getSessionUser } from "@/lib/auth.mjs";
import { schemaOf } from "@/lib/plan-schema.mjs";

export const dynamic = "force-dynamic";

function statusFromError(e, fallback = 400) {
  const msg = e?.message || "";
  if (msg.includes("Não autorizado")) return 401;
  if (msg.includes("não encontrado")) return 404;
  if (msg.includes("não pode ser excluído")) return 403;
  if (msg.includes("inválid") || msg.includes("divergente")) return 400;
  if (msg.includes("JWT_SECRET")) return 500;
  return fallback;
}

export async function GET(_req, { params }) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
    }
    const { id } = await params;
    const plan = await readPlan(user.id, id);
    if (!plan) return NextResponse.json({ error: "Plano não encontrado" }, { status: 404 });
    return NextResponse.json({ plan });
  } catch (e) {
    return NextResponse.json({ error: e.message || "Erro ao ler plano." }, { status: statusFromError(e) });
  }
}

export async function PUT(req, { params }) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
    }
    const { id } = await params;
    const body = await req.json();
    if (!body || typeof body !== "object" || body.id !== id) {
      return NextResponse.json({ error: "Corpo inválido (id divergente)" }, { status: 400 });
    }
    if (!Array.isArray(body.incomes) || !Array.isArray(body.expenses)) {
      return NextResponse.json({ error: "incomes e expenses devem ser listas" }, { status: 400 });
    }
    const stored = await readPlan(user.id, id);
    if (!stored) return NextResponse.json({ error: "Plano não encontrado" }, { status: 404 });
    if (schemaOf(body) < schemaOf(stored)) {
      // Aba aberta antes de uma atualização do app: gravar desfaria a conversão do plano
      return NextResponse.json({ error: "esta aba está desatualizada. Recarregue a página." }, { status: 400 });
    }
    const rev = await savePlan(user.id, body);
    if (rev === null) {
      const plan = await readPlan(user.id, id);
      if (!plan) return NextResponse.json({ error: "Plano não encontrado" }, { status: 404 });
      return NextResponse.json({ error: "O plano foi alterado em outro lugar.", plan }, { status: 409 });
    }
    return NextResponse.json({ ok: true, rev });
  } catch (e) {
    return NextResponse.json({ error: e.message || "Erro ao salvar plano." }, { status: statusFromError(e, 500) });
  }
}

export async function DELETE(_req, { params }) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
    }
    const { id } = await params;
    await deletePlan(user.id, id);
    return NextResponse.json({ ok: true, plans: await listPlans(user.id) });
  } catch (e) {
    return NextResponse.json({ error: e.message || "Erro ao excluir plano." }, { status: statusFromError(e) });
  }
}
