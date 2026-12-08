export type QuoteType = "punktpris" | "fastpris" | "tid_og_materiell";

export type PriceItemKind = "punktpris" | "materiell" | "time";

/**
 * bekrefta = utkastet er ferdig og PDF-en laget; kladden ligger i Outlook
 * eller venter på å bli sendt manuelt. Kan fortsatt endres.
 * sendt    = mennesket har sagt at tilbudet er ute hos kunden. Låst.
 */
export type LeadStatus = "ny" | "genererer" | "utkast_klar" | "bekrefta" | "sendt";

export const LEAD_STATUS_LABELS: Record<LeadStatus, string> = {
  ny: "Ny",
  genererer: "Genererer…",
  utkast_klar: "Utkast klart",
  bekrefta: "Bekreftet",
  sendt: "Sendt",
};

/** Hvor henvendelsen kom fra. Manuelle er skrevet inn etter en telefon. */
export type LeadSource = "epost" | "manuell";

/** Hvor mye vekt utkastet tåler. Se lib/drafts/confidence.ts. */
export type QuoteConfidence = "hoeg" | "middels" | "laag";

export const CONFIDENCE_LABELS: Record<QuoteConfidence, string> = {
  hoeg: "Godt grunnlag",
  middels: "Les nøye",
  laag: "Svakt grunnlag",
};

export const QUOTE_TYPE_LABELS: Record<QuoteType, string> = {
  punktpris: "Punktpris",
  fastpris: "Fastpris",
  tid_og_materiell: "Tid og materiell",
};

export const QUOTE_TYPE_HELP: Record<QuoteType, string> = {
  punktpris:
    "Hver post har én buntet pris som inkluderer arbeid og materiell. Gir PDF.",
  fastpris:
    "Materiell og timer listes hver for seg, summert til én total. Gir PDF.",
  tid_og_materiell:
    "Løpende regning — timepris + materiell etter forbruk. Bare tekst, ingen PDF.",
};

/** Tilbudstyper som produserer et dokument (og dermed PDF). */
export function hasDocument(type: QuoteType): boolean {
  return type === "punktpris" || type === "fastpris";
}

/** Vi starter med to: admin styrer selskapet, standard bruker agentene. */
export type UserRole = "admin" | "standard";

export const USER_ROLE_LABELS: Record<UserRole, string> = {
  admin: "Administrator",
  standard: "Standard",
};

export interface Company {
  id: string;
  name: string;
  org_nr: string | null;
  tone_settings: ToneSettings;
  billing_address_line: string | null;
  billing_postal_code: string | null;
  billing_city: string | null;
  /** Én måned gratis fra registrering. */
  trial_ends_at: string | null;
  /** Partnerkoden som vervet kunden, om noen gjorde det. */
  partner_code: string | null;
  /**
   * Motoren selskapet kjører tilbudsagenten på. null = standarden
   * (MOTOR_DEFAULT, ellers v2). Se lib/claude/motor.ts.
   */
  motor_versjon: "v2" | "v3" | null;
  /** Faget — velger bransjepakken i v3. null = elektro. */
  fag: string | null;
  /**
   * Modulene selskapet har: «tilbud», «ordre». Styrer sidemeny og
   * API-tilgang. Se lib/moduler.ts.
   */
  moduler: string[];
  /** Neste ledige ordrenummer. Deles ut av neste_ordrenummer() i databasen. */
  next_order_no: number;
  /** Standardpåslag på materiell i prosent. Kopieres inn på hver materiellinje. */
  materials_markup_pct: number;
}

export interface Member {
  id: string;
  email: string;
  full_name: string | null;
  /** Brukerens eget nummer. Står på tilbudene brukeren lager. */
  phone?: string | null;
  role: UserRole;
  /**
   * Har aldri logga inn. Gamle invitasjonar via Supabase oppretta brukaren
   * med ein gong, før personen hadde valt passord — dei er ikkje aktive enno.
   */
  aldri_innlogga?: boolean;
}

export interface Invitation {
  id: string;
  email: string;
  fornavn: string | null;
  etternavn: string | null;
  role: UserRole;
  accepted_at: string | null;
  expires_at: string;
  created_at: string;
}

export interface ToneSettings {
  /** Målform for all kundevendt tekst: bokmål eller nynorsk. */
  maalform?: "nb" | "nn";
  signatur?: string;
  tillegg?: string;
}

export const MAALFORM_LABELS: Record<"nb" | "nn", string> = {
  nb: "Bokmål",
  nn: "Nynorsk",
};

export interface CompanyBrand {
  company_id: string;
  logo_path: string | null;
  /** Bildet nederst i e-postsignaturen. Sendes som inline-vedlegg. */
  signature_image_path: string | null;
  primary_color: string;
  accent_color: string | null;
  contact_name: string | null;
  contact_email: string | null;
  contact_phone: string | null;
  website: string | null;
  footer_note: string | null;
}

/**
 * En navngitt prisliste av én type. En kunde kan ha flere lister per type —
 * for eksempel én punktprisliste for privatkunder og én for næring.
 */
export interface PriceList {
  id: string;
  company_id: string;
  kind: PriceItemKind;
  name: string;
  description: string | null;
  active: boolean;
  created_at: string;
}

export interface PriceListItem {
  id: string;
  company_id: string;
  /** Listen raden hører til. Radens type må være lik listens. */
  price_list_id: string;
  kind: PriceItemKind;
  code: string | null;
  name: string;
  description: string | null;
  unit: string;
  unit_price: number;
  includes_labour: boolean;
  includes_material: boolean;
  /** Plassen i prisfila. Listen vises i denne rekkefølgen, ikke alfabetisk. */
  position: number;
  active: boolean;
}

export const PRICE_KIND_LABELS: Record<PriceItemKind, string> = {
  punktpris: "Punktprisliste",
  materiell: "Materielliste",
  time: "Timeprisliste",
};

export const PRICE_KIND_HELP: Record<PriceItemKind, string> = {
  punktpris:
    "Buntede priser der arbeid og materiell er samlet i én post. Brukes i punktpristilbud.",
  materiell:
    "Materiellposter med enhetspris. Brukes i materielldelen av et fastpristilbud.",
  time: "Timepriser og faste tillegg. Brukes i arbeidsdelen av fastpris, og i tid og materiell.",
};

/** Hvilke listetyper en tilbudstype henter fra. */
export function kindsForQuoteType(type: QuoteType): PriceItemKind[] {
  if (type === "punktpris") return ["punktpris"];
  if (type === "fastpris") return ["materiell", "time"];
  return ["time"];
}

export interface ReferenceQuote {
  id: string;
  company_id: string;
  title: string;
  type: QuoteType;
  job_description: string | null;
  file_name: string | null;
  storage_path: string | null;
  extracted_text: string | null;
  created_at: string;
}

export interface Lead {
  id: string;
  company_id: string;
  source: LeadSource;
  mailbox_connection_id: string | null;
  external_message_id: string;
  conversation_id: string | null;
  from_name: string | null;
  from_email: string | null;
  subject: string | null;
  body_preview: string | null;
  body_text: string | null;
  received_at: string | null;
  status: LeadStatus;
  /** Hvorfor en bakgrunnsgenerering feilet. Null når alt gikk bra. */
  generation_error: string | null;
  /** Kunden i registeret. Settes når utkastet genereres; null for leads uten navn og e-post. */
  customer_id: string | null;
  created_at: string;
}

/**
 * Strukturert dokumentinnhold for punktpris og fastpris.
 * Dette er kilden for PDF-genereringen — Devellos faste mal leser denne formen.
 */
export interface QuoteDocument {
  /** Kundeinfo, hentet fra leadet og redigerbart i forhåndsvisningen. */
  customer: {
    name: string;
    contact: string | null;
    email: string | null;
    phone: string | null;
    address: string | null;
  };
  /** Kort tittel på jobben, for eksempel «Elektrisk arbeid — kjellerstue». */
  title: string;
  sections: QuoteSection[];
  /**
   * Hva som kommer i tillegg hvis jobben krever mer materiell eller tid enn
   * spesifisert. Dette er hele poenget med å spesifisere på fastpris.
   */
  assumptions: string[];
  /** Gyldig til-dato, ISO. */
  valid_until: string | null;
  /** Alle beløp er eks. mva. Mva-sats i prosent. */
  vat_rate: number;
}

export interface QuoteSection {
  /** For punktpris er det typisk én seksjon. For fastpris: «Materiell» og «Arbeid». */
  title: string;
  lines: QuoteLine[];
}

export interface QuoteLine {
  /** Peker tilbake til price_list_items når raden kom derfra. */
  price_item_id: string | null;
  description: string;
  quantity: number;
  unit: string;
  unit_price: number;
  /**
   * Satt når noen har overstyrt prisen i utkastet.
   *
   * Prisen kommer normalt fra prisfilen — modellen peker på en rad, koden
   * slår opp beløpet. Overstyringen er en menneskelig avgjørelse for denne
   * ene jobben, og markeres så det er synlig i redigeringen at raden ikke
   * lenger følger prisfilen.
   */
  unit_price_manual?: boolean;
  /**
   * Rabatt på raden, i prosent av linjesummen. Utelatt eller 0 = ingen.
   *
   * Som overstyrt pris er dette en menneskelig avgjørelse for den ene jobben,
   * og går aldri inn i agentens kontekst. Rabattkolonnen vises i tilbudet
   * bare når minst én rad faktisk har rabatt — se harRabatt.
   */
  discount_pct?: number;
}

/** utkast = vanlig tilbud. trenger_avklaring = jobben var for ukjent til å prise. */
export type DraftAgentStatus = "utkast" | "trenger_avklaring";

export interface Draft {
  id: string;
  lead_id: string;
  company_id: string | null;
  /** Brukeren som laget tilbudet. Står som avsender i PDF-en. */
  created_by?: string | null;
  /** Løpenummer per selskap, fra 1000. Satt første gang agenten lager utkastet; står gjennom nye versjoner. */
  quote_no: number | null;
  quote_type: QuoteType;
  /** Agentens begrunnelse for typevalget, forankret i referansene. */
  typebegrunnelse: string | null;
  agent_status: DraftAgentStatus;
  /** Agentens beskjeder til brukeren. Den kan ikke spørre — dette er kanalen. */
  merknader: string[];
  /** Poster kunden ba om som ikke fantes i noen aktiv prisliste. */
  ikke_funnet: string[];
  /** Kun tid og materiell: estimert spenn i timer. */
  estimat_timer: { fra: number; til: number } | null;
  confidence: QuoteConfidence;
  /** Én linje per signal bak vurderingen. */
  confidence_note: string | null;
  email_subject: string;
  email_body: string;
  document: QuoteDocument | null;
  pdf_path: string | null;
  outlook_draft_id: string | null;
  outlook_web_link: string | null;
  confirmed_at: string | null;
  /** Satt når tilbudet er sendt. Låser utkastet for redigering. */
  sent_at: string | null;
  /** Hvilken versjon av tilbudet. Øker når et sendt tilbud åpnes igjen. */
  revisjon: number;
  /** Når forrige versjon ble sendt. null for versjon 1. */
  forrige_sendt_at: string | null;
  /** Motoren som laget utkastet. null for utkast fra før v3. */
  motor_versjon: "v2" | "v3" | null;
  /**
   * Bare v3: omfanget fra steg 1 — jobbtype, kundetype, arbeidsposter,
   * antakelser og spørsmål til kunden. Formen er lib/claude/generate-v3 Omfang.
   */
  omfang: DraftOmfang | null;
}

export interface DraftOmfang {
  jobbtype: string;
  kundetype: "forbruker" | "bedrift" | "ukjent";
  status: DraftAgentStatus;
  arbeidsposter: {
    kva: string;
    sitat: string;
    mengde: number | null;
    enhet: string;
    kilde: "lead" | "antakelse" | "sjekkliste";
    inkludert: "ja" | "nei" | "ikke_relevant";
    begrunnelse: string | null;
  }[];
  antakelser: string[];
  sporsmal_til_kunden: string[];
}

export interface QuoteTotals {
  lines: number;
  subtotal: number;
  vat: number;
  total: number;
}

/**
 * Summeringen skjer her, ikke i modellen. Agenten slår opp priser — den regner
 * aldri selv, så alle summer i UI og PDF kommer fra denne funksjonen.
 */
export function computeTotals(doc: QuoteDocument): QuoteTotals {
  let subtotal = 0;
  let lines = 0;
  for (const section of doc.sections) {
    for (const line of section.lines) {
      subtotal += lineTotal(line);
      lines += 1;
    }
  }
  const vat = subtotal * (doc.vat_rate / 100);
  return {
    lines,
    subtotal: round2(subtotal),
    vat: round2(vat),
    total: round2(subtotal + vat),
  };
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/** Rabatten på en rad, klemt til 0–100. Alt annet er ingen rabatt. */
export function lineDiscount(line: QuoteLine): number {
  const pct = Number(line.discount_pct ?? 0);
  if (!Number.isFinite(pct) || pct <= 0) return 0;
  return Math.min(100, pct);
}

/** Linjesummen etter rabatt. Én kilde til beløpet, i UI og PDF. */
export function lineTotal(line: QuoteLine): number {
  return line.quantity * line.unit_price * (1 - lineDiscount(line) / 100);
}

/**
 * Har minst én rad rabatt? Styrer om rabattkolonnen kommer med i det hele
 * tatt: et tilbud uten rabatt skal ikke ha en tom kolonne som antyder at det
 * var noe å forhandle om.
 */
export function harRabatt(doc: QuoteDocument): boolean {
  return doc.sections.some((s) => s.lines.some((l) => lineDiscount(l) > 0));
}

export function formatNok(amount: number): string {
  return new Intl.NumberFormat("nb-NO", {
    style: "currency",
    currency: "NOK",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatDate(iso: string | null): string {
  if (!iso) return "—";
  return new Intl.DateTimeFormat("nb-NO", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

// ---------------------------------------------------------------------------
// Ordre
// ---------------------------------------------------------------------------

/**
 * opna      = opprettet, ingen har begynt.
 * paagaar   = jobben er i gang.
 * ferdig    = arbeidet er gjort, ikke fakturert.
 * fakturert = settes av fakturasteget senere; kan ikke settes for hånd ennå.
 * avbrutt   = jobben ble ikke noe av. Kan settes fra alle andre tilstander.
 */
export type OrderStatus = "opna" | "paagaar" | "ferdig" | "fakturert" | "avbrutt";

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  opna: "Åpen",
  paagaar: "Pågår",
  ferdig: "Ferdig",
  fakturert: "Fakturert",
  avbrutt: "Avbrutt",
};

/** Statusene som er en jobb i arbeid. Resten er avsluttet. */
export const ORDER_ACTIVE_STATUSES: OrderStatus[] = ["opna", "paagaar"];

/**
 * Hvordan jobben skal faktureres. Ordrer fra tilbud arver tilbudstypen
 * (punktpris og fastpris → fastpris); på en ordre uten tilbud velges den
 * for hånd.
 */
export type OrderType = "fastpris" | "tid_og_materiell";

export const ORDER_TYPE_LABELS: Record<OrderType, string> = {
  fastpris: "Fastpris",
  tid_og_materiell: "Timer og materiell",
};

export function erOrderType(v: unknown): v is OrderType {
  return v === "fastpris" || v === "tid_og_materiell";
}

/**
 * Tilbudet slik det var da ordren ble opprettet. Tilbudet kan redigeres
 * videre i tilbudsmodulen; ordren skal vise det kunden faktisk sa ja til.
 */
export interface OrderQuoteSnapshot {
  quote_type: QuoteType;
  /** Tilbudsnummeret ordren kom fra. */
  quote_no?: number | null;
  document: QuoteDocument | null;
  totals: QuoteTotals | null;
}

export interface Order {
  id: string;
  company_id: string;
  /** Løpenummer per selskap, fra 1000. Nummeret montøren skriver på bestillingen. */
  order_no: number;
  status: OrderStatus;
  title: string;
  /** Kort arbeidsbeskrivelse. Null når ingen har skrevet noe. */
  description: string | null;
  /** Hvem som skrev beskrivelsen: agenten eller et menneske. */
  description_source: "ai" | "manuell" | null;
  customer_name: string;
  customer_contact: string | null;
  customer_email: string | null;
  customer_phone: string | null;
  /** Adressen der jobben gjøres. */
  site_address: string | null;
  /** Kunden i registeret. Kundefeltene over er ordrens egne og står selv om kunden endres. */
  customer_id: string | null;
  /** Hvor ordren kom fra. Begge null for en ordre uten tilbud. */
  lead_id: string | null;
  draft_id: string | null;
  quote_type: QuoteType | null;
  /** Fastpris eller timer og materiell (0069). Null = ikke valgt. */
  order_type: OrderType | null;
  quote_snapshot: OrderQuoteSnapshot | null;
  /** Planlagt sum eks. mva: fra snapshotet, eller avtalt fastpris på en ordre uten tilbud. */
  planned_total: number | null;
  /** Eiendommen i Boligmappa, når brukeren har bekreftet den. */
  boligmappa_number: string | null;
  boligmappa_property: BoligmappaEigedom | null;
  created_by: string | null;
  /** Saksbehandler (0059). null: forslaget, den som opprettet ordren. */
  saksbehandler_id: string | null;
  /** Hovedansvarlig (0059). null: forslaget, den som opprettet ordren. */
  hovedansvarlig_id: string | null;
  created_at: string;
  updated_at: string;
  closed_at: string | null;
}

/**
 * En kontakt i kontaktregisteret — kunde, leverandør eller begge. Én rad per
 * kontakt per selskap; leads og ordrer peker hit via customer_id. Opprettes automatisk første gang et tilbud eller en
 * ordre har et navn eller en e-post vi ikke har sett før (lib/kunder/koble.ts).
 */
export interface Customer {
  id: string;
  company_id: string;
  name: string;
  contact: string | null;
  email: string | null;
  phone: string | null;
  website: string | null;
  /** Firma eller privatperson. */
  is_person: boolean;
  /** Hovedadressen. Fakturaadresse og oppdragsadresse: se lib/kunder/adresse.ts. */
  address: string | null;
  address2: string | null;
  postal_code: string | null;
  city: string | null;
  country: string;
  invoice_separate: boolean;
  invoice_address: string | null;
  invoice_address2: string | null;
  invoice_postal_code: string | null;
  invoice_city: string | null;
  invoice_country: string | null;
  site_separate: boolean;
  site_address: string | null;
  site_address2: string | null;
  site_postal_code: string | null;
  site_city: string | null;
  org_nr: string | null;
  notes: string | null;
  /** Kundenummeret: løpenummer per selskap fra 10000, satt av databasen (0057). Kan rettes for hånd. */
  customer_no: number;
  /** Kontakten er en kunde. Settes av seg selv når kontakten kobles til et tilbud eller en ordre. */
  is_customer: boolean;
  /** Kontakten er en leverandør. */
  is_supplier: boolean;
  /** Kundenummeret i PowerOffice Go, lagret etter første overføring. Gjelder bare for koblingen under. */
  accounting_customer_no: string | null;
  accounting_connection_id: string | null;
  created_at: string;
  updated_at: string;
}

/** Det brukeren bekreftet: adresse, enhet og matrikkel. */
export interface BoligmappaEigedom {
  boligmappaNumber: string;
  address: string | null;
  unitNumber: string | null;
  propertyType: string | null;
  cadastre: { knr?: string; gnr?: string; bnr?: string; fnr?: string; snr?: string } | null;
  /** Eiernavn fra Boligmappa. Mangler på ordrer bekreftet før feltet kom. */
  owners?: string[];
}

export interface OrderEvent {
  id: string;
  order_id: string;
  /** 'oppretta' | 'status' | 'redigert' — timer og faktura får egne senere. */
  kind: string;
  note: string | null;
  created_by: string | null;
  created_at: string;
}

// ---------------------------------------------------------------------------
// Grossistkatalog
// ---------------------------------------------------------------------------

/** En grossist selskapet handler hos: Onninen, Ahlsell, Solar … */
export interface Supplier {
  id: string;
  company_id: string;
  name: string;
  /** Vårt kundenummer hos grossisten. */
  customer_no: string | null;
  /** Grossistens organisasjonsnummer, fra varefila. */
  seller_id: string | null;
  active: boolean;
  last_import_at: string | null;
  last_import_status: "ok" | "feil" | null;
  last_import_note: string | null;
  created_at: string;
  updated_at: string;
}

export type FtpProtocol = "ftp" | "ftps" | "sftp";

/** FTP-oppsettet slik UI-et ser det — uten passord. `har_passord` sier om det finnes. */
export interface SupplierFtpPublic {
  supplier_id: string;
  protocol: FtpProtocol;
  host: string;
  port: number | null;
  username: string;
  har_passord: boolean;
  remote_path: string;
  varefil_pattern: string;
  rabattfil_pattern: string | null;
  auto_import: boolean;
  last_listing: { name: string; size: number; mtime: string | null }[] | null;
  last_fetch_at: string | null;
  last_fetch_status: "ok" | "feil" | "ingen_ny_fil" | null;
  last_fetch_note: string | null;
  last_varefil_name: string | null;
  last_varefil_mtime: string | null;
  last_rabattfil_name: string | null;
  last_rabattfil_mtime: string | null;
  /** Fakturafiler («autofakt»). Tomt mønster = av. */
  fakturafil_pattern: string | null;
  fakturafil_path: string | null;
  last_invoice_fetch_at: string | null;
  last_invoice_fetch_status: "ok" | "feil" | "ingen_ny_fil" | null;
  last_invoice_fetch_note: string | null;
}

export type ImportJobStatus = "koe" | "hentar" | "importerer" | "ferdig" | "feil";
export type ImportJobSource = "ftp" | "opplasting" | "script" | "nattjobb";

export const IMPORT_JOB_STATUS_LABELS: Record<ImportJobStatus, string> = {
  koe: "I kø",
  hentar: "Henter",
  importerer: "Importerer",
  ferdig: "Ferdig",
  feil: "Feil",
};

export const IMPORT_JOB_SOURCE_LABELS: Record<ImportJobSource, string> = {
  ftp: "FTP",
  opplasting: "Opplasting",
  script: "Script",
  nattjobb: "Nattjobb",
};

export interface ImportJob {
  id: string;
  company_id: string;
  supplier_id: string;
  source: ImportJobSource;
  status: ImportJobStatus;
  varefil_path: string | null;
  rabattfil_path: string | null;
  varefil_name: string | null;
  rabattfil_name: string | null;
  progress_done: number;
  progress_total: number | null;
  result: {
    linjer: number;
    nye: number;
    endra: number;
    utgaatte: number;
    ikkjeIFila: number;
    medRabatt: number;
    aktive: number;
    aatvaringar: string[];
    selger: string | null;
    prisdato: string | null;
    hoppaOver?: boolean;
  } | null;
  error: string | null;
  started_at: string | null;
  finished_at: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

/**
 * En vare i grossistkatalogen. Prisene appen bruker er per måleenhet
 * (list_price_per_unit, net_price_per_unit); list_price og
 * qty_per_price_unit er slik fila sa det, for sporbarhet.
 */
export interface SupplierItem {
  id: string;
  company_id: string;
  supplier_id: string;
  /** 0 ukjent, 1 elnr, 2 EAN, 3 fabrikant, 4 NRF, 9 tillegg. */
  item_kind: number;
  item_no: string;
  name: string;
  /** stk, m, l, kg. */
  unit: string;
  price_unit: string | null;
  qty_per_price_unit: number;
  list_price: number;
  list_price_per_unit: number;
  discount_group: string | null;
  discount_pct: number | null;
  net_price_per_unit: number | null;
  brand: string | null;
  product_type: string | null;
  stocked: boolean | null;
  sales_pack: number | null;
  block_no: string | null;
  gtin: string | null;
  active: boolean;
  price_date: string | null;
  imported_at: string;
}

// ---------------------------------------------------------------------------
// Timer og materiell på ordren
// ---------------------------------------------------------------------------

/** En timeføring. Navn og pris er kopiert fra timeprislista da den ble ført. */
export interface TimeEntry {
  id: string;
  company_id: string;
  /** Ordren timene er ført på. Null for interntid. */
  order_id: string | null;
  /** Den interne aktiviteten (0068). Satt for interntid, ellers null. */
  internal_activity_id: string | null;
  /** Montøren timene gjelder. */
  user_id: string;
  /** YYYY-MM-DD. */
  work_date: string;
  price_item_id: string | null;
  time_type_name: string;
  unit_price: number;
  hours: number;
  note: string | null;
  billable: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  /** Satt når timene er med på et overført fakturaforslag. Låst. */
  invoice_draft_id: string | null;
  /** UUID laget i montørappen — samme client_id igjen gir samme rad. */
  client_id: string | null;
}

/** manuell = ført i appen. faktura og pakkseddel kommer fra POGO i steg 3. */
export type MaterialSource = "manuell" | "faktura" | "pakkseddel";

/**
 * En materiellinje. Alt er kopiert inn i det den føres: linjen skal stå
 * selv om katalogen endres. sale_price = cost_price × (1 + markup_pct/100)
 * når kostprisen er kjent.
 */
export interface MaterialEntry {
  id: string;
  company_id: string;
  order_id: string;
  source: MaterialSource;
  supplier_item_id: string | null;
  item_no: string | null;
  name: string;
  unit: string;
  quantity: number;
  /** Kostpris per enhet eks. mva. Null for fritekst uten kostpris. */
  cost_price: number | null;
  markup_pct: number;
  /** Salgspris per enhet eks. mva. */
  sale_price: number;
  note: string | null;
  billable: boolean;
  registered_by: string | null;
  registered_at: string;
  updated_at: string;
  /** Satt når linjen kom fra en leverandørfaktura. Mengde og kost er låst. */
  invoice_line_id: string | null;
  /**
   * En manuell linje som en fakturalinje har gjort overflødig peker hit.
   * Linjen står igjen, men er ute av summene.
   */
  replaced_by: string | null;
  /** Satt når linjen er med på et overført fakturaforslag. Låst. */
  invoice_draft_id: string | null;
  /** UUID laget i montørappen — samme client_id igjen gir samme rad. */
  client_id: string | null;
  /** Bilen varen er tatt fra (0068). Uttaket står i stock_movements. */
  stock_location_id: string | null;
}

/** Det man kan føre interntid på: møte, kurs, lager. Styres av administrator. */
export interface InternalActivity {
  id: string;
  company_id: string;
  name: string;
  active: boolean;
  position: number;
  created_at: string;
}

export type StockLocationKind = "bil" | "lager";

/** En bil eller et lagerrom med beholdning. */
export interface StockLocation {
  id: string;
  company_id: string;
  /** Fra samme løpenummerserie som ordrene. Nummeret montøren skriver på bestillingen. */
  location_no: number;
  name: string;
  kind: StockLocationKind;
  reg_no: string | null;
  /** Montøren som kjører bilen. */
  user_id: string | null;
  note: string | null;
  active: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

/** inn = innkjøp eller påfyll, uttak = brukt på en ordre, justering = opptelling. */
export type StockMovementKind = "inn" | "uttak" | "justering";

export interface StockMovement {
  id: string;
  company_id: string;
  location_id: string;
  kind: StockMovementKind;
  supplier_item_id: string | null;
  item_no: string | null;
  name: string;
  unit: string;
  /** Pluss inn i bilen, minus ut. */
  quantity: number;
  cost_price: number | null;
  invoice_line_id: string | null;
  material_entry_id: string | null;
  note: string | null;
  created_by: string | null;
  created_at: string;
}

// ---------------------------------------------------------------------------
// Regnskapssystem og leverandørfakturaer
// ---------------------------------------------------------------------------

export type AccountingProvider = "poweroffice" | "tripletex";
export type AccountingEnv = "production" | "demo";
export type ConnectionStatus = "aktiv" | "feil" | "kopla_fra";

export const ACCOUNTING_PROVIDER_LABELS: Record<AccountingProvider, string> = {
  poweroffice: "PowerOffice Go",
  tripletex: "Tripletex",
};

/**
 * Koplinga slik UI-et ser den — uten client_key. Kolonnerettighetene i
 * 0035 gjør at nøkkelen aldri kan leses med brukerens sesjon.
 */
export interface AccountingConnectionPublic {
  id: string;
  company_id: string;
  provider: AccountingProvider;
  environment: AccountingEnv;
  status: ConnectionStatus;
  status_reason: string | null;
  sync_cursor: string | null;
  last_sync_at: string | null;
  last_sync_note: string | null;
  /** Produktkoder i regnskapssystemet per linjetype. Tom til noen setter dem. */
  product_map: ProductMap;
  settings: ConnectionSettings;
  created_at: string;
  updated_at: string;
}

/**
 * Produktene i regnskapssystemet som fakturalinjene skal gå på. Produktet
 * bærer salgskonto og mva-kode der — derfor må hver linje ha ett.
 */
export type ProductMapKey = "arbeid" | "materiell" | "fastpris" | "annet" | "akonto";

export type ProductMap = Partial<Record<ProductMapKey, string>>;

export const PRODUCT_MAP_LABELS: Record<ProductMapKey, string> = {
  arbeid: "Arbeid (timer)",
  materiell: "Materiell",
  fastpris: "Fastpris iht. tilbud",
  annet: "Annet",
  akonto: "A konto",
};

export interface ConnectionSettings {
  /** Bruk ordrenummeret som prosjektkode på salgsordren i regnskapssystemet. */
  project_per_order?: boolean;
  /**
   * Hent bare fakturaer ført på disse hovudbokskontoene (minst én linje i
   * intervallet). Mangler feltet, gjelder standarden: på, 4000–4999 —
   * varekjøp. Se lib/regnskap/kontofilter.ts.
   */
  account_filter?: { enabled: boolean; from: number; to: number };
}

export type InvoiceMatchStatus = "kopla" | "delvis" | "ukopla" | "ignorert";

export const INVOICE_MATCH_LABELS: Record<InvoiceMatchStatus, string> = {
  kopla: "Koblet",
  delvis: "Delvis koblet",
  ukopla: "Ukoblet",
  ignorert: "Ignorert",
};

export type InvoiceSource = "regnskap" | "ftp";

export interface SupplierInvoice {
  id: string;
  company_id: string;
  /** Kjelda: rekneskapssystemet (POGO) eller fakturafil frå grossisten (FTP). */
  source: InvoiceSource;
  connection_id: string | null;
  provider: AccountingProvider | null;
  /** FTP: grossisten fila kom frå. */
  supplier_id: string | null;
  file_id: string | null;
  /** Same faktura sett frå to kjelder: denne peikar på den fyrste og blir ikkje matcha. */
  duplicate_of: string | null;
  external_id: string;
  voucher_no: number | null;
  /** IncomingInvoice | IncomingCreditNote */
  voucher_type: string;
  invoice_no: string | null;
  voucher_date: string | null;
  due_date: string | null;
  supplier_external_id: string | null;
  supplier_no: string | null;
  supplier_name: string | null;
  supplier_org_nr: string | null;
  currency: string | null;
  net_amount: number | null;
  total_amount: number | null;
  references_found: string[];
  has_ehf: boolean;
  ehf_storage_path: string | null;
  ehf_parsed_at: string | null;
  parse_error: string | null;
  /** PDF-en slik den ligger i regnskapssystemet. Null når Go ikke har noen. */
  has_pdf: boolean;
  pdf_storage_path: string | null;
  doc_checked_at: string | null;
  /** Hovedbokskontoene bilaget er ført på. Tomt for fakturafiler fra grossist. */
  account_numbers: number[];
  match_status: InvoiceMatchStatus;
  order_id: string | null;
  /** Satt når hele fakturaen gikk til én bil (0068). */
  stock_location_id: string | null;
  line_count: number;
  matched_line_count: number;
  fetched_at: string;
  updated_at: string;
}

export type SupplierInvoiceFileStatus = "henta" | "lest" | "duplikat" | "feil";

export interface SupplierInvoiceFile {
  id: string;
  company_id: string;
  supplier_id: string;
  file_name: string;
  file_mtime: string | null;
  file_size: number | null;
  storage_path: string;
  format: "ehf" | "nelfo4" | null;
  status: SupplierInvoiceFileStatus;
  error: string | null;
  invoice_count: number;
  fetched_at: string;
  parsed_at: string | null;
  updated_at: string;
}

export interface SupplierInvoiceLine {
  id: string;
  company_id: string;
  invoice_id: string;
  line_no: string | null;
  item_no: string | null;
  gtin: string | null;
  name: string;
  description: string | null;
  quantity: number;
  unit: string;
  unit_price: number;
  line_total: number;
  vat_pct: number | null;
  order_reference: string | null;
  supplier_item_id: string | null;
  order_id: string | null;
  /** Bilen linjen er lagt på, i stedet for en ordre (0068). */
  stock_location_id: string | null;
  material_entry_id: string | null;
  status: InvoiceMatchStatus;
  created_at: string;
  updated_at: string;
}

// ---------------------------------------------------------------------------
// Fakturaforslag
// ---------------------------------------------------------------------------

/**
 * utkast   = laget av agenten, kan redigeres.
 * godkjent = et menneske har sett over. Kan angres til overføring.
 * overfort = ligger som ordreutkast i regnskapssystemet. Låst.
 * feil     = overføringen feilet. Kan prøves igjen.
 */
export type InvoiceDraftStatus = "utkast" | "godkjent" | "overfort" | "feil";

export const INVOICE_DRAFT_STATUS_LABELS: Record<InvoiceDraftStatus, string> = {
  utkast: "Utkast",
  godkjent: "Godkjent",
  overfort: "Overført",
  feil: "Feil ved overføring",
};

/**
 * «manuell»: en faktura uten ordre, med linjer et menneske har skrevet (0065).
 * «akonto»: en akontofaktura på en ordre, med beløpet et menneske har satt (0071).
 */
export type InvoiceStrategy = "fastpris" | "fastpris_med_tillegg" | "tid_og_materiell" | "manuell" | "akonto";

export const INVOICE_STRATEGY_LABELS: Record<InvoiceStrategy, string> = {
  fastpris: "Fastpris",
  fastpris_med_tillegg: "Fastpris med tillegg",
  tid_og_materiell: "Tid og materiell",
  manuell: "Manuell",
  akonto: "A konto",
};

/** Formen på linjene og kildene ligger i lib/faktura/typar.ts. */
export interface InvoiceDraft {
  id: string;
  company_id: string;
  /** Ordren fakturaen er laget fra. null: laget rett i fakturafanen (0065). */
  order_id: string | null;
  /** Bare for fakturaer uten ordre: tittel og kundefelt i ordrens form. */
  title: string | null;
  customer_name: string | null;
  customer_contact: string | null;
  customer_email: string | null;
  customer_phone: string | null;
  /** Én linje: «Storgata 12, 5003 Bergen». */
  customer_address: string | null;
  /**
   * Fakturakunden: den fakturaen sendes til (0058). Satt til ordrens kunde
   * når forslaget lages, og kan overstyres. null: ordren har ingen kunde i
   * registeret — da gjelder ordrens kundefelt.
   */
  customer_id: string | null;
  /**
   * Akontofaktura (0071): et beløp fakturert underveis. Lukker ikke ordren,
   * og trekkes fra på sluttfakturaen. akonto_no er løpenummeret på ordren.
   */
  is_akonto: boolean;
  akonto_no: number | null;
  status: InvoiceDraftStatus;
  strategy: InvoiceStrategy;
  lines: import("./faktura/typar").InvoiceLine[];
  totals: { subtotal: number; vat: number; total: number };
  invoice_text: string | null;
  customer_reference: string | null;
  notes: string[];
  questions: string[];
  ai_model: string | null;
  generated_at: string | null;
  approved_by: string | null;
  approved_at: string | null;
  transfer_provider: AccountingProvider | null;
  transfer_external_id: string | null;
  transfer_order_no: string | null;
  transfer_customer_no: string | null;
  transferred_at: string | null;
  transfer_error: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

// ---------------------------------------------------------------------------
// Dokumentasjon og Boligmappa
// ---------------------------------------------------------------------------

export type DocumentKind = "skjema" | "fil";
export type DocumentStatus = "utkast" | "ferdig";

export interface OrderDocument {
  id: string;
  company_id: string;
  order_id: string;
  kind: DocumentKind;
  template_key: string | null;
  template_version: number | null;
  title: string;
  data: Record<string, unknown>;
  status: DocumentStatus;
  storage_path: string | null;
  file_name: string | null;
  mime_type: string | null;
  pdf_path: string | null;
  signed_by: string | null;
  signed_name: string | null;
  signed_at: string | null;
  boligmappa_file_id: string | null;
  boligmappa_sent_at: string | null;
  boligmappa_error: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  /** Bildet hører til et notat på ordren (montørappen). */
  note_id: string | null;
  client_id: string | null;
  /** Montøren har bedt om godkjenning (0069). Skjemaet er utkast til noen signerer. */
  approval_requested_at: string | null;
  approval_requested_by: string | null;
  /** Signaturen som ble brukt da skjemaet ble godkjent. */
  signature_id: string | null;
  /** Forrige versjon, når dokumentet er en kopi av ett som alt var sendt. */
  copied_from: string | null;
  revision: number;
}

/** Ferdig tekst som settes inn i beskrivelsen på en ordre (0069). */
export interface OrderSnippet {
  id: string;
  company_id: string;
  name: string;
  text: string;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

/** Lagret signaturbilde (0069). Bildet hentes via /api/signaturer/{id}/bilde. */
export interface CompanySignature {
  id: string;
  company_id: string;
  name: string;
  title: string | null;
  user_id: string | null;
  image_path: string;
  mime_type: string;
  created_by: string | null;
  created_at: string;
}

/** Notat på ordren — fritekst fra montøren, ofte med bilder knyttet til. */
export interface OrderNote {
  id: string;
  company_id: string;
  order_id: string;
  user_id: string;
  text: string;
  client_id: string | null;
  created_at: string;
  updated_at: string;
  /** Når en annen enn forfatteren først så notatet (0080). Mangler før migrasjonen. */
  seen_at?: string | null;
  seen_by?: string | null;
}

/** Boligmappa-koplinga slik UI-et ser den — uten tokens. */
export interface BoligmappaConnectionPublic {
  environment: "production" | "staging";
  status: ConnectionStatus;
  status_reason: string | null;
  bm_user_name: string | null;
  bm_company_name: string | null;
  created_at: string;
}
