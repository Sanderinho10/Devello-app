import { NextResponse, type NextRequest } from "next/server";
import { errorResponse, sessionOr401 } from "@/lib/api";
import { requireAdmin } from "@/lib/api-admin";
import { brukereISelskap } from "@/lib/selskap/medlemskap";
import { supabaseAdmin } from "@/lib/supabase/server";

/**
 * Navn og telefon på et medlem.
 *
 * Det er disse som står som avsender på tilbudene medlemmet lager. Alle kan
 * rette sitt eget; administrator kan rette alle i selskapet.
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await sessionOr401();
  if (session instanceof NextResponse) return session;

  const { id } = await params;
  if (id !== session.userId) {
    const denied = await requireAdmin(session);
    if (denied) return denied;
  }

  try {
    const body = (await request.json()) as { full_name?: string; phone?: string };
    const navn = (body.full_name ?? "").trim();
    if (!navn) return NextResponse.json({ error: "Navn mangler." }, { status: 400 });

    const admin = supabaseAdmin();
    // En id fra klienten er aldri nok alene: medlemmet må høre til selskapet.
    const medlemmer = await brukereISelskap(admin, session.companyId);
    if (!medlemmer.some((m) => m.id === id)) {
      return NextResponse.json({ error: "Fant ikke medlemmet" }, { status: 404 });
    }

    const { error } = await admin
      .from("users")
      .update({ full_name: navn, phone: (body.phone ?? "").trim() || null })
      .eq("id", id);
    if (error) throw new Error(error.message);

    return NextResponse.json({ ok: true });
  } catch (err) {
    return errorResponse(err);
  }
}
