"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Lagrelinje, Panel } from "./Panel";

interface Ansatt {
  id: string;
  navn: string;
  epost: string;
  /** price_item_id, eller "" = ikke satt. */
  timetype: string;
  /** Den lagrede timetypen finnes ikke lenger i en aktiv prisliste. */
  utgaatt: boolean;
}

/**
 * Timetypen hver ansatt fører timer som i montørappen.
 *
 * Settes én gang av kontoret, så lærlingen slipper å velge «Lærling» hver
 * gang. Montøren kan ikke bytte den selv: timetypen styrer prisen kunden
 * faktureres. Tillegg som overtid og kjøring kan montøren fortsatt velge.
 */
export function AnsatteTimetype({
  ansatte,
  timetyper,
  erAdmin,
}: {
  ansatte: Ansatt[];
  timetyper: { id: string; name: string; unit_price: number }[];
  erAdmin: boolean;
}) {
  const router = useRouter();
  const start = Object.fromEntries(ansatte.map((a) => [a.id, a.timetype]));
  const [lagret, setLagret] = useState<Record<string, string>>(start);
  const [valg, setValg] = useState<Record<string, string>>(start);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState(false);

  const endringer = ansatte.filter((a) => valg[a.id] !== lagret[a.id]);

  async function lagre(event: React.FormEvent) {
    event.preventDefault();
    if (!endringer.length) return;
    setBusy(true);
    setError(null);
    setOk(false);
    try {
      const res = await fetch("/api/ansatte/timetype", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          endringer: endringer.map((a) => ({ user_id: a.id, price_item_id: valg[a.id] || null })),
        }),
      });
      const payload = await res.json();
      if (!res.ok) throw new Error(payload.error ?? "Kunne ikke lagre");
      setLagret({ ...valg });
      setOk(true);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  const kr = (n: number) => n.toLocaleString("nb-NO", { maximumFractionDigits: 2 });
  const ikkeSatt = ansatte.filter((a) => !valg[a.id]).length;
  // Typene ingen har som standard, kan alle med standard velge i appen.
  // Regelen er den samme som i src/lib/timer/standard.ts.
  const brukt = new Set(Object.values(valg).filter(Boolean));
  const tillegg = timetyper.filter((t) => !brukt.has(t.id));

  return (
    <form onSubmit={lagre}>
      <Panel
        tittel="Timetype per ansatt"
        hint="Montørappen velger denne av seg selv, og montøren kan ikke bytte den. Sett timetype på alle montørene, også elektrikerne. Husk å endre når en lærling får fagbrev."
        flat
        bunn={
          <Lagrelinje
            endret={endringer.length > 0}
            busy={busy}
            lagret={ok}
            onAngre={() => setValg({ ...lagret })}
            kanEndre={erAdmin}
            ikkeAdmin="Bare administratorer kan endre timetypen til de ansatte."
          />
        }
      >
        {error && <div className="banner error">{error}</div>}
        {timetyper.length === 0 ? (
          <div className="inst-panel-innhold muted">Selskapet har ingen timetyper i timeprislisten ennå. Legg dem inn under Prisfil først.</div>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>Ansatt</th>
                <th>Timetype</th>
              </tr>
            </thead>
            <tbody>
              {ansatte.map((a) => (
                <tr key={a.id}>
                  <td>
                    <div>{a.navn}</div>
                    {a.navn !== a.epost && <div className="tiny muted">{a.epost}</div>}
                    {a.utgaatt && valg[a.id] === "" && (
                      <div className="tiny inst-endret">Timetypen finnes ikke lenger i prislisten. Velg på nytt.</div>
                    )}
                  </td>
                  <td>
                    <select
                      className="input"
                      style={{ maxWidth: 320 }}
                      aria-label={`Timetype for ${a.navn}`}
                      value={valg[a.id] ?? ""}
                      disabled={!erAdmin}
                      onChange={(e) => {
                        setValg((v) => ({ ...v, [a.id]: e.target.value }));
                        setOk(false);
                      }}
                    >
                      <option value="">Ikke satt (montøren velger selv)</option>
                      {timetyper.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name} · {kr(t.unit_price)} kr/t
                        </option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {timetyper.length > 0 && (
          <div className="inst-panel-innhold tiny muted">
            <div>
              Tillegg alle kan velge i appen:{" "}
              <strong>{tillegg.length ? tillegg.map((t) => t.name).join(", ") : "ingen"}</strong>. Det er timetypene ingen
              har som sin standard. Står elektriker eller lærling her, kan alle velge den.
            </div>
            {ikkeSatt > 0 && (
              <div>
                {ikkeSatt === 1 ? "1 ansatt" : `${ikkeSatt} ansatte`} uten timetype ser alle timetypene i appen og velger selv.
              </div>
            )}
          </div>
        )}
      </Panel>
    </form>
  );
}
