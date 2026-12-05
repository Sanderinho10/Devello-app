---
name: utvikle
description: "Standard agentflyt for ALLE kodeendringar i Devello-app: utviklar → kodegranskar (loop til godkjent) → tryggleiksvakt (ved behov) → utviklingssjef → demotestar (test i Devello Demo) → jurist (ved behov) → klarsignal + LEVERING → prod med Sander sitt ja. Bruk ved «/utvikle», og automatisk når Sander eller Noah ber om ny funksjon, endring, fiks eller refaktorering."
argument-hint: "<kva som skal lagast eller endrast>"
effort: high
---

# /utvikle — agentflyt for kodeendringar i Devello-app

Du (hovudøkta) er **Utviklar** og **flytleiar**. Du kodar sjølv og sender arbeidet
gjennom portane. Portane er subagentar med ferske auge. Dei endrar ikkje koden din.

Oppgåve: `$ARGUMENTS` (tomt = det som nettopp blei bede om).

| Miljø | Supabase-ref | Bruk |
|---|---|---|
| **Devello Demo** | `tkhgyvgkfaxcjcurtgqz` | All utvikling og testing. Fritt fram. |
| **Prod** (app.devello.no) | `ufzpqztolqxcaumkipfk` | Lesing fritt. Skriving berre i steg 8, med ja. |

```
0  Forstå + branch + miljøsjekk
1  Utviklar: løysing + kode + sjølvkontroll
2  kodegranskar   ⇄ Utviklar   til GODKJENT  (maks 4 rundar)
3  tryggleiksvakt ⇄ Utviklar   berre om utløyst (maks 3 rundar)
4  utviklingssjef ⇄ Utviklar   alltid          (maks 3 rundar)
5  demotestar     ⇄ Utviklar   alltid          (maks 3 rundar)
6  jurist                      berre om utløyst
7  Klarsignal + LEVERING
8  Prod — berre etter Sander sitt «ja, prod»
```

**Omkøyringsregel:** Endrar du kode etter at ein port har godkjent, går deltaen
gjennom `kodegranskar` igjen, `tryggleiksvakt` om deltaen treff utløysarane, og
vidare frå porten som sende tilbake. Ingen kode når klarsignal utan å ha passert
alle portane i si noverande form.

**Flytstatus:** `node .claude/hooks/utviklingsflyt.mjs status <klar|venter|avbrote> "<grunn>"`
— `klar` ved klarsignal, `venter` når du må spørje Sander, `avbrote` ved «utan flyt».

## Absolutte reglar (gjeld kvar linje kode)

1. **Tenant-ID kjem alltid frå innlogga sesjon** (`sessionOr401` / `currentSession`),
   aldri frå request-body, URL eller modellen. Kvar spørjing med `supabaseAdmin()`
   har eksplisitt `company_id` frå sesjonen.
2. **Prisar kjem alltid frå `price_list_items` / grossistkatalogen.** Modellen
   leverer `price_item_id` + mengd. Koden slår opp og summerer (`computeTotals`).
3. **Aldri `Mail.Send`.** Appen lagar kladd i Outlook. Mennesket trykker send.
4. **Logg versjonar** (`draft_versions`) og bekrefta tilbod (`quote_references`).
5. **Rekneskapen bur i POGO/Tripletex.** Devello sender fakturaforslag og les koplingar — bokfører ikkje.
6. **Motoren (`agent/`, `devello-agent/`) er fasit.** Endrar oppgåva kva AI-en gjer,
   skal motoren endrast fyrst eller samstundes — aldri berre koden.

## Steg 0 — Forstå, branch, miljø

1. `node scripts/sjekk-miljo.mjs` → skal seie **Devello Demo**. Seier han PROD: stopp, sei frå.
   (Du får ikkje lese `.env*` — skriptet viser miljøet utan hemmelegheiter.)
2. Uklart krav som endrar kva du byggjer → spør éin gong, kort (`status venter` fyrst).
3. Formuler 2–5 **akseptkriterium**. Dei følgjer med til alle portar.
4. `git fetch origin` → `git switch -c <feat|fix>/<slug> origin/HEAD`. Aldri commit på prod-branchen.
5. Rører oppgåva VERN-filer (`src/lib/supabase/`, `src/proxy.ts`, `src/lib/api*.ts`,
   `src/lib/graph/`, `src/lib/billing/`)? Hooken spør Sander — sei kvifor i førevegen.

## Steg 1 — Utviklar

- Bottom-up: migrasjon → lib/API-rute → UI. Følg mønstra som finst (hooks i `src/lib/`,
  `sessionOr401`, éin knapp per modul med faner, generer → rediger → bekreft).
- **Next.js-versjonen har brytande endringar** — les `node_modules/next/dist/docs/`
  før du brukar eit API du ikkje har sett i repoet (sjå `AGENTS.md`).
- Ny migrasjon: neste ledige nummer `NNNN_namn.sql`, idempotent (`if not exists`),
  «kvifor»-kommentar øvst, ingen semikolon i kommentartekstar. Aldri endre ei køyrd migrasjon.
- Sjølvkontroll før kvar port: `npm run typecheck`, `npm run build`, og dei `npm run test:*`
  som dekkjer området. Raudt → fiks fyrst. Commit før kvar port.

## Steg 2 — kodegranskar (loop)

Subagent `kodegranskar` med oppgåva, akseptkriteria, branch, rundenummer (og frå
runde 2: førre notat + kva du endra). Fiks alle MÅ. Usamd: svar med bevis — granskar
avgjer. Etter 4 rundar: `status venter`, legg usemja fram i tre linjer.

## Steg 3 — tryggleiksvakt (berre om utløyst)

Køyr om diffen rører: auth/sesjon/tenant, `supabaseAdmin()`, RLS/migrasjonar med
policyar eller `SECURITY DEFINER`, API-ruter, Microsoft Graph/tokens, POGO/Tripletex,
Boligmappa, grossist-FTP, filopplasting/storage, montør-API-et (`/api/app/*`, Bearer-JWT),
e-post, `package.json`, logging av kundedata, eller ein ny tredjepart. Tvil → køyr.
Ikkje utløyst → `Tryggleik: – (<grunn>)`.

## Steg 4 — utviklingssjef (alltid)

Subagent `utviklingssjef`: kallarar, kontraktar (nettapp ⇄ API ⇄ montørapp),
motor-spegling, regresjon for kontor/montør/admin, migrasjon → deploy-rekkjefølgje.

## Steg 5 — demotestar (alltid)

Subagent `demotestar` med oppgåve, akseptkriteria, branch, rundenummer og
utviklingssjefen sine «Berørte flytar», «Krev etter merge» og «Manuell test».
Han synkar Devello Demo med branchen, køyrer appen lokalt mot demo og testar
ende-til-ende. `FEILA` → fiks → omkøyringsregelen → ny runde (maks 3).
`BLOKKERT` → `status venter`, sei kort kva som må til.

## Steg 6 — jurist (berre om utløyst)

Køyr om endringa: endrar kva data som blir henta frå kundens postkasse eller lagra,
legg til ein ny databehandlar (AI-API, e-post, integrasjon), endrar Microsoft-scopes,
rører pris/abonnement/fakturering av kundar, sender data til POGO/Tripletex/Boligmappa
på ein ny måte, eller endrar kva montørar/kontorbrukarar kan sjå. Ikkje utløyst →
`Jurist: – (<grunn>)`. Juridiske endringar er aldri implisitt godkjende.

## Steg 7 — Klarsignal + LEVERING

1. Push branchen og opne PR (aldri merge sjølv). `status klar "<tittel>"`.
2. LEVERING:

```
LEVERING — <tittel>
Agentflyt: Granskar ✓ (N) · Tryggleik ✓/–/⚠ · Utviklingssjef ✓ · Demotest ✓ (X/Y) · Jurist ✓/– · Juridisk endring: nei | JA
Branch: … · PR: …
Endra filer: …  ·  VERN-filer rørt: … / ingen
Migrasjonar: <nye filer> / ingen  ·  Nye miljøvariablar: <namn> / ingen
Testa i demo: <kort>  ·  Ikkje testa: <kva og kvifor> / –
Prod-plan (verifisert i demo):
1. Migrasjon <namn> → prod
2. Merge PR → Railway deployer app.devello.no
3. Railway-variablar: <namn> / ingen
4. Etterkontroll: <kva>
Klar for prod: svar «ja, prod».
```

Kort. Ingen prosessforteljing.

## Steg 8 — Prod (berre etter Sander sitt «ja, prod» i samtalen)

Hooken spør Sander på kvar prod-skriving — det er eit ekstra ja, ikkje ein erstatning
for «ja, prod». Rekkjefølgja er alltid den som er verifisert i demo:

1. **Migrasjonar:** sjekk `list_migrations` (prod) at ho ikkje alt er køyrd. Køyr med
   Supabase MCP `apply_migration` (`project_id: ufzpqztolqxcaumkipfk`, `name` = filnamnet
   utan `.sql`, `query` = filinnhaldet). Éi om gongen, i rekkjefølgje.
   **Blir `apply_migration` mot prod stoppa** (tryggleikssjekken i auto mode, eller nei i
   boksen): ikkje prøv på nytt med eit anna verktøy. Gi Sander éin SQL-blokk til
   SQL-editoren i prod, som køyrer migrasjonen **og** registrerer han i same transaksjon —
   ein migrasjon køyrd utan registrering ser ut som han manglar i prod for alle sjekkar:
   ```sql
   begin;
   -- heile innhaldet i supabase/migrations/NNNN_namn.sql her
   insert into supabase_migrations.schema_migrations (version, name)
   values (to_char(now() at time zone 'utc', 'YYYYMMDDHH24MISS'), 'NNNN_namn')
   on conflict (version) do nothing;
   commit;
   ```
   Inneheld migrasjonen `concurrently` (kan ikkje køyre i transaksjon): ta `begin`/`commit`
   bort og registreringa som eiga spørjing etterpå.
2. **Verifiser skjemaet** med lesande SQL (kolonnar/funksjonar finst) **og** at namnet står i
   `list_migrations` (prod). Manglar registreringa: gi Sander `insert`-linja over.
3. **Merge PR-en** (GitHub). Railway deployer prod-branchen (`claude/tilbudsagent-produktbyggspec-v2-xj6tvj`, standardbranchen på GitHub) til app.devello.no.
4. **Nye miljøvariablar** i Railway: be Sander leggje dei inn — du ser dei aldri.
5. **Etterkontroll:** Railway-loggar (`railway logs`) og lesande SQL. Feil → sei frå
   med ein gong og føreslå tilbakerulling (Railway: førre deploy; skjema: ny migrasjon).
6. Rapporter i éi linje per steg.

## Unntak

- Rein Q&A, lesing, diagnose → ingen flyt.
- «utan flyt» / «hurtig» → `status avbrote "…"`, jobb vanleg. Sjølvkontroll og vern gjeld framleis.
