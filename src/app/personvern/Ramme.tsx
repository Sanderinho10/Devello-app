import Link from "next/link";
import { Merke } from "@/components/Merke";
import { UNDERLEVERANDORER } from "./fakta";

/**
 * Felles ramme for /personvern og /privacy. Offentlige sider uten innlogging:
 * Google Play og App Store lenker hit fra butikkoppføringen.
 */
export function Ramme({
  children,
  annetSpraak,
}: {
  children: React.ReactNode;
  annetSpraak: { href: string; tekst: string };
}) {
  return (
    <div className="auth-shell">
      <article className="card card-pad" style={{ width: "min(720px, 100%)", lineHeight: 1.55 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", paddingBottom: 20 }}>
          <div className="brand" style={{ padding: 0 }}>
            <Merke size={24} /> Devello
          </div>
          <Link href={annetSpraak.href} className="muted tiny" style={{ textDecoration: "underline" }}>
            {annetSpraak.tekst}
          </Link>
        </div>
        {children}
      </article>
    </div>
  );
}

export function Del({ tittel, children }: { tittel: string; children: React.ReactNode }) {
  return (
    <section className="personvern-del" style={{ marginTop: 26 }}>
      <h3 style={{ margin: "0 0 8px" }}>{tittel}</h3>
      {children}
    </section>
  );
}

export function UnderleverandorTabell({ spraak }: { spraak: "nb" | "en" }) {
  const hode = spraak === "nb" ? ["Hvem", "Hva de gjør", "Hvor"] : ["Who", "What they do", "Where"];
  return (
    <div style={{ overflowX: "auto", margin: "8px 0 10px" }}>
      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 14 }}>
        <thead>
          <tr>
            {hode.map((h) => (
              <th key={h} style={{ textAlign: "left", padding: "6px 8px", borderBottom: "1px solid var(--border)" }}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {UNDERLEVERANDORER.map((u) => (
            <tr key={u.navn}>
              <td style={{ padding: "6px 8px", borderBottom: "1px solid var(--border)", fontWeight: 500 }}>
                {u.navn}
              </td>
              <td style={{ padding: "6px 8px", borderBottom: "1px solid var(--border)" }}>{u.rolle[spraak]}</td>
              <td style={{ padding: "6px 8px", borderBottom: "1px solid var(--border)" }}>{u.sted[spraak]}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
