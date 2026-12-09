import Link from "next/link";
import { notFound } from "next/navigation";
import { OrdreBeskrivelse } from "./OrdreBeskrivelse";
import { OrdreKunde, type Kundekort } from "./OrdreKunde";
import { hovedadresse } from "@/lib/kunder/adresse";
import { OrdreAnsvar } from "./OrdreAnsvar";
import { OrdrePlan } from "./OrdrePlan";
import { OrdreType } from "./OrdreType";
import { TilbudEndring } from "./TilbudEndring";
import { brukereISelskap } from "@/lib/selskap/medlemskap";
import { hentOrdre, ordreErLaast } from "@/lib/ordre/hent";
import { hendelseTekst } from "@/lib/ordre/hendelse";
import { summerMateriell, summerTimar } from "@/lib/ordre/summering";
import { supabaseServer } from "@/lib/supabase/server";
import {
  QUOTE_TYPE_LABELS,
  computeTotals,
  formatDate,
  formatNok,
  harRabatt,
  lineDiscount,
  lineTotal,
  type MaterialEntry,
  type OrderEvent,
  type TimeEntry,
} from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function OrdreSide({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const ordre = await hentOrdre(id);
  if (!ordre) notFound();
  const supabase = await supabaseServer();
  // Saksbehandler og hovedansvarlig velges blant alle i selskapet. Den som
  // opprettet ordren er forslaget.
  // Med slettede: navnet står igjen på hendelser og som ansvarlig (0081).
  // Velgeren får bare de aktive, pluss den som står der nå.
  const alleKolleger = (await brukereISelskap(supabase, ordre.company_id, { medSlettede: true }))
    .map((k) => ({ id: k.id, navn: k.full_name?.trim() || k.email, slettet: !!k.slettet }))
    .sort((a, b) => a.navn.localeCompare(b.navn, "nb"));
  const kolleger = alleKolleger
    .filter((k) => !k.slettet || k.id === ordre.saksbehandler_id || k.id === ordre.hovedansvarlig_id)
    .map(({ id, navn }) => ({ id, navn }));
  const forslag = alleKolleger.find((k) => k.id === ordre.created_by && !k.slettet) ?? null;
  // Kundekortet: forslagene i kundeboksen.
  const { data: kontakt } = ordre.customer_id
    ? await supabase
        .from("customers")
        .select("id, name, customer_no, contact, email, phone, is_person, address, address2, postal_code, city, country")
        .eq("id", ordre.customer_id)
        .maybeSingle()
    : { data: null };
  const kort: Kundekort | null = kontakt
    ? {
        id: kontakt.id,
        name: kontakt.name,
        customer_no: kontakt.customer_no,
        contact: kontakt.is_person ? null : kontakt.contact,
        email: kontakt.email,
        phone: kontakt.phone,
        adresse: hovedadresse(kontakt),
      }
    : null;

  const [{ data: hendelser }, { data: timar }, { data: materiell }, { count: hodeFakturaer }, { data: dokument }] = await Promise.all([
    supabase
      .from("order_events")
      .select("*")
      .eq("order_id", ordre.id)
      .order("created_at", { ascending: false }),
    supabase
      .from("time_entries")
      .select("hours, unit_price, time_type_name")
      .eq("order_id", ordre.id),
    supabase
      .from("material_entries")
      .select("quantity, cost_price, sale_price, replaced_by, invoice_line_id")
      .eq("order_id", ordre.id),
    // Fakturaer koblet på hodenivå gir ingen linjer, men skal synes.
    supabase
      .from("supplier_invoices")
      .select("id", { count: "exact", head: true })
      .eq("order_id", ordre.id)
      .eq("line_count", 0),
    supabase.from("order_documents").select("status, boligmappa_file_id").eq("order_id", ordre.id),
  ]);
  const dokTal = {
    alle: (dokument ?? []).length,
    ferdige: (dokument ?? []).filter((d) => d.status === "ferdig").length,
    sendt: (dokument ?? []).filter((d) => d.boligmappa_file_id).length,
  };

  // Tallgrunnlaget fakturaforslaget skal lese i steg 4. Samme funksjoner
  // som fanene bruker, så tallene her og der aldri spriker.
  const timesum = summerTimar((timar ?? []) as TimeEntry[]);
  const materiellsum = summerMateriell((materiell ?? []) as MaterialEntry[]);

  const snapshot = ordre.quote_snapshot;
  const document = snapshot?.document ?? null;
  const totals = document ? computeTotals(document) : snapshot?.totals ?? null;
  const visRabatt = document ? harRabatt(document) : false;

  return (
    <>
      {/* Tallene øverst som en stripe, og under to kolonner som i Go: det man
          leser og retter til venstre, kunden og loggen til høyre. */}
      <div className="stack ordre-oversikt">
        <div className="card ordre-tall">
          <div className="oppsummering">
            <div className="oppsummering-post">
              <span className="tiny muted">{snapshot ? "Planlagt (tilbud)" : ordre.order_type === "fastpris" ? "Avtalt fastpris" : "Planlagt"}</span>
              <strong>
                {ordre.planned_total === null ? "—" : formatNok(Number(ordre.planned_total))}
              </strong>
              <span className="tiny muted">
                {ordre.order_type === "tid_og_materiell" || snapshot?.quote_type === "tid_og_materiell"
                  ? "timer og materiell"
                  : "eks. mva"}
              </span>
            </div>
            <Link href={`/ordre/${ordre.id}/timer`} className="oppsummering-post clickable">
              <span className="tiny muted">Timer</span>
              <strong>{formatNok(timesum.kr)}</strong>
              <span className="tiny muted">{formatTimar(timesum.timar)} ført →</span>
            </Link>
            <Link href={`/ordre/${ordre.id}/materiell`} className="oppsummering-post clickable">
              <span className="tiny muted">Materiell</span>
              <strong>{formatNok(materiellsum.sal)}</strong>
              <span className="tiny muted">
                {materiellsum.linjer} {materiellsum.linjer === 1 ? "linje" : "linjer"}
                {materiellsum.fraFaktura > 0 && `, hvorav ${materiellsum.fraFaktura} fra faktura`}
                {" · kost "}
                {formatNok(materiellsum.kost)}
                {(hodeFakturaer ?? 0) > 0 &&
                  ` · ${hodeFakturaer} ${hodeFakturaer === 1 ? "faktura" : "fakturaer"} uten linjer`}
                {" →"}
              </span>
            </Link>
            <div className="oppsummering-post">
              <span className="tiny muted">Timer + materiell</span>
              <strong>{formatNok(timesum.kr + materiellsum.sal)}</strong>
              <span className="tiny muted">salg eks. mva</span>
            </div>
            <Link href={`/ordre/${ordre.id}/dokumentasjon`} className="oppsummering-post clickable">
              <span className="tiny muted">Dokumentasjon</span>
              <strong>
                {dokTal.ferdige} av {dokTal.alle} ferdig
              </strong>
              <span className="tiny muted">
                {dokTal.alle === 0 ? "ingen dokumenter ennå" : `${dokTal.sendt} sendt til Boligmappa`} →
              </span>
            </Link>
          </div>
        </div>

        <div className="detail-layout">
        <div className="stack" style={{ minWidth: 0 }}>
        <OrdreBeskrivelse
          orderId={ordre.id}
          description={ordre.description}
          source={ordre.description_source}
        />

        {snapshot && (
          <div className="card card-pad">
            <div className="row-between" style={{ marginBottom: 8 }}>
              <span className="label" style={{ marginBottom: 0 }}>
                Grunnlag fra tilbudet
              </span>
              <span className="row" style={{ gap: 10 }}>
                <span className="tiny muted">{QUOTE_TYPE_LABELS[snapshot.quote_type]}</span>
                {document && snapshot.quote_type !== "tid_og_materiell" && !ordreErLaast(ordre) && (
                  <TilbudEndring
                    orderId={ordre.id}
                    linjer={document.sections.flatMap((s) =>
                      s.lines.map((l) => ({ seksjon: s.title, description: l.description, quantity: Number(l.quantity), unit: l.unit })),
                    )}
                  />
                )}
              </span>
            </div>

            {snapshot.quote_type === "tid_og_materiell" || !document ? (
              <p className="muted" style={{ margin: 0 }}>
                Tid og materiell — timer og materiell føres på ordren.
              </p>
            ) : (
              <>
                {document.sections.map((section, i) => (
                  <div key={i} style={{ marginBottom: 14 }}>
                    <div className="tiny muted" style={{ fontWeight: 600, marginTop: 6 }}>
                      {section.title}
                    </div>
                    <table className="doc-table">
                      <thead>
                        <tr>
                          <th>Beskrivelse</th>
                          <th className="num">Antall</th>
                          <th>Enhet</th>
                          <th className="num">Pris</th>
                          {visRabatt && <th className="num">Rabatt</th>}
                          <th className="num">Sum</th>
                        </tr>
                      </thead>
                      <tbody>
                        {section.lines.map((line, j) => (
                          <tr key={j}>
                            <td>{line.description}</td>
                            <td className="num">{line.quantity}</td>
                            <td>{line.unit}</td>
                            <td className="num">{formatNok(line.unit_price)}</td>
                            {visRabatt && (
                              <td className="num">
                                {lineDiscount(line) > 0 ? `${lineDiscount(line)} %` : ""}
                              </td>
                            )}
                            <td className="num">{formatNok(lineTotal(line))}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ))}
                {totals && (
                  <div className="row-between tiny muted" style={{ marginTop: 4 }}>
                    <span>Sum eks. mva</span>
                    <strong style={{ color: "var(--text)", fontSize: 14 }}>
                      {formatNok(totals.subtotal)}
                    </strong>
                  </div>
                )}
                <span className="hint">
                  Slik tilbudet var da ordren ble opprettet. Endringer i tilbudet etterpå
                  vises ikke her.
                </span>
              </>
            )}
          </div>
        )}

        </div>

        <aside className="stack ordre-side">
        <OrdreKunde
          orderId={ordre.id}
          kunde={{
            customer_id: ordre.customer_id,
            customer_name: ordre.customer_name,
            customer_contact: ordre.customer_contact,
            customer_email: ordre.customer_email,
            customer_phone: ordre.customer_phone,
            site_address: ordre.site_address,
          }}
          kort={kort}
        />

        <OrdreType
          orderId={ordre.id}
          ordretype={ordre.order_type}
          avtaltPris={ordre.planned_total === null ? null : Number(ordre.planned_total)}
          harTilbud={Boolean(snapshot)}
          laast={ordreErLaast(ordre)}
        />

        <OrdreAnsvar
          orderId={ordre.id}
          saksbehandlerId={ordre.saksbehandler_id}
          hovedansvarligId={ordre.hovedansvarlig_id}
          forslag={forslag}
          kolleger={kolleger}
        />

        <OrdrePlan
          ordre={{
            id: ordre.id,
            order_no: ordre.order_no,
            title: ordre.title,
            customer_name: ordre.customer_name,
            site_address: ordre.site_address,
          }}
          laast={ordreErLaast(ordre)}
        />

        <div className="card ordre-hendelser">
          <div className="card-header">
            <span className="label" style={{ marginBottom: 0 }}>
              Hendelser
            </span>
          </div>
          {(hendelser ?? []).length === 0 ? (
            <div className="empty">Ingen hendelser ennå.</div>
          ) : (
            <div className="lead-list">
              {((hendelser ?? []) as OrderEvent[]).map((h) => (
                <div key={h.id} className="lead-row">
                  <div className="lead-main">{hendelseTekst(h)}</div>
                  <span className="lead-time">
                    {[alleKolleger.find((k) => k.id === h.created_by)?.navn, formatDate(h.created_at)]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
        </aside>
        </div>
      </div>
    </>
  );
}

/** 7,5 timer → «7,5 t». */
function formatTimar(t: number): string {
  return `${t.toLocaleString("nb-NO", { maximumFractionDigits: 2 })} t`;
}
