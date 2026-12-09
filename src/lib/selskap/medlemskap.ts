import type { SupabaseClient } from "@supabase/supabase-js";
import type { UserRole } from "@/lib/types";

/**
 * En bruker kan være med i flere selskap (company_memberships, 0056).
 *
 * users.company_id er selskapet brukeren står i nå, og users.role rollen
 * der. RLS og alle sjekker leser dem som før. Å bytte selskap er å flytte
 * pekeren — bare til et selskap brukeren har medlemskap i.
 */

export interface MittSelskap {
  id: string;
  name: string;
  role: UserRole;
}

/** Selskapene brukeren er med i, sortert på navn. */
export async function mineSelskap(admin: SupabaseClient, userId: string): Promise<MittSelskap[]> {
  const { data, error } = await admin
    .from("company_memberships")
    .select("role, companies!inner(id, name)")
    .eq("user_id", userId);
  // Før migrasjon 0056 finnes ikke tabellen. Da er svaret «bare der du står».
  if (error) return [];
  return (data ?? [])
    .map((r) => {
      const c = r.companies as unknown as { id: string; name: string } | { id: string; name: string }[];
      const selskap = Array.isArray(c) ? c[0] : c;
      return { id: selskap.id, name: selskap.name, role: r.role as UserRole };
    })
    .sort((a, b) => a.name.localeCompare(b.name, "nb"));
}

/**
 * Bytt selskapet brukeren står i. Feiler om medlemskapet ikke finnes —
 * en id fra klienten er aldri nok alene.
 */
export async function byttSelskap(admin: SupabaseClient, userId: string, companyId: string): Promise<MittSelskap> {
  const { data: m } = await admin
    .from("company_memberships")
    .select("role, companies!inner(id, name)")
    .eq("user_id", userId)
    .eq("company_id", companyId)
    .maybeSingle();
  if (!m) throw new Error("Du har ikke tilgang til det selskapet.");

  const { error } = await admin.from("users").update({ company_id: companyId, role: m.role }).eq("id", userId);
  if (error) throw new Error(error.message);

  const c = m.companies as unknown as { id: string; name: string } | { id: string; name: string }[];
  const selskap = Array.isArray(c) ? c[0] : c;
  return { id: selskap.id, name: selskap.name, role: m.role as UserRole };
}

/** Legg brukeren til i et selskap, eller oppdater rollen om de alt er med. */
export async function leggTilMedlemskap(
  admin: SupabaseClient,
  input: { userId: string; companyId: string; role: UserRole },
): Promise<void> {
  const { error } = await admin
    .from("company_memberships")
    .upsert({ user_id: input.userId, company_id: input.companyId, role: input.role }, { onConflict: "user_id,company_id" });
  if (error) throw new Error(error.message);
}

export interface Kollega {
  id: string;
  full_name: string | null;
  email: string;
  role: UserRole;
  /** Kontoen er slettet (0081). Bare med når medSlettede er satt. */
  slettet?: boolean;
}

/**
 * Alle med medlemskap i selskapet — også de som akkurat nå står i et annet.
 *
 * Slettede kontoer (users.deleted_at, 0081) er utelatt, så de ikke kan
 * velges, inviteres eller føres timer på. Der timer, notater og fakturaer
 * skal vise hvem som førte dem, send `{ medSlettede: true }`: navnet står
 * igjen på gamle føringer.
 */
export async function brukereISelskap(
  client: SupabaseClient,
  companyId: string,
  opts: { medSlettede?: boolean } = {},
): Promise<Kollega[]> {
  const { data, error } = await client
    .from("company_memberships")
    .select("role, users!inner(id, full_name, email, deleted_at)")
    .eq("company_id", companyId);
  if (error) {
    // Før migrasjon 0056: brukerne som står i selskapet.
    const { data: gamle } = await client.from("users").select("id, full_name, email, role").eq("company_id", companyId);
    return (gamle ?? []) as Kollega[];
  }
  type Rad = { id: string; full_name: string | null; email: string; deleted_at: string | null };
  return (data ?? [])
    .map((r) => {
      const u = r.users as unknown as Rad | Rad[];
      const bruker = Array.isArray(u) ? u[0] : u;
      const kollega: Kollega = { id: bruker.id, full_name: bruker.full_name, email: bruker.email, role: r.role as UserRole };
      if (bruker.deleted_at) kollega.slettet = true;
      return kollega;
    })
    .filter((k) => opts.medSlettede || !k.slettet);
}

/**
 * Finnes det alt en Devello-bruker på adressen, med tilhørighet i et annet
 * selskap enn `companyId`? Da er personen en eksisterende bruker som skal
 * legges til, ikke en ny som skal velge passord.
 *
 * En invitert fra før overgangen til Resend kan også ha en users-rad, laget
 * da Supabase opprettet auth-brukeren. Den raden peker på det inviterende
 * selskapet, så den teller ikke her.
 */
export async function harBrukerIAnnetSelskap(admin: SupabaseClient, email: string, companyId: string): Promise<boolean> {
  const { data: finst } = await admin.from("users").select("id, company_id").ilike("email", email.trim()).maybeSingle();
  if (!finst) return false;
  if (finst.company_id && finst.company_id !== companyId) return true;
  const andre = (await mineSelskap(admin, finst.id as string)).filter((s) => s.id !== companyId);
  return andre.length > 0;
}

/** Har brukeren med denne adressen alt medlemskap i selskapet? */
export async function erMedlem(admin: SupabaseClient, email: string, companyId: string): Promise<boolean> {
  const id = await medlemsId(admin, email, companyId);
  if (!id) return false;
  // Aldri logga inn = invitert, ikkje medlem. Sjå harLoggaInn.
  return harLoggaInn(admin, id);
}

async function medlemsId(admin: SupabaseClient, email: string, companyId: string): Promise<string | null> {
  const { data: finst } = await admin.from("users").select("id, company_id").ilike("email", email.trim()).maybeSingle();
  if (!finst) return null;
  if (finst.company_id === companyId) {
    // Før 0056 er users.company_id hele svaret. Etterpå er det medlemskapet
    // som avgjør.
    const { data: m, error } = await admin
      .from("company_memberships")
      .select("user_id")
      .eq("user_id", finst.id)
      .eq("company_id", companyId)
      .maybeSingle();
    return error || m ? (finst.id as string) : null;
  }
  return (await mineSelskap(admin, finst.id as string)).some((s) => s.id === companyId) ? (finst.id as string) : null;
}

/**
 * Har brukaren med denne adressen nokon gong logga inn? Ein brukar som aldri
 * har det, vart oppretta av den gamle Supabase-invitasjonen og har ikkje valt
 * passord. Dei skal kunne inviterast på nytt.
 */
export async function harLoggaInn(admin: SupabaseClient, userId: string): Promise<boolean> {
  const { data, error } = await admin.auth.admin.getUserById(userId);
  if (error || !data.user) return true; // ved tvil: rør ikkje ein ekte brukar
  return Boolean(data.user.last_sign_in_at);
}
