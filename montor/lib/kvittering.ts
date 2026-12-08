import { useSyncExternalStore } from "react";
import { lagret } from "./haptikk";

/**
 * Kvitteringen som står øverst et øyeblikk når noe er lagret: «7,5 t lagret».
 * Én om gangen; en ny erstatter den som står. Med en handling («Angre»)
 * står den lenger, så montøren rekker å trykke.
 */
export interface Handling {
  tekst: string;
  onPress: () => void;
}

let gjeldende: { tekst: string; nr: number; handling?: Handling } | null = null;
let teller = 0;
let tidsur: ReturnType<typeof setTimeout> | null = null;
const lyttere = new Set<() => void>();

function varsle() {
  for (const l of lyttere) l();
}

export function kvitter(tekst: string, handling?: Handling, ms = handling ? 6000 : 2200) {
  gjeldende = { tekst, nr: ++teller, handling };
  lagret();
  varsle();
  if (tidsur) clearTimeout(tidsur);
  tidsur = setTimeout(skjulKvittering, ms);
}

export function skjulKvittering() {
  if (tidsur) clearTimeout(tidsur);
  tidsur = null;
  gjeldende = null;
  varsle();
}

function abonner(l: () => void) {
  lyttere.add(l);
  return () => {
    lyttere.delete(l);
  };
}

export function useKvittering() {
  return useSyncExternalStore(abonner, () => gjeldende, () => gjeldende);
}
