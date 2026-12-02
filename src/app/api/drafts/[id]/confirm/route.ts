import { NextResponse, type NextRequest } from "next/server";
import { attachPdf, createDraft } from "@/lib/graph/drafts";
import { accessTokenFor } from "@/lib/graph/oauth";
import { htmlToPdf } from "@/lib/pdf/render";
import { medTilbudsnr, medTilbudsnrIKropp } from "@/lib/drafts/tilbudsnr";
import { brandImageBytes } from "@/lib/brand/image-bytes";
import { logoDataUri } from "@/lib/pdf/logo";
import { renderQuoteHtml } from "@/lib/pdf/template";
import { brandMedAvsender, settAvsender } from "@/lib/drafts/avsender";
import { kundenummerForLead } from "@/lib/kunder/koble";
import { mottakerFor } from "@/lib/drafts/mottaker";
import { diffSnapshots, logDraftVersion } from "@/lib/drafts/versions";
import { summarizeEdits } from "@/lib/drafts/edit-summary";
import { finnEpost } from "@/lib/leads/finn-epost";
import { saveQuoteReference } from "@/lib/referanser";
import { sessionOr401, errorResponse } from "@/lib/api";
import { loggAktivitet } from "@/lib/aktivitet";
import { supabaseAdmin } from "@/lib/supabase/server";
import { hasDocument, type QuoteDocument, type QuoteType } from "@/lib/types";

export const maxDuration = 300;

/**
 * Bekreft-flyten.
 *
 * Punktpris/fastpris: dokumentet blir konvertert til PDF samtidig som kladden
 * opprettes i Outlook, med PDF-en vedlagt.
 * Tid og materiell: teksten går rett inn i kladden, ingen PDF.
 *
 * I begge tilfeller blir den endelige versjonen logget i draft_versions — uansett
 * om noe ble endret.
 *
 * Merk at vi aldri sender. Appen har ikke Mail.Send, og mennesket trykker send
 * selv fra Outlook.
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await sessionOr401();
  if (session instanceof NextResponse) return session;

  const { id } = await params;
  const payload = (await request.json()) as {
    quote_type: QuoteType;
    email_subject: string;
    email_body: string;
    document: QuoteDocument | null;
  };

  const admin = supabaseAdmin();

  const { data: draft } = await admin
    .from("drafts")
    .select(
      "*, leads!inner(id, company_id, from_email, from_name, external_message_id, mailbox_connection_id, source, subject, body_text, body_preview)",
    )
    .eq("id", id)
    // Tilgangssjekken ligger i spørringen, ikke i en etterkontroll.
    .eq("leads.company_id", session.companyId)
    .maybeSingle();

  if (!draft) {
    return NextResponse.json({ error: "Fant ikke utkastet" }, { status: 404 });
  }

  // Sendt er sendt. Å lage en ny PDF og en ny kladd for noe kunden allerede
  // har fått, ville bare gitt to versjoner av samme tilbud.
  if (draft.sent_at) {
    return NextResponse.json(
      { error: "Tilbudet er sendt og kan ikke endres." },
      { status: 409 },
    );
  }

  const lead = draft.leads as unknown as {
    id: string;
    source: "epost" | "manuell";
    from_email: string | null;
    from_name: string | null;
    external_message_id: string;
    mailbox_connection_id: string | null;
    subject: string | null;
    body_text: string | null;
    body_preview: string | null;
  };
  // En avklaringskladd har ikke noe dokument uansett type — leveransen er ett
  // avklaringsspørsmål i e-posten, og bekreft skal lage kladden uten PDF.
  const isClarification = draft.agent_status === "trenger_avklaring";
  const wantsDocument = !isClarification && hasDocument(payload.quote_type);
  // Mottakeren følger kunden i tilbudet; uten dokument, avsenderen.
  const mottaker = mottakerFor(lead, wantsDocument ? payload.document : null);

  if (wantsDocument && !payload.document) {
    return NextResponse.json(
      { error: "Tilbudstypen krever et dokument, men ingen ble sendt inn." },
      { status: 400 },
    );
  }

  try {
    const [{ data: company }, { data: brand }] = await Promise.all([
      admin
        .from("companies")
        .select("name, billing_address_line, billing_postal_code, billing_city")
        .eq("id", session.companyId)
        .single(),
      admin
        .from("company_brand")
        .select("*")
        .eq("company_id", session.companyId)
        .maybeSingle(),
    ]);

    // Tilbud laget før løpenummeret fantes har det ikke i teksten. Da legges
    // det på her, så det som sendes alltid bærer nummeret. Står det der
    // alt — fra genereringen eller skrevet av brukeren — røres ingenting.
    if (draft.quote_no != null) {
      payload.email_subject = medTilbudsnr(payload.email_subject, draft.quote_no);
      payload.email_body = medTilbudsnrIKropp(payload.email_body, draft.quote_no);
    }

    // Et tilbud fra før avsenderen ble lagret får den som bekrefter det.
    await settAvsender(admin, draft.id, session.userId);

    // 1. PDF — bare for punktpris og fastpris.
    let pdf: Buffer | null = null;
    let pdfPath: string | null = null;

    if (wantsDocument && payload.document) {
      const html = renderQuoteHtml({
        document: payload.document,
        quoteType: payload.quote_type,
        brand: await brandMedAvsender(admin, { draftId: draft.id, fallbackUserId: session.userId, brand }),
        companyName: company!.name,
        logoSrc: await logoDataUri(admin, brand?.logo_path),
        address: {
          line: company!.billing_address_line,
          postalCode: company!.billing_postal_code,
          city: company!.billing_city,
        },
        versjon: { nr: draft.revisjon, erstatter: draft.forrige_sendt_at },
        tilbudsnr: draft.quote_no,
        kundenr: await kundenummerForLead(admin, draft.lead_id),
      });
      pdf = await htmlToPdf(html);

      pdfPath = `${session.companyId}/${draft.id}-${Date.now()}.pdf`;
      const { error: uploadError } = await admin.storage
        .from("quote-pdfs")
        .upload(pdfPath, pdf, { contentType: "application/pdf", upsert: true });
      if (uploadError) throw new Error(`Kunne ikke lagre PDF: ${uploadError.message}`);
    }

    // 2. Outlook-kladd.
    //
    // Et manuelt lead har ingen postkasse på seg — det kom aldri inn via en.
    // Kladden skal likevel havne i selskapets Outlook, så vi slår opp den
    // aktive postkassen i stedet.
    // Uten postkasse stopper vi ikke lenger.
    //
    // Manuelle leads finnes for dem som ikke har koblet Outlook, men bekreft
    // kastet likevel — så et utkast de fikk lage, kunne de ikke fullføre.
    // Nå gjør vi alt annet ferdig, og klienten får det de trenger for å sende
    // fra sin egen e-post: PDF-en, mottakeren, emnet og teksten.
    const mailboxId = lead.mailbox_connection_id ?? (await activeMailboxId(session.companyId));

    let outlook: { id: string; webLink: string } | null = null;
    let outlookFeil: string | null = null;

    if (mailboxId) {
      try {
        const token = await accessTokenFor(mailboxId);

        outlook = await createDraft(token, {
          subject: payload.email_subject,
          body: payload.email_body,
          toEmail: mottaker.epost,
          toName: mottaker.navn,
          // Bare e-postleads har en melding å svare på. Den syntetiske id-en
          // til et manuelt lead ville fått createReply til å feile. Og går
          // tilbudet til en annen kunde enn den som skrev, blir det en ny
          // e-post — ikke et svar som tar med seg henvendelsen.
          replyToMessageId: mottaker.svarITraden ? lead.external_message_id : null,
          // Bildet i signaturen, som inline-vedlegg. Har firmaet ikke lagt inn
          // noe, blir e-posten som før.
          signatureImage: await brandImageBytes(admin, brand?.signature_image_path),
        });

        if (pdf) {
          await attachPdf(
            token,
            outlook.id,
            pdfFileName(payload.document!, draft.revisjon, draft.quote_no),
            pdf,
          );
        }
      } catch (err) {
        // En utløpt kobling skal ikke koste dem tilbudet. Vi lagrer som før og
        // lar dem sende manuelt, med grunnen synlig i vinduet.
        outlookFeil = err instanceof Error ? err.message : String(err);
        console.error("Outlook-kladd feilet, faller tilbake til manuell:", outlookFeil);
      }
    }

    // 3. Lagre og logg den endelige versjonen.
    //
    // «Hva endret brukeren?» må måles mot AI-ens ORIGINALE utkast, ikke mot
    // siste lagring. Redigeringer lagres fortløpende underveis, så på dette
    // tidspunktet er drafts-raden allerede full av brukerens endringer — en
    // diff mot den ville sagt «ingenting endret» om alt som ble rettet.
    //
    // Unntaket er en ny versjon av et sendt tilbud. Der er det ikke agenten
    // som bommet — det er kunden som har ombestemt seg — så diffen måles mot
    // det som faktisk ble sendt sist.
    const revidert = draft.revisjon > 1;
    let forrigeSporring = admin
      .from("draft_versions")
      .select("quote_type, email_subject, email_body, document")
      .eq("draft_id", draft.id)
      .eq("source", revidert ? "endelig" : "ai");
    if (revidert) forrigeSporring = forrigeSporring.lt("revisjon", draft.revisjon);
    const { data: aiVersjon } = await forrigeSporring
      .order("version", { ascending: false })
      .limit(1)
      .maybeSingle();

    const previous = {
      quote_type: (aiVersjon?.quote_type ?? draft.quote_type) as QuoteType,
      email_subject: aiVersjon?.email_subject ?? draft.email_subject,
      email_body: aiVersjon?.email_body ?? draft.email_body,
      document: (aiVersjon?.document ?? draft.document) as QuoteDocument | null,
    };
    const final = {
      quote_type: payload.quote_type,
      email_subject: payload.email_subject,
      email_body: payload.email_body,
      document: wantsDocument ? payload.document : null,
    };

    await admin
      .from("drafts")
      .update({
        ...final,
        pdf_path: pdfPath,
        outlook_draft_id: outlook?.id ?? null,
        outlook_web_link: outlook?.webLink ?? null,
        confirmed_at: new Date().toISOString(),
      })
      .eq("id", draft.id);

    await logDraftVersion(admin, {
      draftId: draft.id,
      source: "endelig",
      snapshot: final,
      previous,
      userId: session.userId,
      revisjon: draft.revisjon,
      pdfPath,
    });

    await loggAktivitet(admin, {
      companyId: session.companyId,
      objekt: "tilbud",
      objektId: lead.id,
      handling: "bekreftet",
      detalj: draft.revisjon > 1 ? `Versjon ${draft.revisjon}` : null,
      userId: session.userId,
    });

    // Uten kladd i Outlook har ingenting forlatt huset ennå. Da er tilbudet
    // fortsatt et utkast: PDF-en er laget og versjonen lagret, men «Bekreftet»
    // ville sagt at det er gjort noe det ikke er. Statusen flytter seg først
    // når brukeren sier at tilbudet er sendt — se ruta ./sendt.
    await admin
      .from("leads")
      .update({ status: outlook ? "bekrefta" : "utkast_klar" })
      .eq("id", lead.id);

    // 4. Referanselisten — agentens hukommelse. Brukerens endelige versjon,
    // tagget med nøkkelord, så neste generering kan finne den igjen.
    // Skal aldri velte en bekreftelse: kladden er allerede opprettet.
    const endringer = diffSnapshots(previous, final);
    const bleRedigert = Object.keys(endringer).length > 0;

    //
    // Bare versjon 1. En ny versjon bygger på det kunden sa ETTER tilbudet —
    // «én stikk mindre» — og det står ikke i henvendelsen. Lagret som
    // referanse ville den lært agenten at den samme henvendelsen gir færre
    // poster, og det er feil.
    try {
      if (!isClarification && !revidert) await saveQuoteReference(admin, {
        companyId: session.companyId,
        draftId: draft.id,
        leadId: lead.id,
        quoteType: payload.quote_type,
        leadText: [lead.subject, lead.body_text || lead.body_preview]
          .filter(Boolean)
          .join("\n\n"),
        emailSubject: payload.email_subject,
        emailBody: payload.email_body,
        document: final.document,
        editedByUser: bleRedigert,
        editSummary: bleRedigert ? summarizeEdits(previous, final) : null,
        // Bare for å kunne fjerne dem igjen. Referanselisten skal huske
        // mønsteret, ikke kunden.
        kunde: { navn: lead.from_name, epost: lead.from_email },
      });
    } catch (err) {
      console.error("Kunne ikke skrive til referanselisten:", err);
    }

    return NextResponse.json({
      ok: true,
      web_link: outlook?.webLink ?? null,
      pdf_path: pdfPath,
      // Uten kladd i Outlook må mennesket sende selv, og da trenger de dette.
      // Vi sender det tilbake i stedet for at klienten skal gjette: mottakeren
      // står på leadet, ikke i skjemaet de nettopp fylte ut.
      manuell: outlook === null,
      outlook_feil: outlookFeil,
      // Tre kilder, i den rekkefølgen vi stoler på dem: feltet på leadet,
      // adressen agenten leste ut av henvendelsen, og til slutt et søk i
      // teksten selv. Et manuelt lead har ofte adressen bare i beskrivelsen.
      mottaker: mottaker.epost || finnEpost(lead.body_text || lead.body_preview),
      mottaker_navn: mottaker.navn,
      emne: payload.email_subject,
      tekst: payload.email_body,
      har_pdf: pdf !== null,
    });
  } catch (err) {
    return errorResponse(err);
  }
}

function pdfFileName(document: QuoteDocument, revisjon: number, tilbudsnr?: number | null): string {
  const nr = tilbudsnr ? `${tilbudsnr}-` : "";
  const slug = document.title
    .toLowerCase()
    .replace(/[æå]/g, "a")
    .replace(/ø/g, "o")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 50);
  const versjon = revisjon > 1 ? `-v${revisjon}` : "";
  return `tilbud-${nr}${slug || "dokument"}${versjon}.pdf`;
}

/** Selskapets aktive postkasse — brukt når leadet ikke bærer en selv. */
async function activeMailboxId(companyId: string): Promise<string | null> {
  const { data } = await supabaseAdmin()
    .from("mailbox_connections")
    .select("id")
    .eq("company_id", companyId)
    .eq("status", "aktiv")
    .maybeSingle();
  return data?.id ?? null;
}
