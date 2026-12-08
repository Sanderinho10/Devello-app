/**
 * Standard timetype per ansatt: kva timetypar montøren ser i appen.
 *
 *   npm run test:timetype
 *
 * Krev ingen database. Regelen avgjer kva pris kunden blir fakturert,
 * så ein feil her gir feil faktura utan at nokon merkar det.
 */
import { standardFor, timetyparFor } from "@/lib/timer/standard";

const EL = { id: "el", name: "Timepris elektriker", unit_price: 1190 };
const LAE = { id: "lae", name: "Timepris lærling", unit_price: 760 };
const KJ = { id: "kj", name: "Kjøring", unit_price: 450 };
const alle = [KJ, EL, LAE];
const std = new Map([["ola", "el"], ["per", "lae"], ["gammal", "sletta"]]);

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
sjekk("tom standardliste: alle", ids(timetyparFor(alle, new Map(), "ola")), ["kj", "el", "lae"]);

// Berre lærlingen har fått standard: elektrikar er då ikkje nokon sin standard
// og blir ståande som tillegg. Ansatte-sida åtvarar om dette.
const berreLaerling = new Map([["per", "lae"]]);
sjekk("berre lærling sett: lærling ser elektrikar", ids(timetyparFor(alle, berreLaerling, "per")), ["lae", "kj", "el"]);
sjekk("berre lærling sett: elektrikar ser alle", ids(timetyparFor(alle, berreLaerling, "ola")), ["kj", "el", "lae"]);

if (feil) {
  console.error(`\n${feil} feil`);
  process.exit(1);
}
console.log("\nAlt ok");
