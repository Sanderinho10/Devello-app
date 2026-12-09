import type { ComponentType } from "react";
import * as Sentry from "@sentry/react-native";
import * as Updates from "expo-updates";

/**
 * Krasjrapportering (Sentry). Av når EXPO_PUBLIC_SENTRY_DSN mangler, så
 * bygg uten Sentry-konto oppfører seg som før.
 *
 * Personvern: bare feil, ingen ytelsesmåling eller skjermopptak. Brukeren
 * sendes som id (ikke navn eller e-post), IP lagres ikke, og konsoll-logger
 * tas ikke med fordi de kan inneholde tekst montøren har skrevet.
 */

const DSN = process.env.EXPO_PUBLIC_SENTRY_DSN ?? "";
export const krasjPaa = !!DSN && !__DEV__;

if (krasjPaa) {
  Sentry.init({
    dsn: DSN,
    environment: Updates.channel || "ukjent",
    sendDefaultPii: false,
    tracesSampleRate: 0,
    beforeBreadcrumb: (b) => (b.category === "console" ? null : b),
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
