import { Members } from "./Members";
import { brukereISelskap, harLoggaInn } from "@/lib/selskap/medlemskap";
import { currentSession, supabaseAdmin, supabaseServer } from "@/lib/supabase/server";
import type { Invitation, Member } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function MedlemmerPage() {
  const session = await currentSession();
  const supabase = await supabaseServer();

  const [{ data: members }, { data: invitations }] = await Promise.all([
    // Alle med medlemskap i selskapet, også de som akkurat nå står i et
    // annet — og med rollen de har her.
    brukereISelskap(supabase, session!.companyId).then((data) => ({
      data: data.sort((x, y) => (x.role === y.role ? x.email.localeCompare(y.email) : x.role === "admin" ? -1 : 1)),
    })),
    supabase
      .from("invitations")
      .select("id, email, fornavn, etternavn, role, accepted_at, expires_at, created_at")
      .is("accepted_at", null)
      .order("created_at", { ascending: false })
      .then((r) => {
        // Ein feil her gir ei tom liste som ser riktig ut. Sjå 0064.
        if (r.error) console.error(`medlemmer: kunne ikkje hente invitasjonar: ${r.error.message}`);
        return r;
      }),
  ]);

  // Kven har aldri logga inn? Dei står som invitert, ikkje aktiv.
  const admin = supabaseAdmin();
  // Telefonen hentes for seg, så siden virker også før migrasjon 0072.
  const { data: telefoner } = await admin
    .from("users")
    .select("id, phone")
    .in("id", (members ?? []).map((m) => m.id));
  const telefon = new Map((telefoner ?? []).map((t) => [t.id as string, (t.phone as string | null) ?? null]));

  const medStatus: Member[] = await Promise.all(
    (members ?? []).map(async (m) => ({
      ...(m as Member),
      phone: telefon.get(m.id) ?? null,
      aldri_innlogga: !(await harLoggaInn(admin, m.id)),
    })),
  );

  const me = (members ?? []).find((member) => member.id === session!.userId);

  return (
    <>
      <div className="page-header kompakt">
        <div>
          <h1>Medlemmer</h1>
        </div>
      </div>

      <Members
        members={medStatus}
        invitations={(invitations ?? []) as Invitation[]}
        isAdmin={me?.role === "admin"}
        megId={session!.userId}
      />
    </>
  );
}
