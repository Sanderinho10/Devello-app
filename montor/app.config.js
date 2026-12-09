const fs = require("fs");
const path = require("path");

/**
 * Utvider app.json.
 *
 * Push på Android: Expo sender via Firebase Cloud Messaging, og appen
 * trenger google-services.json fra Firebase-prosjektet for å få et
 * push-token. Den inneholder bare offentlige ID-er og sjekkes inn som
 * montor/google-services.json (alternativt en EAS fil-variabel
 * GOOGLE_SERVICES_JSON med stien). Uten fila bygges appen som
 * før, men push er av på Android og varsler går på e-post.
 * Oppskrift: docs/push-android.md.
 *
 * Demoversjonen på nett ligger under en understi på GitHub Pages
 * (DEMO_BASE_URL, f.eks. /Devello-app), så lenkene i web-bygget må ha den
 * foran seg.
 *
 * Krasjrapportering (Sentry): pluginen laster opp kildekart under
 * EAS-bygget når SENTRY_AUTH_TOKEN finnes (EAS-miljøvariabel). Uten den
 * hoppes opplastingen over, så bygget feiler ikke. Selve rapporteringen
 * styres av EXPO_PUBLIC_SENTRY_DSN (lib/krasj.ts). Oppskrift: docs/play-bygg.md.
 */
module.exports = ({ config }) => {
  let ut = config;

  const lokal = path.join(__dirname, "google-services.json");
  const googleServicesFile = process.env.GOOGLE_SERVICES_JSON || (fs.existsSync(lokal) ? "./google-services.json" : null);
  if (googleServicesFile) {
    ut = { ...ut, android: { ...ut.android, googleServicesFile } };
  }

  const sentry = [
    "@sentry/react-native/expo",
    {
      organization: process.env.SENTRY_ORG || "devello",
      project: process.env.SENTRY_PROJECT || "montor",
      url: process.env.SENTRY_URL || "https://sentry.io/",
      disableAutoUpload: !process.env.SENTRY_AUTH_TOKEN,
    },
  ];
  ut = { ...ut, plugins: [...(ut.plugins ?? []), sentry] };

  const baseUrl = process.env.DEMO_BASE_URL;
  if (baseUrl) {
    ut = { ...ut, experiments: { ...ut.experiments, baseUrl } };
  }
  return ut;
};
