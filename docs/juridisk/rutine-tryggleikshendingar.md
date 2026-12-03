# Rutine for tryggleikshendingar — Devello AS

Gjeld alt som kan ha eksponert kundedata: opne funksjonar, lekte nøklar, feil tilgang mellom
kundar, tapte data. Gjeld til databehandlaravtalane seier noko strengare — då gjeld dei.

1. **Sei frå same dag.** Den som oppdagar noko (menneske eller agent), seier frå til Sander.
   Tidspunktet blir skrive ned.
2. **Steng først, vurder etterpå.** Men eksporter bevis (loggar, `pg_stat_statements`) **før**
   noko blir nullstilt eller rotert ut.
3. **Innan 24 timar:** oppføring i [avviksregisteret](avviksregister.md) — kva data, kva kundar,
   kor lenge, spor av bruk.
4. **Sander avgjer**, med jurist-vurdering som grunnlag: brot / ikkje brot / uvisst. Uvisst
   blir handsama som brot overfor kunden.
5. **Varsling av kunden:** ved brot eller uvisse skriftleg utan ugrunna opphald, seinast
   48 timar etter oppdaging. Ved stengd sårbarheit utan spor av bruk: Sander avgjer, innan
   5 yrkedagar. Kundevendt tekst går gjennom Kritikar.
6. **Devello melder aldri til Datatilsynet** på kunden sine vegner. Kunden får det han treng
   for si eiga vurdering.
7. **Alle avvik står i registeret**, også dei som ikkje blir varsla.
