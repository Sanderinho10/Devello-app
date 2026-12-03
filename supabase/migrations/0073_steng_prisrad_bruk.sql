-- Steng prisrad_bruk for anon og authenticated.
--
-- Kvifor: prod har ein funksjon prisrad_bruk(p_company_id) som ikkje finst i
-- nokon migrasjon på standardbranchen og ikkje blir brukt av koden der. Han er
-- SECURITY DEFINER (omgår RLS), sjekkar ikkje kven som spør, og kan køyrast av
-- anon. Med den offentlege anon-nøkkelen kan kven som helst lese kor mange
-- bekrefta tilbod og kva prisrader eit vilkårleg selskap har brukt, gitt
-- selskapets id. Funne under samanlikning av prod og Devello Demo 2026-12-02.
--
-- Opphav: funksjonen kjem frå den umerga branchen claude/laering-struktur-bruk
-- (0032_prisrad_bruk.sql der, kalla frå src/lib/pricelist/bruk.ts med service
-- role) og blei køyrd i prod for hand. Rotårsak: den migrasjonen gjorde berre
-- revoke frå public. Supabase sine default privileges gir anon og authenticated
-- eigne grantar på nye funksjonar, og dei står att etter revoke frå public.
--
-- Korleis: revoke i staden for drop, så kall med service role framleis verkar.
-- Alle overload med namnet blir stengde. Finst ikkje funksjonen (demo, nye
-- miljø), gjer migrasjonen ingenting. Kan køyrast fleire gonger.
-- Ingen semikolon i tekstane.

do $$
declare
  f regprocedure;
begin
  for f in
    select p.oid::regprocedure
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.proname = 'prisrad_bruk'
  loop
    execute format('revoke execute on function %s from public, anon, authenticated', f);
  end loop;
end
$$;
