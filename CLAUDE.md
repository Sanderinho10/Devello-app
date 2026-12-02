@AGENTS.md

# Devello-app

AI-plattform for bygg og anlegg: Tilbud → Ordre (fundamentet) → timar, materiell og
dokumentasjon på ordren → AI-fakturaforslag → POGO/Tripletex. Next.js + Supabase +
Claude API, køyrer på Railway (app.devello.no). Montørappen ligg i `montor/`.

## Absolutte reglar

1. Tenant-ID kjem alltid frå innlogga sesjon (`sessionOr401`/`currentSession`), aldri frå body, URL eller modellen.
2. Prisar kjem alltid frå prislista/katalogen. Modellen leverer `price_item_id` + mengd, koden reknar.
3. Aldri `Mail.Send`. Appen lagar kladd — mennesket trykker send. AI-en sender aldri noko.
4. Logg versjonar (`draft_versions`) og bekrefta tilbod (`quote_references`).
5. Rekneskapen bur i POGO/Tripletex. Devello bokfører ikkje.
6. Motoren (`agent/`, `devello-agent/`) er fasit — plattforma speglar henne.

## Miljø

| | Supabase-ref | |
|---|---|---|
| Devello Demo | `tkhgyvgkfaxcjcurtgqz` | All utvikling og testing |
| Prod | `ufzpqztolqxcaumkipfk` | Lesing fritt, skriving berre med Sander sitt ja |

`.env.local` peikar på demo. Agentane les aldri `.env*` — `node scripts/sjekk-miljo.mjs`
viser miljøet. Oppsett og kjende avvik: `docs/demomiljo.md`.

## Utviklingsflyt (standard for alle kodeendringar)

Alle kodeendringar går gjennom `/utvikle` (`.claude/skills/utvikle/SKILL.md`),
også når kommandoen ikkje blir skriven:

utviklar → `kodegranskar` (loop til GODKJENT) → `tryggleiksvakt` (ved behov)
→ `utviklingssjef` → `demotestar` (test i Devello Demo) → `jurist` (ved behov)
→ klarsignal + LEVERING → prod med Sander sitt «ja, prod».

Prod-branchen (Railway) er standardbranchen `claude/tilbudsagent-produktbyggspec-v2-xj6tvj`, ikkje main.
Vern-hooken (`.claude/hooks/vern.mjs`) gir ja/nei-boks på kvar skriving mot prod,
push til prod-branchen og VERN-filer, og nektar `.env`, andre Supabase-prosjekt og e-postsending.
Hookane køyrer berre i lokale økter — kod Devello lokalt. Unntak frå flyten: rein Q&A,
eller «utan flyt».
