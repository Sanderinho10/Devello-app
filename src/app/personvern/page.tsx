import type { Metadata } from "next";
import Link from "next/link";
import { Del, Ramme, UnderleverandorTabell } from "./Ramme";
import { LAGRING, SELSKAP, SIST_ENDRET } from "./fakta";

export const metadata: Metadata = {
  title: "Personvernerklæring · Devello",
  description: "Hvordan Devello og appen Devello Montør behandler personopplysninger.",
};

/**
 * Personvernerklæring for Devello (app.devello.no) og Devello Montør.
 * Offentlig, krever ikke innlogging. Engelsk versjon: /privacy.
 */
export default function PersonvernPage() {
  return (
    <Ramme annetSpraak={{ href: "/privacy", tekst: "English" }}>
      <h2 style={{ margin: 0 }}>Personvernerklæring</h2>
      <p className="muted" style={{ margin: "6px 0 0" }}>
        For Devello (app.devello.no) og appen Devello Montør. Sist endret {SIST_ENDRET}.
      </p>

      <Del tittel="Kort fortalt">
        <ul style={{ margin: 0, paddingLeft: 20 }}>
          <li>Devello er et driftssystem for håndverksbedrifter. Bedriftene er kundene våre.</li>
          <li>
            Opplysningene som bedriften legger inn om ansatte og egne kunder, tilhører bedriften. Vi behandler dem på
            bedriftens vegne.
          </li>
          <li>Vi selger aldri opplysninger, og vi bruker dem ikke til reklame.</li>
          <li>Appen samler ikke inn posisjon og har ingen sporing eller analyseverktøy.</li>
          <li>AI lager utkast. Et menneske godkjenner og sender. AI-en sender aldri noe selv.</li>
        </ul>
      </Del>

      <Del tittel="Hvem som er ansvarlig">
        <p>
          {SELSKAP.navn} (org.nr. {SELSKAP.orgnr}), {SELSKAP.adresse}. E-post:{" "}
          <a href={`mailto:${SELSKAP.epost}`}>{SELSKAP.epost}</a>.
        </p>
        <p>Hvem som bestemmer over opplysningene, avhenger av hvem du er:</p>
        <ul style={{ margin: 0, paddingLeft: 20 }}>
          <li>
            <strong>Er du ansatt hos en bedrift som bruker Devello</strong>, eller kunde av en slik bedrift, er det
            bedriften som er behandlingsansvarlig. Devello er databehandler og følger bedriftens instrukser.
          </li>
          <li>
            <strong>Er du kontaktperson for en bedrift som er kunde hos oss</strong>, er Devello behandlingsansvarlig
            for opplysningene vi trenger for å ha deg som kunde: navn, e-post, telefon, fakturering og henvendelser til
            oss.
          </li>
        </ul>
      </Del>

      <Del tittel="Hva vi behandler">
        <p style={{ marginBottom: 6 }}>
          <strong>Om ansatte som bruker Devello og Devello Montør</strong>
        </p>
        <ul style={{ margin: "0 0 12px", paddingLeft: 20 }}>
          <li>Navn, e-postadresse, telefonnummer og rolle i bedriften</li>
          <li>Timer, materiell, notater, bilder og status som du fører på ordrer</li>
          <li>Oppdrag i kalenderen og varsler du får</li>
          <li>Skjemaer og dokumenter du fyller ut, og signaturen din hvis bedriften har lagret den</li>
          <li>Hvem som gjorde hva og når i systemet (aktivitetslogg)</li>
        </ul>
        <p style={{ marginBottom: 6 }}>
          <strong>Om kundene til bedriftene</strong>
        </p>
        <p>
          Sender du e-post til en bedrift som bruker Devello, for eksempel for å be om et tilbud, kan e-posten din
          havne i Devello: navn, e-postadresse, telefonnummer, adresse, det du skriver og eventuelle vedlegg. I tillegg
          tilbud, ordrer,
          dokumentasjon og fakturagrunnlag for jobben. Har du spørsmål om dette, kontakter du bedriften.
        </p>
        <p style={{ marginBottom: 6 }}>
          <strong>Om kontaktpersoner hos kundene våre</strong>
        </p>
        <p>Navn, e-post, telefon, fakturaopplysninger og det du skriver til oss.</p>
        <p>
          Opplysningene kommer fra deg, fra bedriften du jobber for, eller fra e-post og dokumenter som er sendt til
          bedriften.
        </p>
        <p className="muted">
          Vi samler ikke inn posisjon, kontakter, mikrofon eller annen informasjon fra telefonen enn det som står her.
        </p>
      </Del>

      <Del tittel="Appen Devello Montør">
        <ul style={{ margin: 0, paddingLeft: 20 }}>
          <li>
            <strong>Kamera og bilder:</strong> brukes bare når du selv skanner en strekkode eller legger ved et bilde i
            et notat.
          </li>
          <li>
            <strong>Push-varsler:</strong> hvis du tillater det, lagrer vi en enhetsnøkkel så vi kan varsle deg om
            endringer i kalenderen og andre ting som angår jobben din.
          </li>
          <li>
            <strong>På telefonen:</strong> innloggingen lagres kryptert. Ordrene og kalenderen din og føringer som
            ikke er sendt ennå, lagres lokalt så appen virker uten nett. Sletter du appen, forsvinner alt som ligger på
            telefonen.
          </li>
          <li>Ingen reklame, ingen analyseverktøy, ingen sporing på tvers av apper.</li>
        </ul>
      </Del>

      <Del tittel="Hva opplysningene brukes til">
        <p>
          Til det bedriften bruker Devello til: ta imot forespørsler, lage tilbud, planlegge oppdrag, føre timer og
          materiell, dokumentere arbeidet og lage fakturagrunnlag. For våre egne kunder også til avtale, fakturering,
          support og drift og sikkerhet i tjenesten.
        </p>
        <p>
          Når Devello behandler opplysninger på vegne av en bedrift, er det bedriften som har det rettslige grunnlaget
          (for ansatte vanligvis arbeidsavtalen og lovpålagt timeføring, for sluttkunder avtalen om oppdraget). For
          opplysninger Devello selv er ansvarlig for, er grunnlaget avtalen med kunden og vår berettigede interesse i å
          drive en sikker tjeneste. Fakturaene våre oppbevarer vi fordi bokføringsloven krever det.
        </p>
      </Del>

      <Del tittel="E-post fra Microsoft 365">
        <p>
          Bedriften kan koble Devello til e-posten sin i Microsoft 365. Da henter Devello e-postene i innboksen fra en
          dato bedriften velger: avsender, emne, tekst og vedlegg. De lagres i bedriftens konto så bedriften kan
          behandle forespørsler fra kunder. E-post som ikke er en forespørsel, kan bedriften slette. Devello legger
          svarutkast i utkastmappen, men sender aldri e-post fra postkassen. Et menneske ser over og trykker send.
          Bedriften kan koble fra når som helst.
        </p>
      </Del>

      <Del tittel="Kunstig intelligens">
        <p>
          Devello bruker Claude fra Anthropic til å lage utkast til tilbud, ordrebeskrivelser og fakturaforslag. For å
          gjøre det sender vi den aktuelle forespørselen, vedlegg, føringer og tidligere tilbud bedriften laster opp til
          Anthropic. Prisene regnes alltid ut
          av vår egen kode fra bedriftens prisliste, ikke av AI-en.
        </p>
        <p>
          Etter avtalen vår med Anthropic brukes ikke opplysningene til å trene modellene deres. Når Devello lærer av
          tidligere tilbud for å bli bedre for den enkelte bedriften, fjerner vi automatisk kjente navn og
          kontaktopplysninger, og de e-postadressene, telefonnumrene og adressene vi finner i teksten, fra det vi
          lagrer til dette. Devello tar ingen avgjørelser om deg som bare er automatiske.
        </p>
      </Del>

      <Del tittel="Hvem som får opplysningene">
        <p>
          <strong>Bedriften</strong> du jobber for eller har kontakt med, ser opplysningene i sin egen konto. Andre
          bedrifter i Devello ser dem ikke.
        </p>
        <p style={{ marginBottom: 0 }}>
          <strong>Underleverandører</strong> som hjelper oss å drive tjenesten, og som bare kan bruke opplysningene på
          våre vegne:
        </p>
        <UnderleverandorTabell spraak="nb" />
        <p>
          Når opplysninger behandles i USA, er overføringen sikret med EUs standardavtaler (Standard Contractual
          Clauses) eller EU–US Data Privacy Framework. Du kan få en kopi av grunnlaget ved å skrive til{" "}
          <a href={`mailto:${SELSKAP.epost}`}>{SELSKAP.epost}</a>.
        </p>
        <p>
          <strong>Tjenester bedriften selv kobler til</strong>, for eksempel Microsoft 365, regnskapssystemet
          (PowerOffice Go), Boligmappa og grossister. Da sender Devello det som trengs dit, etter bedriftens valg. De
          tjenestene har egne vilkår med bedriften.
        </p>
        <p>Vi selger aldri personopplysninger.</p>
      </Del>

      <Del tittel="Hvor lenge vi lagrer">
        <ul style={{ margin: 0, paddingLeft: 20 }}>
          <li>
            Opplysninger vi behandler for en bedrift, lagres så lenge bedriften er kunde og bestemmer det selv. Timer og
            fakturagrunnlag er ofte regnskapsmateriale, og bedriften kan ha plikt til å ta vare på det i fem år etter
            utgangen av regnskapsåret.
          </li>
          <li>
            Når en bedrift slutter å være kunde, sletter vi bedriftens data senest {LAGRING.etterAvtaleDager} dager
            etter at avtalen er avsluttet. Bedriften kan få en kopi først.
          </li>
          <li>
            Sikkerhetskopier av databasen slettes automatisk etter {LAGRING.sikkerhetskopiDager} dager.
          </li>
          <li>
            Henvendelser og sletteforespørsler til oss lagres i {LAGRING.henvendelserMaaneder} måneder etter at de er
            behandlet, så vi kan vise at vi har gjort det vi ble bedt om.
          </li>
          <li>
            Opplysninger om kontaktpersoner hos kundene våre slettes senest {LAGRING.etterAvtaleDager} dager etter at
            kundeavtalen er avsluttet, bortsett fra det som står på fakturaene våre.
          </li>
          <li>Våre egne fakturaer til kundene lagres i fem år etter utgangen av regnskapsåret (bokføringsloven).</li>
        </ul>
      </Del>

      <Del tittel="Sikkerhet">
        <p>
          Trafikken til og fra app.devello.no og appen er kryptert (HTTPS). Hver bedrift ser bare sine egne data. Innlogging i appen lagres kryptert på
          telefonen. Tilgangen til produksjonsdata hos oss er begrenset til de som trenger den for å drive tjenesten.
        </p>
      </Del>

      <Del tittel="Informasjonskapsler">
        <p>
          app.devello.no bruker bare nødvendige informasjonskapsler: for å holde deg innlogget og for å koble til
          Microsoft 365 og Boligmappa. Ingen analyse og ingen reklame.
        </p>
      </Del>

      <Del tittel="Slette kontoen">
        <p>
          I Devello Montør: gå til <strong>Meg</strong> og trykk <strong>Slett kontoen min</strong>. Uten appen kan
          du bruke <Link href="/slett-konto">app.devello.no/slett-konto</Link>. Der står det hva som slettes og hva
          som blir stående.
        </p>
      </Del>

      <Del tittel="Rettighetene dine">
        <p>
          Du kan be om innsyn, retting og sletting, be om at behandlingen begrenses, protestere mot den og få
          opplysningene utlevert.
        </p>
        <p>
          Gjelder det opplysninger en bedrift har lagt inn om deg, tar du det med bedriften. Kontakter du oss, sender
          vi henvendelsen videre til bedriften og hjelper dem å svare. Gjelder det opplysninger vi er ansvarlige for,
          skriver du til <a href={`mailto:${SELSKAP.epost}`}>{SELSKAP.epost}</a>. Vi svarer innen én måned. Devello har ikke personvernombud.
        </p>
        <p>
          Mener du at vi behandler opplysninger i strid med reglene, kan du klage til Datatilsynet (
          <a href="https://www.datatilsynet.no" rel="noreferrer">
            datatilsynet.no
          </a>
          ).
        </p>
      </Del>

      <Del tittel="Endringer">
        <p style={{ marginBottom: 0 }}>
          Endrer vi noe vesentlig, oppdaterer vi datoen øverst og gir beskjed til kundene våre.
        </p>
      </Del>
    </Ramme>
  );
}
