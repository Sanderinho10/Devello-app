import type { SupabaseClient } from "@supabase/supabase-js";
import { generateDraft } from "@/lib/claude/generate";
import { fagFor, motorFor } from "@/lib/claude/motor-versjon";
import { activePriceItems } from "@/lib/pricelist/active";
import { logDraftVersion } from "@/lib/drafts/versions";
import { settAvsender } from "@/lib/drafts/avsender";
import { loggAktivitet } from "@/lib/aktivitet";
import { assessConfidence, countUnresolvedLines } from "@/lib/drafts/confidence";
import { forbeholdsBibliotek } from "@/lib/referanser/forbehold";
import { findSimilarReferences } from "@/lib/referanser";
import { registrerBruk } from "@/lib/billing/subscription";
import { medTilbudsnr, medTilbudsnrIKropp } from "@/lib/drafts/tilbudsnr";
import { kobleLeadTilKunde } from "@/lib/kunder/koble";
import { vedleggTilModell } from "@/lib/leads/vedlegg";
import type { QuoteDocument, QuoteType } from "@/lib/types";

/**
 * Genereringen, løsrevet fra HTTP-laget.
 *
 * Den kalles to steder: fra /api/drafts/generate når brukeren trykker
 * «Generer utkast» og venter på svaret, og fra bakgrunnen etter at en manuell
 * henvendelse er lagret. Samme kode begge veier — et utkast skal ikke bli
 * annerledes av hvem som ba om det.
 */
export async function generateForLead(
  admin: SupabaseClient,
  opts: {
    leadId: string;
    companyId: string;
    userId: string | null;
    quoteType?: QuoteType | null;
    /** Tvinger nytt modellkall selv om vi har en lagret versjon. */
    force?: boolean;
  },
): Promise<{ leadId: string; draft: unknown; reused: boolean }> {
  const { data: lead } = await admin
    .from("leads")
    .select("*")
    .eq("id", opts.leadId)
    .eq("company_id", opts.companyId)
    .maybeSingle();

  if (!lead) throw new Error("Fant ikke leadet");

  // Et sendt tilbud genereres ikke på nytt. Utkastet lagres med upsert på
  // lead_id, så en ny generering ville skrevet over det kunden faktisk fikk.
  const { data: eksisterande } = await admin
    .from("drafts")
    .select("sent_at, revisjon")
    .eq("lead_id", lead.id)
    .maybeSingle();
  if (eksisterande?.sent_at) {
    throw new Error("Tilbudet er sendt og kan ikke genereres på nytt.");
  }
  // En ny versjon er en justering av det kunden allerede har fått. Genererer
  // agenten fra henvendelsen, er justeringen borte — og det kunden ba om
  // etterpå, står ikke i henvendelsen.
  if ((eksisterande?.revisjon ?? 1) > 1) {
    throw new Error(
      "Dette er en ny versjon av et sendt tilbud. Rediger det i stedet for å generere på nytt.",
    );
  }

  // Har vi generert denne typen for dette leadet før, bruker vi den lagrede
  // versjonen. Å bytte fram og tilbake på type-bryteren skal ikke koste et
  // modellkall per klikk.
  if (opts.quoteType && !opts.force) {
    const stored = await reuseStoredVersion(
      admin,
      lead.id,
      opts.quoteType,
      opts.companyId,
    );
    if (stored) {
      await settStatus(admin, lead.id, lead.status);
      return { leadId: lead.id, draft: stored, reused: true };
    }
  }

  const [{ data: company }, { data: references }, priceItems, forbehold] =
    await Promise.all([
    admin
      .from("companies")
      .select("name, tone_settings, motor_versjon, fag")
      .eq("id", opts.companyId)
      .single(),
    // Bare filer med uthentet tekst. En fil uten tekst er usynlig for
    // genereringen, og skal ikke telle i «X referansetilbud å matche mot»
    // heller — det var slik fjorten opplastede tilbud ga trygghet i
    // vurderingen mens agenten i praksis fløy blindt.
    admin
      .from("reference_quotes")
      .select("type")
      .eq("company_id", opts.companyId)
      .not("extracted_text", "is", null),
    activePriceItems(admin, opts.companyId),
    // Forbeholdene firmaet har brukt før. Agenten velger fra disse — den
    // formulerer aldri et forbehold selv, like lite som den setter en pris.
    forbeholdsBibliotek(admin, opts.companyId),
  ]);

  const leadText = lead.body_text || lead.body_preview || "";

  // Referanselisten: de 3–5 mest relevante tidligere bekreftede tilbudene,
  // funnet via nøkkelord fra leadet. Tenant-ID kommer fra sesjonen, aldri fra
  // modellen.
  const { references: similar } = await findSimilarReferences(admin, {
    companyId: opts.companyId,
    leadText: [lead.subject, leadText].filter(Boolean).join("\n\n"),
    quoteType: opts.quoteType ?? null,
    leadId: lead.id,
  });

  // Motoren er selskapets valg (eller standarden). v2: ett kall, agenten
  // velger type og leverer utkastet i samme tur. v3: omfang først, så tilbud.
  // Har brukeren valgt type fra bryteren, sendes den inn som lås i begge.
  const motor = motorFor(company);

  // Bildene og PDF-ene kunden sendte med. Lastes på nytt ved hver generering,
  // så et nytt forsøk ser det samme som det første.
  const vedlegg = await vedleggTilModell(admin, lead.id);

  const generated = await generateDraft({
    companyId: opts.companyId,
    leadId: lead.id,
    lockedType: opts.quoteType ?? null,
    lead: {
      subject: lead.subject,
      body_text: leadText,
      from_name: lead.from_name,
      from_email: lead.from_email,
    },
    company: {
      name: company!.name,
      tone_settings: company!.tone_settings ?? {},
    },
    priceItems,
    similar,
    forbehold,
    motor,
    fag: fagFor(company),
    vedlegg,
  });

  const quoteType = generated.quote_type;

  const confidence = assessConfidence({
    quoteType,
    references: references ?? [],
    priceItems,
    document: generated.document,
    unresolvedLines: generated.unresolved_lines,
  });

  const { data: draft, error } = await admin
    .from("drafts")
    .upsert(
      {
        lead_id: lead.id,
        company_id: opts.companyId,
        quote_type: quoteType,
        typebegrunnelse: generated.typebegrunnelse,
        agent_status: generated.status,
        merknader: generated.merknader,
        ikke_funnet: generated.ikke_funnet,
        estimat_timer: generated.estimat_timer,
        confidence: confidence.level,
        confidence_note: confidence.reasons.join("\n"),
        email_subject: generated.email_subject,
        email_body: generated.email_body,
        document: generated.document,
        // Hvilken motor som laget dette, så gullsettet kan måle v2 og v3 hver
        // for seg — og omfanget fra steg 1 når det finnes.
        motor_versjon: generated.motor_versjon,
        omfang: generated.omfang,
        // Ny generering ugyldiggjør en tidligere PDF.
        pdf_path: null,
      },
      { onConflict: "lead_id" },
    )
    .select("*")
    .single();

  if (error) throw new Error(error.message);

  // Den som ba om utkastet står som avsender på tilbudet. Settes én gang:
  // en kollega som genererer på nytt, tar ikke over tilbudet.
  await settAvsender(admin, draft.id, opts.userId);

  // Løpenummeret settes første gang og står siden: regenerering og nye
  // versjoner er samme tilbud. Deles ut atomisk i databasen.
  if (draft.quote_no == null) {
    const { data: nr, error: nrFeil } = await admin.rpc("tildel_tilbudsnummer", { p_draft: draft.id });
    if (nrFeil) throw new Error(`Fikk ikke tilbudsnummer: ${nrFeil.message}`);
    draft.quote_no = nr;
  }

  // Nummeret inn i e-posten: « – Tilbud 1004» i emnet og en linje nederst
  // i brødteksten. Lagres på utkastet, så det brukeren ser i editoren er
  // det som sendes.
  let emne = generated.email_subject;
  let kropp = generated.email_body;
  if (draft.quote_no != null) {
    emne = medTilbudsnr(emne, draft.quote_no);
    kropp = medTilbudsnrIKropp(kropp, draft.quote_no);
    if (emne !== generated.email_subject || kropp !== generated.email_body) {
      await admin.from("drafts").update({ email_subject: emne, email_body: kropp }).eq("id", draft.id);
      draft.email_subject = emne;
      draft.email_body = kropp;
    }
  }

  // Kunderegisteret: leadet kobles til kunden første gang det får et utkast.
  // Dokumentet står over avsenderen — agenten har allerede lest hvem kunden
  // er. Feiler koblingen, står tilbudet like fullt.
  if (!lead.customer_id) {
    await kobleLeadTilKunde(admin, opts.companyId, lead, generated.document);
  }

  // Logg den originale AI-versjonen før brukeren rører noe.
  await logDraftVersion(admin, {
    draftId: draft.id,
    source: "ai",
    snapshot: {
      quote_type: quoteType,
      email_subject: emne,
      email_body: kropp,
      document: generated.document,
    },
    userId: opts.userId,
  });

  // Agenten laget utkastet. Brukeren er den som satte det i gang.
  await loggAktivitet(admin, {
    companyId: opts.companyId,
    objekt: "tilbud",
    objektId: lead.id,
    handling: "generert",
    userId: opts.userId,
  });

  await settStatus(admin, lead.id, lead.status);

  // Manuelle leads får agentens tittel som emne. Emnet var første linje av
  // det som ble limt inn, og det er nesten alltid «Hei,» eller en
  // mal-plassholder — listen viste fem tilbud som «NAVN». Agenten har alt
  // satt ord på jobben; det er den listen skal vise. E-postleads beholder
  // emnet kunden skrev: det er tråden svaret går i.
  const tittel = generated.document?.title?.trim();
  if (lead.source === "manuell" && tittel) {
    await admin.from("leads").update({ subject: tittel }).eq("id", lead.id);
  }

  // Teller ett tilbud på abonnementet — men bare første gang dette leadet
  // produserer et utkast. Regenererer brukeren for å bytte tilbudstype eller
  // prøve på nytt, er det den samme jobben, og den unike indeksen i 0025
  // sørger for at den ikke telles på nytt. Vi vil at de skal iterere.
  await registrerBruk(admin, {
    companyId: opts.companyId,
    kind: "tilbud",
    referenceId: lead.id,
  });

  return { leadId: lead.id, draft, reused: false };
}

/** Et bekreftet lead blir stående bekreftet. Alt annet er nå klart. */
async function settStatus(admin: SupabaseClient, leadId: string, forrige: string) {
  await admin
    .from("leads")
    .update({
      status: forrige === "bekrefta" ? "bekrefta" : "utkast_klar",
      generation_error: null,
    })
    .eq("id", leadId);
}

/**
 * Henter den siste lagrede versjonen for en tilbudstype, om den finnes.
 *
 * Poenget er at et bytte på type-bryteren ikke skal koste et modellkall når
 * typen er generert før. Loggen har bare AI-versjonen og den endelige per
 * type (mellomlagringer logges ikke — se PATCH-ruta), så etter en
 * sideoppdatering er det den man får tilbake ved bytte. Redigeringene for
 * typen man står i ligger trygt i drafts-raden, og innenfor én økt husker
 * redigeringsflaten alle typene selv.
 */
async function reuseStoredVersion(
  admin: SupabaseClient,
  leadId: string,
  quoteType: QuoteType,
  companyId: string,
) {
  const { data: draft } = await admin
    .from("drafts")
    .select("id")
    .eq("lead_id", leadId)
    .maybeSingle();
  if (!draft) return null;

  const { data: version } = await admin
    .from("draft_versions")
    .select("email_subject, email_body, document")
    .eq("draft_id", draft.id)
    .eq("quote_type", quoteType)
    .order("version", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!version) return null;

  // Nivået henger på tilbudstypen, og det er typen som byttes her. Prisfilen
  // kan dessuten ha endret seg siden utkastet ble laget, så vi teller postene
  // mot dagens aktive rader i stedet for å gjenbruke et gammelt tall.
  const [{ data: references }, priceItems] = await Promise.all([
    admin
      .from("reference_quotes")
      .select("type")
      .eq("company_id", companyId)
      .not("extracted_text", "is", null),
    activePriceItems(admin, companyId),
  ]);

  const document = version.document as QuoteDocument | null;
  const confidence = assessConfidence({
    quoteType,
    references: references ?? [],
    priceItems,
    document,
    unresolvedLines: countUnresolvedLines(document, priceItems),
  });

  const { data: updated } = await admin
    .from("drafts")
    .update({
      quote_type: quoteType,
      confidence: confidence.level,
      confidence_note: confidence.reasons.join("\n"),
      email_subject: version.email_subject ?? "",
      email_body: version.email_body ?? "",
      document: version.document,
      // PDF-en hører til den forrige typen og er ikke gyldig lenger.
      pdf_path: null,
    })
    .eq("id", draft.id)
    .select("*")
    .single();

  return updated;
}
