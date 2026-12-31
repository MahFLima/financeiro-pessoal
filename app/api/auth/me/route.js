import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth.mjs";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
    }
    return NextResponse.json({
      user: { id: user.id, name: user.name, email: user.email },
    });
  } catch (e) {
    const msg = e?.message || "Erro ao obter sessão.";
    const status = msg.includes("JWT_SECRET") ? 500 : 500;
    return NextResponse.json({ error: msg }, { status });
  }
}
