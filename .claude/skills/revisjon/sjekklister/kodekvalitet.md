# Sjekkliste — Kodekvalitet (Devello-app)

Golv, ikkje tak. Kvart punkt: funn (med ID og fil:linje), «OK — sjekka <kvar>»,
eller «ikkje verifisert — kvifor».

## A. Typar og kompilator

- A1 `npm run typecheck` reint? Tal feil.
- A2 `as`-castar, `!` på Supabase-svar, `@ts-expect-error`, `eslint-disable` — tal
  og dei farlegaste.
- A3 `src/lib/types.ts` mot levande skjema (`supabase-sql.md` §11): kolonnar som
  ikkje finst, nullbarheit som ikkje stemmer, enum-verdiar som manglar.
- A4 `npm run lint`: verkar han (Next 16 har fjerna `next lint`)? Finst ESLint-konfig?

## B. Struktur og duplisering

- B1 Same mønster i 125 ruter (sesjon, validering, feilsvar) — kor mange variantar?
- B2 Pengeutrekning (sum, MVA, rabatt, påslag, avrunding) — éin stad eller fleire
  (tilbod, ordre, faktura, PDF, POGO-eksport)? Gir dei same svar?
- B3 Filer over 400 linjer: ansvar, naturlege snitt, risiko ved endring.
- B4 Mapper i rota (`agent/`, `devello-agent/`, `montor/`, `design/`, `evaluering/`,
  `prover/`, `referanseliste.patch`, `Agentgap_og_referanseliste.md`) — i bruk, dokumenterte, eller rest?
- B5 `src/lib/`-grenser: forretningslogikk i komponentar/ruter som burde vore i lib.

## C. Korrektheit

- C1 ★ Pengar: flyttal vs. heiltal (øre), avrunding per linje vs. total, negative
  beløp, rabatt over 100 %, MVA-satsar.
- C2 ★ Tid: Europe/Oslo vs. UTC i timeføring, perioder, kalender, nattjobb,
  fakturadato; sommartid; timar over midnatt.
- C3 Rase-tilstandar: dobbeltklikk (lag ordre, send til rekneskap, godkjenn timar),
  tilbodsnummer-sekvens, nattjobb samtidig med brukar, to faner.
- C4 Idempotens mot integrasjonar (POGO, Boligmappa, Graph-kladd): blir det dobbelt
  ved retry?
- C5 `useEffect` utan opprydding/med manglande avhengnader; stale state.
- C6 Supabase-`error` som ikkje blir sjekka; feil som blir svelgde.

## D. Feilhandtering og logging

- D1 `errorResponse`/feilsvar: konsistent format? Lekk interne detaljar (→ tryggleik)?
- D2 Integrasjonsfeil: blir brukaren fortalt kva som skjedde, og blir det logga
  nok til å feilsøkje (utan persondata)?
- D3 `console.log` i produksjonskode — tal, og kva som blir logga.

## E. Død kode og avhengnader

- E1 `knip`/`depcheck` verifisert manuelt: ubrukte filer, eksportar, ruter, pakkar.
- E2 Ruter/sider som ingen lenkjer til (utanom redirects).
- E3 Kommentarar og docs som ikkje stemmer med koden (`docs/montorapp-api.md`,
  `docs/produksjonsoppsett.md`).

## F. Testar og CI

- F1 Kva dei 27 `test:*`-skripta dekkjer; køyrer dei grønt (baseline)?
- F2 Dei 10 viktigaste tinga utan test (pengeutrekning, tilgang, tenant-filter,
  perioder, nummerering, POGO-mapping).
- F3 Ingen CI: kva minste oppsett gir mest (typecheck + build + reine testar på PR)?
- F4 Playwright-røyktest mot demo: kva flyt, med prod-vakt.

## G. Migrasjonar og database

- G1 Alle migrasjonsfiler registrerte i `schema_migrations` (§18)? Nummerkollisjonar?
- G2 Idempotente migrasjonar (`if not exists`)? Destruktive utan sikring?
- G3 Demo = prod (§18).

## H. Konvensjonar

- H1 Språk (norsk/engelsk) i kode, ruter og UI — konsekvent nok?
- H2 Namn på ruter og mapper; redirects-lista i `next.config.ts` — kan noko ryddast?
- H3 Next 16-avvik frå `AGENTS.md` (gamle API-ar som er fjerna eller endra).
