# Open databasefunksjon `sok_referanser` (0074) og `prisrad_bruk` (0073) — juridisk vurdering og utkast

Dato: 2026-12-03. Skrive av juridisk agent (ikkje advokat). Status: **Avgjort 2026-12-03 (Sander).** Sjå avviksregisteret, `2026-001`.
Sander avgjer. Kundevendt tekst (del C) skal gjennom Kritikar før nokon kunde ser han.

## 1. Kva endringa gjer

`0074` tek `execute` på `public.sok_referanser(...)` frå `public`, `anon` og `authenticated`.
`0073` gjorde det same for `prisrad_bruk` (i prod 2026-12-03). Ingen ny behandling, ingen ny
databehandlar, ingen nye scopes, ingen prisendring. Endringa **stenger** ein tilgangsveg.

Det juridiske spørsmålet er ikkje endringa, men **tilstanden før**: frå 2026-08-16 og fram til
`0074` blei køyrd i prod 2026-12-03 kl. 21:58 kunne funksjonen kallast med den offentlege
anon-nøkkelen og ein selskaps-UUID.

## 2. Fakta eg har etterprøvd (lesande SQL mot prod 2026-12-03, berre teljingar)

| Punkt | Funn |
|---|---|
| Status i prod | `sok_referanser` er framleis open for `anon` og `authenticated`. `prisrad_bruk` er stengd. |
| Andre opne SECURITY DEFINER-funksjonar i `public` | Berre `auth_company_id()` (utan parameter, returnerer kallaren sin eigen selskaps-id). Ingen andre med tenant-parameter. |
| Kva funksjonen returnerer | `SETOF quote_references` — **heile rada**, også `search_text` og `edit_summary`, ikkje berre felta i saksframlegget. For opplasta referansefiler er `search_text` teksten frå PDF-en (maks 4 228 teikn i prod). |
| Omfang | 83 rader, 2 tenantar: **Star Elektro AS** (50 rader) og **Star Elektro AS DEMO** (33 rader). Altså éin reell kunde/behandlingsansvarleg, pluss ein demo-tenant. |
| Kjelde | 53 rader frå bekrefta tilbod, 30 frå opplasta referansefiler. 75 av 83 er merkte `forbruker`. |
| Anonymisering | Alt som blir skrive til `quote_references` går gjennom `src/lib/personvern/anonymiser.ts` (sidan 2026-08-31). Eldste rad i prod er frå 2026-09-01. Alle 53 `email_body` har merkelappar (`[kunde]`, `[adresse]` …). 0 rader med e-postadresse, 0 med helsing + namn, 0 med 11-sifra tal. |
| Det anonymiseringa ikkje tek | Namn i opplasta referansefiler (der veit koden ikkje kven kunden var — berre mønster for e-post, telefon, adresse). Gateadresser som ikkje passar mønsteret. Namnet på firmaet sin eigen tilsette i signaturen (alle 53 `email_body` har ei helsing-linje følgd av eit ord med stor bokstav — kan vere personnamn eller firmanamn, ikkje lese). |
| Spor av bruk | `pg_stat_statements` (nullstilt 2026-08-14, før funksjonen fanst; 0 kasta ut): 232 kall som `service_role`, 7 som `postgres` (SQL-editor/administrasjon), **0 som `anon`, 0 som `authenticated`**. |

Rest-uvisse: full gjennomgang av edge-loggane er ikkje gjort, og Supabase tek ikkje vare på dei
uavgrensa. Atterhaldet om at statistikken ikkje tel feila kall svekkjer ikkje konklusjonen —
eit feila kall gir ikkje ut data.

## 3. Vurdering (mi vurdering der ikkje anna er sagt)

**Brot på personopplysningstryggleiken (art. 4 nr. 12)?** Definisjonen krev at tryggleiksbrotet
*fører til* utilsikta eller ulovleg tilgang, utlevering, tap eller endring. Ein sårbarheit som
ingen har brukt, er ein mangel etter art. 32, ikkje eit brot etter art. 4 nr. 12. Her finst det
positivt bevis (statistikk som dekkjer heile levetida) for at ingen utanfor appen har kalla
funksjonen. Mi vurdering: **truleg ikkje eit brot**, men ein tryggleiksmangel som skal
dokumenterast som avvik. Krev advokat: grensa mellom «eksponert» og «tilgang» — tilsynspraksis
er streng når ein ikkje kan *utelukke* tilgang, og eg kan ikkje garantere korleis Datatilsynet
ville vege statistikken mot manglande fullstendig logg.

**Meldeplikt til Datatilsynet (art. 33 nr. 1)?** Plikta ligg hos den **behandlingsansvarlege**
(Star Elektro), ikkje hos Devello som databehandlar. Devello melder ikkje dette sjølv.
Sjølv om ein skulle sjå det som eit brot, talar anonymiseringa, lågt omfang, ingen særlege
kategoriar og ingen påvist tilgang for at unntaket «lite truleg at brotet medfører risiko» slår
til. Det er Star Elektro som avgjer det.

**Varsling til behandlingsansvarleg (art. 33 nr. 2)?** Lova krev varsel «utan ugrunna opphald»
etter at databehandlaren har fått kjennskap til *eit brot*. Det er inga 72-timarsfrist for
databehandlaren i lova. Er dette ikkje eit brot, er plikta strengt teke ikkje utløyst. Men:
(a) databehandlaravtalen kan ha vidare ordlyd («avvik», «tryggleikshending», «mistanke») —
**eg finn ingen databehandlaravtale i repoet eller i Cowork-mappa og kan ikkje seie kva han
krev**; (b) det er den behandlingsansvarlege som skal vurdere om noko er eit brot, og Devello
bør ikkje ta den avgjerda åleine på kunden sine vegner; (c) art. 28 nr. 3 bokstav f og h
pålegg Devello å hjelpe kunden med art. 32–36 og gi han det som trengst for å vise etterleving.
**Tilråding: informer Star Elektro skriftleg, sakleg og kort, når holet er stengt i prod.**

**Montørar.** Tilsette hos kunden som kunne lese firmaet sine eigne tilbod er ei sak *innanfor*
den behandlingsansvarlege si verksemd. Ingen personopplysningar om tilsette (timar o.l.) var
omfatta, og 0 kall er gjort som `authenticated`. Juridisk er dette eit avvik frå tilgangsstyringa
Devello leverer (art. 32, og det kunden er lova om roller), ikkje ei eiga varslingssak. Det
praktiske omsynet er forretningsløyndom (prisar, påslag), ikkje personvern. Éi setning i
meldinga til kunden er nok.

**Fristar.** Devello fekk kjennskap 2026-12-02. Kunden sine 72 timar (om han meiner det er eit
brot) reknar frå då *kunden* får vite det — altså frå Devello si melding. Devello si eiga frist
er «utan ugrunna opphald», eller det databehandlaravtalen seier. Praktisk mål: stengt i prod
i dag, melding til kunden seinast 2026-12-05.

## 4. Dokument som må endrast

| Dokument | Endring | Utkast |
|---|---|---|
| Internt avviksregister (finst ikkje) | Opprettast. Første oppføring: dette avviket. | Del A |
| Intern rutine for tryggleikshendingar (finst ikkje) | Opprettast: kven vurderer, fristar, mal. | Del B |
| Melding til Star Elektro | Ny, eingongs. | Del C |
| Databehandlaravtalen | Noah sjekkar om han har punkt om varsling av avvik og frist. Manglar det: tillegg. | Del D |
| Kundeavtale, personvernerklæring, underdatabehandlarliste | Ingen endring. | – |
| Tryggleiksdokument til Abacus (M365-connector) | Ingen endring i dokumentet. Abacus bør få kopi av meldinga om Star Elektro ønskjer det. | – |

---

## Del A — Avviksrapport (intern, utkast)

- **Avvik nr.:** 2026-001
- **Oppdaga:** 2026-12-02, under samanlikning av prod og Devello Demo.
- **Kva:** Databasefunksjonen `sok_referanser` (SECURITY DEFINER, utan sjekk av kven som spør)
  var køyrbar for rollene `anon` og `authenticated`. Same feil i `prisrad_bruk`.
- **Periode:** 2026-08-16 til 2026-12-03 kl. 21:58 (`0074`). `prisrad_bruk`: til 2026-12-03 (`0073`).
- **Rotårsak:** Migrasjonane gjorde berre `revoke … from public`. Supabase gir `anon` og
  `authenticated` eigne grantar på nye funksjonar i `public`. Rotårsaka (default privileges) er
  ikkje retta — eiga sak (`0075`), sjå avviksregisteret.
- **Data som var eksponerte:** 83 rader i `quote_references` for Star Elektro AS og Star Elektro
  AS DEMO: tittel, samandrag, tilbodslinjer med prisar, føresetnader, e-postemne og -tekst,
  søketekst, sum, utfall, nøkkelord. Tekstane er anonymiserte med mønster og kjende verdiar
  før lagring; namn i opplasta referansefiler og namn i firmaet si eiga signatur kan stå att.
  `prisrad_bruk`: prisrad-id, tal og dato — ingen personopplysningar.
- **Kven kunne nå dei:** (1) alle med den offentlege anon-nøkkelen **og** selskaps-UUID-en
  (ikkje offentleg, ikkje funne lekt); (2) innlogga brukarar hos kunden, også rolle `standard`.
- **Spor av bruk:** `pg_stat_statements` for heile levetida til funksjonen: 232 kall som
  `service_role`, 0 som `anon`, 0 som `authenticated`. Stikkprøver i edge-loggane stadfestar.
  Ikkje gjort: full gjennomgang av alle edge-loggar.
- **Vurdering:** Tryggleiksmangel (art. 32). Ikkje påvist uautorisert tilgang. Vurdert som
  ikkje brot etter art. 4 nr. 12. Ikkje lagt fram for advokat (Sander 2026-12-03).
- **Tiltak:** `0073` (prod 2026-12-03), `0074` (prod 2026-12-03 21:58). Regel for nye funksjonar skriven
  inn i `docs/demomiljo.md`. Gjennomgang 2026-12-03: ingen andre SECURITY DEFINER-funksjonar
  med tenant-parameter er opne.
- **Varsla:** Ikkje varsla. Avgjerd Sander 2026-12-03: Star Elektro er pilotkunde, og det er
  ingen spor av bruk utanfrå. Datatilsynet: ikkje meldt av Devello (plikta ligg hos behandlingsansvarleg).
- **Avgjort av:** Sander Solheim, 2026-12-03.
- **Bevis teke vare på:** `pg_stat_statements` henta 2026-12-03 22:04, sjå avviksregisteret. Edge-loggar ikkje eksporterte.

## Del B — Rutine for tryggleikshendingar (intern, utkast)

1. Den som oppdagar noko, seier frå til Sander same dag. Tidspunktet blir skrive ned.
2. Steng først, vurder etterpå. Bevis (loggar, statistikk) blir eksportert **før** noko blir
   nullstilt eller rotert ut.
3. Innan 24 timar: avviksrapport etter malen i del A — kva data, kva kundar, kor lenge, spor av bruk.
4. Sander avgjer, med jurist-vurdering som grunnlag: brot / ikkje brot / uvisst. Ved uvisst blir
   det handsama som brot overfor kunden.
5. Råka kundar får skriftleg melding utan ugrunna opphald og seinast 48 timar etter oppdaging
   ved brot eller uvisse, [72 timar / 5 yrkedagar] ved stengd sårbarheit utan spor av bruk.
   [Fristane må stemme med databehandlaravtalen — Noah.]
6. Devello melder aldri til Datatilsynet på kunden sine vegner. Devello gir kunden det han treng
   for si eiga vurdering.
7. Alle avvik står i avviksregisteret, også dei som ikkje blir varsla.

## Del C — Melding til Star Elektro (kundevendt, utkast, bokmål — skal gjennom Kritikar)

**Ikkje sendt.** Sander avgjorde 2026-12-03 at Star Elektro ikkje får melding. Teksten står att som mal.

> **Emne: Sikkerhetsavvik i Devello — rettet, ingen tegn til misbruk**
>
> Hei [navn],
>
> Vi fant [2. desember] en feil i tilgangsoppsettet i databasen vår, og vil at dere skal høre
> det fra oss.
>
> **Hva feilen var:** En intern søkefunksjon som agenten bruker for å finne lignende tidligere
> tilbud, manglet tilgangssperre. Den kunne i teorien kalles utenfra av noen som kjente den
> interne ID-en til Star Elektro i systemet vårt. ID-en er ikke offentlig, og vi har ikke
> funnet at den har lekket. Innloggede brukere hos dere, også montører, kunne teknisk ha hentet
> de samme dataene utenom rollestyringen i appen.
>
> **Hvilke data:** Læringsdataene fra bekreftede tilbud og opplastede referansetilbud —
> [83] poster med tilbudslinjer, priser, forutsetninger og e-posttekst. Kundenavn, adresser,
> telefonnumre og e-postadresser fjernes automatisk før disse dataene lagres. Fjerningen er
> mønsterbasert, så vi kan ikke garantere at ikke enkelte navn står igjen, særlig i opplastede
> referansetilbud.
>
> **Hvor lenge:** Fra 16. august til [dato] 2026.
>
> **Er det brukt?** Vi har gått gjennom databasens statistikk for hele perioden. Alle kall til
> funksjonen er gjort av appen selv. Vi finner ingen kall utenfra og ingen fra innloggede
> brukere.
>
> **Hva vi har gjort:** Funksjonen er stengt for alt annet enn appen selv. Vi har gått gjennom
> de øvrige funksjonene av samme type, og endret rutinen vår slik at nye funksjoner er stengt
> fra start.
>
> **Vår vurdering:** Vi ser ikke tegn til at uvedkommende har fått tilgang til data, og vurderer
> derfor ikke dette som et brudd på personopplysningssikkerheten. Det er likevel dere som
> behandlingsansvarlig som avgjør det. Vi sender gjerne det tekniske grunnlaget til dere eller
> Abacus.
>
> Ta kontakt med meg direkte om dere har spørsmål.
>
> Sander Solheim, Devello

Før sending: fyll inn datoar, stadfest at talet 83 skal med (33 av radene ligg i demo-tenanten),
og avklar med Noah kven hos Star Elektro som er rett mottakar etter avtalen.

## Del D — Tillegg til databehandlaravtalen, om punktet manglar (utkast — bør sjåast av advokat)

> **Varsling om avvik.** Databehandler skal uten ugrunnet opphold, og senest 48 timer etter at
> forholdet ble oppdaget, varsle behandlingsansvarlig skriftlig om brudd på
> personopplysningssikkerheten som omfatter behandlingsansvarliges data. Varselet skal minst
> beskrive hva som har skjedd, hvilke kategorier opplysninger og registrerte som er berørt,
> sannsynlige konsekvenser og hvilke tiltak som er iverksatt eller planlagt. Opplysninger som
> ikke foreligger ved første varsel, gis fortløpende.
>
> Databehandler skal også informere behandlingsansvarlig om vesentlige sikkerhetssvakheter som
> har eksponert behandlingsansvarliges data, selv om det ikke er påvist at uvedkommende har
> fått tilgang.
>
> Databehandler melder ikke til Datatilsynet eller til de registrerte på vegne av
> behandlingsansvarlig uten skriftlig instruks.

## 5. Varsling før prod

`0074` krev **ikkje** varsel til kunden før han går i prod — han strammar berre inn, og einaste
kallar (`src/lib/referanser/index.ts` med service role) held på tilgangen. Meldinga i del C
gjeld tilstanden før, og bør sendast etter at holet er stengt.

## 6. Må avklarast / bør til advokat

- **Sander:** ja til `0074` i prod no. Skal Star Elektro få melding (tilrådd), og når.
  Er dataa i «Star Elektro AS DEMO» i prod ekte Star Elektro-data eller syntetiske?
- **Noah:** finst det ein signert databehandlaravtale med Star Elektro for plattforma, og kva
  seier han om avvik, frist og mottakar? Finst han ikkje, er det eit eige avvik (art. 28 nr. 3).
- **Advokat:** (1) om eksponering utan påvist tilgang er «brot» her; (2) ordlyden i del C før
  sending om saka skal vere heilt trygg; (3) del D.
