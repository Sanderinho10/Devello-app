"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { erEndringsNotat } from "@/lib/ordre/tilbudsendring";
import { formatDate, type OrderNote } from "@/lib/types";

type Notat = OrderNote & { user_name: string; bilete: { id: string; title: string }[] };

/**
 * Lista over notat: navn, tid, tekst og miniatyrer. Slett eget, eller alt som
 * administrator. Endringer fra tilbudet (Meld endring) står med rød kant og
 * merkelapp, og de som var usette da fanen ble åpnet, får «Ny».
 */
export function NotatFane({
  orderId,
  userId,
  erAdmin,
  notat,
  usette = [],
}: {
  orderId: string;
  userId: string;
  erAdmin: boolean;
  notat: Notat[];
  /** Endringsnotat andre har skrevet og ingen har sett ennå. */
  usette?: string[];
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Hvilke som var nye da fanen ble åpnet. Står til siden lastes på nytt,
  // selv om de merkes som sett med en gang.
  const [nye] = useState(() => new Set(usette));

  // Fanen er åpnet: endringene er sett. Da forsvinner tallet på fanen.
  // Feil her er stille — det verste som skjer er at tallet står litt til.
  useEffect(() => {
    if (usette.length === 0) return;
    let avbrutt = false;
    fetch(`/api/orders/${orderId}/notat/sett`, { method: "POST" })
      .then((res) => {
        if (res.ok && !avbrutt) router.refresh();
      })
      .catch(() => {});
    return () => {
      avbrutt = true;
    };
    // Bare én gang per åpning av fanen.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderId]);

  async function slett(id: string) {
    if (!window.confirm("Slette notatet? Bildene blir stående på ordren.")) return;
    setBusy(id);
    setError(null);
    try {
      const res = await fetch(`/api/orders/${orderId}/notat/${id}`, { method: "DELETE" });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(payload.error ?? "Kunne ikke slette");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="card">
      <div className="card-header">
        <span className="label" style={{ marginBottom: 0 }}>Notater fra jobben</span>
        <span className="tiny muted">Skrives i montørappen. Endringer fra tilbudet havner også her.</span>
      </div>
      {error && <div className="banner error" style={{ margin: 16 }}>{error}</div>}
      {notat.length === 0 ? (
        <div className="empty">
          <div className="empty-title">Ingen notater ennå</div>
          <div>Montøren skriver notat og tar bilder i appen, og de dukker opp her.</div>
        </div>
      ) : (
        <div className="lead-list">
          {notat.map((n) => {
            const endring = erEndringsNotat(n.text);
            return (
            <div key={n.id} className={`lead-row${endring ? " notat-endring" : ""}`} style={{ alignItems: "flex-start" }}>
              <div className="lead-main">
                <div className="lead-meta">
                  {endring && <span className="chip notat-endring-merke">Endring fra tilbudet</span>}
                  {nye.has(n.id) && <span className="chip notat-ny-merke">Ny</span>}
                  <strong>{n.user_name || "Ukjent"}</strong> · {formatDate(n.created_at)}
                </div>
                <div style={{ whiteSpace: "pre-wrap", marginTop: 4 }}>{n.text}</div>
                {n.bilete.length > 0 && (
                  <div className="row" style={{ flexWrap: "wrap", gap: 8, marginTop: 8 }}>
                    {n.bilete.map((b) => (
                      <a key={b.id} href={`/api/orders/${orderId}/dokumenter/${b.id}/fil`} target="_blank" rel="noreferrer" title={b.title}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={`/api/orders/${orderId}/dokumenter/${b.id}/fil`}
                          alt={b.title}
                          style={{ width: 72, height: 72, objectFit: "cover", borderRadius: 6, border: "1px solid var(--border)" }}
                        />
                      </a>
                    ))}
                  </div>
                )}
              </div>
              {(erAdmin || n.user_id === userId) && (
                <button type="button" className="button ghost" disabled={busy !== null} onClick={() => slett(n.id)}>
                  {busy === n.id ? "Sletter…" : "Slett"}
                </button>
              )}
            </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
