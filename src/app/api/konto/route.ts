import { NextResponse, type NextRequest } from "next/server";
import { errorResponse, sessionOr401 } from "@/lib/api";
import { KanIkkeSlette, slettKonto } from "@/lib/konto/slett";
import { supabaseAdmin } from "@/lib/supabase/server";

/**
 * Slett kontoen min. Brukes av «Slett kontoen min» på Meg i montørappen
 * (Bearer-token) og kan brukes fra nettappen (cookie).
 *
 * Bare egen konto: id-en kommer fra sesjonen, aldri fra kroppen. Kroppen må
 * ha `{ bekreft: "slett" }`, så et feilaktig kall ikke sletter noe.
 * Åpen også uten aktivt abonnement — retten til å slette henger ikke på at
 * arbeidsgiveren har betalt.
 */
export async function DELETE(request: NextRequest) {
  const session = await sessionOr401({ utenAbonnement: true });
  if (session instanceof NextResponse) return session;

  const body = (await request.json().catch(() => ({}))) as { bekreft?: unknown };
  if (body.bekreft !== "slett") {
    return NextResponse.json({ error: "Bekreft slettingen først." }, { status: 400 });
  }

  try {
    await slettKonto(supabaseAdmin(), session.userId);
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof KanIkkeSlette) return NextResponse.json({ error: err.message }, { status: 409 });
    return errorResponse(err);
  }
}
