import * as Updates from "expo-updates";
import { AppState } from "react-native";

/**
 * Oppdateringer over lufta (EAS Update). Appen ser etter ny versjon når den
 * startes (app.json: checkAutomatically ON_LOAD) og når den kommer i
 * forgrunnen, maks én gang i timen. Ny versjon lastes ned i bakgrunnen og
 * tas i bruk neste gang appen startes helt på nytt. Appen lastes aldri om
 * midt i bruk, så et halvskrevet skjema går ikke tapt. Utboksen ligger i
 * SQLite og overlever uansett.
 */

const EN_TIME = 60 * 60 * 1000;
let sist = 0;
let henter = false;

async function sjekk() {
  if (!Updates.isEnabled || __DEV__ || henter || Date.now() - sist < EN_TIME) return;
  sist = Date.now();
  henter = true;
  try {
    const svar = await Updates.checkForUpdateAsync();
    if (svar.isAvailable) await Updates.fetchUpdateAsync();
  } catch {
    // Uten dekning eller server: prøv igjen neste time.
  } finally {
    henter = false;
  }
}

/** Start sjekken ved forgrunn. Returnerer stopp-funksjon. */
export function startOppdateringssjekk() {
  sist = Date.now(); // ON_LOAD har nettopp sjekket ved oppstart
  const sub = AppState.addEventListener("change", (t) => {
    if (t === "active") void sjekk();
  });
  return () => sub.remove();
}

/** For Meg-skjermen: kanal og hvilken oppdatering som kjører, f.eks. «production · a1b2c3d». */
export function oppdateringTekst(): string {
  if (!Updates.isEnabled) return "";
  const kanal = Updates.channel || "";
  const id = Updates.isEmbeddedLaunch ? "bygg" : (Updates.updateId ?? "").slice(0, 7);
  return [kanal, id].filter(Boolean).join(" · ");
}
