"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/**
 * Fanene på ordren. usetteEndringar er endringer fra tilbudet (Meld endring)
 * som ingen andre enn forfatteren har sett: rødt tall på Notater.
 */
export function OrdreFaner({ orderId, usetteEndringar = 0 }: { orderId: string; usetteEndringar?: number }) {
  const pathname = usePathname();
  const base = `/ordre/${orderId}`;
  const faner = [
    { label: "Oversikt", href: base },
    { label: "Timer", href: `${base}/timer` },
    { label: "Materiell", href: `${base}/materiell` },
    { label: "Dokumentasjon", href: `${base}/dokumentasjon` },
    { label: "Notater", href: `${base}/notat` },
    { label: "Faktura", href: `${base}/faktura` },
  ];
  const aktiv =
    faner
      .filter((f) => pathname === f.href || pathname.startsWith(f.href + "/"))
      .sort((a, b) => b.href.length - a.href.length)[0] ?? faner[0];

  return (
    <div className="type-switch kompakt ordre-faner" style={{ marginBottom: 20 }}>
      {faner.map((f) => (
        <Link key={f.href} href={f.href} className={`type-option${f === aktiv ? " active" : ""}`}>
          {f.label}
          {f.href === `${base}/notat` && usetteEndringar > 0 && (
            <span
              className="fane-merke"
              title={usetteEndringar === 1 ? "1 ny endring fra tilbudet" : `${usetteEndringar} nye endringer fra tilbudet`}
              aria-label={usetteEndringar === 1 ? "1 ny endring fra tilbudet" : `${usetteEndringar} nye endringer fra tilbudet`}
            >
              {usetteEndringar}
            </span>
          )}
        </Link>
      ))}
    </div>
  );
}
