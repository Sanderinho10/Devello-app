-- Vanleg timetype for selskapet: gjeld alle ansatte som ikkje har fått eigen.
--
-- Kvifor: Noah vil at vanleg elektrikartimepris skal vere standard. Med berre
-- timetype per ansatt (0076) måtte kontoret setje elektrikar på kvar einaste
-- montør, elles kunne lærlingen framleis velje elektrikar. No set kontoret
-- den vanlege ein gong, og berre unntaka (lærlingane) per person.
--
-- Korleis:
-- - companies.default_time_type_id peikar på ein rad i timeprislista. Blir
--   rada sletta, blir feltet tomt og montøren vel sjølv som før.
-- - Fyller inn for selskap som har nøyaktig éin aktiv timetype med
--   «elektriker» i namnet (og ikkje «lærling»). Kontoret kan endre det under
--   Innstillinger → Ansatte. Selskap med fleire eller ingen treff blir ikkje rørte.
-- - Ingen ny RLS-policy. Skrivinga går gjennom API-et med admin-sjekk.

alter table companies
  add column if not exists default_time_type_id uuid
    references price_list_items(id) on delete set null;

update companies c
set default_time_type_id = t.id
from (
  select i.company_id, min(i.id::text)::uuid as id
  from price_list_items i
  join price_lists l on l.id = i.price_list_id
  where i.kind = 'time'
    and i.active
    and l.active
    and i.name ilike '%elektriker%'
    and i.name not ilike '%lærling%'
  group by i.company_id
  having count(*) = 1
) t
where c.id = t.company_id
  and c.default_time_type_id is null;
