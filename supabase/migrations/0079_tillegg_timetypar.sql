-- Kva timetypar som er tillegg (kjøring, overtid) i montørappen.
--
-- Kvifor: til no var «tillegg» rekna ut som timetypane ingen hadde som
-- standard. Hos eit selskap utan lærlingar blei då «Timepris lærling» eit
-- tillegg alle kunne velje, så ein elektrikar kunne føre lærlingpris ved eit
-- feiltrykk. Noah, des 2026: kontoret skal sjølv krysse av kva som er tillegg.
--
-- Korleis:
-- - companies.addon_time_type_ids er lista kontoret har kryssa av under
--   Innstillinger → Ansatte. null = gammal regel (alle som ingen har som
--   standard), så selskap som ikkje har teke stilling, merkar ingen endring.
-- - Ingen FK på elementa i lista. Ein sletta eller inaktiv timetype blir
--   berre ignorert, sidan appen alltid filtrerer mot aktive timetypar.
-- - Fyller inn for selskap som har vanleg timetype (0077): alle aktive
--   timetypar som ikkje er nokon sin standard og ikkje heiter noko med
--   elektriker, lærling eller montør. Hos Star Elektro blir det «Kjøring».
-- - Ingen ny RLS-policy. Skrivinga går gjennom API-et med admin-sjekk.

alter table companies
  add column if not exists addon_time_type_ids uuid[];

update companies c
set addon_time_type_ids = coalesce((
  select array_agg(i.id order by i.name)
  from price_list_items i
  join price_lists l on l.id = i.price_list_id
  where i.company_id = c.id
    and i.kind = 'time'
    and i.active
    and l.active
    and i.id <> c.default_time_type_id
    and i.name not ilike '%elektriker%'
    and i.name not ilike '%lærling%'
    and i.name not ilike '%montør%'
    and not exists (
      select 1 from company_memberships m
      where m.company_id = c.id and m.default_time_type_id = i.id
    )
), '{}')
where c.default_time_type_id is not null
  and c.addon_time_type_ids is null;
