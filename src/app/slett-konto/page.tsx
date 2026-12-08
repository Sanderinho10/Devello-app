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
          Gjelder Devello og appen Devello Montør fra Devello AS. Kontoen din er opprettet av arbeidsgiveren din.
          Arbeidsgiveren er ansvarlig for opplysningene om deg i Devello, og Devello behandler dem på vegne av
          arbeidsgiveren.
        </p>

        <p style={{ margin: "0 0 10px" }}>
          <strong>Raskest:</strong> åpne Devello Montør, gå til <strong>Meg</strong> og trykk{" "}
          <strong>Slett kontoen min</strong>. Kontoen slettes med en gang.
        </p>
        <p style={{ margin: "0 0 18px" }}>
          Har du ikke appen, eller kommer du ikke inn? Fyll ut skjemaet under. Vi svarer fra post@devello.no for å
          bekrefte at det er deg. Når du har bekreftet, sletter vi kontoen så snart vi kan, og senest 30 dager etter
          at vi fikk forespørselen.
        </p>

        <h3 style={{ margin: "0 0 6px" }}>Dette slettes med en gang</h3>
        <ul style={{ margin: "0 0 14px", paddingLeft: 20 }}>
          <li>Innloggingen din (e-postadresse og passord). Du kan ikke logge inn igjen.</li>
          <li>Telefonnummeret ditt</li>
          <li>Varsler og push-varsler til telefonen</li>
          <li>Kommende oppdrag i kalenderen</li>
          <li>Signaturen din, hvis arbeidsgiveren har lagret en. Dokumenter du allerede har signert, beholder signaturen.</li>
          <li>Føringer i appen som ikke er sendt ennå</li>
        </ul>
        <h3 style={{ margin: "0 0 6px" }}>Dette beholdes</h3>
        <p className="muted" style={{ margin: "0 0 10px" }}>
          Timer, materiell, notater og bilder du har ført på ordrer, og dokumenter du har fylt ut eller signert, blir
          stående med navnet ditt. Det er arbeidsgiverens timelister, fakturagrunnlag og dokumentasjon av arbeidet.
          Arbeidsgiveren kan ha plikt til å ta vare på dem etter arbeidsmiljøloven og bokføringsloven.
          Regnskapsmateriale skal oppbevares i fem år etter utgangen av regnskapsåret.
        </p>
        <p className="muted" style={{ margin: "0 0 20px" }}>
          Arbeidsgiveren din bestemmer hvor lenge opplysningene lagres. Vil du at også disse opplysningene skal rettes
          eller slettes, kontakter du arbeidsgiveren din.
        </p>

        <SletteSkjema />
      </div>
    </div>
  );
}
