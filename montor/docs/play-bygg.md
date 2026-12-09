# Play-bygg, oppdateringer og krasjrapportering

Gjelder fra versjon 0.2.0. Rekkefølgen under er viktig: punkt 1 må være
gjort før første AAB lastes opp til Play.

## 1. Signeringsnøkkelen (før første opplasting til Play)

Rogers APK er signert med keystore-en EAS laget på Expo-kontoen `sandersol`.
Android godtar bare en oppdatering som er signert med **samme nøkkel**. Får
Play-versjonen en annen nøkkel, må Roger avinstallere, og da forsvinner alt
som ligger usendt i utboksen.

Play App Signing betyr at Google signerer appen før den sendes til telefonene.
Som standard lager Google en ny nøkkel. Det skal vi **ikke** gjøre. Vi gir
Google den samme nøkkelen som Rogers APK har.

1. **Backup av keystore** (gjøres nå, uansett):
   `npx eas-cli@latest credentials -p android` → profil `production` →
   Keystore → «Download existing keystore». Du får en `.jks`-fil og tre
   verdier (keystore-passord, alias, nøkkelpassord). Legg alt i
   passordbehandleren. Aldri i git (`.gitignore` stopper `*.jks`).
   Noter SHA-1-fingeravtrykket som vises.
2. **Sjekk at preview og production bruker samme keystore.** Samme meny,
   profil `preview`: SHA-1 skal være lik. Er den ikke det, si fra før du går
   videre.
3. **Lag appen i Play Console** (`no.devello.montor`). Når Play spør om
   app-signering ved første versjon: velg å bruke en eksisterende nøkkel
   («Change app signing key» / «Use existing key») → «Export and upload a key
   from Java keystore». Last ned PEPK-verktøyet, kjør det mot `.jks`-fila
   fra punkt 1, og last opp den krypterte fila det lager.
4. **Kontroller** under Test and release → App integrity → App signing:
   SHA-1 for «App signing key» skal være den samme som i punkt 1.
5. Upload-nøkkelen kan være den samme keystore-en, så EAS bygger og laster
   opp som før.

Nøkkelen kan bare byttes før appen slippes til åpen testing eller produksjon.
Velges feil nøkkel og appen slippes, er det for sent.

**Sikkerhetsnett:** Før Roger bytter til Play-versjonen, be ham åpne
**Meg** og se at utboksen er tom (alt sendt). Da mister han ingenting selv om
noe går galt, bare innloggingen.

**Flytting til org «devello»:** gjør backupen i punkt 1 først. Følger ikke
keystore-en med, last den opp igjen med `eas credentials` → «Set up a new
keystore» → bruk eksisterende fil.

## 2. Bygg

| Profil | Fil | Kanal | Til hvem |
|---|---|---|---|
| `preview` | APK | `preview` | Noah og Sander, testing |
| `pilot` | APK | `production` | Roger fram til Play er klar |
| `production` | AAB | `production` | Google Play |

```sh
cd montor
npx eas-cli@latest build -p android --profile production   # AAB til Play
npx eas-cli@latest build -p android --profile pilot        # APK til Roger
```

`versionCode` telles opp av EAS (`appVersionSource: remote`), så Play-versjonen
får høyere nummer enn Rogers APK. Første AAB lastes opp for hånd i Play
Console. Senere kan `npx eas-cli@latest submit -p android` legge den i
intern testing som utkast (krever en Google-tjenestekonto lastet opp til EAS).

Før produksjonsbygget: push på Android må være satt opp
(`docs/push-android.md`, `google-services.json` i `montor/`), og
slett-konto (PR 92) må være i prod.

## 3. Oppdateringer over lufta (EAS Update)

Endringer i bare JavaScript (skjermer, tekst, logikk) kan sendes uten nytt
bygg. Appen henter dem i bakgrunnen ved oppstart og når den kommer i
forgrunnen (maks én gang i timen), og bruker dem neste gang den startes helt
på nytt. Den lastes aldri om midt i bruk.

```sh
cd montor
npm run oppdater:preview   # bare preview-bygg (Noah og Sander)
npm run oppdater:prod      # alle med pilot- eller Play-bygg
```

Send alltid til `preview` først, test, og så `prod`. Meg-skjermen viser
kanal og hvilken oppdatering som kjører, f.eks. «0.2.0 · production · a1b2c3d».

**Når trengs nytt bygg?** Når en pakke med native kode legges til eller
fjernes (`expo-*`, `react-native-*`, `@sentry/*` osv.), eller app.json/plugins
endres. Da må `version` i `app.json` økes (f.eks. 0.2.0 → 0.3.0). En
oppdatering når bare bygg med samme `version` (`runtimeVersion: appVersion`),
så en glemt versjonsøkning kan gi krasj. Er du i tvil: øk versjonen og bygg.

Byggene fra før 0.2.0 (Rogers nåværende APK) har ikke expo-updates og må
byttes ut én gang.

## 4. Krasjrapportering (Sentry)

Av til `EXPO_PUBLIC_SENTRY_DSN` er satt. Sendes: feilmelding, stakk,
telefonmodell, appversjon og bruker-id. Ikke navn, e-post, IP eller
konsoll-logger.

1. Lag konto på sentry.io, velg **EU-region** ved oppstart (data i EU).
   Gratisplanen (Developer) holder for piloten: 1 bruker, 5 000 feil i
   måneden, 30 dager historikk. Team koster 26 USD/mnd (årlig) hvis flere
   skal inn.
2. Lag et React Native-prosjekt, org `devello`, prosjekt `montor` (ellers
   sett `SENTRY_ORG`/`SENTRY_PROJECT` som EAS-variabler).
3. EAS-variabler (preview og production):
   - `EXPO_PUBLIC_SENTRY_DSN` (plaintext, DSN-en er ikke hemmelig)
   - `SENTRY_AUTH_TOKEN` (sensitive) for opplasting av kildekart
   - `SENTRY_URL=https://de.sentry.io/` hvis org-en ligger i EU
4. Kildekart for en EAS Update:
   `npx eas-cli@latest env:exec production 'npx @sentry/expo-upload-sourcemaps dist'`

Sentry er en ny databehandler. Databehandleravtale (DPA) aksepteres i
Sentry-innstillingene og føres i personvernoversikten.
