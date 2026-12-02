-- Steng prisrad_bruk for anon og authenticated.
--
-- Kvifor: prod hadde ein funksjon prisrad_bruk(p_company_id) som ikkje finst i
-- nokon migrasjon og ikkje blir brukt av koden. Han er SECURITY DEFINER (omgår
-- RLS), sjekkar ikkje kven som spør, og kunne køyrast av anon. Med den offentlege
-- anon-nøkkelen kunne kven som helst lese kor mange bekrefta tilbod og kva
-- prisrader eit vilkårleg selskap har brukt, gitt selskapets id. Funne under
-- samanlikning av prod og Devello Demo 2026-12-02.
--
-- Korleis: revoke i staden for drop, så eventuelle kall med service role (om
-- noko utanfor repoet brukar han) framleis verkar. Finst ikkje funksjonen
-- (demo, nye miljø), gjer migrasjonen ingenting. Kan køyrast fleire gonger.
-- Ingen semikolon i tekstane.

do $$
begin
  if exists (
    select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.proname = 'prisrad_bruk'
  ) then
    execute 'revoke execute on function public.prisrad_bruk(uuid) from public, anon, authenticated';
  end if;
end
$$;
