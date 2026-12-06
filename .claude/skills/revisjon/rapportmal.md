# Mal — docs/revisjon/RAPPORT-<dato>.md

Sander les konklusjonen fyrst. Alt under «Samandrag» er for den som vil gå i
djupna. Ingen prosessforteljing.

```markdown
# Revisjon <dato> — Devello-app (app.devello.no)

**HEAD:** <sha> på `<branch>` · **Modus:** full · **MCP (live skjema):** ja/nei · **Lighthouse:** ja/nei

## Samandrag (10 linjer maks)

<Kva er tilstanden, i klartekst. Kva er dei 3 tinga som hastar. Kva er
hovudårsaka til at appen er treig. Kva er samla risiko-bilete for tenant-isolasjon,
roller, tokens og AI.>

**Funn:** <N> (<K> kritisk · <H> høg · <M> middels · <L> låg · <I> info) ·
**Kontroll:** <B> bekrefta · <A> avvist · <U> usikre · **Nye sidan sist:** <X>

## Gjer no — Sander-steg utan kode (ingen bolk)

| # | Kva | Kvifor | Funn |
|---|-----|--------|------|
| S1 | … | … | T-… |

## Topp 10 (etter alvor × effekt / innsats)

| # | ID | Tittel | Alvor | Kontroll | Innsats | VERN | Bolk |
|---|----|--------|-------|----------|---------|------|------|

## Bolkar for godkjenning

### Bolk 0 — Testgrunnlag og CI  [VERN: <filer som matchar VERN, ordrett — t.d. «ingen» om berre .github/, package.json, tests/>]
Innhald: … Funn: K-0xx … Innsats: … Kvifor fyrst: …

### Bolk 1 — Tryggleik: kritisk og høg  [VERN: <filer, ordrett — eller «ingen»>]
Innhald: … Funn: T-… Innsats: … Krev Railway-deploy: … Krev migrasjon: «ny migrasjon: <formål>» …

### Bolk 2 — Yting  [VERN: <filer, ordrett — eller «ingen»>]
Forventa effekt (tal): … Funn: Y-… Innsats: …

### Bolk 3 — Kodekvalitet  [VERN: <filer, ordrett — t.d. src/lib/api.ts om felles rute-wrapper>]
…

### Bolk R — Revisor-forbetringar  [VERN: <filer i .claude/, ordrett>]  (berre om fase 5 føreslo noko)
Eksakt diff per fil, med kvifor.

> VERN-linja er det godkjenninga gjeld. Ho skal vere komplett. «ingen» berre når
> ingen fil i bolken matchar VERN-lista.

## Baseline (tal, før)

typecheck: … · lint: … · npm audit: … · build: største rute … (First Load JS …) ·
reine testar: … grøne / … raude · Lighthouse lokal/prod (login): LCP … / … ·
innlogga (demo): dashbord … ms, ordre … ms, lead … ms · demo = prod: ja/nei

## Alle funn

Lenkjer til `funn/<dato>-tryggleik.md`, `funn/<dato>-yting.md`,
`funn/<dato>-kodekvalitet.md`. Tabell med alle ID-ar, alvor, kontroll-status, bolk.

## Avvist i kontroll

| ID | Tittel | Kvifor avvist (kontrollørens grunngjeving, kort) |

## Kjent / avventar avgjerd (ikkje funn)

Avvik 2026-002 (databehandlaravtale) og andre opne punkt i `docs/juridisk/avviksregister.md`.

## Dekning og atterhald

Kva blei lese/målt. Kva blei **ikkje** verifisert, og kvifor (MCP mangla,
Lighthouse mangla, selskap B manglar i demo, Railway ikkje synleg …). Kva blei delt på fleire
subagentar.
```

# Mal — docs/revisjon/STATUS.md (levande)

```markdown
# Revisjon — status (oppdatert <dato>)

| ID | Tittel | Alvor | Fyrst funne | Kontroll | Status | Bolk | Branch/PR | Lukka |
|----|--------|-------|-------------|----------|--------|------|-----------|-------|
| T-001 | … | Kritisk | 2026-12-06 | BEKREFTA | open / godkjent / fiksa i PR / i prod / avvist / parkert | 1 | revisjon/… | – |

## Godkjenningar (fase 3b — fasit for kva som kan fiksast)

| Bolk | Rapport | VERN-linje (ordrett frå fase 3) | Sander sitt svar (ordrett) | Dato |
|------|---------|----------------------------------|----------------------------|------|
| 1 | RAPPORT-2026-12-06.md | src/lib/api.ts, ny migrasjon: indeks på company_id | «godkjent bolk 0,1» | 2026-12-06 |
```

Reglar: ID-ar er evige. `avvist` og `parkert` blir ståande (med grunn i
funn-fila) så neste køyring ikkje «finn dei på nytt». `merga` set Sander
(eller leiaren når Sander seier at PR-en er merga). Godkjenningstabellen er
det `/revisjon fiks N` sjekkar mot — utan rad, ingen fiks. Status `i prod` set
leiaren etter steg 8 i `/utvikle` («ja, prod» og merge).

# Mal — docs/revisjon/LOGG.md (append-only)

```markdown
## <dato> — /revisjon <modus>  (HEAD <sha>)
Funn: N (K/H/M/L/I) · Avvist: A · Rapport: RAPPORT-<dato>.md
Bolkar godkjende: … · LEVERING: …
Sjølvrevisjon: <kva blei endra i sjekklister; kva blei føreslått i Bolk R>
Tid/deling: <kva måtte delast, kva var dyrt>
```
