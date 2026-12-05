# Demomiljø — Devello Demo

All utvikling og testing skjer mot **Devello Demo**, aldri mot prod. Prod har
Star Elektro sine ekte postkassetokens, prisrader og ordrar.

| | Supabase-ref | Region | Brukt av |
|---|---|---|---|
| **Devello Demo** | `tkhgyvgkfaxcjcurtgqz` | Stockholm | Lokal utvikling, agentane, demotestar |
| **Prod** | `ufzpqztolqxcaumkipfk` | Stockholm | app.devello.no (Railway) |

Demo er bygd frå migrasjonane `0001`–`0072` og samanlikna med prod 2026-12-02:
alle 735 kolonnar, 51 tabellar, 41 policyar, 26 triggerar og 7 bøtter er like.

## Kom i gang (ny utviklar)

```powershell
git clone https://github.com/Sanderinho10/Devello-app.git
cd Devello-app
npm install
npm run install:chromium
copy .env.example .env.local      # fyll inn — sjå under
npx supabase login
npx supabase link --project-ref tkhgyvgkfaxcjcurtgqz
node scripts/demo-brukarar.mjs    # lagar testbrukarar om dei manglar, skriv TEST_* i .env.local
node scripts/sjekk-miljo.mjs      # skal seie «Devello Demo ✓»
npm run dev
```

`.env.local` (aldri i git, aldri prod-nøklar):

- `NEXT_PUBLIC_SUPABASE_URL=https://tkhgyvgkfaxcjcurtgqz.supabase.co`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` og `SUPABASE_SERVICE_ROLE_KEY`: frå Devello Demo → Project Settings → API Keys
- `ANTHROPIC_API_KEY`: eigen nøkkel per utviklar, med forbruksgrense
- `POGO_APPLICATION_KEY` / `POGO_SUBSCRIPTION_KEY`: **tomme**. Berre `POGO_DEMO_*`
- `BOLIGMAPPA_ENV=staging`
- `RESEND_API_KEY`: tom (ingen e-post ut frå demo)

Opne `.env.local` med Notepad, ikkje `Set-Content -Encoding utf8` (BOM gir «Invalid supabaseUrl»).

## Innhald i demo

- **Demo Elektro AS** (`d0000000-0000-0000-0000-000000000001`), modular `tilbud` + `ordre`,
  prisliste med punktpris, materiell og timepris.
- `kontor@demo-elektro.test` (admin) og `montor@demo-elektro.test` (montør).
  Passorda ligg berre i `.env.local` som `TEST_PASSWORD`/`TEST_PASSWORD_2`.
- Testleads: `devello-agent/leads/innkommende/lead-01/02/03` med fasit i `LES_MEG.md`.

Nullstille seed (idempotent): `npx supabase db query --linked -f supabase/seed-demo.sql`
→ `node scripts/demo-brukarar.mjs`.

## Integrasjonar i demo

| Integrasjon | I demo |
|---|---|
| Microsoft 365 | Testpostkasse i Devello sin eigen tenant. Aldri ein kunde sin postkasse |
| PowerOffice Go | `goapi.poweroffice.net/Demo/…` med `POGO_DEMO_*` |
| Boligmappa | `BOLIGMAPPA_ENV=staging` |
| Grossist-FTP | Testfiler i `prover/` (ikkje i git). Aldri live-FTP med ein kunde sine nøklar |
| E-post (Resend) | Av |
| Nattjobb | Ikkje planlagt i demo. Køyr `npm run nattjobb` for hand ved behov |

## Nye migrasjonar

1. Ny fil `supabase/migrations/NNNN_namn.sql` (neste nummer), idempotent.
2. Demo: `npx supabase db push --remote` (CLI-en lenka til demo).
3. Prod: etter grøn demotest og Sander sitt ja — Supabase MCP `apply_migration`
   (`name` = filnamnet utan `.sql`), **før** PR-en blir merga (Railway deployer standardbranchen `claude/tilbudsagent-produktbyggspec-v2-xj6tvj`).

CLI v3 køyrer mot lokal stack som standard — bruk `--remote` for det lenka prosjektet.
CLI-en køyrer utan `extensions` i søkestien: skriv `extensions.gen_random_bytes(…)` osb.

**Nye funksjonar er stengde som standard (frå `0075`).** Ein funksjon som postgres lagar
i `public` får ikkje lenger `execute` til `anon`, `authenticated` eller PUBLIC av seg sjølv —
berre `service_role` og eigaren.
- Skal innlogga brukarar nå funksjonen, må migrasjonen ha
  `grant execute on function … to authenticated`. Det gjeld RLS-policyar og direkte kall, og
  òg når funksjonen står i ein kolonne-default, ein check, ei generert kolonne eller eit view
  som innlogga brukarar treff. Gløymer du det, feilar spørjinga med
  «permission denied for function» — test i demo.
- Triggerfunksjonar og funksjonar som berre service role kallar treng ingen grant.
- PUBLIC-delen gjeld alle skjema, ikkje berre `public`. I eit nytt, eige skjema får berre
  eigaren `execute`: der må òg `service_role` ha eigen grant. Supabase sine eigne skjema
  (t.d. `storage`) har eigne standardar som `0075` ikkje rører.
- Ein auth-hook må ha `grant execute … to supabase_auth_admin`, uansett skjema.
- Funksjonar som fanst før `0075` er urørte. `drop` + `create` gir ny funksjon med ny standard,
  så ein RLS-hjelpar som blir laga på nytt må få granten sin att.
- Utvidingar eigd av `supabase_admin` følgjer framleis Supabase sin standard (opne). Installer
  utvidingar `with schema extensions`, aldri i `public`.
- Attende: `alter default privileges for role postgres grant execute on functions to public`
  og `alter default privileges for role postgres in schema public grant execute on functions to anon, authenticated`.

## Kjende avvik mellom repo og prod (2026-12-02)

- `0057`, `0058`, `0059`, `0067` er køyrde i prod for hand (i SQL-editoren) og ikkje
  registrerte under sitt namn. Innhaldet finst i prod. Registrer dei ved høve.
- `prisrad_bruk` finst berre i prod (køyrd for hand frå den umerga branchen
  `claude/laering-struktur-bruk`) og var opa for anon. `0073` stenger han.
  Når den branchen blir merga, må migrasjonen hans få nytt nummer etter `0075`. Då er
  funksjonen stengd som standard, og branchen sin eigen `grant execute … to service_role` held.
- `0075` er køyrd i prod for hand (SQL-editoren, 2026-12-03) og er ikkje registrert i
  migrasjonslista der. Innhaldet finst i prod. Registrer han ved høve, saman med dei over.
- `supabase/seed.sql` er utdatert (adressefelt frå før `0017`). Bruk `seed-demo.sql`.
