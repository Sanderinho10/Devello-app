# Montørappen — API-kontrakt (v1)

Dette er kontrakten montørappen (Expo, iOS/Android) bygges mot. Alt her er
implementert og testbart i `Devello-app` med `npm run test:app-api`. Appen
trenger ikke vite noe som ikke står her.

- Base-URL: `https://app.devello.no` (lokalt `http://localhost:3000`).
- Alle svar er JSON. Feltnavn er databasens (snake_case). Datoer er ISO
  (`YYYY-MM-DD` for arbeidsdato, ellers tidsstempel med sone).
- `api_version` i `GET /api/app/meg` er `1`. Bump betyr brytende endring.

## Innlogging

Appen logger inn med **Supabase Auth direkte**, med de samme brukerne som
nettappen. Ingen egen auth-ordning, ingen API-nøkler.

```ts
import { createClient } from "@supabase/supabase-js";
const supabase = createClient(process.env.EXPO_PUBLIC_SUPABASE_URL!, process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY!);
const { data, error } = await supabase.auth.signInWithPassword({ email, password });
// data.session.access_token → Authorization-header under. supabase-js fornyer tokenet selv.
```

`EXPO_PUBLIC_SUPABASE_URL` og `EXPO_PUBLIC_SUPABASE_ANON_KEY` er de samme
verdiene som nettappens `NEXT_PUBLIC_SUPABASE_URL` / `_ANON_KEY`. Anon-nøkkelen
er offentlig — den gir ingenting uten et gyldig JWT, og RLS gjelder.

Hvert kall til API-et sender:

```
Authorization: Bearer <access_token>
```

Tokenet lever ~1 time; supabase-js fornyer det i bakgrunnen med refresh-token.
Bruk alltid `(await supabase.auth.getSession()).data.session?.access_token` rett
før kallet. Utgått eller ugyldig token → `401 { "error": "Ikke innlogget" }`.
Appen sender **ikke** cookies og trenger ikke CORS (native).

## Feilkoder

| Kode | Når | Body |
| --- | --- | --- |
| 400 | Validering (manglende felt, ugyldig verdi, ordren er avsluttet) | `{ "error": "…" }` — tekst som kan vises til montøren |
| 401 | Ikke innlogget / token utgått | `{ "error": "Ikke innlogget" }` |
| 403 | Ordre-modulen er av, eller handlingen gjelder andres føring | `{ "error": "Ordre-modulen er ikke aktivert for dette selskapet." }` / `{ "error": "Du kan bare endre dine egne timer." }` |
| 404 | Ordren, føringen, notatet eller varen finnes ikke i selskapet | `{ "error": "Fant ikke ordren" }` |
| 500 | Uventet | `{ "error": "…" }` |

409 brukes ikke. Alle feiltekster er norsk bokmål og kan vises som de er.

## Idempotens — `client_id`

Appen skal virke uten dekning og sende føringene når nettet er tilbake. Hver
føring (timer, materiell, notat, bilde) får en **`client_id`**: en UUID v4
laget i appen når føringen opprettes lokalt. Regelen:

- Første gang serveren ser `client_id` → **201** med raden.
- Samme `client_id` igjen (uansett hvor mange ganger, uansett om ordren i
  mellomtida er merket ferdig) → **200** med den eksisterende raden. Aldri to
  rader, aldri 409.
- To samtidige kall med samme `client_id` → én får 201, den andre 200. Samme
  rad.
- `client_id` er valgfri. Uten den lages en ny rad hver gang (nettappen).

Behold `client_id` i appens lokale kø til svaret er 200 eller 201; kast
føringen bare på 400/403/404 (og vis feilen). Ved 401 og nettverksfeil: behold
og prøv igjen.

## Rettigheter

`role` fra `GET /api/app/meg` er `admin` eller `standard`. En standardbruker
(montør) kan lese alt i selskapet, føre på alle aktive ordrer, og endre/slette
**egne** timer, materiell og notat. Andres → 403. Admin kan alt.

Ordrestatus `fakturert` og `avbrutt` er avsluttet: alle skrive-kall gir
`400 { "error": "Ordren er avsluttet og kan ikke føres på." }`. `ferdig` kan
fortsatt føres på.

---

## GET /api/app/meg

Første kall etter innlogging. Bruk `timetyper` i timeføringen og
`materials_markup_pct` til å vise salgspris i materiellsøket.

```json
{
  "user": { "id": "uuid", "full_name": "Kari Nordmann", "email": "kari@star.no", "role": "standard", "standard_timetype_id": "uuid" },
  "company": { "id": "uuid", "name": "Star Elektro AS", "materials_markup_pct": 25 },
  "timetyper": [
    { "id": "uuid", "name": "Lærling", "unit_price": 495 },
    { "id": "uuid", "name": "Overtid 50 %", "unit_price": 1342.5 }
  ],
  "api_version": 1
}
```

`timetyper` er per bruker (0076, 0077). Kontoret setter en vanlig timetype
for selskapet og eventuelt en egen per ansatt under Innstillinger → Ansatte.
Brukerens standard (egen, ellers den vanlige) står først, og de andre
standardene (f.eks. «Elektriker» for en lærling) er tatt ut. Tillegg som ingen
har som standard (overtid, kjøring) er med. Uten standard: alle, som før.
`user.standard_timetype_id` er `uuid | null`, og mangler fra eldre servere.
Appen forhåndsvelger den.

Feil: 401; 403 når ordre-modulen er av (vis teksten).

```sh
curl -H "Authorization: Bearer $TOKEN" https://app.devello.no/api/app/meg
```

## GET /api/app/ordrar

Ordrelista. `status=aktive` (standard) = `opna`, `paagaar`, `ferdig`.
`status=alle` tar med `fakturert` og `avbrutt`. `q` søker på ordrenummer
(prefiks), tittel og kundenavn. `limit` maks 500, standard 200.

Sortering: `paagaar` først, så `opna`, så `ferdig`; nyest oppdatert øverst
innenfor hver. `mine_timar` er den innloggedes timer på ordren.

```
GET /api/app/ordrar?status=aktive&q=1042&limit=200
```

```json
{
  "ordrar": [
    {
      "id": "uuid",
      "order_no": 1042,
      "status": "paagaar",
      "title": "Bytte sikringsskap",
      "customer_name": "Ola Nordmann",
      "customer_phone": "900 00 000",
      "site_address": "Storgata 12, 5003 Bergen",
      "updated_at": "2026-09-28T07:12:00.000+00:00",
      "mine_timar": 12.5
    }
  ]
}
```

```sh
curl -H "Authorization: Bearer $TOKEN" "https://app.devello.no/api/app/ordrar?status=aktive"
```

## GET /api/app/ordrar/{id}

Én ordre med alt appen viser. `timer` og `materiell` er **alle** på ordren
(montøren skal se kollegaenes), nyest først, maks 200 hver. `bilete` er
opplastede bilder (`order_documents` med `kind = "fil"` og bilde-MIME);
`notat[].bilete` er de som hører til notatet. `lovlege_overgangar` sier
hvilke statuser ordren kan settes til — vis knapp for `paagaar` («Start
jobben») og `ferdig` («Ferdig»), aldri `avbrutt` eller `opna`. En åpen
ordre kan settes rett til `ferdig`; kontoret ser ferdige ordrer i lista
«Klare til fakturering».

`tilbud` er tilbudet kunden sa ja til, post for post og uten priser — `null`
for en ordre uten tilbud. `ordre.order_type` er `fastpris`,
`tid_og_materiell` eller `null` (ikke valgt).

```json
{
  "ordre": {
    "id": "uuid", "company_id": "uuid", "order_no": 1042, "status": "paagaar",
    "title": "Bytte sikringsskap", "description": "…", "description_source": "manuell",
    "customer_name": "Ola Nordmann", "customer_contact": null, "customer_email": null,
    "customer_phone": "900 00 000", "site_address": "Storgata 12, 5003 Bergen",
    "lead_id": null, "draft_id": null, "quote_type": null, "planned_total": null,
    "boligmappa_number": null, "boligmappa_property": null,
    "created_by": "uuid", "created_at": "…", "updated_at": "…", "closed_at": null
  },
  "timer": [
    {
      "id": "uuid", "company_id": "uuid", "order_id": "uuid", "user_id": "uuid", "user_name": "Kari Nordmann",
      "work_date": "2026-09-27", "price_item_id": "uuid", "time_type_name": "Elektriker", "unit_price": 895,
      "hours": 7.5, "note": "Trekking i kjeller", "billable": true, "created_by": "uuid",
      "created_at": "…", "updated_at": "…", "invoice_draft_id": null, "client_id": "uuid"
    }
  ],
  "materiell": [
    {
      "id": "uuid", "company_id": "uuid", "order_id": "uuid", "source": "manuell",
      "supplier_item_id": "uuid", "item_no": "1000270", "name": "PFXP-EX 500V 3G1,5MM²", "unit": "m",
      "quantity": 50, "cost_price": 18.06, "markup_pct": 25, "sale_price": 22.58, "note": null,
      "billable": true, "registered_by": "uuid", "registered_at": "…", "updated_at": "…",
      "invoice_line_id": null, "replaced_by": null, "invoice_draft_id": null, "client_id": "uuid"
    }
  ],
  "notat": [
    {
      "id": "uuid", "company_id": "uuid", "order_id": "uuid", "user_id": "uuid", "user_name": "Kari Nordmann",
      "text": "Gammelt skap hadde skrusikringer. Tok bilde før riving.", "client_id": "uuid",
      "created_at": "…", "updated_at": "…",
      "bilete": [ { "id": "uuid", "title": "IMG_0042", "file_name": "IMG_0042.jpg", "created_at": "…", "note_id": "uuid" } ]
    }
  ],
  "bilete": [ { "id": "uuid", "title": "IMG_0042", "file_name": "IMG_0042.jpg", "created_at": "…", "note_id": "uuid" } ],
  "tilbud": {
    "quote_type": "fastpris", "quote_no": 1007, "title": "Bytte sikringsskap",
    "sections": [
      { "title": "Arbeid og materiell", "lines": [ { "description": "Sikringsskap 3-fas, 36 moduler", "quantity": 1, "unit": "stk" } ] }
    ],
    "assumptions": ["Eksisterende inntak beholdes."]
  },
  "lovlege_overgangar": ["ferdig", "opna", "avbrutt"]
}
```

`quote_snapshot` er utelatt fra `ordre` (stort, og med priser); det appen
viser av tilbudet står i `tilbud`. Endringer montøren melder fra tilbudet
lagres som et vanlig notat (`POST /api/orders/{id}/notat`) som begynner med
«Endringer fra tilbudet:» — tilbudet selv røres aldri.
`materiell[].source` er `manuell` (ført i appen/nettappen), `faktura`
(fra leverandørfaktura — mengde og kost er låst) eller `pakkseddel`. Linjer
med `replaced_by` satt er erstattet av en fakturalinje og teller ikke i
summer — vis dem nedtonet eller skjul dem. `invoice_draft_id` satt = med på
et overført fakturaforslag, låst.

Feil: 404 ordren finnes ikke i selskapet.

```sh
curl -H "Authorization: Bearer $TOKEN" https://app.devello.no/api/app/ordrar/$ORDER_ID
```

## PATCH /api/orders/{id} — status og tekstfelt

```json
{ "status": "paagaar" }
```

`status` må stå i `lovlege_overgangar`, ellers 400. `fakturert` kan aldri
settes herfra. Tekstfelt kan også endres (`title`, `description`,
`customer_name`, `customer_contact`, `customer_email`, `customer_phone`,
`site_address`). Svar: 200 med ordren.

```sh
curl -X PATCH -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"status":"paagaar"}' https://app.devello.no/api/orders/$ORDER_ID
```

## POST /api/orders — ny ordre uten tilbud

Servicejobb som kom på telefon. Bare `title` er påkrevd.

```json
{ "title": "Bytte stikkontakt", "customer_name": "Ola Nordmann", "customer_phone": "900 00 000", "site_address": "Storgata 12" }
```

Svar: `201 { "id": "uuid", "order_no": 1043 }`.

## POST /api/orders/{id}/timer

```json
{
  "work_date": "2026-09-27",
  "price_item_id": "uuid fra timetyper",
  "hours": 7.5,
  "note": "Trekking i kjeller",
  "client_id": "uuid v4 laget i appen"
}
```

- `work_date` `YYYY-MM-DD`, påkrevd. `hours` 0 < x ≤ 24, påkrevd (`"7,5"`
  godtas). `price_item_id` må være en aktiv timetype i selskapet; appen viser
  bare `timetyper`. Serveren avviser ikke en type som er filtrert bort fra
  brukerens liste, bevisst: en føring i utboksen skal ikke låse seg fast. Låsen
  til standard timetype gjelder altså i appen, ikke i API-et. `note` valgfri.
- `user_id` kan sendes av admin for å føre på vegne av andre; standardbruker
  får 403. Uten `user_id` er det alltid en selv.
- Svar: **201** `TimeEntry` (som i `timer[]` over, uten `user_name`), eller
  **200** samme rad når `client_id` er sett fra før.

```sh
curl -X POST -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"work_date":"2026-09-27","price_item_id":"'$TIMETYPE'","hours":7.5,"client_id":"'$(uuidgen)'"}' \
  https://app.devello.no/api/orders/$ORDER_ID/timer
```

### PATCH /api/orders/{id}/timer/{entryId}

Egne timer, eller admin. Felt: `work_date`, `hours`, `note`, `billable`,
`price_item_id`. Fakturerte timer (`invoice_draft_id` satt) → 400. Svar 200.

### DELETE /api/orders/{id}/timer/{entryId}

Egne, eller admin. Svar `200 { "ok": true }`.

## POST /api/orders/{id}/materiell

Fra katalogen (vanlig i appen — søk eller strekkode først):

```json
{ "supplier_item_id": "uuid fra /api/grossist/sok", "quantity": 50, "note": null, "client_id": "uuid" }
```

Fritekst (ikke i katalogen):

```json
{ "name": "Diverse festemateriell", "unit": "stk", "quantity": 1, "sale_price": 250, "client_id": "uuid" }
```

- `quantity` > 0, påkrevd. Fra katalogen kopieres elnummer, navn, enhet og
  kostpris (netto, ellers liste) inn, og salgsprisen regnes med selskapets
  påslag, eller `markup_pct` om det sendes. Fritekst: `name` påkrevd, og
  `sale_price` eller `cost_price` (da regnes salgsprisen med påslag).
- Svar **201** `MaterialEntry`, eller **200** samme rad på gjentatt
  `client_id`. 404 når `supplier_item_id` ikke finnes i selskapets katalog.

```sh
curl -X POST -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"supplier_item_id":"'$ITEM'","quantity":50,"client_id":"'$(uuidgen)'"}' \
  https://app.devello.no/api/orders/$ORDER_ID/materiell
```

### PATCH /api/orders/{id}/materiell/{entryId}

Egne, eller admin. Felt: `quantity`, `markup_pct`, `sale_price`, `note`,
`billable`. Linjer fra faktura kan ikke få endret mengde. Svar 200.

### DELETE /api/orders/{id}/materiell/{entryId}

Egne, eller admin. Svar `200 { "ok": true }`.

## GET /api/grossist/sok — katalog og strekkode

```
GET /api/grossist/sok?q=<tekst | elnummer | EAN>&limit=20
```

- 8–14 siffer som er en GTIN (EAN fra kameraet) → den varen først.
- Bare siffer → prefiks på elnummer. Ellers tekstsøk på navn.
- `limit` maks 50. Tom `q` gir `{ "items": [] }`.

```json
{
  "items": [
    {
      "id": "uuid", "supplier_id": "uuid", "supplier_name": "Onninen",
      "item_no": "1000270", "gtin": "7020160123456", "name": "PFXP-EX 500V 3G1,5MM²", "unit": "m",
      "list_price_per_unit": 123.3, "net_price_per_unit": 18.06
    }
  ]
}
```

Prisene er per måleenhet (kabel per meter). `net_price_per_unit` er null når
grossisten ikke har gitt rabatt; da er kostprisen listeprisen. Salgspris å
vise: `(net ?? list) × (1 + materials_markup_pct / 100)`.

```sh
curl -H "Authorization: Bearer $TOKEN" "https://app.devello.no/api/grossist/sok?q=7020160123456"
```

## POST /api/orders/{id}/notat

```json
{ "text": "Gammelt skap hadde skrusikringer.", "client_id": "uuid" }
```

`text` 1–4000 tegn. Svar **201** `OrderNote` (`id, company_id, order_id,
user_id, text, client_id, created_at, updated_at`), eller **200** samme rad
på gjentatt `client_id`. Bilder knyttes etterpå med `note_id` i
dokument-opplastingen under.

```sh
curl -X POST -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"text":"Gammelt skap hadde skrusikringer.","client_id":"'$(uuidgen)'"}' \
  https://app.devello.no/api/orders/$ORDER_ID/notat
```

### DELETE /api/orders/{id}/notat/{noteId}

Egne, eller admin (403 ellers). Bildene blir stående som vanlige dokumenter
på ordren. Svar `200 { "ok": true }`.

## POST /api/orders/{id}/dokumenter — bilde/fil

`multipart/form-data`:

| Felt | | |
| --- | --- | --- |
| `file` | påkrevd | bilde (`image/*`) eller PDF, maks 25 MB. Komprimer bilder i appen (≈1600 px, jpeg 0.8) |
| `title` | valgfri | standard = filnavnet uten endelse |
| `note_id` | valgfri | notatet bildet hører til — må høre til samme ordre, ellers 400 |
| `client_id` | valgfri | idempotens som over |

Svar **201** `OrderDocument` (`id, order_id, kind: "fil", title, file_name,
mime_type, storage_path, note_id, client_id, created_at, …`), eller **200**
på gjentatt `client_id`. Ordre med status `avbrutt` → 400.

```sh
curl -X POST -H "Authorization: Bearer $TOKEN" \
  -F "file=@IMG_0042.jpg;type=image/jpeg" -F "title=Skap før riving" -F "note_id=$NOTE_ID" -F "client_id=$(uuidgen)" \
  https://app.devello.no/api/orders/$ORDER_ID/dokumenter
```

I React Native: `formData.append("file", { uri, name: "IMG_0042.jpg", type: "image/jpeg" } as any)`.

## GET /api/orders/{id}/dokumenter/{docId}/fil?format=json

```json
{ "url": "https://….supabase.co/storage/v1/object/sign/…", "expires_in": 300 }
```

`url` er en signert lenke som svarer på GET uten headers i 300 sekunder —
bruk den rett i `<Image source={{ uri: url }}>`. Hent ny når den er utgått.
Uten `format=json` svarer ruta med redirect til samme lenke (nettappen).

```sh
curl -H "Authorization: Bearer $TOKEN" "https://app.devello.no/api/orders/$ORDER_ID/dokumenter/$DOC_ID/fil?format=json"
```

## GET /api/app/kalender — programmet mitt

Avtalene montøren er satt opp på, og avtaler uten deltakere (gjelder hele
firmaet, `deltakarar` er tom). Uten `fra`/`til`: i dag og 14 dager fram
(maks 120 dager). `alle=1` tar med hele firmaets kalender.

```
GET /api/app/kalender?fra=2026-11-09T00:00:00Z&til=2026-11-16T00:00:00Z
```

```json
{
  "hendingar": [
    {
      "id": "uuid",
      "kind": "oppdrag",
      "title": "Nytt sikringsskap",
      "egen_tittel": "",
      "description": "Nøkkel i postkassen",
      "location": null,
      "starts_at": "2026-11-09T09:00:00+00:00",
      "ends_at": "2026-11-09T14:00:00+00:00",
      "all_day": false,
      "order": { "id": "uuid", "order_no": 1001, "title": "Nytt sikringsskap", "customer_name": "Kari Nordmann", "site_address": "Storgata 12, Bergen", "status": "opna" },
      "deltakarar": [{ "id": "uuid", "navn": "Noah Berg" }]
    }
  ]
}
```

`kind` er `oppdrag`, `mote`, `fravaer` eller `annet`. `order` er satt bare for
oppdrag — trykk åpner ordren. `location` tom på et oppdrag: bruk
`order.site_address`. Heldagsavtaler (`all_day`) går fra midnatt til midnatt
norsk tid; vis dem uten klokkeslett. Kalenderen endres bare fra nettappen
(administrator).

## GET /api/app/timeforslag — før timer fra kalenderen

Oppdrag montøren var satt opp på, men ikke har ført timer for. Vis dem
øverst på startsiden: «Mandag 10–15 på #1001 — før 5 t?»

```
GET /api/app/timeforslag?fra=2026-11-03&til=2026-11-09
```

Uten datoer: de siste 7 dagene til og med i dag (maks 31).

```json
{
  "forslag": [
    {
      "user_id": "uuid",
      "user_name": "Noah Berg",
      "order": { "id": "uuid", "order_no": 1001, "title": "Nytt sikringsskap", "customer_name": "Kari Nordmann" },
      "work_date": "2026-11-09",
      "fra": "2026-11-09T09:00:00.000Z",
      "til": "2026-11-09T14:00:00.000Z",
      "timar": 5,
      "event_ids": ["uuid"],
      "price_item_id": "uuid",
      "time_type_name": "Elektriker"
    }
  ]
}
```

Ett trykk fører forslaget med vanlig `POST /api/orders/{order.id}/timer`
(`work_date`, `price_item_id`, `hours: timar`, gjerne med `client_id`). La
montøren justere timene først om han vil — f.eks. minus lunsj. Forslaget
forsvinner så snart noe er ført på ordren den dagen. Bare oppdrag (ikke
møter eller fravær), avrundet til nærmeste kvarter. `price_item_id` er
timetypen montøren brukte sist (helst på samme ordre); `null` når selskapet
ikke har timetyper.

## GET /api/app/timer — timene mine for uka

Alle føringene til den innloggede i en periode, på tvers av ordrer og
interntid. Brukes av ukeoversikten under Meg.

```
GET /api/app/timer?fra=2026-12-07&til=2026-12-13
```

Uten datoer: de siste 7 dagene til og med i dag (maks 62 dager, høyst 500 føringer). Bare egne
føringer, filtrert på selskapet i sesjonen.

```json
{
  "fra": "2026-12-07",
  "til": "2026-12-13",
  "timer": [
    {
      "id": "uuid",
      "order_id": "uuid",
      "order_no": 1001,
      "order_title": "Nytt sikringsskap",
      "order_status": "paagaar",
      "internal_activity_id": null,
      "activity_name": null,
      "work_date": "2026-12-08",
      "price_item_id": "uuid",
      "time_type_name": "Elektriker",
      "hours": 7.5,
      "note": "Montert skap",
      "invoice_draft_id": null,
      "client_id": "uuid",
      "created_at": "2026-12-08T15:02:11Z"
    }
  ]
}
```

Retting fra appen går med `PATCH /api/orders/{order_id}/timer/{id}` (se
over). Interntid og fakturerte føringer vises, men kan ikke rettes i appen.

## POST /api/app/push-token — varsler

Når sjefen setter montøren på et oppdrag, flytter det eller tar ham av det,
får montøren push. Uten registrert token går varselet på e-post i stedet.

Registrer Expo-tokenet etter innlogging og hver gang appen starter
(idempotent):

```ts
import * as Notifications from "expo-notifications";
const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
await fetch(`${BASE}/api/app/push-token`, {
  method: "POST",
  headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
  body: JSON.stringify({ token, platform: Platform.OS }),
});
```

Ved utlogging: `DELETE /api/app/push-token` med `{ "token": "…" }` — ellers
får telefonen varslene til forrige bruker.

Pushen har `data: { type, event_id, order_id }`. `type` er `nytt_oppdrag`,
`endra_oppdrag` eller `fjerna_oppdrag`. Trykk på varselet: åpne ordren når
`order_id` er satt og typen ikke er `fjerna_oppdrag`, ellers kalenderen.

## GET /api/app/varsel og POST /api/app/varsel/lest

Alle varsler, også de som ikke kom fram som push. `ulest` er tallet til
merket på ikonet.

```json
{
  "varsel": [
    { "id": "uuid", "kind": "nytt_oppdrag", "title": "Nytt oppdrag: #1001 Nytt sikringsskap",
      "body": "man. 9. nov. 10:00–15:00 · Storgata 12, Bergen", "event_id": "uuid",
      "order_id": "uuid", "read_at": null, "created_at": "…" }
  ],
  "ulest": 1
}
```

`POST /api/app/varsel/lest` med `{ "ids": ["uuid"] }` merker de valgte som
lest; med `{}` merkes alle.

## DELETE /api/konto — slett kontoen min

Brukes av «Slett kontoen min» på Meg (Google Play og App Store krever det).
Sletter bare den innloggede sin egen konto. Virker også uten aktivt abonnement.

Body: `{ "bekreft": "slett" }`

| Status | Betyr |
|---|---|
| 200 `{ "ok": true }` | Kontoen er slettet. Økta er død på serveren: logg ut lokalt (`signOut({ scope: "local" })`), ikke kall flere endepunkter. |
| 400 | `bekreft` mangler. |
| 401 | Ikke innlogget. |
| 409 `{ "error": "…" }` | Kan ikke slettes: siste administrator, eneste bruker i selskapet, eller demokontoen for gjennomgang. Vis `error` som den er. |

Slettes: innlogging, e-post, telefon, push-tokens, varsler, kommende kalenderoppdrag, signatur.
Beholdes med navnet: timer, materiell, notater, bilder og dokumenter (selskapets timelister og
fakturagrunnlag). Databasefunksjonen `slett_konto` (migrasjon 0081) gjør alt i én transaksjon.
Uten innlogging: nettsiden `/slett-konto` (skjema, lagres som type «sletting» på /devello/tilbakemeldinger).

## Anbefalt flyt i appen

1. Innlogging → `GET /api/app/meg` (cache `timetyper` og påslag), og
   `POST /api/app/push-token`.
2. Startside: `GET /api/app/kalender` (i dag først) og
   `GET /api/app/timeforslag` øverst.
3. `GET /api/app/ordrar` → liste. Pull-to-refresh.
4. Ordre → `GET /api/app/ordrar/{id}`. Knapper fra `lovlege_overgangar`.
5. Føringer legges i en lokal kø med `client_id` og sendes i rekkefølge når
   nettet er tilbake. Notat før bildene som hører til det (bildene trenger
   `note_id` fra svaret).
6. Etter vellykket sending: hent ordren på nytt.

## Interntid og varer fra bil

Nettappen har dette fra migrasjon 0068. Appskjermene er ikke bygget ennå;
endepunktene under er de appen skal bruke.

`GET /api/app/meg` har to nye lister:

```json
{
  "interne_aktiviteter": [{ "id": "uuid", "name": "Møte" }],
  "lager": [{ "id": "uuid", "location_no": 1003, "name": "Bilen til Martin", "kind": "bil", "user_id": "uuid", "min": true }]
}
```

### POST /api/timer/intern

Fører interntid — timer som ikke hører til noen ordre.

```json
{
  "work_date": "2026-11-14",
  "internal_activity_id": "uuid fra interne_aktiviteter",
  "hours": 1.5,
  "note": "HMS-møte",
  "client_id": "uuid laget i appen"
}
```

Samme regler som timer på en ordre: `client_id` gjør kallet idempotent, og
bare en administrator kan sende `user_id` for å føre for andre. Føringen
får pris 0 og er ikke fakturerbar. Den har `order_id: null` og
`internal_activity_id` satt.

`PATCH /api/timer/{id}` og `DELETE /api/timer/{id}` endrer og sletter en
timeføring uansett hva den er ført på. PATCH med `order_id` flytter den til
en annen ordre (med `price_item_id` når den kommer fra interntid), og med
`internal_activity_id` gjør den om til interntid.

### GET /api/lager/{id}

Det som ligger i bilen: `{ lager, varer, verdi }`. Hver vare har `key`,
`item_no`, `name`, `unit`, `quantity` og `cost_price` (siste innpris).

### Materiell fra bil

`POST /api/orders/{id}/materiell` tar to nye felt:

- `stock_location_id` — bilen varen tas fra. Mengden trekkes fra bilens
  beholdning i samme kall.
- `stock_key` — `key` fra `GET /api/lager/{id}`. Navn, enhet og kostpris
  kopieres fra bilen. Uten den brukes `supplier_item_id` eller fritekst som
  før, og bilen går i minus om varen aldri ble ført inn.

Slettes materiell-linja, er varen tilbake i bilen. Endres mengden, følger
uttaket med.
