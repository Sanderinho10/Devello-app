import { NextResponse, type NextRequest } from "next/server";
import { errorResponse, sessionOr401 } from "@/lib/api";
import { requireAdmin } from "@/lib/api-admin";
import { hentTimetypar } from "@/lib/app/lese";
import { ordreModulEllers403 } from "@/lib/ordre/tilgang";
import { brukereISelskap } from "@/lib/selskap/medlemskap";
import { supabaseAdmin } from "@/lib/supabase/server";

/**
 * Standard timetype per ansatt (Innstillinger → Ansatte).
 *
 * Bare administrator. Body: { vanlig?: price_item_id | null,
 * endringer?: [{ user_id, price_item_id | null }], tillegg?: price_item_id[] }.
 * «tillegg» er timetypene montørene kan velge i tillegg (kjøring, overtid),
 * 0079. En timetype kan ikke både være tillegg og noens vanlige timetype.
 * «vanlig» er timetypen alle uten egen får (companies, 0077). Per ansatt:
 * null = følger den vanlige. Både brukeren og timetypen sjekkes mot
 * selskapet i sesjonen — en id fra klienten er aldri nok alene.
 */
export async function PATCH(request: NextRequest) {
  const session = await sessionOr401();
  if (session instanceof NextResponse) return session;

  const denied = await requireAdmin(session);
  if (denied) return denied;

  try {
    const admin = supabaseAdmin();
    const avvist = await ordreModulEllers403(admin, session.companyId);
    if (avvist) return avvist;

    const raa: unknown = await request.json().catch(() => null);
    const body = (raa && typeof raa === "object" ? raa : {}) as { endringer?: unknown; vanlig?: unknown; tillegg?: unknown };
    const endringer = body.endringer ?? [];
    const harVanlig = "vanlig" in body;
    const harTillegg = "tillegg" in body;
    if (!Array.isArray(endringer) || endringer.length > 500 || (endringer.length === 0 && !harVanlig && !harTillegg)) {
      return NextResponse.json({ error: "Ingen endringer å lagre." }, { status: 400 });
    }

    const [kolleger, timetyper] = await Promise.all([
      brukereISelskap(admin, session.companyId),
      hentTimetypar(admin, session.companyId),
    ]);
    const medlemmer = new Set(kolleger.map((m) => m.id));
    // Samme regel som hentTimetype: aktiv time-rad i en aktiv liste i selskapet.
    const aktive = new Set(timetyper.map((t) => t.id));
    const rader: { userId: string; typeId: string | null }[] = [];
    let vanlig: string | null = null;
    if (harVanlig && body.vanlig !== null && body.vanlig !== "") {
      if (typeof body.vanlig !== "string" || !aktive.has(body.vanlig)) {
        return NextResponse.json({ error: "Velg en timetype fra timeprislisten." }, { status: 400 });
      }
      vanlig = body.vanlig;
    }
    for (const e of endringer as { user_id?: unknown; price_item_id?: unknown }[]) {
      const userId = typeof e?.user_id === "string" ? e.user_id : "";
      if (!medlemmer.has(userId)) {
        return NextResponse.json({ error: "Fant ikke den ansatte." }, { status: 400 });
      }
      if (e.price_item_id === null || e.price_item_id === "") {
        rader.push({ userId, typeId: null });
        continue;
      }
      if (typeof e.price_item_id !== "string" || !aktive.has(e.price_item_id)) {
        return NextResponse.json({ error: "Velg en timetype fra timeprislisten." }, { status: 400 });
      }
      rader.push({ userId, typeId: e.price_item_id });
    }

    let tillegg: string[] | null = null;
    if (harTillegg) {
      if (!Array.isArray(body.tillegg) || body.tillegg.length > 200 || !body.tillegg.every((t) => typeof t === "string" && aktive.has(t))) {
        return NextResponse.json({ error: "Tilleggene må være timetyper fra timeprislisten." }, { status: 400 });
      }
      tillegg = [...new Set(body.tillegg as string[])];
    }

    // Samme timetype kan ikke både være tillegg og noens vanlige: da ville elektrikeren kunne velge lærlingpris igjen.
    const { data: naa } = await admin.from("companies").select("default_time_type_id").eq("id", session.companyId).maybeSingle();
    const endeligVanlig = harVanlig ? vanlig : ((naa?.default_time_type_id as string | null) ?? null);
    if (tillegg) {
      if (endeligVanlig && tillegg.includes(endeligVanlig)) {
        return NextResponse.json({ error: "Den vanlige timetypen kan ikke også være et tillegg." }, { status: 400 });
      }
      if (rader.some((r) => r.typeId && tillegg!.includes(r.typeId))) {
        return NextResponse.json({ error: "Et tillegg kan ikke være en ansatts timetype." }, { status: 400 });
      }
    }

    if (harTillegg) {
      const { error } = await admin.from("companies").update({ addon_time_type_ids: tillegg }).eq("id", session.companyId);
      if (error) throw new Error(error.message);
    }
    if (harVanlig) {
      const { error } = await admin.from("companies").update({ default_time_type_id: vanlig }).eq("id", session.companyId);
      if (error) throw new Error(error.message);
    }
    for (const r of rader) {
      const { error } = await admin
        .from("company_memberships")
        .update({ default_time_type_id: r.typeId })
        .eq("company_id", session.companyId)
        .eq("user_id", r.userId);
      if (error) throw new Error(error.message);
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return errorResponse(err);
  }
}
