/**
 * Endringer fra tilbudet, skrevet som et notat på ordren.
 *
 * Montøren ser tilbudet og sier hva som ble annerledes ute på jobben: flere
 * stikk, et punkt som utgikk, noe som kom i tillegg. Tilbudet på ordren er
 * frosset og røres ikke — endringene blir et notat, så kontoret ser dem når
 * jobben skal faktureres. Samme tekst lages i nettappen
 * (Devello-app/src/lib/ordre/tilbudsendring.ts); hold dem like.
 */

export interface EndretLinje {
  description: string;
  unit: string;
  /** Antallet i tilbudet. */
  quantity: number;
  /** Antallet slik det ble. */
  ny: number;
}

/** Første linje i hvert endringsnotat. Kjennetegnet nettappen og appen markerer notatet etter. */
export const ENDRING_PREFIKS = "Endringer fra tilbudet:";

/** Sant når notatet er en endring fra tilbudet (Meld endring), ikke et vanlig notat. */
export function erEndringsNotat(tekst: string | null | undefined): boolean {
  return typeof tekst === "string" && tekst.startsWith(ENDRING_PREFIKS);
}

const tall = (n: number) => String(Math.round(n * 100) / 100).replace(".", ",");

/** Notatteksten, eller null når ingenting er endret og kommentaren er tom. */
export function endringsNotat(linjer: EndretLinje[], kommentar: string): string | null {
  const endret = linjer.filter((l) => Number.isFinite(l.ny) && l.ny >= 0 && l.ny !== l.quantity);
  const k = kommentar.trim();
  if (endret.length === 0 && !k) return null;
  const rader = endret.map((l) => {
    const enhet = l.unit ? ` ${l.unit}` : "";
    return `– ${l.description}: ${tall(l.quantity)} → ${tall(l.ny)}${enhet}${l.ny === 0 ? " (utgår)" : ""}`;
  });
  return [ENDRING_PREFIKS, ...rader, ...(k ? [rader.length ? `Kommentar: ${k}` : k] : [])].join("\n");
}
