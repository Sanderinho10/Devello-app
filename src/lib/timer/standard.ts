import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Standard timetype per ansatt (0076). Kontoret set han under
 * Innstillinger → Ansatte; montøren kan ikkje byte han sjølv.
 *
 * Regelen for kva timetypar ein montør ser i appen:
 * - Har montøren ein standard, ser han den (fyrst) og dei timetypane som
 *   ikkje er standard for nokon i selskapet (Overtid, Kjøring o.l.).
 *   Elektrikar ser altså ikkje «Lærling», og lærlingen ikkje «Elektriker».
 * - Har montøren ingen standard, ser han alle — som før.
 *
 * Kva som er «tillegg» blir rekna ut frå kva andre har som standard. Difor
 * må kontoret setje timetype på alle montørane; Ansatte-sida viser kva som
 * blir ståande som tillegg. Låsen gjeld i appen: POST /api/orders/[id]/timer
 * godtek framleis alle aktive timetypar, så ein føring i utboksen ikkje låser
 * seg fast.
 */

export interface TimetypeRad {
  id: string;
  name: string;
  unit_price: number;
}

/** user_id → price_item_id for alle i selskapet som har ein standard. Tom før migrasjonen er køyrd. */
export async function hentStandardTimetypar(admin: SupabaseClient, companyId: string): Promise<Map<string, string>> {
  const { data, error } = await admin
    .from("company_memberships")
    .select("user_id, default_time_type_id")
    .eq("company_id", companyId)
    .not("default_time_type_id", "is", null);
  if (error) return new Map();
  return new Map((data ?? []).map((r) => [r.user_id as string, r.default_time_type_id as string]));
}

/** Standarden til éin brukar, berre om timetypen framleis er aktiv. */
export function standardFor<T extends TimetypeRad>(alle: T[], standarder: Map<string, string>, userId: string): T | null {
  const id = standarder.get(userId);
  return (id && alle.find((t) => t.id === id)) || null;
}

/** Timetypane brukaren får velje mellom i appen. Standarden står fyrst. */
export function timetyparFor<T extends TimetypeRad>(alle: T[], standarder: Map<string, string>, userId: string): T[] {
  const eigen = standardFor(alle, standarder, userId);
  if (!eigen) return alle;
  const laaste = new Set(standarder.values());
  return [eigen, ...alle.filter((t) => !laaste.has(t.id))];
}
