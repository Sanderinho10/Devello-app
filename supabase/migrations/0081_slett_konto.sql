-- Slett kontoen min (montørappen og nettsiden /slett-konto).
--
-- Kvifor: Google Play og App Store krev at ein brukar kan slette kontoen sin
-- inne i appen, og at det finst ei nettside for sletteførespurnad. Timar,
-- materiell og notat er bokføringsgrunnlag og timelister for arbeidsgivaren
-- (selskapet er behandlingsansvarleg), så dei blir ikkje sletta.
--
-- Korleis:
--   users.deleted_at       når kontoen vart sletta. Sletta brukarar blir
--                          filtrerte ut av medlemslister og veljarar
--                          (brukereISelskap), men namnet står att på gamle
--                          føringar.
--   users.sletting_sperra  demokontoen for gjennomgang hos Google og Apple.
--                          Ein gjennomgang som trykker «Slett» skal ikkje
--                          øydeleggje neste gjennomgang.
--   slett_konto(uuid)      gjer alt i éin transaksjon: sjekkar siste admin,
--                          fjernar e-post, telefon, push, varsel, signatur og
--                          framtidige kalenderoppdrag, og stengjer innlogginga i auth
--                          (økter, identitetar, e-post og passord). auth-rada
--                          blir ståande, elles ville cascade på users slette
--                          notata og time_entries (restrict) stoppe alt.
--   devello_tilbakemeldinger.type får verdien sletting for skjemaet på
--   /slett-konto, så Devello ser førespurnadene i same liste.
--
-- Funksjonen er security definer fordi han rører auth-skjemaet, og kan berre
-- kallast av service role (api/konto). Kan køyrast fleire gonger.

alter table users add column if not exists deleted_at timestamptz;
alter table users add column if not exists sletting_sperra boolean not null default false;

comment on column users.deleted_at is
  'Kontoen er sletta av brukaren. Innlogging, e-post og telefon er fjerna, namnet står att på føringar.';
comment on column users.sletting_sperra is
  'Demokonto for butikkgjennomgang. slett_konto nektar.';

alter table devello_tilbakemeldinger drop constraint if exists devello_tilbakemeldinger_type_check;
alter table devello_tilbakemeldinger add constraint devello_tilbakemeldinger_type_check
  check (type in ('feil', 'onske', 'annet', 'sletting'));

create or replace function public.slett_konto(p_user uuid, p_anonymiser_namn boolean default false)
returns void
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
declare
  v_user public.users%rowtype;
  r record;
begin
  select * into v_user from public.users where id = p_user for update;
  if not found then
    raise exception 'Fant ikke brukeren.' using errcode = 'P0002';
  end if;
  if v_user.deleted_at is not null then
    return;
  end if;
  if v_user.sletting_sperra then
    raise exception 'Dette er en demokonto for gjennomgang, og den kan ikke slettes. På vanlige kontoer slettes kontoen med en gang.'
      using errcode = 'P0001';
  end if;

  -- Selskapet skal ikkje miste tilgangen. Siste admin må gi frå seg rolla
  -- fyrst, og siste brukar i eit selskap må gå via Devello.
  -- Lås selskapa fyrst, så to siste admins som slettar samstundes ikkje
  -- begge slepp gjennom.
  perform 1 from public.companies c
  where c.id in (select company_id from public.company_memberships where user_id = p_user)
  order by c.id
  for update;

  for r in
    select m.company_id, c.name
    from public.company_memberships m
    join public.companies c on c.id = m.company_id
    where m.user_id = p_user and m.role = 'admin'
  loop
    if not exists (
      select 1 from public.company_memberships m2
      join public.users u2 on u2.id = m2.user_id
      where m2.company_id = r.company_id and m2.role = 'admin'
        and m2.user_id <> p_user and u2.deleted_at is null
    ) then
      if exists (
        select 1 from public.company_memberships m3
        join public.users u3 on u3.id = m3.user_id
        where m3.company_id = r.company_id and m3.user_id <> p_user and u3.deleted_at is null
      ) then
        raise exception 'Du er eneste administrator i %. Kontakt Devello på post@devello.no for å overføre administratorrollen før du sletter kontoen.', r.name
          using errcode = 'P0001';
      else
        raise exception 'Du er eneste bruker i %. Kontakt Devello på post@devello.no for å avslutte selskapets konto.', r.name
          using errcode = 'P0001';
      end if;
    end if;
  end loop;

  update public.users
  set email = 'slettet-' || p_user::text || '@slettet.devello.no',
      phone = null,
      full_name = case
        when p_anonymiser_namn or coalesce(trim(full_name), '') = '' then 'Tidligere ansatt'
        else full_name
      end,
      skjulte_varsel = '{}',
      deleted_at = now()
  where id = p_user;

  delete from public.push_tokens where user_id = p_user;
  delete from public.user_notifications where user_id = p_user;
  delete from public.login_tokens where user_id = p_user;
  delete from public.calendar_event_users ceu
  using public.calendar_events e
  where e.id = ceu.event_id and ceu.user_id = p_user and e.starts_at > now();
  update public.stock_locations set user_id = null where user_id = p_user;
  -- Signaturen kan ikkje lenger setjast på nye dokument. Signerte dokument
  -- har biletet inne i PDF-en. Fila i lagringa fjernar api/konto etterpå.
  delete from public.company_signatures where user_id = p_user;

  -- Innlogginga. Økter fyrst, så eit gyldig token sluttar å verke med ein gong
  -- (getUser krev at økta finst).
  delete from auth.refresh_tokens where user_id = p_user::text;
  delete from auth.sessions where user_id = p_user;
  delete from auth.identities where user_id = p_user;
  delete from auth.mfa_factors where user_id = p_user;
  delete from auth.one_time_tokens where user_id = p_user;
  update auth.users
  set email = null,
      phone = null,
      encrypted_password = null,
      raw_user_meta_data = '{}'::jsonb,
      -- Endeleg dato: GoTrue les ikkje «infinity».
      banned_until = now() + interval '100 years',
      deleted_at = now()
  where id = p_user;
end;
$$;

revoke all on function public.slett_konto(uuid, boolean) from public, anon, authenticated;
grant execute on function public.slett_konto(uuid, boolean) to service_role;
