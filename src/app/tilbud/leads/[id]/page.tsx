import Link from "next/link";
import { notFound } from "next/navigation";
import { DraftEditor } from "./DraftEditor";
import { Versjonshistorikk } from "./Versjonshistorikk";
import { Historikk } from "@/components/Historikk";
import { hentAktivitet, type HistorikkPost } from "@/lib/aktivitet";
import { hentSendteVersjoner } from "@/lib/drafts/historikk";
import { harModul } from "@/lib/moduler";
import { brandMedAvsender } from "@/lib/drafts/avsender";
import { currentSession, supabaseAdmin, supabaseServer } from "@/lib/supabase/server";
import { vedleggFor, velgTilModell } from "@/lib/leads/vedlegg";
import {
  formatDate,
  type Draft,
  type Lead,
  type PriceItemKind,
  type PriceListItem,
} from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function LeadPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await supabaseServer();

  const { data: lead } = await supabase
    .from("leads")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (!lead) notFound();

  // Leadet over er hentet med brukerens tilgang, så selskapet er sjekket.
  // Vedleggstabellen er bare for service role.
  const vedlegg = await vedleggFor(supabaseAdmin(), lead.id);
  const tilModell = velgTilModell(vedlegg);

  const { data: draft } = await supabase
    .from("drafts")
    .select("*")
    .eq("lead_id", id)
    .maybeSingle();

  // Prisfilen følger med slik at brukeren kan legge til poster i utkastet.
  // Nye poster må komme herfra — det er samme regel som gjelder for agenten, og
  // bare fra aktive lister, slik at en deaktivert liste ikke kan snike seg inn.
  const [
    { data: brand },
    { data: company },
    { data: activeLists },
    { data: mailbox },
    { data: ordre },
    { data: kunde },
  ] = await Promise.all([
    supabase
      .from("company_brand")
      .select("*")
      .eq("company_id", lead.company_id)
      .maybeSingle(),
    supabase
      .from("companies")
      .select("billing_address_line, billing_postal_code, billing_city, moduler")
      .eq("id", lead.company_id)
      .single(),
    supabase
      .from("price_lists")
      .select("id, kind")
      .eq("company_id", lead.company_id)
      .eq("active", true),
    // Uten postkasse handler bekreft om PDF-en, ikke om en kladd i Outlook.
    // Knappene skal si det fra starten, ikke først etterpå.
    supabase
      .from("mailbox_connections")
      .select("id")
      .eq("company_id", lead.company_id)
      .maybeSingle(),
    // Finnes det en ordre for dette utkastet, blir «Opprett ordre» en lenke.
    draft
      ? supabase.from("orders").select("id, order_no").eq("draft_id", draft.id).maybeSingle()
      : Promise.resolve({ data: null }),
    // Kunden i kontaktregisteret, med kundenummeret.
    lead.customer_id
      ? supabase.from("customers").select("id, customer_no").eq("id", lead.customer_id).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);

  // Sendte versjoner av tilbudet. Utkastet over er hentet med brukerens
  // tilgang, så selskapet er sjekket.
  const versjoner = draft ? await hentSendteVersjoner(supabaseAdmin(), draft) : [];

  // Avsenderen i forhåndsvisningen er den samme som i PDF-en: den som laget
  // tilbudet, med firmaets profil rundt.
  const session = await currentSession();
  const brandMedSelger =
    draft && session
      ? await brandMedAvsender(supabaseAdmin(), { draftId: draft.id, fallbackUserId: session.userId, brand: brand ?? null })
      : (brand ?? null);

  // Hvem gjorde hva. E-posten som kom inn er ikke noe noen gjorde, så den
  // står som første linje ut fra tidspunktet på leadet.
  const historikk: HistorikkPost[] = [
    ...(await hentAktivitet(supabaseAdmin(), {
      companyId: lead.company_id,
      objekt: "tilbud",
      objektId: lead.id,
    })),
    ...(lead.source !== "manuell" && lead.received_at
      ? [{ id: "mottatt", tekst: "Henvendelse mottatt på e-post", navn: null, tid: lead.received_at }]
      : []),
  ];

  const listIds = (activeLists ?? []).map((list) => list.id);
  const { data: priceItems } = listIds.length
    ? await supabase
        .from("price_list_items")
        .select("*")
        .in("price_list_id", listIds)
        .eq("active", true)
        .order("kind")
        .order("position")
        .order("name")
    : { data: [] };

  return (
    <>
      <div className="page-header kompakt">
        <div>
          <Link className="tilbake" href="/tilbud/leads">
            ← Leads
          </Link>
          <h1>
            {draft?.quote_no ? <span className="muted">Tilbud {draft.quote_no} · </span> : null}
            {lead.subject || "(uten emne)"}
          </h1>
          <p className="page-subtitle">
            {kunde?.customer_no ? (
              <>
                <Link className="lenke" href={`/register/kontakter/${kunde.id}`}>
                  Kundenr. {kunde.customer_no}
                </Link>
                {" · "}
              </>
            ) : null}
            {/* Avsenderen på leadet står ikke her: den er ofte en
                leadportal, og kunden og mottakeren står i tilbudet. */}
            {formatDate(lead.received_at)}
          </p>
        </div>
        <Historikk poster={historikk} />
      </div>

      {draft ? (
        <div className="detail-layout">
          <DraftEditor
            lead={lead as Lead}
            draft={draft as Draft}
            brand={brandMedSelger}
            address={{
              line: company?.billing_address_line ?? null,
              postalCode: company?.billing_postal_code ?? null,
              city: company?.billing_city ?? null,
            }}
            priceItems={(priceItems ?? []) as PriceListItem[]}
            prislister={(activeLists ?? []) as { id: string; kind: PriceItemKind }[]}
            harPostkasse={Boolean(mailbox)}
            ordre={{
              aktiv: harModul(company?.moduler, "ordre"),
              eksisterande: ordre ?? null,
            }}
          />

          {/*
            Henvendelsen står ved siden av utkastet, ikke bak et klikk. Det er
            den man leser mot mens man retter — «ba kunden faktisk om fire
            stikkontakter?» er spørsmålet man stiller hele veien.
          */}
          <aside className="inquiry">
            <Versjonshistorikk
              leadId={lead.id}
              draftId={draft.id}
              versjoner={versjoner}
              gjeldende={{ revisjon: draft.revisjon, sendt: Boolean(draft.sent_at) }}
            />
            <div className="inquiry-head">
              {lead.source === "manuell" ? "Manuell henvendelse" : "Henvendelsen"}
            </div>
            <div className="inquiry-meta">
              <div>
                {[lead.from_name, lead.from_email].filter(Boolean).join(" · ") ||
                  "(ingen kontaktinfo)"}
              </div>
              <div>{formatDate(lead.received_at)}</div>
            </div>
            {lead.body_text || lead.body_preview ? (
              <div className="inquiry-body">
                {lead.body_text || lead.body_preview}
              </div>
            ) : (
              <p className="muted tiny">Denne e-posten har ingen tekst.</p>
            )}

            {vedlegg.length > 0 && (
              <div className="inquiry-vedlegg">
                <div className="inquiry-head" style={{ marginBottom: 8 }}>
                  Vedlegg · {vedlegg.length}
                </div>
                <div className="vedlegg-grid">
                  {vedlegg.map((v, i) => {
                    const href = `/api/leads/${lead.id}/vedlegg/${v.id}`;
                    const pdf = v.mime_type === "application/pdf";
                    return (
                      <a
                        key={v.id}
                        href={href}
                        target="_blank"
                        rel="noreferrer"
                        className={`vedlegg-kort${tilModell[i] ? "" : " ikke-lest"}`}
                        title={
                          tilModell[i]
                            ? `${v.file_name} — agenten har sett denne`
                            : `${v.file_name} — over taket, ikke sendt til agenten`
                        }
                      >
                        {pdf ? (
                          <span className="vedlegg-pdf">
                            PDF
                            <span className="tiny">
                              {v.pages} {v.pages === 1 ? "side" : "sider"}
                            </span>
                          </span>
                        ) : (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={href} alt={v.file_name} loading="lazy" />
                        )}
                        <span className="vedlegg-navn">{v.file_name}</span>
                      </a>
                    );
                  })}
                </div>
                {tilModell.some((m) => !m) && (
                  <p className="muted tiny" style={{ margin: "8px 0 0" }}>
                    Gråe vedlegg er over taket og ble ikke sendt til agenten.
                  </p>
                )}
              </div>
            )}
          </aside>
        </div>
      ) : (
        <div className="card empty">
          <div className="empty-title">Ingen utkast ennå</div>
          <div>Gå tilbake til leads og trykk «Generer utkast».</div>
        </div>
      )}
    </>
  );
}
