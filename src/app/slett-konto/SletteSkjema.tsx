"use client";

import { useState } from "react";

/** Skjemaet på /slett-konto. Sender til /api/slett-konto, uten innlogging. */
export function SletteSkjema() {
  const [epost, setEpost] = useState("");
  const [selskap, setSelskap] = useState("");
  const [melding, setMelding] = useState("");
  const [nettside, setNettside] = useState("");
  const [busy, setBusy] = useState(false);
  const [feil, setFeil] = useState<string | null>(null);
  const [sendt, setSendt] = useState(false);

  async function send(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setFeil(null);
    try {
      const res = await fetch("/api/slett-konto", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ epost, selskap, melding, nettside }),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? `Noe gikk galt (${res.status}).`);
      setSendt(true);
    } catch (err) {
      setFeil(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  if (sendt) {
    return (
      <div className="banner success">
        Takk. Vi har fått forespørselen og svarer på e-post for å bekrefte at det er deg.
      </div>
    );
  }

  return (
    <form onSubmit={send}>
      {feil && <div className="banner error">{feil}</div>}
      <label className="field">
        <span className="label">E-postadressen du logger inn med</span>
        <input
          className="input"
          type="email"
          required
          autoComplete="email"
          value={epost}
          onChange={(e) => setEpost(e.target.value)}
        />
      </label>
      <label className="field">
        <span className="label">Arbeidsgiver (valgfritt)</span>
        <input className="input" autoComplete="organization" value={selskap} onChange={(e) => setSelskap(e.target.value)} />
      </label>
      <label className="field">
        <span className="label">Melding (valgfritt)</span>
        <textarea className="input" rows={3} value={melding} onChange={(e) => setMelding(e.target.value)} />
      </label>
      {/* Honningkrukke: skjult for mennesker, roboter fyller den ut. */}
      <input
        type="text"
        name="nettside"
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        value={nettside}
        onChange={(e) => setNettside(e.target.value)}
        style={{ position: "absolute", left: "-10000px", width: 1, height: 1, opacity: 0 }}
      />
      <button className="button" type="submit" disabled={busy} style={{ width: "100%", justifyContent: "center" }}>
        {busy ? "Sender…" : "Be om sletting"}
      </button>
    </form>
  );
}
