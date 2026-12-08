/**
 * Hvem hos Devello som får meldinger fra kundene: TILBAKEMELDING_EPOST, ellers
 * den første i DEVELLO_ADMIN_EPOST. Brukes av tilbakemeldinger og
 * sletteforespørsler.
 */
export function develloMottakere(): string[] {
  const fra = (v: string | undefined) =>
    (v ?? "")
      .split(",")
      .map((e) => e.trim())
      .filter(Boolean);
  const egne = fra(process.env.TILBAKEMELDING_EPOST);
  return egne.length > 0 ? egne : fra(process.env.DEVELLO_ADMIN_EPOST).slice(0, 1);
}

export function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
