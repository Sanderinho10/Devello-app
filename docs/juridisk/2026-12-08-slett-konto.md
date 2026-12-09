# Slett kontoen min (0081, montørappen og /slett-konto): juridisk vurdering og tekstutkast

Dato: 2026-12-08. Skrevet av juridisk agent (ikke advokat). Status: **Utkast. Sander og Noah avgjør.**
Kundevendt tekst (del 4–7) skal gjennom Kritikar før noen kunde eller montør ser den.
Commits: `a1ba076`, `5a045b0`. Ingen kode er endret av denne vurderingen.

## 1. Hva endringen gjør

- `slett_konto(uuid)` stenger innloggingen (auth-økter, identiteter, passord, e-post), fjerner
  e-post og telefon på `users`, sletter push-tokens, varsler, innloggingslenker og fremtidige
  kalenderoppdrag, og kobler montøren fra billager. `users.deleted_at` settes.
- Timer, materiell, notater, bilder, aktivitetslogg og dokumenter blir stående. `full_name` blir
  stående (bryter `ANONYMISER_NAVN = false` i `src/lib/konto/slett.ts`).
- `/slett-konto` er et offentlig skjema. Forespørselen lagres i `devello_tilbakemeldinger`
  (type `sletting`) og sendes på e-post til Devello. Devello sletter manuelt etter bekreftelse.
- Ingen ny underdatabehandler, ingen nye Microsoft-scopes, ingen prisendring.

## 2. Rollene

Arbeidsgiveren (kunden) er behandlingsansvarlig for montørens konto og føringer. Devello er
databehandler og kan bare behandle etter dokumentert instruks (GDPR art. 28 nr. 3 a og art. 29).
En sletting er også behandling. Når montøren sletter selv, eller Devello sletter etter skjemaet,
handler Devello på forespørsel fra den registrerte, ikke fra den behandlingsansvarlige.

Det er greit **hvis** databehandleravtalen gir en stående instruks om akkurat dette, og kunden
får beskjed. I dag finnes det ingen databehandleravtale med Star Elektro (avvik `2026-002`, åpent).
Funksjonen gjør det avviket mer presserende.

Merk også: montørappen har ingen registrering. Kontoer opprettes ved invitasjon fra arbeidsgiveren
på nett. Både Google Play og Apple knytter kravet om sletting i appen til kontoer som opprettes
*i appen*. Kravet gjelder derfor kanskje ikke fullt ut her. Det er likevel en god løsning, og Google
spør uansett om sletting i «Data safety». Ingen grunn til å fjerne funksjonen.

## 3. Vurdering

### (a) Beholde navnet eller «Tidligere ansatt»? **Anbefaling: behold navnet.**

1. Arbeidsgiveren skal ha oversikt over «hvor mye den enkelte arbeidstaker har arbeidet»
   (arbeidsmiljøloven § 10-7). Med flere tidligere ansatte som alle heter «Tidligere ansatt»,
   faller den oversikten bort for de timene som bare finnes i Devello.
2. Timer og materiell er grunnlag for fakturaer på tid og materiell. Arbeidsgiveren kan trenge å
   vise hvem som utførte arbeidet (reklamasjon, el-tilsyn, tvist med sluttkunde).
3. Art. 17 nr. 3 b: retten til sletting gjelder ikke når behandlingen er nødvendig for å oppfylle
   en rettslig forpliktelse. Det er arbeidsgiveren, ikke Devello, som skal vurdere en slik
   slettebegjæring for sine data. Devello bør ikke ta det valget på kundens vegne.
4. «Tidligere ansatt» er **ikke anonymisering**. `user_id` står igjen og kan kobles mot lønn og
   personalregister, og navnet står i fritekst andre steder: `order_documents.signed_name`,
   `order_events.note` («… godkjent og signert av <navn>»), selve PDF-ene, og eventuelt i notater
   og bilder. Opplysningene er fortsatt personopplysninger. Det vil gi et feil inntrykk om teksten
   lover anonymisering.

Det som gjenstår, og som er **arbeidsgiverens** ansvar (lagringsbegrensning, art. 5 nr. 1 e): de
gamle føringene blir liggende så lenge kunden har ordrene i Devello, uten noe sluttpunkt. Det bør
på sikt finnes en adminfunksjon («Anonymiser tidligere ansatte eldre enn …») som kunden selv
bruker når oppbevaringsplikten er ute. Skriv det inn i databehandleravtalen som kundens ansvar.

### (b) Signaturbildet. **Anbefaling: slett det ved kontosletting. Minimum: sperr det med en gang.**

Dagens kode: `kanBruke()` lar en administrator signere med **alle** signaturer i selskapet. Etter
at montøren har slettet kontoen, kan en administrator fortsatt godkjenne nye samsvarserklæringer
med den tidligere ansattes håndskrevne signatur og navn. Det er den reelle risikoen her: en
signatur på et dokument som personen ikke har sett, og som kan feilaktig vise hvem som er faglig
ansvarlig. Det er et tryggleiks- og ansvarsproblem for kunden (og i verste fall dokumentfalsk),
ikke bare et personvernspørsmål.

Sletting mister ingenting: `fullfor` bygger bildet inn i PDF-en når dokumentet signeres, og
`order_documents.signature_id` er `on delete set null`, så ferdige dokumenter beholder både PDF
og `signed_name`. Formålet med det lagrede bildet (å signere *nye* dokumenter) er borte når
personen ikke lenger har konto.

Forslag til utviklerne (ikke gjort, går gjennom `/utvikle`): i `slett_konto`, slett
`company_signatures` der `user_id = p_user` og fjern bildet fra lagringen (bildet kan ikke fjernes
i SQL; gjøres i `src/lib/konto/slett.ts` etter RPC-en). Gi administratorene beskjed om at
signaturen er fjernet, så de kan legge inn en ny hvis personen fortsatt er ansatt.
Signaturer uten `user_id` fanges ikke opp. Det bør stå i hjelpeteksten for signaturer at de bør
knyttes til en bruker.

### (c) Teksten på /slett-konto og i appen

| Punkt | Funn |
|---|---|
| Hva som slettes | Appen nevner ikke kommende kalenderoppdrag, push og usendte føringer i samme setning. Siden nevner ikke usendte føringer. Ingen av dem nevner signaturen. |
| Hva som beholdes | Appen nevner ikke **bilder** og **dokumenter**. Siden nevner ikke dokumenter. |
| Hvor lenge | «inntil fem år» er feil. Bokføringsloven § 13: regnskapsmateriale skal oppbevares i fem år **etter utgangen av regnskapsåret**. Arbeidsmiljøloven § 10-7 har ingen fast frist. Appen sier ingenting om varighet. Google krever at det står hvor lenge data beholdes. |
| Hvem bestemmer | Teksten sier at data «tilhører» arbeidsgiveren. Bedre: arbeidsgiveren er ansvarlig og bestemmer hvor lenge. Den sier ikke at Devello sletter når kundeavtalen slutter. |
| Lovhenvisning | «har plikt» er for bastant. Om Devellos kopi av timene er regnskapsmateriale avhenger av om fakturagrunnlaget også ligger i POGO/Tripletex. Skriv «kan ha plikt». |
| Sikkerhetskopier | Ikke nevnt. Supabase tar sikkerhetskopier. «Med en gang» er riktig for databasen, ikke for kopiene. Oppgi antall dager (må sjekkes, se 9). |
| Klageadgang / personvernerklæring | Ikke nevnt. Ingen personvernerklæring finnes (se 3 d). |
| Arbeidsgiveren | Teksten sier ikke at arbeidsgiveren får beskjed. Det bør den få (se 3 d). |
| «Innen 30 dager» | Akseptabelt. Art. 12 nr. 3 sier «uten ugrunnet opphold og senest én måned» etter mottak. 30 dager er aldri lengre enn én måned med mer enn én dag (februar), og fristen kan forlenges med to måneder ved behov. Men det er uklart hva fristen regnes fra. Skriv at vi sletter så snart du har bekreftet, og senest 30 dager etter at vi mottok forespørselen. Hold internt mål på noen få virkedager. |

### (d) Personvernerklæring og databehandleravtale

- **Personvernerklæring for Devello Montør mangler.** Google Play og App Store krever en lenke til
  personvernerklæring i butikkoppføringen, og «Data safety» / «App Privacy» må stemme med den.
  Dette er en forutsetning for publisering, uavhengig av slettefunksjonen. Utkast i del 7.
- **Databehandleravtale** (finnes ikke ennå, avvik `2026-002`): må inneholde instruksen om
  selvbetjent sletting og hva som slettes/beholdes. Utkast i del 6.
- **Kundeavtale**: én setning om at montører kan slette egen konto, og at kunden får beskjed.

## 4. Tekstutkast: /slett-konto (erstatter brødteksten i `src/app/slett-konto/page.tsx`)

> **Slett kontoen din**
>
> Gjelder Devello og appen Devello Montør fra Devello AS. Kontoen din er opprettet av
> arbeidsgiveren din. Arbeidsgiveren er ansvarlig for opplysningene om deg i Devello, og Devello
> behandler dem på vegne av arbeidsgiveren.
>
> **Raskest:** Åpne Devello Montør, gå til **Meg** og trykk **Slett kontoen min**. Kontoen slettes
> med en gang, og arbeidsgiveren din får beskjed.
>
> Har du ikke appen, eller kommer du ikke inn? Fyll ut skjemaet under. Vi svarer fra
> post@devello.no for å bekrefte at det er deg. Når du har bekreftet, sletter vi kontoen så snart vi
> kan, og senest 30 dager etter at vi fikk forespørselen. Du og arbeidsgiveren din får beskjed når
> det er gjort.
>
> **Dette slettes med en gang**
> - Innloggingen din (e-postadresse og passord). Du kan ikke logge inn igjen.
> - Telefonnummeret ditt
> - Varsler og push-varsler til telefonen
> - Kommende oppdrag i kalenderen
> - Signaturen din, hvis arbeidsgiveren har lagret en. Dokumenter du allerede har signert,
>   beholder signaturen.
> - Føringer i appen som ikke er sendt ennå
>
> Sikkerhetskopiene våre slettes automatisk etter [N] dager.
>
> **Dette beholdes**
>
> Timer, materiell, notater og bilder du har ført på ordrer, og dokumenter du har fylt ut eller
> signert, blir stående med navnet ditt. Det er arbeidsgiverens timelister, fakturagrunnlag og
> dokumentasjon av arbeidet. Arbeidsgiveren kan ha plikt til å ta vare på dem etter
> arbeidsmiljøloven og bokføringsloven. Regnskapsmateriale skal oppbevares i fem år etter
> utgangen av regnskapsåret.
>
> Arbeidsgiveren din bestemmer hvor lenge opplysningene lagres. Devello sletter dem når
> arbeidsgiveren ber om det, og senest [X] dager etter at arbeidsgiverens avtale med Devello er
> avsluttet. Vil du at også disse opplysningene skal rettes eller slettes, kontakter du
> arbeidsgiveren din.
>
> Les mer i [personvernerklæringen](/personvern).

Linjene om signatur og «arbeidsgiveren får beskjed» skal bare stå hvis koden gjør det (3 b, 3 d).
Ellers strykes de.

## 5. Tekstutkast: bekreftelsen i appen (`montor/app/(app)/(tabs)/meg.tsx`)

> **Slett kontoen din?**
>
> Innloggingen, e-postadressen og telefonnummeret ditt slettes med en gang, sammen med varsler,
> kommende kalenderoppdrag og signaturen din. Du kan ikke angre.
>
> Timer, materiell, notater, bilder og dokumenter du har ført på ordrer, blir stående med navnet
> ditt. Det er timelister og fakturagrunnlag for {firma}, som bestemmer hvor lenge de lagres,
> vanligvis fem år etter utgangen av regnskapsåret. Spørsmål om dem tar du med {firma}.
>
> Mer om hva som slettes: app.devello.no/slett-konto

(Linjen om usendte føringer i utboksen beholdes som i dag.)

## 6. Databehandleravtale: ny bestemmelse (inn i avtalen når den lages, avvik 2026-002)

> **X. Sletting av brukerkonto på forespørsel fra brukeren**
>
> X.1 Behandlingsansvarlig instruerer Databehandler om å la brukere slette sin egen brukerkonto i
> Devello Montør, og om å slette en brukerkonto når brukeren ber om det gjennom
> app.devello.no/slett-konto og har bekreftet forespørselen fra e-postadressen kontoen er
> registrert med.
>
> X.2 Ved sletting stenger Databehandler innloggingen og sletter brukerens e-postadresse,
> telefonnummer, varsler, enhetsnøkler for push-varsler, kommende kalenderoppdrag og lagrede
> signaturbilder knyttet til brukeren. Timeføringer, materiell, notater, bilder og dokumenter på
> ordrer beholdes med brukerens navn, som en del av Behandlingsansvarliges data.
>
> X.3 Databehandler varsler Behandlingsansvarliges administratorer når en konto er slettet.
>
> X.4 Behandlingsansvarlig er ansvarlig for å vurdere om opplysninger som beholdes etter X.2 skal
> slettes eller anonymiseres, og for hvor lenge de lagres. Databehandler sletter eller anonymiserer
> slike opplysninger på skriftlig instruks fra Behandlingsansvarlig.
>
> X.5 Henvender en registrert seg til Databehandler med andre krav enn sletting av egen konto,
> videresender Databehandler henvendelsen til Behandlingsansvarlig uten ugrunnet opphold.

Kundeavtalen, én setning under brukere:

> Brukere kan slette sin egen konto. Kunden får da beskjed, og timer, materiell, notater og
> dokumenter på ordrer beholdes som kundens data. Se databehandleravtalen punkt X.

## 7. Personvernerklæring for Devello Montør (skjelett, krav for butikkene)

Publiseres på `app.devello.no/personvern` og lenkes fra butikkoppføringene, innloggingen og
`/slett-konto`. Innholdet må stemme med «Data safety» og «App Privacy».

1. **Hvem vi er.** Devello AS, org.nr. [ ], post@devello.no. Appen brukes av ansatte hos
   bedrifter som er kunder av Devello. Bedriften (arbeidsgiveren din) er behandlingsansvarlig.
   Devello er databehandler.
2. **Hva appen behandler.** Navn, e-postadresse, telefonnummer; timer, materiell, notater og
   status på ordrer; bilder du tar eller velger (kamera og bildebibliotek, bare når du bruker
   det); enhetsnøkkel for push-varsler. Appen samler ikke inn posisjon og bruker ikke
   reklame- eller analyseverktøy. [Sjekk før publisering.]
3. **Formål og grunnlag.** Arbeidsgiverens planlegging, timeregistrering, dokumentasjon og
   fakturering. Grunnlaget er arbeidsgiverens; spørsmål om det rettes til arbeidsgiveren.
4. **Hvem som får opplysningene.** Arbeidsgiveren din. Underdatabehandlere: [liste: database og
   lagring, drift, push-varsler (Apple/Google/Expo), e-post, eventuell AI-tjeneste, med land].
5. **Lagringstid.** Kontoopplysninger til kontoen slettes. Føringer på ordrer etter
   arbeidsgiverens instruks, vanligvis fem år etter utgangen av regnskapsåret. Alt slettes senest
   [X] dager etter at arbeidsgiverens avtale med Devello er avsluttet. Sikkerhetskopier etter [N]
   dager.
6. **Slette kontoen.** I appen under Meg, eller på app.devello.no/slett-konto.
7. **Rettighetene dine.** Innsyn, retting, sletting, begrensning, protest. Rettes til
   arbeidsgiveren; Devello hjelper arbeidsgiveren og videresender henvendelser.
8. **Klage.** Datatilsynet, datatilsynet.no.
9. **Endringer.** Dato for siste endring.

## 8. Andre funn (ikke juridiske krav, men bør fikses før prod)

- **Arbeidsgiveren får ikke beskjed** når en montør sletter kontoen. Det bør den få (e-post eller
  varsel til administratorene). Ellers vet ikke den behandlingsansvarlige at en konto er borte.
- **Sletteforespørsler fra skjemaet** (`devello_tilbakemeldinger`, type `sletting`) inneholder
  e-postadresse og fritekst og har ingen lagringstid. Forslag: slett dem 12 måneder etter at de er
  behandlet (nok til å dokumentere at vi har slettet).
- `slettet.devello.no` brukes i erstatnings-e-postadressen. Sjekk at domenet ikke har MX-post,
  så ingenting kan nå en tredjepart.

## 9. Må avklares før tekstene publiseres

- [N]: hvor mange dager Supabase-sikkerhetskopiene i prod beholdes (plan og PITR). Sander.
- [X]: frist for sletting etter at kundeavtalen er avsluttet. Noah (inn i DBA og kundeavtale).
- Om signaturen skal slettes (anbefalt) eller bare sperres. Sander/Noah.
- Om varsel til arbeidsgiveren bygges før prod. Hvis ikke, stryk den linjen i del 4 og 6.
- Databehandleravtale med Star Elektro (avvik 2026-002), med punktet i del 6.
