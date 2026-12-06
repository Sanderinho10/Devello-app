# Revisjon — logg (append-only)

## 2026-12-05 — Revisor-pakka oppretta
Tilpassa frå Kunnskapsplassen sin pakke. Mandat: revider heile Devello-app
(app.devello.no) → rapport → fiks berre etter «godkjent bolk N», gjennom `/utvikle`.
Ingen token-sparing. Kartlegging ved oppretting: ~57k linjer `src/`, 125 API-ruter,
50 sider, 127 lib-filer, 75 migrasjonar, 27 reine `test:*`-skript, ingen CI,
`strict: true`, 0 `any`, ingen tryggleiks-headers i `next.config.ts`,
`supabaseAdmin()` i 148 filer.

## 2026-12-06 — Lærdom frå KP-revisjonen 2026-12-05 innført (før fyrste Devello-køyring)
- `vern.mjs`: `SELECT` som kallar app-funksjonar (`public.*` eller ukjende funksjonar) tel ikkje
  lenger som lesing → «ask» mot prod. Berre innebygde lese- og katalogfunksjonar slepp gjennom.
  7 nye sjølvtestar; alle spørjingane i `supabase-sql.md` passerer framleis som lesing.
- `SKILL.md`: aldri `select public.f()` mot prod; del-filer slått saman og dublettar fjerna før
  fase 2; Høg kontrollert i grupper på 4; ukontrollert Middels på VERN-filer ikkje i fiks-bolk;
  `Reprodusert`/`Tal` i funn-formatet; Sander-steg (S1, S2, …) i rapporten; framgang ved bruksgrense.
- Kontrollør: demo-skriving i `begin; … rollback;`. Kodekvalitet: kryssreferansar som éi linje.
