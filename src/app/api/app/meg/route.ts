import { NextResponse } from "next/server";
import { errorResponse, sessionOr401 } from "@/lib/api";
import { APP_API_VERSION, hentTimetypar } from "@/lib/app/lese";
import { ordreModulEllers403 } from "@/lib/ordre/tilgang";
import { supabaseAdmin } from "@/lib/supabase/server";
import { hentAktivitetar } from "@/lib/timer/api";
import { hentStandardTimetypar, standardFor, timetyparFor } from "@/lib/timer/standard";

/** Hvem er jeg, hvilket selskap, og hva kan jeg føre timer som. Første kall appen gjør etter innlogging. */
export async function GET() {
  const session = await sessionOr401();
  if (session instanceof NextResponse) return session;

  try {
    const admin = supabaseAdmin();
    const avvist = await ordreModulEllers403(admin, session.companyId);
    if (avvist) return avvist;

    const [{ data: user }, { data: company }, alleTimetyper, standarder, aktivitetar, { data: lager }] = await Promise.all([
      admin.from("users").select("id, full_name, email, role").eq("id", session.userId).single(),
      admin.from("companies").select("id, name, materials_markup_pct").eq("id", session.companyId).single(),
      hentTimetypar(admin, session.companyId),
      // Standard timetype per ansatt (0076). Tom før migrasjonen er kjørt.
      hentStandardTimetypar(admin, session.companyId),
      // Interntid og biler (0068). Tomme lister før migrasjonen er kjørt.
      hentAktivitetar(admin, session.companyId).catch(() => []),
      admin
        .from("stock_locations")
        .select("id, location_no, name, kind, user_id")
        .eq("company_id", session.companyId)
        .eq("active", true)
        .order("location_no"),
    ]);
    if (!user || !company) return NextResponse.json({ error: "Fant ikke brukeren" }, { status: 404 });

    // Kontoret har satt timetypen (elektriker/lærling): montøren ser bare sin
    // egen av dem, pluss tillegg som overtid og kjøring. Gjelder også eldre
    // app-bygg, siden lista kommer herfra.
    const timetyper = timetyparFor(alleTimetyper, standarder, session.userId);
    const standard = standardFor(alleTimetyper, standarder, session.userId);

    return NextResponse.json({
      user: { id: user.id, full_name: user.full_name, email: user.email, role: user.role, standard_timetype_id: standard?.id ?? null },
      company: { id: company.id, name: company.name, materials_markup_pct: Number(company.materials_markup_pct ?? 25) },
      timetyper,
      interne_aktiviteter: aktivitetar.map((a) => ({ id: a.id, name: a.name })),
      lager: (lager ?? []).map((l) => ({ ...l, min: l.user_id === session.userId })),
      api_version: APP_API_VERSION,
    });
  } catch (err) {
    return errorResponse(err);
  }
}
