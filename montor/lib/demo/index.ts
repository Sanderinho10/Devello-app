import { Platform } from "react-native";

/**
 * Demoversjonen: appen kjører helt i nettleseren mot oppdiktede data fra
 * liksom.mjs. Ingen kall går ut av nettleseren — ikke til Supabase, ikke
 * til app.devello.no.
 *
 * Slås bare på når BEGGE stemmer:
 *   - bygget er laget med EXPO_PUBLIC_DEMO=1 (bare demo-workflowen gjør det)
 *   - appen kjører i nettleseren (Platform.OS === "web")
 * En iOS- eller Android-build kan derfor aldri havne i demo-modus, selv om
 * flagget ved en feil skulle stå i EAS-miljøet.
 */
export const DEMO = process.env.EXPO_PUBLIC_DEMO === "1" && Platform.OS === "web";

/** Liksom-adressen API-et og Auth peker på i demo. .invalid finnes aldri på nett. */
export const DEMO_URL = "https://demo.devello.invalid";

export const DEMO_EPOST = "demo@devello.no";
export const DEMO_PASSORD = "demo";

// Demo starter alltid blankt: tøm sesjon, cache og utboks fra forrige besøk,
// ellers vises rader som den nye liksom-tilstanden ikke kjenner. Kjøres når
// modulen lastes, før supabase-klienten og react-query leser lageret.
if (DEMO && typeof localStorage !== "undefined") {
  for (const nokkel of Object.keys(localStorage)) {
    if (nokkel.startsWith("devello-montor") || nokkel.startsWith("sb-")) localStorage.removeItem(nokkel);
  }
}

type Liksom = {
  behandle(kall: { method: string; url: URL; authorization?: string | null; body?: Record<string, unknown> }): {
    status: number;
    json?: unknown;
    tekst?: string;
    type?: string;
  };
};

let liksom: Liksom | null = null;

function hentLiksom(): Liksom {
  if (!liksom) {
    // require her, ikke import øverst: da blir demodataene ikke med i
    // iOS/Android-bygget. liksom.mjs er ren JS, delt med dev/liksom-server.mjs.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { BILDE_SVG, lagLiksom } = require("./liksom.mjs");
    const bildeUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(BILDE_SVG)}`;
    liksom = lagLiksom({ bildeUrl }) as Liksom;
  }
  return liksom;
}

function lesHode(headers: HeadersInit | undefined, navn: string): string | null {
  if (!headers) return null;
  return new Headers(headers).get(navn);
}

async function lesKropp(body: BodyInit | null | undefined): Promise<Record<string, unknown>> {
  if (body == null) return {};
  if (typeof FormData !== "undefined" && body instanceof FormData) {
    const felt: Record<string, unknown> = {};
    body.forEach((verdi, nokkel) => {
      if (typeof verdi === "string") felt[nokkel] = verdi;
    });
    return felt;
  }
  if (typeof body === "string") {
    try {
      return JSON.parse(body) as Record<string, unknown>;
    } catch {
      return {};
    }
  }
  return {};
}

/**
 * fetch-erstatter for demo: kall til DEMO_URL besvares lokalt av liksom.mjs.
 * Alt annet avvises — demoen skal aldri snakke med en ekte server.
 */
export async function demoFetch(input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> {
  const href = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  const url = new URL(href);
  if (url.origin !== DEMO_URL) throw new TypeError(`Demo: blokkerte kall til ${url.origin}`);
  const method = (init.method ?? (input instanceof Request ? input.method : "GET")).toUpperCase();
  const authorization = lesHode(init.headers, "authorization") ?? (input instanceof Request ? input.headers.get("authorization") : null);
  // Kroppen leses bare fra init (slik api.ts og supabase-js sender den), ikke fra et Request-objekt.
  const body = await lesKropp(init.body);
  // Litt ventetid, så laste-tilstandene ser ut som i den ekte appen.
  await new Promise((r) => setTimeout(r, 120));
  const svar = hentLiksom().behandle({ method, url, authorization, body });
  if (svar.status === 204) return new Response(null, { status: 204 });
  if (svar.tekst !== undefined) return new Response(svar.tekst, { status: svar.status, headers: { "Content-Type": svar.type ?? "text/plain" } });
  return new Response(JSON.stringify(svar.json), { status: svar.status, headers: { "Content-Type": "application/json" } });
}
