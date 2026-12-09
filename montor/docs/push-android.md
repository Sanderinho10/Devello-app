# Push på Android — oppsett

Uten dette får Android-appen ikke push-token, og alle varsler (nytt oppdrag,
endret oppdrag) går på e-post i stedet. Per 8. des 2026 finnes 0 push-tokens
i prod. Gjøres én gang, av den som eier Expo-kontoen appen bygges fra.

Kilde: https://docs.expo.dev/push-notifications/fcm-credentials/

## 1. Firebase-prosjekt

1. Gå til https://console.firebase.google.com og lag et prosjekt («Devello»).
   Google Analytics trengs ikke.
2. Legg til en Android-app med pakkenavn **`no.devello.montor`** (må være
   nøyaktig dette).
3. Last ned `google-services.json` og legg den i `montor/google-services.json`.
   Fila har bare offentlige ID-er og skal sjekkes inn.
   `app.config.js` plukker den opp av seg selv.

## 2. FCM V1-nøkkel til EAS

1. I Firebase: Prosjektinnstillinger → Tjenestekontoer → **Generer ny privat nøkkel**.
   Dette er en hemmelighet. Ikke sjekk den inn (`.gitignore` stopper
   `*firebase-adminsdk*.json`).
2. Last den opp til Expo, på kontoen som bygger appen:
   - expo.dev → prosjektet → Credentials → Android → `no.devello.montor` →
     Service credentials → **FCM V1 service account key** → Add → last opp → Save.
   - eller `npx eas-cli@latest credentials` → Android → production →
     Google Service Account → Manage … for Push Notifications (FCM V1) → Upload.
3. Slett den lokale kopien av nøkkelen etterpå.

Flyttes Expo-prosjektet til en annen konto eller organisasjon, må nøkkelen
lastes opp der også.

## 3. Nytt bygg

Push krever nytt bygg (native endring, kan ikke sendes som EAS Update).
Se `docs/play-bygg.md` for profilene:

```sh
cd montor
npx eas-cli@latest build --platform android --profile pilot
```

## 4. Sjekk at det virker

1. Installer det nye APK-et, logg inn, gå til **Meg** og trykk «Slå på varsler».
   Kortet «Push virker ikke her» skal være borte.
2. I prod (lesing): `select platform, count(*) from push_tokens group by 1;`
   skal vise en `android`-rad.
3. Sett montøren opp på en avtale i kalenderen i nettappen. Varselet skal
   komme på låseskjermen innen noen sekunder.

Serveren trenger ingen endring. `EXPO_ACCESS_TOKEN` på Railway er valgfri
(bare om «Enhanced push security» er slått på i Expo).
