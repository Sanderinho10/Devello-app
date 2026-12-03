# Avviksregister — Devello AS

Internt. Alle avvik som gjeld tryggleik og personvern skal stå her, også dei som ikkje
blir varsla. Rutinen står i [rutine-tryggleikshendingar.md](rutine-tryggleikshendingar.md).
Ny oppføring: neste nummer, same felt. Lukka avvik blir ståande.

| Nr. | Oppdaga | Kva | Status | Ansvarleg |
|---|---|---|---|---|
| 2026-001 | 2026-12-02 | `sok_referanser` og `prisrad_bruk` var opne for `anon`/`authenticated` | Lukka 2026-12-03 | Sander |
| 2026-002 | 2026-12-03 | Ingen databehandlaravtale med Star Elektro AS | Ope | Noah |
| 2026-003 | 2026-12-03 | Rotårsak til 2026-001: nye funksjonar i `public` får automatisk tilgang for `anon`/`authenticated` | Lukka 2026-12-03 | Sander |

---

## 2026-001 — Opne databasefunksjonar

- **Oppdaga:** 2026-12-02, under samanlikning av prod og Devello Demo.
- **Kva:** `sok_referanser` og `prisrad_bruk` (begge `SECURITY DEFINER`, utan sjekk av kven
  som spør) kunne køyrast av `anon` og `authenticated` med ein vilkårleg selskaps-id.
- **Periode:** 2026-08-16 til 2026-12-03. Stengd med `0073` (`prisrad_bruk`) og `0074`
  (`sok_referanser`, prod kl. 21:58).
- **Data:** 83 rader i `quote_references` (Star Elektro AS 50, Star Elektro AS DEMO 33):
  tilbodslinjer, prisar, føresetnader, anonymisert e-posttekst. `prisrad_bruk`: berre
  prisrad-id, tal og dato.
- **Spor av bruk** (`pg_stat_statements`, nullstilt 2026-08-14 23:10, 0 kasta ut, henta
  2026-12-03 22:04):

  | Funksjon | `service_role` | `postgres` | `anon` | `authenticated` |
  |---|---|---|---|---|
  | `sok_referanser` | 232 | 8 | **0** | **0** |
  | `prisrad_bruk` | 17 | 5 | **0** | **0** |

- **Vurdering:** Tryggleiksmangel (art. 32). Ingen påvist uautorisert tilgang. Ikkje brot
  etter art. 4 nr. 12. Full vurdering: [2026-12-03-open-sok-referanser.md](2026-12-03-open-sok-referanser.md).
- **Varsling:** Ikkje varsla. Sander 2026-12-03: Star Elektro er pilotkunde, og det er ingen
  spor av bruk utanfrå. Datatilsynet: ikkje Devello si plikt (behandlingsansvarleg melder).
- **Oppfølging:** `prisrad_bruk` er kalla 17 gonger av `service_role`, men finst ikkje i
  repoet. Finn kva som kallar han (script, nattjobb, anna repo) før han eventuelt blir sletta.

## 2026-002 — Manglande databehandlaravtale

- **Kva:** Devello behandlar personopplysningar på vegner av Star Elektro (e-post frå kundane
  deira, tilbod, ordrar) utan skriftleg databehandlaravtale (art. 28 nr. 3).
- **Tiltak:** Noah lagar avtale med Star Elektro. Ta med punktet om varsling av avvik (utkast i
  del D i vurderinga for 2026-001). **Må vere på plass før kunde nummer to.**

## 2026-003 — Standardtilgang på nye funksjonar

- **Kva:** Supabase gir `anon` og `authenticated` `execute` på nye funksjonar i `public`.
  Migrasjonane har berre gjort `revoke … from public`. Ein ny `SECURITY DEFINER`-funksjon
  blir difor open frå start, slik 2026-001 oppstod.
- **Tiltak:** `0075` endrar standardtilgangane for funksjonar `postgres` lagar, så nye
  funksjonar er stengde til dei blir opna med vilje: (1) `anon` og `authenticated` ut av
  standarden i `public`, (2) PUBLIC ut av `postgres` sin globale standard, som gjeld alle
  skjema. Funksjonar som finst er urørte. Gjennom `/utvikle`-flyten.
- **Lukka:** 2026-12-03. `0075` køyrd i Devello Demo (CLI) og i prod for hand i
  SQL-editoren av Sander. Verifisert i prod kl. 22:35: `postgres` sin funksjonsstandard er
  globalt berre eigaren og i `public` eigar + `service_role`. Tilgangane på alle 3 491
  eksisterande funksjonar er uendra (same hash før og etter), standarden for tabellar og
  sekvensar er uendra, og `auth_company_id()` verkar for innlogga brukarar. I demo er det
  prøvd at ein ny `SECURITY DEFINER`-funksjon utan grant blir nekta for `anon` og
  `authenticated` (42501) og verkar for `service_role`.
- **Blir «Attende»-kommandoane i `0075` nokon gong køyrde, er avviket ope att.**
- **Står att:** funksjonar `supabase_admin` lagar i `public` (utvidingar, i dag `pg_trgm`)
  blir framleis oppretta opne — den standarden kan ikkje `postgres` endre. Standarden for
  tabellar og sekvensar er uendra (RLS er sperra der).
