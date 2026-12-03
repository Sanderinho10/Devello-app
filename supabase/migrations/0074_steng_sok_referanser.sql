-- Steng sok_referanser for anon og authenticated, og tett rotårsaka.
--
-- Kvifor: sok_referanser(p_company_id, ...) er SECURITY DEFINER (omgår RLS),
-- sjekkar ikkje kven som spør, og kan køyrast av anon og authenticated. Han
-- returnerer heile quote_references-rader (linjer med prisar, e-posttekst,
-- sum) for selskapet i parameteren. Med den offentlege anon-nøkkelen og ein
-- selskaps-id kan altså kven som helst lese bekrefta tilbod, og ein montør
-- kan lese firmaets tilbod forbi rollesjekken i API-et. Same hol som
-- prisrad_bruk (0073), funne i same gjennomgang 2026-12-02.
--
-- Rotårsak: 0011 og 0014 gjorde berre revoke frå public. Supabase sine default
-- privileges gir anon og authenticated eigne grantar på kvar ny funksjon som
-- postgres lagar i public, og dei står att etter revoke frå public.
--
-- Korleis:
-- 1. Revoke execute på alle overload av sok_referanser frå public, anon og
--    authenticated. Einaste kallar er src/lib/referanser/index.ts med service
--    role, som held på tilgangen.
-- 2. Default privileges: nye funksjonar som postgres lagar i public får ikkje
--    lenger execute til anon og authenticated. Eksisterande funksjonar blir
--    ikkje rørte. Ein ny funksjon som skal brukast frå RLS-policyar eller av
--    innlogga brukarar må heretter få eksplisitt grant i sin eigen migrasjon.
-- 3. Sjølvsjekk: migrasjonen feilar høglydt om anon eller authenticated
--    framleis kan køyre sok_referanser (til dømes ved annan grantor).
--
-- Kan køyrast fleire gonger. Finst ikkje funksjonen, gjer steg 1 og 3
-- ingenting. Ingen semikolon i tekstane.

do $$
declare
  f regprocedure;
begin
  for f in
    select p.oid::regprocedure
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.proname = 'sok_referanser'
  loop
    execute format('revoke execute on routine %s from public, anon, authenticated', f);
  end loop;
end
$$;

alter default privileges for role postgres in schema public
  revoke execute on functions from anon, authenticated;

do $$
declare
  f regprocedure;
begin
  for f in
    select p.oid::regprocedure
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.proname = 'sok_referanser'
  loop
    if has_function_privilege('anon', f, 'execute')
       or has_function_privilege('authenticated', f, 'execute') then
      raise exception '0074: % er framleis open for anon eller authenticated', f;
    end if;
  end loop;
end
$$;
