import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Slett kontoen til en bruker (Google Play og App Store krever det).
 *
 * Alt skjer i databasefunksjonen slett_konto (0081), i én transaksjon:
 * innloggingen stenges, e-post, telefon, push og varsler fjernes. Timer,
 * materiell og notater blir stående — de er selskapets timelister og
 * fakturagrunnlag. Navnet står igjen på dem.
 *
 * Funksjonen nekter med en melding brukeren kan lese (P0001) når kontoen
 * er siste administrator i et selskap med andre brukere, eneste bruker i et
 * selskap, eller demokontoen for gjennomgang.
 */

/**
 * Byttes til true om navnet også skal anonymiseres («Tidligere ansatt»).
 * Står med vilje: valget ligger hos Noah (arbeidsmiljøloven § 10-7 og
 * bokføringsloven taler for å beholde navnet på gamle timer).
 */
export const ANONYMISER_NAVN = false;

export class KanIkkeSlette extends Error {
  constructor(melding: string) {
    super(melding);
    this.name = "KanIkkeSlette";
  }
}

export async function slettKonto(admin: SupabaseClient, userId: string): Promise<void> {
  const { error } = await admin.rpc("slett_konto", { p_user: userId, p_anonymiser_namn: ANONYMISER_NAVN });
  if (!error) return;
  if (error.code === "P0001" || error.code === "P0002") throw new KanIkkeSlette(error.message);
  throw new Error(error.message);
}
