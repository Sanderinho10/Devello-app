/**
 * Liksom-backend for montørappen: Supabase Auth og API-et fra docs/api.md,
 * med oppdiktede data i minnet. Ren JS uten Node- eller nettleser-API-er,
 * så den samme koden brukes to steder:
 *
 *   - dev/liksom-server.mjs: som HTTP-server lokalt (npm run liksom)
 *   - lib/demo/: rett i nettleseren i demoversjonen (EXPO_PUBLIC_DEMO=1)
 *
 * Alle navn, kunder og adresser er oppdiktet. Ingen ekte kundedata her.
 *
 * lagLiksom() gir en ny, frisk tilstand. behandle() tar ett kall og
 * svarer { status, json } eller { status, tekst, type }.
 */

const DAG = 24 * 60 * 60 * 1000;
const naa = () => new Date().toISOString();
const dato = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const kl = (dagar, time, min = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + dagar);
  d.setHours(time, min, 0, 0);
  return d;
};

/** Varseltekst som i nettappen: «ons. 11. nov. 08:00–11:00 · adresse». */
function tidstekst(start, slutt, adr) {
  const dag = start.toLocaleDateString("nb-NO", { weekday: "short", day: "numeric", month: "short" });
  const t = (d) => `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  return `${dag} ${t(start)}–${t(slutt)} · ${adr}`;
}

export const BILDE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600"><rect width="800" height="600" fill="#c7ccd4"/><rect x="250" y="120" width="300" height="360" rx="8" fill="#8e96a3"/><rect x="280" y="160" width="240" height="60" fill="#5b6470"/><g fill="#e8eaee"><rect x="290" y="250" width="40" height="80"/><rect x="345" y="250" width="40" height="80"/><rect x="400" y="250" width="40" height="80"/><rect x="455" y="250" width="40" height="80"/></g></svg>`;

const b64url = (s) => {
  const b = typeof btoa === "function" ? btoa(unescape(encodeURIComponent(s))) : Buffer.from(s).toString("base64");
  return b.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
const fraB64url = (s) => {
  const b = s.replace(/-/g, "+").replace(/_/g, "/");
  return typeof atob === "function" ? decodeURIComponent(escape(atob(b))) : Buffer.from(b, "base64").toString();
};

/**
 * @param {{ bildeUrl: string }} oppsett bildeUrl er lenka «fil»-kallet gir
 *   tilbake for bilder (en SVG-plassholder).
 */
export function lagLiksom({ bildeUrl }) {
  // Faste id-er (ikke tilfeldige), så en lagret cache i nettleseren fortsatt
  // peker på de samme ordrene etter en omlasting.
  let teller = 0;
  const nyId = () => {
    teller += 1;
    return `d0000000-0000-4000-8000-${String(teller).padStart(12, "0")}`;
  };

  const SELSKAP = { id: "c0000000-0000-4000-8000-000000000001", name: "Demo Elektro AS", materials_markup_pct: 25 };
  const MEG = { id: "u0000000-0000-4000-8000-000000000001", full_name: "Jonas Lie", email: "demo@devello.no", role: "admin" };
  const KOLLEGA = { id: "u0000000-0000-4000-8000-000000000002", full_name: "Emma Berg" };
  const TIMETYPER = [
    { id: "t0000000-0000-4000-8000-000000000001", name: "Timepris elektriker", unit_price: 895 },
    { id: "t0000000-0000-4000-8000-000000000002", name: "Lærling", unit_price: 495 },
    { id: "t0000000-0000-4000-8000-000000000003", name: "Overtid 50 %", unit_price: 1342.5 },
  ];
  // Standard timetype per ansatt, satt av kontoret (Innstillinger → Ansatte).
  // Jonas er elektriker, Emma lærling. Appen ser bare sin egen + tillegg.
  const STANDARD = { [MEG.id]: TIMETYPER[0].id, [KOLLEGA.id]: TIMETYPER[1].id };
  const MINE_TIMETYPER = [TIMETYPER.find((t) => t.id === STANDARD[MEG.id]), ...TIMETYPER.filter((t) => !Object.values(STANDARD).includes(t.id))];
  const OVERGANGER = { opna: ["paagaar", "ferdig", "avbrutt"], paagaar: ["ferdig", "opna", "avbrutt"], ferdig: ["paagaar", "avbrutt"], fakturert: [], avbrutt: ["opna"] };

  let ordreNr = 1040;
  const ordre = (status, title, kunde, tlf, adr) => ({
    id: nyId(), company_id: SELSKAP.id, order_no: ++ordreNr, status, title, description: null, description_source: null,
    customer_name: kunde, customer_contact: null, customer_email: null, customer_phone: tlf, site_address: adr,
    lead_id: null, draft_id: null, quote_type: null, order_type: null, planned_total: null, boligmappa_number: null, boligmappa_property: null,
    created_by: MEG.id, created_at: naa(), updated_at: naa(), closed_at: null,
  });
  const ORDRAR = [
    ordre("paagaar", "Nytt sikringsskap", "Kari Nordmann", "900 12 345", "Storgata 12, 5003 Bergen"),
    ordre("paagaar", "Elbillader i garasje", "Borettslaget Fjellveien", "55 31 00 00", "Fjellveien 48, 5019 Bergen"),
    ordre("opna", "Bytte stikkontakter kjøkken", "Ola Hansen", "412 34 567", "Nygårdsgaten 5, 5015 Bergen"),
    ordre("opna", "Feilsøking jordfeil", "Bryggen Bakeri AS", "55 90 12 00", "Strandgaten 77, 5004 Bergen"),
    ordre("opna", "Utelys og bevegelsessensor", "Ingrid Larsen", null, "Kalfarveien 21, 5018 Bergen"),
    ordre("ferdig", "Varmekabler bad", "Per Olsen", "930 00 111", "Welhavens gate 9, 5006 Bergen"),
  ];
  // De to første ordrene kom fra tilbud; resten er laget rett på kontoret.
  ORDRAR[0].description = "Bytte gammelt skrusikringsskap i gangen til nytt automatskap med jordfeilbrytere. Overspenningsvern monteres. Kursene merkes på nytt.";
  ORDRAR[0].order_type = "fastpris";
  ORDRAR[1].description = "Montere elbillader på vegg i garasjen. Egen kurs fra skapet i kjelleren, ca. 18 meter.";
  ORDRAR[1].order_type = "fastpris";
  ORDRAR[2].description = "Bytte de fire stikkontaktene over kjøkkenbenken til doble jordede.";
  ORDRAR[2].order_type = "tid_og_materiell";
  const TILBUD = new Map([
    [ORDRAR[0].id, {
      quote_type: "fastpris", quote_no: 1007, title: "Nytt sikringsskap",
      sections: [
        { title: "Materiell", lines: [
          { description: "Sikringsskap 3-fas, 36 moduler", quantity: 1, unit: "stk" },
          { description: "Jordfeilautomat 16 A", quantity: 9, unit: "stk" },
          { description: "Overspenningsvern", quantity: 1, unit: "stk" },
        ] },
        { title: "Arbeid", lines: [{ description: "Montering og omkobling", quantity: 9, unit: "t" }] },
      ],
      assumptions: ["Eksisterende inntak beholdes.", "Strømmen er av i ca. fire timer."],
    }],
    [ORDRAR[1].id, {
      quote_type: "punktpris", quote_no: 1011, title: "Elbillader i garasje",
      sections: [{ title: "Elbillader", lines: [
        { description: "Elbillader 22 kW, montert", quantity: 1, unit: "stk" },
        { description: "Kabel fram til lader", quantity: 18, unit: "m" },
      ] }],
      assumptions: [],
    }],
  ]);
  const TIMER = [];
  const MATERIELL = [];
  const NOTAT = [];
  const DOKUMENT = [];

  const time = (o, bruker, dagar, timer, type, note) => TIMER.push({
    id: nyId(), company_id: SELSKAP.id, order_id: o.id, user_id: bruker.id, work_date: dato(kl(dagar, 12)),
    price_item_id: type.id, time_type_name: type.name, unit_price: type.unit_price, hours: timer, note, billable: true,
    created_by: bruker.id, created_at: kl(dagar, 16).toISOString(), updated_at: kl(dagar, 16).toISOString(), invoice_draft_id: null, client_id: null,
  });
  time(ORDRAR[0], MEG, -1, 7.5, TIMETYPER[0], "Demontert gammelt skap, montert nytt");
  time(ORDRAR[0], KOLLEGA, -1, 7.5, TIMETYPER[1], null);
  time(ORDRAR[0], MEG, -2, 4, TIMETYPER[0], "Befaring og bestilling");
  time(ORDRAR[1], MEG, -3, 5, TIMETYPER[0], "Trekking av kabel");

  const KATALOG = [
    ["1000270", "7020160123456", "PFXP-EX 500V 3G1,5MM²", "m", 123.3, 18.06],
    ["1000274", "7020160123463", "PFXP-EX 500V 3G2,5MM²", "m", 168.9, 26.4],
    ["1405062", "7045210001234", "ELKO RS16 STIKK 2-V JORDET PH", "stk", 189, 98.5],
    ["1405070", "7045210001241", "ELKO RS16 DOBBEL STIKK ZE 225", "stk", 249, 131.2],
    ["1210408", "7332747012345", "EL.BOKS ISFRI70", "stk", 64, 28.9],
    ["1210001", "7332747000014", "ELMA 43 VEGGBOKS", "stk", 39.5, 17.8],
    ["1600504", "4011395112342", "JORDFEILAUTOMAT 16A C 30MA 2P", "stk", 890, 412],
    ["1601020", "4011395120019", "AUTOMATSIKRING 16A B 2P", "stk", 240, 96],
    ["3200115", "7391649001122", "LED DOWNLIGHT 7W 3000K IP44", "stk", 329, null],
    ["4100220", "7020160200010", "VARMEKABEL 17W/M 600W 35M", "stk", 2890, 1620],
  ].map(([item_no, gtin, name, unit, list, net]) => ({
    id: nyId(), supplier_id: "s0000000-0000-4000-8000-000000000001", supplier_name: "Grossist",
    item_no, gtin, name, unit, list_price_per_unit: list, net_price_per_unit: net,
  }));

  MATERIELL.push(
    { id: nyId(), company_id: SELSKAP.id, order_id: ORDRAR[0].id, source: "manuell", supplier_item_id: KATALOG[6].id, item_no: KATALOG[6].item_no, name: KATALOG[6].name, unit: "stk", quantity: 4, cost_price: 412, markup_pct: 25, sale_price: 515, note: null, billable: true, registered_by: MEG.id, registered_at: kl(-1, 15).toISOString(), updated_at: kl(-1, 15).toISOString(), invoice_line_id: null, replaced_by: null, invoice_draft_id: null, client_id: null },
    { id: nyId(), company_id: SELSKAP.id, order_id: ORDRAR[0].id, source: "faktura", supplier_item_id: null, item_no: "1601020", name: "AUTOMATSIKRING 16A B 2P", unit: "stk", quantity: 12, cost_price: 96, markup_pct: 25, sale_price: 120, note: null, billable: true, registered_by: null, registered_at: kl(-2, 9).toISOString(), updated_at: kl(-2, 9).toISOString(), invoice_line_id: nyId(), replaced_by: null, invoice_draft_id: null, client_id: null },
    { id: nyId(), company_id: SELSKAP.id, order_id: ORDRAR[0].id, source: "manuell", supplier_item_id: KATALOG[0].id, item_no: KATALOG[0].item_no, name: KATALOG[0].name, unit: "m", quantity: 50, cost_price: 18.06, markup_pct: 25, sale_price: 22.58, note: null, billable: true, registered_by: KOLLEGA.id, registered_at: kl(-2, 14).toISOString(), updated_at: kl(-2, 14).toISOString(), invoice_line_id: null, replaced_by: null, invoice_draft_id: null, client_id: null },
  );
  NOTAT.push(
    { id: nyId(), company_id: SELSKAP.id, order_id: ORDRAR[0].id, user_id: KOLLEGA.id, text: "Gammelt skap hadde skrusikringer. Tok bilde før riving. Hovedbryter må byttes, avklart med kunde.", client_id: null, created_at: kl(-2, 10).toISOString(), updated_at: kl(-2, 10).toISOString() },
  );
  DOKUMENT.push({ id: nyId(), order_id: ORDRAR[0].id, kind: "fil", title: "Skap før riving", file_name: "skap.jpg", mime_type: "image/jpeg", note_id: NOTAT[0].id, created_at: kl(-2, 10).toISOString(), client_id: null });

  const kOrdre = (o) => ({ id: o.id, order_no: o.order_no, title: o.title, customer_name: o.customer_name, site_address: o.site_address, status: o.status });
  // Kalenderen bygges på nytt for hvert kall, men med faste id-er per rad.
  const hendingId = (i) => `e0000000-0000-4000-8000-${String(i).padStart(12, "0")}`;
  const hending = (i, kind, order, title, start, slutt, deltakarar, ekstra = {}) => ({
    id: hendingId(i), kind, title: title || order?.title || "Uten tittel", egen_tittel: title ?? "", description: null, location: null,
    starts_at: start.toISOString(), ends_at: slutt.toISOString(), all_day: false, order: order ? kOrdre(order) : null,
    deltakarar: deltakarar.map((d) => ({ id: d.id, navn: d.full_name })), ...ekstra,
  });
  const midnatt = (dagar) => kl(dagar, 0);
  const KALENDER = () => [
    hending(1, "oppdrag", ORDRAR[0], "", kl(0, 8), kl(0, 12), [MEG, KOLLEGA], { description: "Nøkkel i postkassen" }),
    hending(2, "mote", null, "Mandagsmøte", kl(0, 12, 30), kl(0, 13), [MEG, KOLLEGA], { location: "Kontoret" }),
    hending(3, "oppdrag", ORDRAR[1], "", kl(0, 13), kl(0, 15, 30), [MEG]),
    hending(4, "oppdrag", ORDRAR[2], "", kl(1, 8), kl(1, 11), [MEG]),
    hending(5, "oppdrag", ORDRAR[3], "", kl(1, 12), kl(1, 15), [KOLLEGA]),
    hending(6, "annet", null, "Hente varer hos grossisten", kl(2, 7, 30), kl(2, 8, 30), [MEG], { location: "Kokstadflaten 4, 5257 Kokstad" }),
    hending(7, "oppdrag", ORDRAR[4], "", kl(3, 9), kl(3, 14), [MEG, KOLLEGA]),
    hending(8, "fravaer", null, "Ferie", midnatt(6), midnatt(9), [MEG], { all_day: true }),
  ];

  const varsel = (kind, o, title, body, timarSidan, lest) => ({
    id: nyId(), kind, title, body, event_id: kind === "fjerna_oppdrag" ? null : nyId(), order_id: o.id,
    read_at: lest ? new Date(Date.now() - 30 * 60 * 1000).toISOString() : null, created_at: new Date(Date.now() - timarSidan * 60 * 60 * 1000).toISOString(),
  });
  const VARSEL = [
    varsel("nytt_oppdrag", ORDRAR[2], `Nytt oppdrag: #${ORDRAR[2].order_no} ${ORDRAR[2].title}`, tidstekst(kl(1, 8), kl(1, 11), ORDRAR[2].site_address), 1, false),
    varsel("endra_oppdrag", ORDRAR[1], `Endret oppdrag: #${ORDRAR[1].order_no} ${ORDRAR[1].title}`, tidstekst(kl(0, 13), kl(0, 15, 30), ORDRAR[1].site_address), 3, false),
    varsel("fjerna_oppdrag", ORDRAR[5], `Du er tatt av oppdraget: #${ORDRAR[5].order_no} ${ORDRAR[5].title}`, tidstekst(kl(-1, 9), kl(-1, 12), ORDRAR[5].site_address), 26, true),
  ];
  const PUSH_TOKEN = new Set();

  const modus = { feil: null, forsinking: 0 };

  function sesjon(email) {
    const exp = Math.floor(Date.now() / 1000) + 3600;
    const bruker = { id: MEG.id, aud: "authenticated", role: "authenticated", email, app_metadata: {}, user_metadata: {}, created_at: naa() };
    return {
      access_token: `${b64url(JSON.stringify({ alg: "HS256", typ: "JWT" }))}.${b64url(JSON.stringify({ sub: MEG.id, email, exp, role: "authenticated" }))}.liksom`,
      token_type: "bearer", expires_in: 3600, expires_at: exp, refresh_token: `r-${email}`, user: bruker,
    };
  }
  function epostFra(authorization) {
    const m = /^Bearer\s+[^.]+\.([^.]+)\./.exec(authorization ?? "");
    if (!m) return null;
    try {
      return JSON.parse(fraB64url(m[1])).email ?? null;
    } catch {
      return null;
    }
  }

  function ordreForApp(o) {
    const namn = (id) => (id === MEG.id ? MEG.full_name : id === KOLLEGA.id ? KOLLEGA.full_name : "");
    const bilete = DOKUMENT.filter((d) => d.order_id === o.id).map((d) => ({ id: d.id, title: d.title, file_name: d.file_name, created_at: d.created_at, note_id: d.note_id }));
    return {
      ordre: o,
      timer: TIMER.filter((t) => t.order_id === o.id).sort((a, b) => (a.work_date < b.work_date ? 1 : a.work_date > b.work_date ? -1 : a.created_at < b.created_at ? 1 : -1)).map((t) => ({ ...t, user_name: namn(t.user_id) })),
      materiell: MATERIELL.filter((m) => m.order_id === o.id).sort((a, b) => (a.registered_at < b.registered_at ? 1 : -1)),
      notat: NOTAT.filter((n) => n.order_id === o.id).sort((a, b) => (a.created_at < b.created_at ? 1 : -1)).map((n) => ({ ...n, user_name: namn(n.user_id), bilete: bilete.filter((b) => b.note_id === n.id) })),
      bilete,
      tilbud: TILBUD.get(o.id) ?? null,
      lovlege_overgangar: OVERGANGER[o.status],
    };
  }

  const json = (status, body) => ({ status, json: body });

  /**
   * Ett kall. body er JSON-kroppen (objekt), eller for multipart-opplasting
   * tekstfeltene som et objekt ({ title, note_id, client_id }).
   *
   * @param {{ method: string, url: URL, authorization?: string | null, body?: Record<string, any> }} kall
   * @returns {{ status: number, json?: unknown, tekst?: string, type?: string }}
   */
  function behandle({ method: m, url, authorization, body = {} }) {
    const sti = url.pathname;
    const skriving = m !== "GET" && sti.startsWith("/api/");

    // --- styring -------------------------------------------------------------
    if (sti === "/__liksom") {
      if (m === "POST") {
        // {"nyttVarsel": true} legger til et ulest varsel, resten er modus.
        const { nyttVarsel, ...rest } = body;
        if (nyttVarsel) VARSEL.unshift(varsel("nytt_oppdrag", ORDRAR[4], `Nytt oppdrag: #${ORDRAR[4].order_no} ${ORDRAR[4].title}`, tidstekst(kl(3, 9), kl(3, 14), ORDRAR[4].site_address), 0, false));
        Object.assign(modus, rest);
      }
      return json(200, { modus, ulest: VARSEL.filter((v) => !v.read_at).length, pushToken: PUSH_TOKEN.size, timer: TIMER.length, materiell: MATERIELL.length, notat: NOTAT.length, dokument: DOKUMENT.length, ordrar: ORDRAR.map((o) => ({ nr: o.order_no, status: o.status })) });
    }
    if (sti === "/__bilde.svg") return { status: 200, tekst: BILDE_SVG, type: "image/svg+xml" };

    // --- Supabase Auth -------------------------------------------------------
    if (sti === "/auth/v1/token") {
      const type = url.searchParams.get("grant_type");
      if (type === "password") {
        if (body.password === "feil") return json(400, { code: 400, error_code: "invalid_credentials", msg: "Invalid login credentials" });
        return json(200, sesjon(body.email ?? MEG.email));
      }
      if (type === "refresh_token") return json(200, sesjon(String(body.refresh_token ?? "").replace(/^r-/, "") || MEG.email));
    }
    if (sti === "/auth/v1/logout") return json(204, {});
    if (sti === "/auth/v1/user") return json(200, sesjon(epostFra(authorization) ?? MEG.email).user);

    // --- API -----------------------------------------------------------------
    if (!sti.startsWith("/api/")) return json(404, { error: "Ukjent sti" });
    const epost = epostFra(authorization);
    if (!epost) return json(401, { error: "Ikke innlogget" });
    if (epost.startsWith("utenmodul@")) return json(403, { error: "Ordre-modulen er ikke aktivert for dette selskapet." });
    if (skriving && modus.feil) return json(modus.feil, { error: modus.feil >= 500 ? "Serveren er nede (liksom)." : "Avvist av serveren (liksom)." });

    // Slett kontoen min: i demoen bare et ja. Neste innlogging virker som før.
    if (sti === "/api/konto" && m === "DELETE") {
      if (body.bekreft !== "slett") return json(400, { error: "Bekreft slettingen først." });
      return json(200, { ok: true });
    }
    if (sti === "/api/app/meg") return json(200, { user: { ...MEG, email: epost, standard_timetype_id: STANDARD[MEG.id] }, company: SELSKAP, timetyper: MINE_TIMETYPER, api_version: 1 });

    if (sti === "/api/app/varsel") {
      const liste = [...VARSEL].sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
      return json(200, { varsel: liste, ulest: liste.filter((v) => !v.read_at).length });
    }
    if (sti === "/api/app/varsel/lest" && m === "POST") {
      const ids = Array.isArray(body.ids) ? new Set(body.ids) : null;
      for (const v of VARSEL) if (!v.read_at && (!ids || ids.has(v.id))) v.read_at = naa();
      return json(200, { ok: true });
    }
    if (sti === "/api/app/push-token") {
      if (!/^Expo(nent)?PushToken\[[^\]]{10,200}\]$/.test(body.token ?? "")) return json(400, { error: "Ugyldig push-token." });
      if (m === "POST") PUSH_TOKEN.add(body.token);
      if (m === "DELETE") PUSH_TOKEN.delete(body.token);
      return json(200, { ok: true });
    }

    if (sti === "/api/app/ordrar") {
      const rekke = { paagaar: 0, opna: 1, ferdig: 2 };
      const ordrar = ORDRAR.filter((o) => o.status in rekke).sort((a, b) => rekke[a.status] - rekke[b.status] || (a.updated_at < b.updated_at ? 1 : -1)).map((o) => ({
        id: o.id, order_no: o.order_no, status: o.status, title: o.title, customer_name: o.customer_name, customer_phone: o.customer_phone, site_address: o.site_address, updated_at: o.updated_at,
        mine_timar: TIMER.filter((t) => t.order_id === o.id && t.user_id === MEG.id).reduce((s, t) => s + t.hours, 0),
      }));
      return json(200, { ordrar });
    }

    if (sti === "/api/app/kalender") {
      const alle = url.searchParams.get("alle") === "1";
      return json(200, { hendingar: KALENDER().filter((h) => alle || h.deltakarar.some((d) => d.id === MEG.id)).sort((a, b) => a.starts_at.localeCompare(b.starts_at)) });
    }

    if (sti === "/api/app/timeforslag") {
      const o = ORDRAR[2];
      const d = dato(kl(-1, 12));
      const foert = TIMER.some((t) => t.order_id === o.id && t.user_id === MEG.id && t.work_date === d);
      return json(200, {
        forslag: foert ? [] : [{ user_id: MEG.id, user_name: MEG.full_name, order: { id: o.id, order_no: o.order_no, title: o.title, customer_name: o.customer_name }, work_date: d, fra: kl(-1, 10).toISOString(), til: kl(-1, 15).toISOString(), timar: 5, event_ids: [hendingId(99)], price_item_id: TIMETYPER[0].id, time_type_name: TIMETYPER[0].name }],
      });
    }

    if (sti === "/api/app/timer") {
      const til = url.searchParams.get("til") ?? dato(kl(0, 12));
      const fra = url.searchParams.get("fra") ?? til;
      const timer = TIMER.filter((t) => t.user_id === MEG.id && t.work_date >= fra && t.work_date <= til)
        .sort((a, b) => (a.work_date < b.work_date ? 1 : a.work_date > b.work_date ? -1 : a.created_at < b.created_at ? 1 : -1))
        .map((t) => {
          const o = ORDRAR.find((x) => x.id === t.order_id);
          return { id: t.id, order_id: t.order_id, order_no: o?.order_no ?? null, order_title: o?.title ?? null, order_status: o?.status ?? null, internal_activity_id: null, activity_name: null, work_date: t.work_date, price_item_id: t.price_item_id, time_type_name: t.time_type_name, hours: t.hours, note: t.note, invoice_draft_id: t.invoice_draft_id, client_id: t.client_id, created_at: t.created_at };
        });
      return json(200, { fra, til, timer });
    }

    if (sti === "/api/grossist/sok") {
      const q = (url.searchParams.get("q") ?? "").trim().toLowerCase();
      if (!q) return json(200, { items: [] });
      const items = /^\d{8,14}$/.test(q) ? KATALOG.filter((v) => v.gtin === q) : /^\d+$/.test(q) ? KATALOG.filter((v) => v.item_no.startsWith(q)) : KATALOG.filter((v) => v.name.toLowerCase().includes(q));
      return json(200, { items });
    }

    let t = /^\/api\/app\/ordrar\/([^/]+)$/.exec(sti);
    if (t) {
      const o = ORDRAR.find((x) => x.id === t[1]);
      return o ? json(200, ordreForApp(o)) : json(404, { error: "Fant ikke ordren" });
    }

    t = /^\/api\/orders\/([^/]+)(?:\/(timer|materiell|notat|dokumenter)(?:\/([^/]+))?(\/fil)?)?$/.exec(sti);
    if (t) {
      const [, id, del, radId, fil] = t;
      const o = ORDRAR.find((x) => x.id === id);
      if (!o) return json(404, { error: "Fant ikke ordren" });
      const avslutta = o.status === "fakturert" || o.status === "avbrutt";

      if (!del && m === "PATCH") {
        if (body.status && body.status !== o.status) {
          if (!OVERGANGER[o.status].includes(body.status)) return json(400, { error: `Kan ikke gå fra ${o.status} til ${body.status}.` });
          o.status = body.status;
          o.updated_at = naa();
        }
        return json(200, o);
      }

      const tabell = { timer: TIMER, materiell: MATERIELL, notat: NOTAT, dokumenter: DOKUMENT }[del];
      if (fil && m === "GET") return json(200, { url: bildeUrl, expires_in: 300 });

      if (radId && m === "PATCH" && del === "timer") {
        const rad = TIMER.find((r) => r.id === radId && r.order_id === id);
        if (!rad) return json(404, { error: "Fant ikke timeføringen" });
        if (rad.invoice_draft_id) return json(400, { error: "Timene er fakturert og kan ikke endres." });
        if (rad.user_id !== MEG.id && MEG.role !== "admin") return json(403, { error: "Du kan bare endre dine egne timer." });
        if (body.work_date !== undefined) {
          if (!/^\d{4}-\d{2}-\d{2}$/.test(body.work_date ?? "")) return json(400, { error: "Ugyldig dato." });
          rad.work_date = body.work_date;
        }
        if (body.hours !== undefined) {
          const timar = Number(body.hours);
          if (!(timar > 0 && timar <= 24)) return json(400, { error: "Timer må være mellom 0 og 24." });
          rad.hours = timar;
        }
        if (body.note !== undefined) rad.note = typeof body.note === "string" && body.note.trim() ? body.note.trim() : null;
        if (body.price_item_id !== undefined) {
          const type = TIMETYPER.find((x) => x.id === body.price_item_id);
          if (!type) return json(400, { error: "Ukjent timetype." });
          Object.assign(rad, { price_item_id: type.id, time_type_name: type.name, unit_price: type.unit_price });
        }
        rad.updated_at = naa();
        return json(200, rad);
      }

      if (radId && m === "DELETE") {
        const i = tabell.findIndex((r) => r.id === radId && r.order_id === id);
        if (i < 0) return json(404, { error: "Fant ikke føringen" });
        const eier = tabell[i].user_id ?? tabell[i].registered_by;
        if (eier !== MEG.id && MEG.role !== "admin") return json(403, { error: "Du kan bare endre dine egne føringer." });
        tabell.splice(i, 1);
        return json(200, { ok: true });
      }

      if (m === "POST" && tabell) {
        const clientId = body.client_id ?? null;
        const finst = clientId ? tabell.find((r) => r.client_id === clientId && r.order_id === id) : null;
        if (finst) return json(200, finst);
        if (avslutta) return json(400, { error: "Ordren er avsluttet og kan ikke føres på." });
        const no = naa();
        let rad;
        if (del === "timer") {
          const type = TIMETYPER.find((x) => x.id === body.price_item_id);
          const timar = Number(String(body.hours).replace(",", "."));
          if (!/^\d{4}-\d{2}-\d{2}$/.test(body.work_date ?? "")) return json(400, { error: "Datoen mangler eller er ugyldig." });
          if (!(timar > 0 && timar <= 24)) return json(400, { error: "Timer må være mellom 0 og 24." });
          if (!type) return json(400, { error: "Velg en timetype fra timeprislisten." });
          rad = { id: nyId(), company_id: SELSKAP.id, order_id: id, user_id: MEG.id, work_date: body.work_date, price_item_id: type.id, time_type_name: type.name, unit_price: type.unit_price, hours: timar, note: body.note?.trim() || null, billable: true, created_by: MEG.id, created_at: no, updated_at: no, invoice_draft_id: null, client_id: clientId };
        } else if (del === "materiell") {
          const mengde = Number(body.quantity);
          if (!(mengde > 0)) return json(400, { error: "Mengden må være større enn 0." });
          if (body.supplier_item_id) {
            const v = KATALOG.find((x) => x.id === body.supplier_item_id);
            if (!v) return json(404, { error: "Fant ikke varen i katalogen." });
            const kost = v.net_price_per_unit ?? v.list_price_per_unit;
            rad = { supplier_item_id: v.id, item_no: v.item_no, name: v.name, unit: v.unit, cost_price: kost, sale_price: Math.round(kost * 125) / 100 };
          } else {
            if (!body.name?.trim()) return json(400, { error: "Linjen må ha et navn." });
            if (body.sale_price == null && body.cost_price == null) return json(400, { error: "Oppgi salgspris, eller kostpris så påslaget regner salgsprisen." });
            rad = { supplier_item_id: null, item_no: null, name: body.name.trim(), unit: body.unit || "stk", cost_price: body.cost_price ?? null, sale_price: body.sale_price ?? Math.round(body.cost_price * 125) / 100 };
          }
          rad = { id: nyId(), company_id: SELSKAP.id, order_id: id, source: "manuell", ...rad, quantity: mengde, markup_pct: 25, note: body.note ?? null, billable: true, registered_by: MEG.id, registered_at: no, updated_at: no, invoice_line_id: null, replaced_by: null, invoice_draft_id: null, client_id: clientId };
        } else if (del === "notat") {
          const tekst = (body.text ?? "").trim();
          if (!tekst) return json(400, { error: "Notatet er tomt." });
          rad = { id: nyId(), company_id: SELSKAP.id, order_id: id, user_id: MEG.id, text: tekst, client_id: clientId, created_at: no, updated_at: no };
        } else {
          if (body.note_id && !NOTAT.some((n) => n.id === body.note_id && n.order_id === id)) return json(400, { error: "Notatet hører ikke til denne ordren." });
          rad = { id: nyId(), order_id: id, kind: "fil", title: body.title || "Bilde", file_name: "bilde.jpg", mime_type: "image/jpeg", note_id: body.note_id ?? null, created_at: no, client_id: clientId };
        }
        tabell.push(rad);
        return json(201, rad);
      }
    }

    return json(404, { error: "Ukjent sti" });
  }

  return { behandle, modus };
}
