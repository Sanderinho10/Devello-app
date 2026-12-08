/**
 * Standard timetype per ansatt: kva timetypar montøren ser i appen.
 *
 *   npm run test:timetype
 *
 * Krev ingen database. Regelen avgjer kva pris kunden blir fakturert,
 * så ein feil her gir feil faktura utan at nokon merkar det.
 */
import { standardFor, tilleggFor, timetyparFor, type Standarder } from "@/lib/timer/standard";

const EL = { id: "el", name: "Timepris elektriker", unit_price: 1190 };
const LAE = { id: "lae", name: "Timepris lærling", unit_price: 760 };
const KJ = { id: "kj", name: "Kjøring", unit_price: 450 };
const alle = [KJ, EL, LAE];
const S = (brukere: [string, string][], selskap: string | null = null, tillegg: string[] | null = null): Standarder => ({
  brukere: new Map(brukere),
  selskap,
  tillegg: tillegg ? new Set(tillegg) : null,
});
const std = S([["ola", "el"], ["per", "lae"], ["gammal", "sletta"]]);

let feil = 0;
function sjekk(namn: string, faktisk: unknown, venta: unknown) {
  const a = JSON.stringify(faktisk);
  const b = JSON.stringify(venta);
  if (a !== b) feil++;
  console.log(`${a === b ? "ok  " : "FEIL"} ${namn.padEnd(44)} ${a}${a === b ? "" : `   (venta ${b})`}`);
}
const ids = (l: { id: string }[]) => l.map((t) => t.id);

sjekk("elektrikar: eigen fyrst, ikkje lærling", ids(timetyparFor(alle, std, "ola")), ["el", "kj"]);
sjekk("lærling: eigen fyrst, ikkje elektrikar", ids(timetyparFor(alle, std, "per")), ["lae", "kj"]);
sjekk("utan standard: alle, uendra rekkjefølgje", ids(timetyparFor(alle, std, "kari")), ["kj", "el", "lae"]);
sjekk("standard som ikkje er aktiv: alle", ids(timetyparFor(alle, std, "gammal")), ["kj", "el", "lae"]);
sjekk("standardFor elektrikar", standardFor(alle, std, "ola")?.id ?? null, "el");
sjekk("standardFor utan standard", standardFor(alle, std, "kari")?.id ?? null, null);
sjekk("tom standardliste: alle", ids(timetyparFor(alle, S([]), "ola")), ["kj", "el", "lae"]);

// Berre lærlingen har fått standard: elektrikar er då ikkje nokon sin standard
// og blir ståande som tillegg. Ansatte-sida åtvarar om dette.
const berreLaerling = S([["per", "lae"]]);
sjekk("berre lærling sett: lærling ser elektrikar", ids(timetyparFor(alle, berreLaerling, "per")), ["lae", "kj", "el"]);
sjekk("berre lærling sett: elektrikar ser alle", ids(timetyparFor(alle, berreLaerling, "ola")), ["kj", "el", "lae"]);

// Vanleg timetype for selskapet (0077): elektrikar for alle, lærling som unntak.
const vanleg = S([["per", "lae"]], "el");
sjekk("vanleg: utan eigen får elektrikar", ids(timetyparFor(alle, vanleg, "kari")), ["el", "kj"]);
sjekk("vanleg: lærling ser ikkje elektrikar", ids(timetyparFor(alle, vanleg, "per")), ["lae", "kj"]);
sjekk("vanleg: eigen utgått → vanleg", standardFor(alle, S([["gammal", "sletta"]], "el"), "gammal")?.id ?? null, "el");
sjekk("vanleg utgått, ingen eigen: alle", ids(timetyparFor(alle, S([], "sletta"), "kari")), ["kj", "el", "lae"]);

// Avkryssa tillegg (0079): berre dei, uansett kva som er standard for nokon.
const avkryssa = S([], "el", ["kj"]);
sjekk("avkryssa: elektrikar ser ikkje lærling", ids(timetyparFor(alle, avkryssa, "ola")), ["el", "kj"]);
sjekk("avkryssa: lærling ser eigen + kjøring", ids(timetyparFor(alle, S([["per", "lae"]], "el", ["kj"]), "per")), ["lae", "kj"]);
sjekk("avkryssa tom liste: berre eigen", ids(timetyparFor(alle, S([], "el", []), "ola")), ["el"]);
sjekk("avkryssa, utan standard: alle", ids(timetyparFor(alle, S([], null, ["kj"]), "kari")), ["kj", "el", "lae"]);
sjekk("tilleggFor gammal regel tek med lærling", ids(tilleggFor(alle, S([], "el"))), ["kj", "lae"]);
sjekk("tilleggFor avkryssa", ids(tilleggFor(alle, avkryssa)), ["kj"]);
sjekk("tilleggFor: vanleg er aldri tillegg", ids(tilleggFor(alle, S([], "el", ["kj", "el"]))), ["kj"]);

if (feil) {
  console.error(`\n${feil} feil`);
  process.exit(1);
}
console.log("\nAlt ok");
