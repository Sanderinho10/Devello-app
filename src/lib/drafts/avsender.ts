import type { SupabaseClient } from "@supabase/supabase-js";
import type { CompanyBrand } from "@/lib/types";

/**
 * Hvem tilbudet går fra.
 *
 * Avsenderen er brukeren som laget tilbudet, ikke kontaktpersonen i
 * firmaprofilen — kunden skal ringe den som har regnet på jobben. Navn,
 * e-post og telefon hentes fra brukeren; logo, farge, nettside og bunntekst
 * er fortsatt firmaets.
 *
 * Telefonen faller ikke tilbake på firmaprofilen: et annet menneskes nummer
 * under navnet ditt er verre enn ikke noe nummer.
 *
 * Tilbud fra før created_by fantes, og som ingen har rørt siden, har ingen
 * avsender på seg. Da er det den som ser på eller bekrefter som står der.
 */
export async function brandMedAvsender(
  admin: SupabaseClient,
  input: { draftId: string; fallbackUserId: string; brand: Partial<CompanyBrand> | null },
): Promise<Partial<CompanyBrand>> {
  const brand = input.brand ?? {};

  // Egen spørring, så en database uten migrasjon 0072 ikke velter PDF-en.
  const { data: draft } = await admin
    .from("drafts")
    .select("created_by")
    .eq("id", input.draftId)
    .maybeSingle();
  const userId = (draft?.created_by as string | null | undefined) ?? input.fallbackUserId;

  let { data: bruker } = await admin
    .from("users")
    // «*»: tar med phone (0072) og deleted_at (0081) når de finnes.
    .select("*")
    .eq("id", userId)
    .maybeSingle<{ full_name: string | null; email: string | null; phone?: string | null; deleted_at?: string | null }>();
  if (!bruker) {
    // Før 0072 finnes ikke phone, og spørringen over feiler.
    ({ data: bruker } = await admin
      .from("users")
      .select("full_name, email")
      .eq("id", userId)
      .maybeSingle<{ full_name: string | null; email: string | null }>());
  }

  const navn = bruker?.full_name?.trim();
  // Uten navn på brukeren vet vi ikke hvem vi skulle skrevet. Da står
  // firmaprofilen som før.
  if (!bruker || !navn) return brand;
  // Slettet konto (0081): personen har sluttet. Firmaprofilen står som avsender.
  if ("deleted_at" in bruker && bruker.deleted_at) return brand;

  return {
    ...brand,
    contact_name: navn,
    contact_email: bruker.email?.trim() || null,
    contact_phone: bruker.phone?.trim() || null,
  };
}

/**
 * Sett den som laget tilbudet, om ingen står der fra før. Rører aldri en som
 * alt er satt — et tilbud bytter ikke avsender av at en kollega åpner det.
 */
export async function settAvsender(admin: SupabaseClient, draftId: string, userId: string | null): Promise<void> {
  if (!userId) return;
  const { error } = await admin.from("drafts").update({ created_by: userId }).eq("id", draftId).is("created_by", null);
  // Før 0072 finnes ikke kolonnen. Tilbudet skal ikke stoppe av det.
  if (error) console.error(`Kunne ikke sette avsender på tilbudet: ${error.message}`);
}
