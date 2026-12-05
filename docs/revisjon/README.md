# Revisor — kode-revisjon av Devello-app

Revisor er eit sett agentar som går gjennom **heile** Devello-app (app.devello.no)
for tryggleik, yting og kodekvalitet, etterprøver kvart funn uavhengig, reviderer
si eiga pakke, og rapporterer prioritert til Sander. Revisjonen **les berre**.
Fiksar skjer fyrst etter «godkjent bolk N», og då gjennom `/utvikle`-flyten
(granskar → tryggleiksvakt → utviklingssjef → demotestar → «ja, prod»).

Scope: denne repoen. Ikkje devello.no, kunder.devello.no eller montørappen sitt repo.

## Køyr

1. Lokal terminal i `C:\Users\sande\dev\Devello-app`, på prod-branchen, reint arbeidstre
   (`git status`). `node scripts/sjekk-miljo.mjs` skal vise **Devello Demo**.
2. `claude --effort max`, og så `/revisjon` (= `/revisjon full`).
3. Supabase MCP bør vere read-only. Agentane køyrer berre `SELECT` mot prod uansett,
   og vernet spør før alt som skriv.
4. Fyrste køyring tek lang tid. Det er meininga — agentane les alt.

## Kva skjer

```
/revisjon
  Fase 0  Grunnlag       branch revisjon/<dato> · typecheck, build, audit, reine testar,
                          advisors, prod- og demo-skjema, Lighthouse → baseline
  Fase 1  Spesialistar   tryggleik · yting · kodekvalitet (parallelt) → funn-filer
  Fase 2  Kontroll       éin kontrollør per kritisk/høgt funn prøver å motbevise det
  Fase 5  Sjølvrevisjon  granskar vurderer pakka og agentflyten; åtferdsendringar → Bolk R
  Fase 3  Rapport        RAPPORT-<dato>.md + STATUS.md, docs-PR → STOPP, ventar på Sander
          ── «godkjent bolk 0,1» / «alt» / «ikkje» → loggført i STATUS.md ──
  Fase 4  Fiks           éin bolk om gongen gjennom /utvikle → demo → «ja, prod»
```

## Kommandoar

| Kommando | Gjer |
|---|---|
| `/revisjon` | Full revisjon, stoppar ved rapporten |
| `/revisjon tryggleik` / `yting` / `kvalitet` | Berre eitt domene |
| `/revisjon fiks <N>` | Fiksar godkjent bolk N via `/utvikle` |
| `/revisjon sjølv` | Berre sjølvrevisjon av pakka |
| `/revisjon status` | Opne funn og kva som ventar på Sander |

## Filer

- `RAPPORT-<dato>.md` — rapporten per køyring
- `STATUS.md` — levande fasit: alle funn og godkjenningar
- `LOGG.md` — append-only logg
- `funn/` — rå funn-filer og baseline per køyring (`funn/tmp/` er gitignorert)
- Pakka: `.claude/skills/revisjon/`, `.claude/agents/revisor*.md`

## Grenser

- Prod (`ufzpqztolqxcaumkipfk`) er read-only for revisjonen. Skriving og innlogga
  testar skjer i Devello Demo (`tkhgyvgkfaxcjcurtgqz`) med Demo Elektro AS.
- Agentane les aldri `.env*`, sender aldri e-post, og pushar/merger aldri til prod.
- Revisjonsartefakta blir committa på `revisjon/<dato>`, aldri på prod-branchen.
