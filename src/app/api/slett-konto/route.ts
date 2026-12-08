import { NextResponse, type NextRequest } from "next/server";
import { errorResponse } from "@/lib/api";
import { develloMottakere, escapeHtml } from "@/lib/epost/devello-mottakere";
import { epostRamme, sendEpost } from "@/lib/epost/send";
import { supabaseAdmin } from "@/lib/supabase/server";

/**
 * Sletteforespørsel fra nettsiden /slett-konto, uten innlogging.
 *
 * Google Play krever en nettadresse der brukere kan be om sletting uten å
 * åpne appen. Forespørselen lagres i devello_tilbakemeldinger (type
 * «sletting», vises på /devello/tilbakemeldinger) og sendes på e-post til
 * Devello. Ingenting slettes herfra: Devello bekrefter først at det er
 * personen selv (svar fra adressen) og sletter så kontoen.
 *
 * Svaret er alltid det samme, så skjemaet ikke avslører hvem som har konto.
 * Honningkrukke-feltet «nettside» og en grense per time holder roboter unna.
 */

const MAKS_MELDING = 2000;
const MAKS_PER_TIME = 30;
const EPOST = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      epost?: unknown;
      selskap?: unknown;
      melding?: unknown;
      nettside?: unknown;
    };
    const tekst = (v: unknown, maks: number) => (typeof v === "string" ? v.trim().slice(0, maks) : "");
    const epost = tekst(body.epost, 200).toLowerCase();
    const selskap = tekst(body.selskap, 200);
    const melding = tekst(body.melding, MAKS_MELDING);

    if (!EPOST.test(epost)) {
      return NextResponse.json({ error: "Skriv e-postadressen du logger inn med." }, { status: 400 });
    }
    // En robot fyller ut alt. Svar som om det gikk bra.
    if (tekst(body.nettside, 200)) return NextResponse.json({ ok: true });

    const admin = supabaseAdmin();
    const enTimeSiden = new Date(Date.now() - 60 * 60 * 1000).toISOString();
    const { count, error: tellFeil } = await admin
      .from("devello_tilbakemeldinger")
      .select("id", { count: "exact", head: true })
      .eq("type", "sletting")
      .gte("created_at", enTimeSiden);
    if (tellFeil) throw new Error(tellFeil.message);
    if ((count ?? 0) >= MAKS_PER_TIME) {
      return NextResponse.json(
        { error: "Mange forespørsler akkurat nå. Prøv igjen om en time, eller send e-post til post@devello.no." },
        { status: 429 },
      );
    }
    // Samme adresse to ganger i timen: ta vare på den første.
    const { count: fraSamme, error: sammeFeil } = await admin
      .from("devello_tilbakemeldinger")
      .select("id", { count: "exact", head: true })
      .eq("type", "sletting")
      .eq("epost", epost)
      .gte("created_at", enTimeSiden);
    if (sammeFeil) throw new Error(sammeFeil.message);
    if ((fraSamme ?? 0) > 0) return NextResponse.json({ ok: true });

    const { data: rad, error: lagreFeil } = await admin
      .from("devello_tilbakemeldinger")
      .insert({
        company_id: null,
        user_id: null,
        epost,
        selskap: selskap || "Ikke oppgitt",
        type: "sletting",
        melding: melding || "Ber om sletting av kontoen min.",
        side: "/slett-konto",
        nettleser: (request.headers.get("user-agent") ?? "").slice(0, 500) || null,
      })
      .select("id")
      .single();
    if (lagreFeil) throw new Error(lagreFeil.message);

    try {
      const til = develloMottakere();
      if (til.length) {
        const { html, tekst: ren } = epostRamme({
          overskrift: "Forespørsel om sletting av konto",
          avsnitt: [
            `Fra: ${escapeHtml(epost)}<br>Selskap: ${escapeHtml(selskap || "ikke oppgitt")}`,
            melding ? escapeHtml(melding).replace(/\n/g, "<br>") : "Ingen melding.",
            "Bekreft med personen at det er dem (svar på denne e-posten), og slett kontoen. Google krever at det skjer uten unødig opphold.",
          ],
          fot: "Sendt fra skjemaet på app.devello.no/slett-konto. Svar går til avsenderen.",
        });
        await Promise.all(
          til.map((adresse) =>
            sendEpost({ til: adresse, emne: `[Sletting] ${epost}`, html, tekst: ren, svarTil: epost }),
          ),
        );
        await admin.from("devello_tilbakemeldinger").update({ epost_sendt: true }).eq("id", rad.id);
      }
    } catch (err) {
      // Lagret er nok. Den står på /devello/tilbakemeldinger.
      console.error("Sletteforespørsel: e-posten gikk ikke ut:", err instanceof Error ? err.message : err);
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return errorResponse(err);
  }
}
