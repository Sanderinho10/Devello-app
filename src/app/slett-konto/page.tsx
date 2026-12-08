import type { Metadata } from "next";
import { Merke } from "@/components/Merke";
import { SletteSkjema } from "./SletteSkjema";

export const metadata: Metadata = {
  title: "Slett konto · Devello",
  description: "Be om sletting av kontoen din i Devello og Devello Montør.",
};

/**
 * Offentlig side for sletting av konto. Google Play lenker hit fra
 * «Data safety». Krever ikke innlogging.
 */
export default function SlettKontoPage() {
  return (
    <div className="auth-shell">
      <div className="card card-pad auth-card" style={{ maxWidth: 520 }}>
        <div className="brand" style={{ padding: "0 0 20px" }}>
          <Merke size={24} /> Devello
        </div>
        <h2>Slett kontoen din</h2>
        <p className="muted" style={{ margin: "8px 0 14px" }}>
          Gjelder Devello og appen Devello Montør, fra Devello AS.
        </p>

        <p style={{ margin: "0 0 10px" }}>
          <strong>Raskest:</strong> åpne Devello Montør, gå til <strong>Meg</strong> og trykk{" "}
          <strong>Slett kontoen min</strong>. Kontoen slettes med en gang.
        </p>
        <p style={{ margin: "0 0 18px" }}>
          Har du ikke appen, eller kommer du ikke inn? Fyll ut skjemaet under. Vi svarer fra post@devello.no for å
          bekrefte at det er deg, og sletter kontoen innen 30 dager.
        </p>

        <h3 style={{ margin: "0 0 6px" }}>Dette slettes</h3>
        <ul style={{ margin: "0 0 14px", paddingLeft: 20 }}>
          <li>Innloggingen din (e-post og passord)</li>
          <li>Telefonnummer, varsler og push-varsler til telefonen</li>
          <li>Kommende oppdrag i kalenderen</li>
        </ul>
        <h3 style={{ margin: "0 0 6px" }}>Dette beholdes</h3>
        <p className="muted" style={{ margin: "0 0 20px" }}>
          Timer, materiell, notater og bilder du har ført på ordrer, tilhører arbeidsgiveren din. De er timelister og
          grunnlag for fakturaer, og arbeidsgiveren har plikt til å ta vare på dem (arbeidsmiljøloven og
          bokføringsloven, inntil fem år). Navnet ditt står igjen på disse føringene. Spørsmål om dem tar du med
          arbeidsgiveren din.
        </p>

        <SletteSkjema />
      </div>
    </div>
  );
}
