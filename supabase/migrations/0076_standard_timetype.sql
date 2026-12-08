-- Standard timetype per ansatt, satt av kontoret.
--
-- Kvifor: lærlingar måtte trykke «Lærling» kvar gong dei førte timar i
-- montørappen, og eit feiltrykk gir feil pris på fakturaen. No set kontoret
-- timetypen ein gong per ansatt under Innstillinger → Ansatte.
--
-- Korleis:
-- - Kolonnen ligg på medlemskapet (bruker × selskap), ikkje på users. Ein
--   brukar kan vere med i fleire selskap, og timeprislista er per selskap.
-- - Peikar på ein rad i timeprislista. Blir rada sletta, blir feltet tomt og
--   montøren vel sjølv som før.
-- - Ingen ny RLS-policy: company_memberships har berre select for innlogga
--   brukarar. Skrivinga går gjennom API-et med admin-sjekk og company_id frå
--   sesjonen, så ein montør kan ikkje endre sin eigen timetype.

alter table company_memberships
  add column if not exists default_time_type_id uuid
    references price_list_items(id) on delete set null;
