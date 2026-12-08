import { NextResponse, type NextRequest } from "next/server";
import { errorResponse, sessionOr401 } from "@/lib/api";
import { merkEndringarSett } from "@/lib/ordre/notatSett";
import { ordreModulEllers403 } from "@/lib/ordre/tilgang";
import { supabaseAdmin } from "@/lib/supabase/server";

/**
 * Kontoret har sett endringene fra tilbudet på ordren.
 *
 *   POST /api/orders/{id}/notat/sett
 *
 * Kalles av Notater-fanen i nettappen når den åpnes. Merker endringsnotat
 * som andre har skrevet, så det røde tallet på fanen forsvinner. Egne notat
 * røres ikke. Ordren må høre til selskapet i sesjonen.
 */
export async function POST(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await sessionOr401();
  if (session instanceof NextResponse) return session;

  try {
    const { id } = await params;
    const admin = supabaseAdmin();
    const avvist = await ordreModulEllers403(admin, session.companyId);
    if (avvist) return avvist;

    const { data: ordre } = await admin
      .from("orders")
      .select("id")
      .eq("id", id)
      .eq("company_id", session.companyId)
      .maybeSingle();
    if (!ordre) return NextResponse.json({ error: "Fant ikke ordren" }, { status: 404 });

    const ids = await merkEndringarSett(admin, { companyId: session.companyId, orderId: ordre.id, userId: session.userId });
    return NextResponse.json({ ok: true, sett: ids.length });
  } catch (err) {
    return errorResponse(err);
  }
}
