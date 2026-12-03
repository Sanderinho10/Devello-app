-- Nye funksjonar er stengde for anon og authenticated til dei blir opna med vilje.
--
-- Kvifor: avvik 2026-003 i docs/juridisk/avviksregister.md. Kvar ny funksjon
-- postgres lagar i public fekk execute til anon og authenticated frå to kjelder:
-- (1) Supabase sine default privileges i public, som gir eigne grantar til anon,
--     authenticated og service_role, og
-- (2) Postgres sin innebygde standard, som gir execute til PUBLIC (alle roller).
-- Migrasjonane gjorde berre revoke frå public, som fjernar (2) men ikkje (1).
-- Slik blei sok_referanser og prisrad_bruk opne (avvik 2026-001, 0073 og 0074).
--
-- Korleis:
-- 1. Tek anon og authenticated ut av default privileges for funksjonar i public.
--    service_role og postgres står att.
-- 2. Tek execute frå PUBLIC i postgres sin globale standard for funksjonar. Det
--    lèt seg ikkje gjere per skjema: ein standard per skjema kan berre leggje
--    til, ikkje trekkje frå det som er gitt globalt. Steg 2 gjeld difor ALLE
--    skjema der postgres lagar funksjonar heretter, ikkje berre public.
-- 3. Sjølvsjekk: lagar ein prøvefunksjon i public, sjekkar at anon og
--    authenticated ikkje kan køyre han og at service_role kan, og slettar han.
--    Feilar migrasjonen her, er standarden ikkje stengd.
--
-- Kva dette IKKJE gjer:
-- - Rører ingen funksjon som finst. auth_company_id (RLS) og dei andre held på
--   tilgangane sine, og create or replace held på tilgangane til ein funksjon.
-- - Rører ikkje standarden for tabellar og sekvensar (RLS er sperra der).
-- - Rører ikkje funksjonar som supabase_admin lagar (utvidingar). Den
--   standarden kan ikkje postgres endre.
--
-- Konsekvens for nye migrasjonar: ein funksjon som skal brukast i RLS-policyar
-- eller kallast av innlogga brukarar må ha grant execute to authenticated i sin
-- eigen migrasjon. Triggerfunksjonar treng ingen grant. Sjå docs/demomiljo.md.
--
-- Attende: alter default privileges for role postgres grant execute on
-- functions to public, og alter default privileges for role postgres in schema
-- public grant execute on functions to anon, authenticated.
--
-- Kan køyrast fleire gonger. Ingen semikolon i tekstane.

alter default privileges for role postgres in schema public
  revoke execute on functions from anon, authenticated;

alter default privileges for role postgres
  revoke execute on functions from public;

do $$
declare
  open_anon boolean;
  open_auth boolean;
  ok_service boolean;
begin
  drop function if exists public._0075_prove();
  create function public._0075_prove() returns integer language sql as 'select 1';
  open_anon := has_function_privilege('anon', 'public._0075_prove()', 'execute');
  open_auth := has_function_privilege('authenticated', 'public._0075_prove()', 'execute');
  ok_service := has_function_privilege('service_role', 'public._0075_prove()', 'execute');
  drop function public._0075_prove();
  if open_anon or open_auth then
    raise exception '0075: ny funksjon i public er framleis open (anon=%, authenticated=%)', open_anon, open_auth;
  end if;
  if not ok_service then
    raise exception '0075: service_role fekk ikkje execute på ny funksjon i public';
  end if;
end
$$;
