-- Berre administrator kan oppdatere selskapsrada direkte.
--
-- Kvifor: companies_update (0002) sjekka berre at rada var eige selskap, ikkje
-- rolla. Ein montør kunne difor gå forbi API-et med Supabase-klienten og
-- endre t.d. den vanlege timetypen (0077), påslag, modular og prøvetid for
-- heile selskapet. Fanga av tryggleiksvakta i samband med 0077.
--
-- Korleis: policyen blir laga på nytt med krav om admin-rolle i eige selskap.
-- All skriving mot companies i appen går med service role (api/company,
-- api/settings, api/order-settings, api/ansatte/timetype, lib/moduler), som
-- ikkje blir rørt av RLS. Lesing (companies_select) er uendra.

drop policy if exists companies_update on companies;

create policy companies_update on companies
  for update
  using (
    id = auth_company_id()
    and exists (select 1 from users u where u.id = auth.uid() and u.role = 'admin')
  )
  with check (
    id = auth_company_id()
    and exists (select 1 from users u where u.id = auth.uid() and u.role = 'admin')
  );
