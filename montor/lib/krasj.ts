import type { ComponentType } from "react";
import * as Sentry from "@sentry/react-native";
import * as Updates from "expo-updates";

/**
 * Krasjrapportering (Sentry). Av når EXPO_PUBLIC_SENTRY_DSN mangler, så
 * bygg uten Sentry-konto oppfører seg som før.
 *
 * Personvern (se docs/juridisk/2026-12-09-sentry-eas-update-montorapp.md):
 * - bare feil: ingen ytelsesmåling, ingen økter (release health), ingen
 *   skjermbilder, visningshierarki eller Session Replay. Ikke slå dem på
 *   uten ny juridisk vurdering.
 * - brukeren sendes som id (ikke navn eller e-post), IP lagres ikke.
 * - konsoll- og trykk-breadcrumbs droppes (kan inneholde tekst montøren har
 *   skrevet), og spørrestrengen fjernes fra nettverkskall (grossistsøk ?q=).
 */

const DSN = process.env.EXPO_PUBLIC_SENTRY_DSN ?? "";
const krasjPaa = !!DSN && !__DEV__;

if (krasjPaa) {
  Sentry.init({
    dsn: DSN,
    environment: Updates.channel || "ukjent",
    sendDefaultPii: false,
    tracesSampleRate: 0,
    enableAutoSessionTracking: false,
    attachScreenshot: false,
    attachViewHierarchy: false,
    beforeBreadcrumb: (b) => {
      if (b.category === "console" || b.category === "touch") return null;
      if ((b.category === "fetch" || b.category === "xhr") && typeof b.data?.url === "string") {
        b.data = { ...b.data, url: b.data.url.split("?")[0] };
      }
      return b;
    },
    beforeSend: (e) => {
      if (e.user) e.user = { id: e.user.id };
      return e;
    },
  });
}

/** Knytt rapportene til innlogget bruker (bare id). null ved utlogging. */
export function settKrasjBruker(id: string | null) {
  if (krasjPaa) Sentry.setUser(id ? { id } : null);
}

/** Pakker rotkomponenten så feil i React-treet rapporteres. */
export const medKrasjrapport = (k: ComponentType<Record<string, unknown>>) => (krasjPaa ? Sentry.wrap(k) : k);
