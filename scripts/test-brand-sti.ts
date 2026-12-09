/**
 * Lagringsstien for logo og signaturbilde — revisjon 2026-12-07, T-del1-09.
 *
 * Filnavnet kommer fra klienten, også fra den åpne registreringen. Endelsen
 * skal aldri hentes derfra: «%2e%2e» i stien blir «..» i fetch, og
 * opplastingen (med service role) går da ut av bøtta. Testen kjører
 * lagreMerkevarebilde mot en falsk Supabase-klient uten nett, og ser hvilken
 * sti som faktisk blir sendt til upload.
 *
 *   npm run test:brand-sti
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { lagreMerkevarebilde, lagringssti } from "@/lib/brand/lagre-bilde";

let feil = 0;
function sjekk(namn: string, ok: boolean, detalj: string) {
  if (!ok) feil++;
  console.log(`${ok ? "ok  " : "FEIL"} ${namn.padEnd(58)} ${detalj}`);
}

const CID = "d0000000-0000-0000-0000-000000000001";
const STI = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/(logo|signatur)-\d+\.(png|jpg|webp|gif|svg)$/;

/** Falsk klient: husker stien upload får, og later som alt går bra. */
function falskKlient() {
  const kall: { upload: string[] } = { upload: [] };
  const tabell = {
    select: () => tabell,
    eq: () => tabell,
    maybeSingle: async () => ({ data: null, error: null }),
    upsert: async () => ({ error: null }),
  };
  const klient = {
    from: () => tabell,
    storage: {
      from: () => ({
        upload: async (sti: string) => {
          kall.upload.push(sti);
          return { data: { path: sti }, error: null };
        },
        remove: async () => ({ data: [], error: null }),
      }),
    },
  };
  return { klient: klient as unknown as SupabaseClient, kall };
}

async function sti(
  filnavn: string,
  mimeType: string,
  type: "logo" | "signatur" = "logo",
  companyId: string = CID,
): Promise<string> {
  const { klient, kall } = falskKlient();
  try {
    await lagreMerkevarebilde(klient, { companyId, type, bytes: Buffer.from("x"), filnavn, mimeType });
  } catch (e) {
    // Kastar funksjonen, skal ingenting ha blitt lastet opp.
    return kall.upload.length ? `KASTA ETTER UPLOAD: ${kall.upload[0]}` : `KASTA: ${(e as Error).message}`;
  }
  return kall.upload[0] ?? "(ingen upload)";
}

const ANGREP = "x./%2e%2e/%2e%2e/%2e%2e/%2e%2e/%2e%2e/%2e%2e/auth/v1/admin/users";

// Angrep: anten blir opplastinga stoppa, eller så går ho til ein trygg sti i eiga mappe.
for (const [namn, filnavn, mime] of [
  ["%2e%2e til GoTrue admin-API (T-del1-09)", ANGREP, "image/png"],
  ["%2e%2e med spørjestreng", "x./%2e%2e/%2e%2e/%2e%2e/%2e%2e/%2e%2e/%2e%2e/auth/v1/token?grant_type=password", "image/png"],
  ["../ i endinga", "x.png/../../../../rest/v1/companies", "image/png"],
  ["skråstrek i endinga", "logo.png/ekstra", "image/png"],
  ["prosent i endinga", "logo.p%6eg", "image/png"],
  ["SVG-mime med angrepsnamn", ANGREP, "image/svg+xml"],
] as const) {
  const s = await sti(filnavn, mime);
  sjekk(namn, s.startsWith("KASTA") || STI.test(s), s);
}

// Vanlege filer: stien skal følgje mønsteret og ha rett ending.
for (const [namn, filnavn, mime, ending] of [
  ["logo.png", "logo.png", "image/png", "png"],
  ["LOGO.PNG (store bokstavar)", "LOGO.PNG", "image/png", "png"],
  ["bilde.jpeg blir .jpg", "bilde.jpeg", "image/jpeg", "jpg"],
  ["foto.jpg", "foto.jpg", "image/jpeg", "jpg"],
  ["merke.svg", "merke.svg", "image/svg+xml", "svg"],
  ["anim.gif", "anim.gif", "image/gif", "gif"],
  ["bilde.webp", "bilde.webp", "image/webp", "webp"],
  ["limt inn utan namn (MIME avgjer)", "", "image/png", "png"],
  ["namn utan ending (MIME avgjer)", "image", "image/jpeg", "jpg"],
] as const) {
  const s = await sti(filnavn, mime);
  sjekk(namn, STI.test(s) && s.endsWith(`.${ending}`), s);
}

const sig = await sti("sig.png", "image/png", "signatur");
sjekk("signatur får eiga mappe-prefiks og type", STI.test(sig) && sig.startsWith(`${CID}/signatur-`), sig);

// Ukjend type skal framleis bli avvist som før.
const pdf = await sti("faktura.pdf", "application/pdf");
sjekk("PDF blir avvist", pdf.startsWith("KASTA: "), pdf);

// Sti-sjekken sjølv: ein companyId som ikkje er ein UUID, skal stoppe før upload.
for (const [namn, cid] of [
  ["companyId med ../", "../x"],
  ["companyId med %2e%2e", "%2e%2e"],
  ["companyId tom", ""],
  ["companyId med store bokstavar", "D0000000-0000-0000-0000-000000000001"],
] as const) {
  const s = await sti("logo.png", "image/png", "logo", cid);
  sjekk(`stoppar før upload: ${namn}`, s.startsWith("KASTA: "), s);
}

// lagringssti direkte, med fast tidspunkt.
sjekk(
  "lagringssti: fast form",
  lagringssti(CID, "signatur", "image/jpeg", 1700000000000) === `${CID}/signatur-1700000000000.jpg`,
  lagringssti(CID, "signatur", "image/jpeg", 1700000000000),
);
let ukjend = "";
try {
  lagringssti(CID, "logo", "text/html", 1700000000000);
} catch (e) {
  ukjend = `KASTA: ${(e as Error).message}`;
}
sjekk("lagringssti: ukjend content-type blir avvist", ukjend.startsWith("KASTA: "), ukjend || "(ikkje kasta)");

console.log(feil === 0 ? "\nAlle testar passerte." : `\n${feil} feil.`);
process.exit(feil ? 1 : 0);
