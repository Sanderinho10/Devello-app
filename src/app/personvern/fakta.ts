/**
 * Fakta som står i personvernerklæringen, på norsk (/personvern) og engelsk
 * (/privacy). Samlet her så de to sidene ikke kan si forskjellige ting.
 *
 * Endrer du noe her, eller tar i bruk en ny underleverandør, skal begge sidene
 * og «Data safety» i Google Play (og «App Privacy» i App Store) stemme etterpå.
 * Oppdater SIST_ENDRET.
 */

export const SIST_ENDRET = "2026-12-09";

export const SELSKAP = {
  navn: "Devello AS",
  orgnr: "936 919 065",
  adresse: "Solheimslien 26, 5056 Bergen",
  epost: "post@devello.no",
};

/** Lagringstider. Må stemme med det Devello faktisk gjør. */
export const LAGRING = {
  /** Sletting av kundens data etter at kundeavtalen er avsluttet. */
  etterAvtaleDager: 90,
  /** Hvor lenge sikkerhetskopiene av databasen beholdes (Supabase-planen i prod). */
  sikkerhetskopiDager: 7,
  /** Henvendelser og sletteforespørsler, etter at de er behandlet. */
  henvendelserMaaneder: 12,
};

export interface Underleverandor {
  navn: string;
  rolle: { nb: string; en: string };
  sted: { nb: string; en: string };
}

/** Underdatabehandlere Devello selv har valgt. */
export const UNDERLEVERANDORER: Underleverandor[] = [
  {
    navn: "Supabase",
    rolle: { nb: "Database, filer og innlogging", en: "Database, file storage and sign-in" },
    sted: { nb: "Selskap i USA, servere i Sverige (EU)", en: "US company, servers in Sweden (EU)" },
  },
  {
    navn: "Railway",
    rolle: { nb: "Driver serveren app.devello.no kjører på", en: "Hosts the server app.devello.no runs on" },
    // Region ikke bekreftet ennå. Skriv inn når den er sjekket i Railway.
    sted: { nb: "USA", en: "USA" },
  },
  {
    navn: "Anthropic (Claude)",
    rolle: {
      nb: "AI som lager utkast til tilbud, ordrebeskrivelser og fakturaforslag",
      en: "AI that drafts quotes, order descriptions and invoice suggestions",
    },
    sted: { nb: "USA", en: "USA" },
  },
  {
    navn: "Resend",
    rolle: {
      nb: "Sender e-post fra Devello (innloggingslenker, invitasjoner, varsler)",
      en: "Sends email from Devello (sign-in links, invitations, notifications)",
    },
    // Region ikke bekreftet ennå. Skriv inn når den er sjekket i Resend.
    sted: { nb: "USA", en: "USA" },
  },
  {
    navn: "Expo",
    rolle: {
      nb: "Leverer push-varsler til Devello Montør via Google og Apple. Varselet kan vise oppdragets navn, tid og adresse.",
      en: "Delivers push notifications to Devello Montør through Google and Apple. A notification can show the job name, time and address.",
    },
    sted: { nb: "USA", en: "USA" },
  },
];
