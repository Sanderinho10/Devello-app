# Sjekkliste — Yting (Devello-app)

Golv, ikkje tak. Kvart punkt: funn (med ID og tal), «OK — målt <kva>», eller
«ikkje målt — kvifor». Skil *fyrste lasting*, *navigasjon* og *data-vekst*.

## A. Måling (fase 0 + spesialist)

- A1 `npm run build`: storleik og «First Load JS» per rute; dei 10 største rutene.
- A2 Lighthouse desktop og mobil: lokalt (`npm run start` mot demo) og
  `https://app.devello.no/login` (berre GET). LCP, TBT, CLS, total bytes.
- A3 Innlogga mot demo (playwright i `funn/tmp/`): dashbord, leads-liste, eitt lead
  (DraftEditor), ordreliste, éin ordre (alle faner), kalender, timeregister,
  kontaktregister, selskap → innstillingar. Per side: TTFB, LCP, tal førespurnader,
  bytes, dei tregaste `/api/*`- og Supabase-kalla.
- A4 Tid på dei tunge handlingane: generere tilbod (AI), lage PDF, importere prisfil,
  eksport til POGO (demo), opplasting av vedlegg.

## B. Rendering og datahenting (Next 16 App Router)

- B1 Sider som hentar data i `useEffect` etter JS-lasting (fossefall) der ein
  server-komponent kunne henta før fyrste byte.
- B2 `"use client"` høgt i treet som dreg heile sida til klienten.
- B3 Sider som er dynamiske utan grunn; manglande `loading.tsx`/Suspense-grenser.
- B4 `proxy.ts`: kva gjer han per førespurnad (Supabase-kall? abonnementsoppslag?) —
  og køyrer han på statiske filer han ikkje treng?
- B5 Same data henta fleire gonger på éi side (layout + side + komponent).

## C. API-ruter

- C1 Sekvensielle `await` som kunne vore `Promise.all`.
- C2 N+1: spørjing per rad i løkkjer (ordrelinjer, timar, prisrader, kundar).
- C3 `select('*')` og nøsta `select` som hentar meir enn sida brukar.
- C4 Lister utan `limit`/paginering: ordrar, leads, timar, aktivitet, prisrader,
  kontaktar, lager, fakturagrunnlag.
- C5 `hentTilgang`/sesjon/selskapsoppsett slått opp fleire gonger per førespurnad.
- C6 Store svar utan komprimering eller med unødvendige felt.

## D. Database (`supabase-sql.md` §4–§6, prod read-only)

- D1 Framandnøklar og `company_id` utan indeks.
- D2 Policyar med `auth.uid()`/`auth_company_id()` per rad (bør vere `(select …)`).
- D3 Sekvensielle skanningar på store tabellar; `pg_stat_statements` topp 25.
- D4 Søk i prisrader og kontaktar: `ilike '%…%'` utan trigram-indeks? Fulltekst?
- D5 `get_advisors` performance — kvar linje vurdert.
- D6 Triggerar som gjer tungt arbeid per rad ved import.

## E. AI

- E1 Modell, `max_tokens`, temperatur per kall; kva brukaren ventar på.
- E2 Prompt-storleik: blir heile prislister/referansefiler sende? Henting av berre
  relevante rader?
- E3 Prompt-caching av faste delar (systemprompt, reglar, katalog).
- E4 Strøyming til UI; timeout, retry, avbrot.
- E5 Parallelle kall der det går; same kall gjentatt.

## F. Tunge jobbar

- F1 PDF: ny Chromium per førespurnad eller gjenbruk? Minne og tid på Railway.
- F2 Prisfil-/fakturafil-import: strøyming vs. alt i minnet, batch-insert vs. rad for rad.
- F3 Vedlegg og bilete (HEIC → JPEG): kvar blir det gjort, kor lang tid?
- F4 Nattjobben: tid og minne no; kva skjer med 20 kundar; køyrer han sekvensielt?
- F5 FTP-henting: tidsavbrot, parallellitet.

## G. Klient

- G1 Tunge bibliotek i klientbunten (parsarar, dato, ikon, editor) — dynamisk import?
- G2 Store komponentar (DraftEditor, Kalender, FakturaFane, Timeregister,
  MateriellFane): re-render per tastetrykk, manglande memo, lister utan
  virtualisering, dyre utrekningar i render.
- G3 Bilete og fontar: `next/image`, `next/font`, storleik under `public/`.
- G4 Polling/intervall som aldri stoppar.

## H. Hosting

- H1 Docker-bilete: storleik, `output: 'standalone'`, dev-avhengnader i prod,
  lag-caching.
- H2 Kaldstart og minne på Railway; region (EU?) mot Supabase-region.
- H3 `Cache-Control` på statiske filer og offentlege svar.
