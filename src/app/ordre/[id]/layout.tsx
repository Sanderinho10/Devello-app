import Link from "next/link";
import { notFound } from "next/navigation";
import { OrdreFaner } from "./OrdreFaner";
import { OrdreStatus } from "./OrdreStatus";
import { Historikk } from "@/components/Historikk";
import { hentOrdreHistorikk } from "@/lib/aktivitet";
import { hentOrdre } from "@/lib/ordre/hent";
import { tellUsetteEndringar } from "@/lib/ordre/notatSett";
import { currentSession, supabaseAdmin } from "@/lib/supabase/server";
import { formatDate } from "@/lib/types";

/**
 * Ordren som faner med egne ruter.
 *
 * Headeren og fanene er felles for Oversikt, Timer og Materiell, så de bor
 * i layouten. Hver fane er en egen adresse — montøren skal kunne legge
 * /ordre/<id>/timer som bokmerke på mobilen og lande rett i skjemaet.
 * Ordren hentes med hentOrdre(), som React cacher per forespørsel: fanen
 * under spør ikke databasen en gang til.
 */
export default async function OrdreLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const ordre = await hentOrdre(id);
  if (!ordre) notFound();
  // Ordren over er hentet med brukerens tilgang, så selskapet er sjekket.
  const admin = supabaseAdmin();
  const session = await currentSession();
  const [historikk, usetteEndringar] = await Promise.all([
    hentOrdreHistorikk(admin, { companyId: ordre.company_id, orderId: ordre.id }),
    // Endringer fra tilbudet montøren har meldt og ingen andre har sett ennå.
    session
      ? tellUsetteEndringar(admin, { companyId: session.companyId, orderId: ordre.id, userId: session.userId })
      : Promise.resolve(0),
  ]);

  return (
    <>
      <div className="page-header kompakt">
        <div>
          <Link className="tilbake" href="/ordre">
            ← Ordrer
          </Link>
          <h1>
            <span className="muted">Ordre #{ordre.order_no}</span> · {ordre.title}
          </h1>
          <p className="page-subtitle">
            Opprettet {formatDate(ordre.created_at)}
            {ordre.lead_id && (
              <>
                {" · "}
                <Link href={`/tilbud/leads/${ordre.lead_id}`} style={{ textDecoration: "underline" }}>
                  Fra tilbud{ordre.quote_snapshot?.quote_no ? ` ${ordre.quote_snapshot.quote_no}` : ""} →
                </Link>
              </>
            )}
          </p>
        </div>
        <div className="page-header-handlinger">
          <Historikk poster={historikk} />
          <OrdreStatus orderId={ordre.id} status={ordre.status} />
        </div>
      </div>

      <OrdreFaner orderId={ordre.id} usetteEndringar={usetteEndringar} />

      {children}
    </>
  );
}
