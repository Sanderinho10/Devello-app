import { KrevOrdre } from "../_deler/OrdreSjekk";
import { AnsatteTimetype } from "../_deler/AnsatteTimetype";
import { hentTimetypar } from "@/lib/app/lese";
import { brukereISelskap } from "@/lib/selskap/medlemskap";
import { hentStandardTimetypar, tilleggFor } from "@/lib/timer/standard";
import { currentSession, supabaseAdmin, supabaseServer } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function AnsattePage() {
  const session = await currentSession();
  const supabase = await supabaseServer();
  const admin = supabaseAdmin();
  const [ansatte, timetyper, standarder, { data: me }] = await Promise.all([
    brukereISelskap(admin, session!.companyId),
    hentTimetypar(admin, session!.companyId),
    hentStandardTimetypar(admin, session!.companyId),
    supabase.from("users").select("role").eq("id", session!.userId).single(),
  ]);
  const aktive = new Set(timetyper.map((t) => t.id));
  const vanlig = standarder.selskap;
  const rader = ansatte
    .map((a) => {
      const id = standarder.brukere.get(a.id);
      return {
        id: a.id,
        navn: a.full_name?.trim() || a.email,
        epost: a.email,
        timetype: id && aktive.has(id) ? id : "",
        // Lagret timetype som ikke lenger er aktiv (ny prisliste o.l.): den vanlige gjelder igjen.
        utgaatt: !!id && !aktive.has(id),
      };
    })
    .sort((x, y) => x.navn.localeCompare(y.navn, "nb"));
  return (
    <KrevOrdre>
      <AnsatteTimetype
        ansatte={rader}
        timetyper={timetyper}
        vanlig={vanlig && aktive.has(vanlig) ? vanlig : ""}
        vanligUtgaatt={!!vanlig && !aktive.has(vanlig)}
        tillegg={
          standarder.tillegg
            ? tilleggFor(timetyper, standarder).map((t) => t.id)
            : // Ikke valgt ennå: foreslå som migrasjon 0079 — ingen grunntimepris (elektriker, lærling, montør) som tillegg.
              tilleggFor(timetyper, standarder)
                .filter((t) => !/elektriker|lærling|montør/i.test(t.name))
                .map((t) => t.id)
        }
        tilleggValgt={standarder.tillegg !== null}
        erAdmin={me?.role === "admin"}
      />
    </KrevOrdre>
  );
}
