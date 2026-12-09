# Sentry (krasjrapportering) og EAS Update i montørappen — juridisk vurdering og utkast

Dato: 2026-12-09. Skrevet av juridisk agent (ikke advokat). Gjelder commit `75142a4`
(branch `claude/project-thread-vp65re`). Status: **utkast, ikke avgjort.**
Kundevendt tekst (del 5) skal gjennom Kritikar før Star Elektro ser den.

## 1. Hva endringen gjør

| | Sentry | EAS Update (Expo) |
|---|---|---|
| Hva | Krasj- og feilrapporter fra montørappen | Appen henter ny JS-kode fra Expo ved oppstart/forgrunn (maks 1 gang/time) |
| Når på | Først når `EXPO_PUBLIC_SENTRY_DSN` settes (av i `__DEV__`) | Fra versjon 0.2.0, så snart bygget er ute |
| Data ut | Feilmelding, stakk, telefonmodell/OS, appversjon, kanal, Supabase bruker-id (UUID), breadcrumbs for nettverkskall (metode, URL, status) og ev. navigasjon. **Release health-økter** (start/slutt, krasjfri) sendes også som standard, knyttet til bruker-id. | IP-adresse, plattform, runtime-versjon, kanal, gjeldende oppdaterings-id og en fast installasjons-id (`EAS-Client-ID`). Ingen kundedata. |
| Ikke ut | Navn, e-post, IP fra SDK (`sendDefaultPii: false`), konsoll-logger, ytelsesmåling (`tracesSampleRate: 0`), skjermbilder/visningshierarki (av som standard) | – |
| Hvor | Sentry EU (de.sentry.io, Frankfurt). Selskapet er amerikansk (Functional Software Inc.) | Expo (650 Industries Inc., USA) |
| Lagring | 30 dager på Developer-planen | Etter Expos vilkår (serverlogger) |

**Ny databehandler: Sentry.** Expo er allerede i bruk (bygg og push — push-varsler går via
Expo og kan inneholde ordretekst), så EAS Update gir ingen ny leverandør, men en ny
behandling hos Expo (installasjons-id + IP ved hver sjekk) og en ny **sikkerhetsflate**:
den som har tilgang til Expo-kontoen kan sende kode til alle montørtelefoner.

## 2. Vurdering

**Personopplysninger?** Ja, om montørene (Star Elektros ansatte): bruker-id er et
pseudonym som Devello kan koble til navn. Ordre-ID-er i URL-er er pseudonymer som kan
kobles til sluttkunder via Devellos database. Samlet lav risiko — ingen særlige kategorier,
ingen innhold fra ordrer eller e-post — men det er behandling som krever databehandler-
avtale og at Sentry står på underdatabehandlerlisten.

**Rolle.** Feilretting av tjenesten er normalt dekket av DBA-formålet «drift, vedlikehold
og feilretting». Da er Sentry **underdatabehandler** for Star Elektro, og art. 28 nr. 2
krever forhåndsgodkjenning — spesifikk, eller generell med varsel og mulighet til å
protestere. **Jeg finner ingen DBA i repoet eller Cowork-mappa og kan ikke si hvilken
mekanisme som gjelder** (samme hull som i `2026-12-03-open-sok-referanser.md`).

**Overføring ut av EØS.** Data lagres i EU, men Sentry er et amerikansk selskap med
tilgang fra USA (support, drift). Sentry oppgir at DPA-en har EU-standardkontrakter, og
selskapet skal være sertifisert under EU-US Data Privacy Framework — **må sjekkes på
dataprivacyframework.gov og i gjeldende DPA før aksept**. Expo: samme sjekk, og det
gjelder allerede i dag for bygg og push.

**Breadcrumbs med URL-er.** Det jeg fant i koden:

- Stier har bare UUID-er (`/api/app/ordrar/{id}`, `/api/orders/{id}/timer/{id}`). Akseptabelt.
- Spørrestrenger: `/api/grossist/sok?q=…` er **fritekst montøren skriver** (normalt
  varenavn, men kan inneholde hva som helst), og `/api/app/timer?fra=…&til=…`.
- Signerte fil-lenker hentes som JSON-svar (svar-body logges ikke) og vises med
  `<Image>` (native, ikke fetch). Ser ikke ut til å havne i breadcrumbs, men bør bekreftes.
- Navigasjonsparametre (`/bilete?ordre=…&doc=…&uri=file://…`, `/ny-time?ordre=…&dato=…`)
  er ID-er, datoer og lokale filstier. Akseptabelt.

**Tilråding om oppsett (ikke kodeendret her):**

1. Fjern spørrestrengen fra `xhr`/`fetch`-breadcrumbs i `beforeBreadcrumb` (behold sti).
   Lite inngrep, fjerner fritekst og datoer.
2. Bekreft hva `touch`-breadcrumbs (fra `Sentry.wrap`) inneholder i 8.28 — inneholder de
   tekst fra knapper/lister med kundenavn, filtrer bort kategorien `touch`.
3. Ta stilling til release health-økter: enten slå av (`enableAutoSessionTracking: false`)
   eller beskrive dem i personvernerklæringen. Teksten i `play-bygg.md` og `krasj.ts`
   («bare feil») er i dag ikke helt presis.
4. La `attachScreenshot`, `attachViewHierarchy` og Session Replay være av — skjermbilder
   ville fanget kundedata. Skriv det inn som regel i `krasj.ts`.
5. I Sentry-prosjektet: slå på «Prevent Storing of IP Addresses» og standard data
   scrubbing (serversiden kan ellers lagre IP fra forbindelsen), og behold 30 dagers
   lagring. Bare Devello-utviklere skal ha tilgang.
6. EAS Update: 2FA på Expo-kontoen, få personer med publiseringsrett, flytt fra
   personlig konto (`sandersol`) til org `devello`, og vurder kodesignering av
   oppdateringer. Dette hører hjemme i sikkerhetsdokumentasjonen til kunden.

**Montører.** Sentry-data skal ikke brukes til å følge opp enkeltansatte (det ville vært
et kontrolltiltak etter aml. kap. 9). Skriv det inn i personvernerklæringen og
sikkerhetsdokumentet.

**Sletting.** Når en konto slettes (PR 92) eller kunden slutter, ligger Sentry-hendelser
med bruker-id igjen til de foreldes etter 30 dager. Akseptabelt, men skal stå i DBA-
bilaget/personvernerklæringen.

## 3. Hva som må på plass før DSN settes i production-miljøet

| # | Tiltak | Ansvar |
|---|---|---|
| 1 | Opprett Sentry-org i **EU-region**. Les og aksepter Sentrys DPA, lagre kopi med dato. Sjekk at DPA og vilkår gjelder Developer-planen og tillater kommersiell bruk. | Sander |
| 2 | Kontroller DPF/SCC for Sentry (og Expo). | Sander/Noah |
| 3 | Før Sentry (og Expo, hvis den mangler) inn på **underdatabehandlerlisten** (utkast i del 4). | Noah |
| 4 | **Star Elektro**: varsle eller få skriftlig godkjenning etter DBA-mekanismen. Med én kunde er skriftlig OK på e-post raskest. Står det ingenting i DBA: varsle minst 30 dager før, eller vent på skriftlig OK. | Noah |
| 5 | **Personvernerklæring for montørappen** (Play krever URL uansett før publisering). Nevn Sentry, Expo (push og oppdateringer), kategorier, lagringstid, formål. Star Elektro informerer sine ansatte (art. 13) — Devello leverer teksten. | Noah, Kritikar |
| 6 | **Google Play Data safety**: oppgi «Crash logs», «Diagnostics» og «Device or other IDs»/«User IDs», innsamlet, ikke delt (tjenesteleverandør), kryptert under overføring. | Sander |
| 7 | Oppdater **sikkerhetsdokumentasjonen** til Star Elektro (Abacus): ny databehandler, EAS Update og hvem som kan publisere. Ingen Microsoft-scopes endres, så ingen ny samtykkerunde der. | Noah |
| 8 | Gjør oppsett-punkt 1, 3 og 5 i del 2 (punkt 2 hvis touch-breadcrumbs har tekst). | Utvikler |

**Kan gjøres nå:** sett DSN bare for EAS-miljøet `preview` (Noah og Sanders telefoner, demo-
tenant). Da kommer ingen data om Star Elektros ansatte til Sentry før punktene over er gjort.
Pass på at `pilot`-profilen (Roger, kanal `production`) ikke får DSN-en.

## 4. Utkast — rad i underdatabehandlerlisten

| Leverandør | Formål | Data | Lagringssted | Overføringsgrunnlag |
|---|---|---|---|---|
| Functional Software Inc. (Sentry) | Feil- og krasjrapporter fra montørappen | Bruker-id (pseudonym), enhetsmodell, OS- og appversjon, feilmelding og teknisk logg med interne ID-er | EU (Tyskland) | DPA med EU-standardkontrakter / DPF *(bekreftes)* |
| 650 Industries Inc. (Expo) | Bygg, push-varsler og app-oppdateringer for montørappen | Push-token, varseltekst, IP-adresse, installasjons-id, appversjon | USA | DPA / DPF / SCC *(bekreftes)* |

## 5. Utkast — varsel til Star Elektro (gjennom Kritikar først)

> **Emne: Ny underleverandør i Devello Montør — feilrapportering (Sentry)**
>
> Hei,
>
> Vi tar i bruk Sentry for å få beskjed når montørappen krasjer, så vi kan rette feil
> raskere. Sentry lagrer data i EU i 30 dager.
>
> Det som sendes ved en feil: teknisk feilmelding, telefonmodell, appversjon og en intern
> bruker-ID. Ikke navn, e-post, IP-adresse, bilder, notater eller innhold fra ordrene.
> Dataene brukes bare til feilretting, ikke til å følge med på den enkelte montør.
>
> Appen kan også få oppdateringer automatisk fra Expo, som vi allerede bruker for bygg og
> push-varsler.
>
> Etter databehandleravtalen [varsler vi med X dagers frist / ber vi om godkjenning].
> Vi planlegger å slå det på [dato]. Gi beskjed hvis dere har innvendinger eller
> spørsmål.
>
> Oppdatert underleverandørliste ligger vedlagt.

## 6. Åpne punkter

- **Sander/Noah:** Hvilken godkjenningsmekanisme har DBA-en med Star Elektro (spesifikk
  eller generell, og hvilken frist)? Står Expo allerede på listen?
- **Advokat (lav prioritet):** om feilrapporter med pseudonym bruker-id behandles som
  databehandler for kunden eller som Devellos egen behandling (påvirker hvem som
  informerer montørene). Overføringsgrunnlag for Expo (USA).
