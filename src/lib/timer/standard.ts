import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Standard timetype per ansatt (0076). Kontoret set han under
 * Innstillinger → Ansatte; montøren kan ikkje byte han sjølv.
 *
 * Regelen for kva timetypar ein montør ser i appen:
 * - Har montøren ein standard, ser han den (fyrst) og dei timetypane som
 *   ikkje er standard for nokon i selskapet (Overtid, Kjøring o.l.).
 *   Elektrikar ser altså ikkje «Lærling», og lærlingen ikkje «Elektriker».
 * - Eigen standard manglar: den vanlege for selskapet gjeld (0077,
 *   «Timepris elektriker» hos dei fleste). Er heller ikkje den sett, ser
 *   montøren alle — som før.
 *
 * Kva som er «tillegg» blir rekna ut frå kva som er standard for nokon (eigen
 * eller den vanlege). Ansatte-sida viser kva som blir ståande som tillegg. Låsen gjeld i appen: POST /api/orders/[id]/timer
 * godtek framleis alle aktive timetypar, så ein føring i utboksen ikkje låser
 * seg fast.
 */

export interface TimetypeRad {
  id: string;
  name: string;
  unit_price: number;
}

export interface Standarder {
  /** user_id → price_item_id for dei som har fått eigen timetype. */
  brukere: Map<string, string>;
  /** «Vanleg» timetype for alle andre i selskapet (0077), eller null. */
  selskap: string | null;
}

export const INGEN_STANDARDER: Standarder = { brukere: new Map(), selskap: null };

/** Standardane i selskapet. Tomme før migrasjonane er køyrde. */
export async function hentStandardTimetypar(admin: SupabaseClient, companyId: string): Promise<Standarder> {
  const [{ data, error }, { data: selskap, error: selskapFeil }] = await Promise.all([
    admin
      .from("company_memberships")
      .select("user_id, default_time_type_id")
      .eq("company_id", companyId)
      .not("default_time_type_id", "is", null),
    admin.from("companies").select("default_time_type_id").eq("id", companyId).maybeSingle(),
  ]);
  return {
    brukere: error ? new Map() : new Map((data ?? []).map((r) => [r.user_id as string, r.default_time_type_id as string])),
    selskap: selskapFeil ? null : ((selskap?.default_time_type_id as string | null) ?? null),
  };
}

/** Standarden til éin brukar: eigen om han er aktiv, elles den vanlege for selskapet. */
export function standardFor<T extends TimetypeRad>(alle: T[], standarder: Standarder, userId: string): T | null {
  const finn = (id: string | null | undefined) => (id && alle.find((t) => t.id === id)) || null;
  return finn(standarder.brukere.get(userId)) ?? finn(standarder.selskap);
}

/** Timetypane brukaren får velje mellom i appen. Standarden står fyrst. */
export function timetyparFor<T extends TimetypeRad>(alle: T[], standarder: Standarder, userId: string): T[] {
  const eigen = standardFor(alle, standarder, userId);
  if (!eigen) return alle;
  const laaste = new Set(standarder.brukere.values());
  if (standarder.selskap) laaste.add(standarder.selskap);
  return [eigen, ...alle.filter((t) => !laaste.has(t.id))];
}
