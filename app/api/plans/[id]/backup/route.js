import { NextResponse } from "next/server";
import { readBackup } from "@/lib/storage.mjs";
import { getSessionUser } from "@/lib/auth.mjs";

export const dynamic = "force-dynamic";

// Cópia do plano guardada antes da última conversão de formato
export async function GET(_req, { params }) {
  try {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
    const { id } = await params;
    const plan = await readBackup(user.id, id);
    if (!plan) {
      return NextResponse.json({ error: "Este plano ainda não tem cópia de segurança." }, { status: 404 });
    }
    return NextResponse.json({ plan });
  } catch (e) {
    return NextResponse.json({ error: e.message || "Erro ao ler a cópia." }, { status: 500 });
  }
}
