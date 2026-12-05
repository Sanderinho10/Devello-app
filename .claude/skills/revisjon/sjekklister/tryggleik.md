# Sjekkliste — Tryggleik (Devello-app)

Golv, ikkje tak. Kvart punkt skal ha eit svar i funn-fila: funn (med ID), «OK —
sjekka <kvar>», eller «ikkje verifisert — kvifor». Punkt merkt ★ er kjende svake
punkt frå kartlegginga 2026-12-05 og skal alltid ha konkret svar.

## A. API-ruter (`src/app/api/**/route.ts`) — tabell per rute og metode

| Rute | Metode | Sesjon (`sessionOr401` / `currentSession` / Bearer / ingen) | Abonnement (402) | Rolle | `company_id` frå | Klient (brukar / `supabaseAdmin()`) | Validering | Feilsvar |

- A1 ★ Ruter **utan** sesjonssjekk: `auth/lenke`, `auth/lenke/bruk`,
  `onboarding/check-org`, `onboarding/register`, `partners`, `invitations/aktiver` —
  og alle andre du finn. For kvar: kva kan ein anonym `curl` få til? (Enumerere
  e-postar/org.nr.? Lage selskap? Bli medlem av eit selskap? Logge inn som andre?)
- A2 ★ Tenant-isolasjon (IDOR): for **kvar** rute som brukar `supabaseAdmin()` —
  blir kvar spørjing filtrert på `session.companyId`, òg ved oppslag på ID frå
  URL/body (`/orders/[id]`, `/customers/[id]`, `/drafts/[id]`, `/leads/[id]`,
  `/price-lists/[id]`, `/fakturaer/[id]`, `/lager/…`, `/timer/…`, `/signaturer/…`,
  `/reference-quotes/…`)? Les heile kjeda; eitt manglande `.eq('company_id', …)` i
  ein `update`/`delete` er Kritisk.
- A3 ★ Roller: kva kan ein **montør** gjere via API-et som berre kontor/admin skal
  (medlemmer, roller, priser, fakturagrunnlag, rekneskapssynk, innstillingar,
  abonnement)? Blir rolla sjekka server-side, eller berre skjult i UI?
- A4 ★ Devello-admin (`src/lib/devello-admin.ts`, `/api/devello/*`, `/devello`-sider):
  kva avgjer at ein er Devello-admin? Hardkoda e-post? Kan det forfalskast?
  Kan ein vanleg kunde nå ei admin-rute?
- A5 Abonnementssperra: gjeld 402 på alle ruter som skal ha det? Kva ruter har
  `utenAbonnement: true`, og er det rett?
- A6 ★ `errorResponse` sender `err.message` til klienten: kva kan lekke (SQL-feil,
  tabellnamn, Graph/POGO-feilmeldingar med ID-ar, stiar)?
- A7 Inputvalidering: UUID-format, lengder, tal (pris, rabatt, timar ≥ 0, maks),
  datoar, e-post, enum-verdiar — zod eller handskrive? Mass assignment (body
  spreidd rett inn i `update` — kan ein setje `company_id`, `role`, `status`)?
- A8 Rate-limit: innlogging, magisk lenke, registrering, invitasjon, `tilbakemelding`,
  AI-kall (kostnad!) — finst noko?
- A9 CSRF: cookie-sesjon + POST/PUT/DELETE — sjekkar Next/`proxy.ts` `Origin`?
  Server actions?
- A10 Logging: `console.log` med e-postinnhald, kundedata, tokens, Graph-svar?
  (Railway-loggar er lesbare for alle med tilgang.)

## B. Montør-API (`/api/app/*`) og push

- B1 ★ Bearer-validering: blir JWT verifisert mot Supabase (`getUser`), ikkje berre
  dekoda? Utgått token? Token frå eit anna Supabase-prosjekt?
- B2 Kvar `company_id`/`user_id` kjem frå (tokenet, ikkje body). Kan ein montør sjå
  andre montørar sine timar, eller ordrar han ikkje er tildelt — og er det meint?
- B3 `push-token`: kan ein registrere sitt token på ein annan brukar (få deira varsel)?
- B4 Samsvar med `docs/montorapp-api.md` — endepunkt som finst men ikkje er
  dokumenterte (og omvendt).

## C. Database — RLS, RPC, storage (`supabase-sql.md`, levande prod-skjema)

- C1 ★ Tabellar utan RLS i `public` (§1); RLS på men 0 policyar (OK om berre
  `supabaseAdmin()` brukar tabellen — stadfest).
- C2 ★ Policyar (§2, §17): kvar `USING (true)`, kvar policy utan tenantfilter, kvar
  skrivande policy for `authenticated`. Matrise: anon kan … / authenticated kan …
- C3 ★ Privilegie-eskalering: kan ein brukar endre eiga rolle, `company_id`, eller
  leggje seg inn i eit anna selskap via `profiles`/medlemskap/`invitations`?
  Triggerar på registrering (§8) — kva frå `raw_user_meta_data` blir stolt på?
- C4 SECURITY DEFINER (§3, §14): `search_path` sett, `EXECUTE` revokert frå
  `anon`/`public`/`authenticated` der det ikkje trengst. Avvik 2026-001/-003 er
  lukka — stadfest at **nye** funksjonar sidan 0075 òg er stengde
  (standardtilgangen), og at `auth_company_id()` er trygg (fleire medlemskap?).
- C5 Storage (§7): bøtter med vedlegg, dokumentasjon, bilete, PDF-ar, prisfiler,
  fakturafiler, logo — private? Sti bunden til selskap? Signerte URL-ar: levetid,
  kven kan be om kva, sti-traversering.
- C6 Views (§9) med `security_invoker`; kolonne-privilegium (§15).
- C7 `get_advisors` security — kvar linje vurdert.
- C8 Demo = prod (§18): avvik i policyar/funksjonar er eit funn.
- C9 `prisrad_bruk` (17 kall frå `service_role`, finst ikkje i repoet): kven kallar?
  (Annan klient? Gamal kode i drift? Montørappen?)

## D. Autentisering og sesjon

- D1 ★ Magisk lenke / eingongslenke (`auth/lenke`, `auth/lenke/bruk`): token-
  entropi, utløp, eingongsbruk (atomisk), binding til e-post, open redirect i
  `next`/`redirect`-parameter, enumerering (ulikt svar for kjend/ukjend e-post).
- D2 Invitasjonar (`invitations`, `invitations/aktiver`, `/invitasjon`): kan ein
  invitasjon brukast av ein annan e-post enn den inviterte? Fleire gonger? Kan ein
  invitere seg sjølv som admin i eit anna selskap?
- D3 Registrering (`onboarding/register`, `check-org`, `/registrer`): kan ein ta
  over eit eksisterande org.nr./selskap? Kva hindrar duplikatselskap og spam?
- D4 `proxy.ts`: kva ruter er unnatekne innloggingssjekken (matcher)? Kan ein nå
  ei side ved å leggje på `/`, endre case, eller `_next`-triks?
- D5 Supabase Auth-konfig (§16): leaked-password, passordlengd, e-postbekrefting,
  redirect-URL-liste, site-URL, OTP-levetid.
- D6 Utlogging, passordbyte (`/nytt-passord`): krev gamalt passord / gyldig
  recovery-token? Blir andre sesjonar ugyldige?

## E. Integrasjonar og tokens

- E1 ★ Microsoft Graph: scopes (aldri `Mail.Send` — stadfest i kode og i
  `docs/azure-app-registration.md`), kvar access/refresh-token blir lagra
  (kryptert? kolonne lesbar for `authenticated`?), `state` i OAuth-callback
  (CSRF/kontokopling), kva postkasse tokenet blir knytt til, kva skjer ved
  fråkopling (blir token sletta/revokert?).
- E2 ★ Ingen kodesti kan sende e-post: grep etter `sendMail`, `/send`, `Mail.Send`,
  SMTP, Resend o.l. — utover det som er dokumentert i `docs/smtp-oppsett.md`
  (systemepost frå Supabase Auth). Kladdar: kan AI-en leggje til mottakarar
  brukaren ikkje valde?
- E3 Boligmappa: OAuth `state`, token-lagring, staging vs. prod-URL i kode.
- E4 PowerOffice Go: klientnøklar per selskap — lagra kvar, lesbare for kven?
  Demo-URL (`goapi.poweroffice.net/Demo/`) vs. prod — kan demo nokon gong treffe
  prod-nøklar eller omvendt? Idempotens på eksport (dobbel faktura)?
- E5 Grossist-FTP/SFTP: passord lagra kvar? Host-nøkkel verifisert (SFTP)? Kan ein
  kunde peike FTP-host mot interne adresser (SSRF frå Railway)?
- E6 Alle utgåande HTTP-kall der URL/host kjem frå brukar eller data: SSRF.

## F. AI (Claude) og prompt-injeksjon

- F1 ★ Innkomande e-post, vedlegg og referansefiler blir lese av AI-en: kva verktøy
  har modellen (`src/lib/claude/`)? Kan innhald i ein e-post få han til å (a) lese
  data frå eit anna selskap, (b) endre priser/rabattar utover reglane, (c) leggje
  lenker/mottakarar i kladdar, (d) lekke systemprompt eller andre kundar sine data?
  Les verktøydefinisjonane og kva ID-ar dei tek.
- F2 Blir tenant-ID sett av **koden** i kvart verktøykall, aldri av modellen?
- F3 Utdata frå AI-en: blir det rendra som HTML (XSS) i DraftEditor, PDF eller kladd?
- F4 Kostnadsangrep: kan ein ekstern sende 1 000 e-postar og få 1 000 Claude-kall?
  Grenser per selskap/døgn?
- F5 Kva kundedata går til Anthropic (persondata, org.nr., prisar) — samsvar med
  personvernerklæring og databehandlaravtale (avvik 2026-002, ope)?

## G. Filer, PDF og parsarar

- G1 Opplasting (vedlegg, prisfiler, referansefiler, fakturafiler, logo, HEIC):
  type/storleik validert server-side, filnamn sanert, lagra under rett selskap.
- G2 Parsarar (`@kenjiuno/msgreader`, Excel/CSV, EHF/XML, NELFO, PDF): XXE i XML,
  zip-bomber, svært store filer (40 MB-taket), prototypeforureining.
- G3 ★ PDF med Chromium: blir brukarstyrt HTML rendra (XSS → SSRF via Chromium mot
  interne adresser / `file://`)? Køyrer Chromium med `--no-sandbox`? JS slått av?
- G4 SVG/HTML-opplasting som blir servert same-origin (stored XSS).

## H. Frontend

- H1 `dangerouslySetInnerHTML`, `innerHTML`, markdown-rendering — sanert?
- H2 `href` frå data (`javascript:`), open redirect etter innlogging.
- H3 Hemmelegheiter i klientbunten: `grep -rE "service_role|sk-ant-|SUPABASE_SERVICE|POWEROFFICE|client_secret" .next/static`
  etter build. Berre `NEXT_PUBLIC_*` skal vere der.
- H4 Source maps i prod (`productionBrowserSourceMaps`).
- H5 `NEXT_PUBLIC_*`-variablar: inneheld nokon noko som ikkje skal vere offentleg?

## I. Headers, hosting, Docker

- I1 ★ `next.config.ts` har ingen `headers()`: tilrå HSTS, `nosniff`,
  `Referrer-Policy`, `Permissions-Policy`, `frame-ancestors 'none'`, og ein CSP
  (start med `Report-Only`) som fungerer med Supabase, Microsoft-innlogging og
  det appen faktisk lastar. Mål med `curl -sI https://app.devello.no/login`.
- I2 Cookies: `Secure`, `HttpOnly`, `SameSite` på Supabase-sesjonen.
- I3 Dockerfile: køyrer som root? `npm ci` med dev-avhengnader i prod-biletet?
  `.dockerignore` (kjem `.env*`, `.git`, `prover/`, `evaluering/` inn i biletet)?
- I4 Railway: kven har tilgang, er cron (nattjobb) og web skilde? (Rapporter det
  du ikkje kan sjå som «ikkje verifisert».)

## J. Avhengnader

- J1 `npm audit` — kvar Kritisk/Høg: er sårbar kodesti i bruk?
- J2 Next 16 / React 19 / supabase-js / `@supabase/ssr` / Anthropic SDK — kjende
  sårbarheiter i versjonane som er låste?
- J3 Pakkar som berre køyrer på server men ligg i klient-avhengnader, og omvendt.

## K. Hemmelegheiter og historikk

- K1 ★ `git log --all --diff-filter=A --name-only | grep -E '\.env|prover/|gullsett'` —
  har hemmelegheiter eller kundedata vore committa? `git log -p --all -S 'sk-ant-'`,
  `-S 'service_role'`, `-S 'eyJhbGci'` (JWT), `-S 'client_secret'`.
- K2 Kundedata i repoet: `evaluering/`, `prover/`, `agent/`, `devello-agent/`,
  `docs/` — namn, e-post, telefon, adresser, prisar frå Star Elektro?
- K3 `scripts/`, `supabase/seed*.sql` — hardkoda passord/nøklar? Prod-vakt i
  `seed-demo.sql` og `demo-brukarar.mjs` held?
- K4 Kopiar av repoet utanfor (`OneDrive/AI/02_Devello`, worktrees) med `.env*`.

## L. Agentflyten sjølv (`.claude/`)

- L1 `hooks/vern.mjs`: omgåing med `\`-stiar, case, `..`, symlinkar, `tee`/`sed -i`/
  `cp`/`node -e`/PowerShell; nye MCP-verktøy; andre Supabase-ref. `--sjolvtest` grøn.
- L2 `settings.json`: deny for `.env*`, ask for prod; hooks med rett sitering.
- L3 Agentfiler og skillar: noko som kan tolkast som løyve til å skrive til prod,
  sende e-post, eller hoppe over demotesten?
- L4 Lekk pakka noko (nøklar, kundedata, prosjekt-ref som ikkje bør vere i git)?

## M. Kjent / avventar avgjerd (ikkje nye funn — nemn éin gong)

Avvik 2026-002 (databehandlaravtale med Star Elektro, Noah). Lukka avvik 2026-001
og 2026-003 — berre stadfest at fiksen held.
