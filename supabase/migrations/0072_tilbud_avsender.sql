-- Avsenderen på tilbudet er den som laget det.
--
-- Hvorfor: PDF-en har til nå hatt kontaktpersonen fra firmaprofilen øverst,
-- uansett hvem som laget tilbudet. I et firma med flere som regner på jobber
-- sto alle tilbud i daglig leders navn, og kunden ringte feil person.
--
-- Hvordan:
--   - drafts.created_by er brukeren som laget tilbudet. Settes første gang
--     utkastet genereres, og står gjennom regenerering og nye versjoner.
--   - users.phone er brukerens eget nummer. Firmaprofilens kontaktfelt er
--     fortsatt reserven for den som mangler navn på brukeren sin.
--   - Eldre tilbud får den som først rørte dem, lest ut av versjonsloggen.
--   - Den som er kontaktperson i firmaprofilen får nummeret derfra, så
--     ingenting forsvinner fra tilbudene deres.
--   - Kan kjøres flere ganger.

alter table drafts
  add column if not exists created_by uuid references users(id) on delete set null;

comment on column drafts.created_by is
  'Brukeren som laget tilbudet. Navn, e-post og telefon derfra står som avsender i PDF-en.';

alter table users
  add column if not exists phone text;

comment on column users.phone is
  'Brukerens eget telefonnummer. Står på tilbudene brukeren lager.';

update drafts d
   set created_by = v.created_by
  from (
    select distinct on (draft_id) draft_id, created_by
      from draft_versions
     where created_by is not null
     order by draft_id, version
  ) v
 where v.draft_id = d.id
   and d.created_by is null;

update users u
   set phone = b.contact_phone
  from company_brand b
 where b.company_id = u.company_id
   and u.phone is null
   and nullif(btrim(b.contact_phone), '') is not null
   and lower(btrim(b.contact_email)) = lower(btrim(u.email));
