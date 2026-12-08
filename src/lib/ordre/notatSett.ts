import type { SupabaseClient } from "@supabase/supabase-js";
import { ENDRING_PREFIKS } from "./tilbudsendring";

/**
 * Endringer fra tilbudet som ingen andre enn forfatteren har sett (0080).
 *
 * «Meld endring» er et notat som begynner med ENDRING_PREFIKS. Kontoret skal
 * se det med en gang: Notater-fanen viser antallet usette, og tallet
 * forsvinner når noen andre enn forfatteren åpner fanen. Egne endringer teller
 * aldri for en selv.
 *
 * Feil (f.eks. før migrasjonen er kjørt) gir 0 og tom liste: et manglende
 * tall skal aldri stoppe ordresiden.
 */
export async function tellUsetteEndringar(
  admin: SupabaseClient,
  input: { companyId: string; orderId: string; userId: string },
): Promise<number> {
  const { count, error } = await admin
    .from("order_notes")
    .select("id", { count: "exact", head: true })
    .eq("company_id", input.companyId)
    .eq("order_id", input.orderId)
    .neq("user_id", input.userId)
    .is("seen_at", null)
    .like("text", `${ENDRING_PREFIKS}%`);
  if (error) return 0;
  return count ?? 0;
}

/** Merk alle usette endringer på ordren som sett av denne brukeren. Returnerer ID-ene som ble merket. */
export async function merkEndringarSett(
  admin: SupabaseClient,
  input: { companyId: string; orderId: string; userId: string },
): Promise<string[]> {
  const { data, error } = await admin
    .from("order_notes")
    .update({ seen_at: new Date().toISOString(), seen_by: input.userId })
    .eq("company_id", input.companyId)
    .eq("order_id", input.orderId)
    .neq("user_id", input.userId)
    .is("seen_at", null)
    .like("text", `${ENDRING_PREFIKS}%`)
    .select("id");
  if (error) throw new Error(error.message);
  return (data ?? []).map((r) => r.id as string);
}
