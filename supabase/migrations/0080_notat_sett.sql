-- Kontoret ser når montøren har meldt en endring fra tilbudet.
--
-- Kvifor: «Meld endring» i montørappen (og i nettappen) lagres som et notat
-- som begynner med «Endringer fra tilbudet:». Før fantes ikke noe som sa fra
-- til kontoret. Nå viser Notater-fanen på ordren et rødt tall for endringer
-- ingen andre enn forfatteren har sett, og tallet forsvinner når noen åpner fanen.
--
-- Korleis: to nye kolonner. seen_at er når en annen enn forfatteren først så
-- notatet, seen_by hvem. Skriving går med service role via
-- POST /api/orders/{id}/notat/sett. RLS er uendret, lesing dekkes av
-- order_notes_select (0046). Indeksen gjør tellingen per ordre billig.

alter table order_notes add column if not exists seen_at timestamptz;
alter table order_notes add column if not exists seen_by uuid references users(id) on delete set null;

create index if not exists order_notes_usett_idx on order_notes (order_id) where seen_at is null;
