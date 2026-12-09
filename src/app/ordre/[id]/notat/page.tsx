import { notFound } from "next/navigation";
import { brukereISelskap } from "@/lib/selskap/medlemskap";
import { NotatFane } from "./NotatFane";
import { hentOrdre } from "@/lib/ordre/hent";
import { erEndringsNotat } from "@/lib/ordre/tilbudsendring";
import { currentSession, supabaseServer } from "@/lib/supabase/server";
import type { OrderNote } from "@/lib/types";

export const dynamic = "force-dynamic";

/**
 * Notatene på ordren — skrevet i montørappen, med bilder fra jobben.
 * Bare lesing og sletting her; notat skrives i appen. Endringer fra
 * tilbudet er markert, og de usette merkes som sett når fanen åpnes.
 */
export default async function NotatSide({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ordre = await hentOrdre(id);
  if (!ordre) notFound();

  const session = await currentSession();
  const supabase = await supabaseServer();

  const [{ data: notat }, { data: bilete }, { data: medlemmer }, { data: meg }] = await Promise.all([
    supabase.from("order_notes").select("*").eq("order_id", ordre.id).order("created_at", { ascending: false }),
    supabase
      .from("order_documents")
      .select("id, title, file_name, note_id, mime_type")
      .eq("order_id", ordre.id)
      .eq("kind", "fil")
      .not("note_id", "is", null)
      .order("created_at", { ascending: true }),
    // Med slettede: navnet står igjen på gamle notater (0081).
    brukereISelskap(supabase, session!.companyId, { medSlettede: true }).then((data) => ({ data })),
    supabase.from("users").select("role").eq("id", session!.userId).maybeSingle(),
  ]);

  const namn = new Map((medlemmer ?? []).map((u) => [u.id as string, (u.full_name as string | null) || (u.email as string)]));

  return (
    <NotatFane
      orderId={ordre.id}
      userId={session!.userId}
      erAdmin={meg?.role === "admin"}
      usette={((notat ?? []) as OrderNote[])
        // Samme regel som tellingen på fanen (lib/ordre/notatSett). Uten
        // kolonnen (før 0080) er ingenting «nytt».
        .filter((n) => erEndringsNotat(n.text) && "seen_at" in n && !n.seen_at && !!n.user_id && n.user_id !== session!.userId)
        .map((n) => n.id)}
      notat={((notat ?? []) as OrderNote[]).map((n) => ({
        ...n,
        user_name: namn.get(n.user_id) ?? "",
        bilete: (bilete ?? [])
          .filter((b) => b.note_id === n.id && (b.mime_type ?? "").startsWith("image/"))
          .map((b) => ({ id: b.id as string, title: b.title as string })),
      }))}
    />
  );
}
