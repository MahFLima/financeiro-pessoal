import { NextResponse } from "next/server";
import { createPlan, listPlans } from "@/lib/storage.mjs";
import { getSessionUser } from "@/lib/auth.mjs";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
    }
    return NextResponse.json({ plans: await listPlans(user.id) });
  } catch (e) {
    const msg = e?.message || "Erro interno.";
    const status = msg.includes("JWT_SECRET") ? 500 : 500;
    return NextResponse.json({ error: msg }, { status });
  }
}

export async function POST(req) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
    }
    const body = await req.json().catch(() => ({}));
    const plan = await createPlan(user.id, {
      name: typeof body.name === "string" ? body.name : undefined,
      copyFrom: typeof body.copyFrom === "string" ? body.copyFrom : undefined,
      gross: body.gross,
      net: body.net,
    });
    return NextResponse.json({ plan, plans: await listPlans(user.id) }, { status: 201 });
  } catch (e) {
    const msg = e.message || "Erro ao criar plano.";
    const status =
      msg.includes("não pode ser excluído") || msg.includes("inválido") || msg.includes("não encontrado")
        ? 400
        : 400;
    return NextResponse.json({ error: msg }, { status });
  }
}
