-- Demoselskap og demobruker for butikkgjennomgang (Google Play og App Store).
--
-- Kvifor: Google og Apple må kunne logge inn i Devello Montør. Butikkappen
-- snakkar med app.devello.no, så brukaren må finnast i PROD. Han ligg i eit
-- eige, falskt selskap «Devello Demo AS» og ser ingenting anna. Han kan ikkje
-- slette kontoen sin (users.sletting_sperra, 0081), så ein gjennomgang som
-- testar «Slett kontoen min» ikkje øydelegg neste gjennomgang.
--
-- Køyr etter 0081. Fyrst i Devello Demo, i prod berre med Sander sitt
-- «ja, prod». Byt ut __PASSORD__ med passordet frå den interne fila
-- (aldri i git). Skriptet nektar med plasshaldaren på plass.
--
-- Køyrt på nytt: nullstiller ordrar, timar, materiell, notat og kalender i
-- demoselskapet til same utgangspunkt, med datoar rundt i dag. Rører
-- ingenting utanfor selskapet ee000000-0000-4000-8000-000000000001.

do $$
declare
  v_selskap constant uuid := 'ee000000-0000-4000-8000-000000000001';
  v_montor  constant uuid := 'ee000000-0000-4000-8000-0000000000b1';
  v_kontor  constant uuid := 'ee000000-0000-4000-8000-0000000000b2';
  v_tidliste constant uuid := 'ee000000-0000-4000-8000-0000000000a3';
  v_elektriker constant uuid := 'ee000000-0000-4000-8000-0000000000c1';
  v_kjoring  constant uuid := 'ee000000-0000-4000-8000-0000000000c2';
  v_passord constant text := '__PASSORD__';
  v_epost   constant text := 'gjennomgang@devello.no';
  v_kunde   uuid;
  v_ordre   uuid;
  v_hending uuid;
  i int;
  k record;
begin
  if v_passord = '__PASS' || 'ORD__' or length(v_passord) < 12 then
    raise exception 'Set inn passordet frå den interne fila fyrst.';
  end if;
  if exists (select 1 from companies where id = v_selskap and name <> 'Devello Demo AS') then
    raise exception 'Selskapet % har eit anna namn. Avbryt.', v_selskap;
  end if;

  -- Selskapet. abonnement_unntak: alltid tilgang, aldri fakturert.
  insert into companies (id, name, org_nr, moduler, moduler_overstyrt, abonnement_unntak,
                         billing_address_line, billing_postal_code, billing_city, next_order_no, next_customer_no)
  values (v_selskap, 'Devello Demo AS', null, '{tilbud,ordre}', true, true,
          'Demovegen 1', '0150', 'Oslo', 2005, 105)
  on conflict (id) do update set moduler = excluded.moduler, moduler_overstyrt = true, abonnement_unntak = true,
    next_order_no = greatest(companies.next_order_no, 2005), next_customer_no = greatest(companies.next_customer_no, 105);

  -- Timetypane montøren kan føre.
  insert into price_lists (id, company_id, kind, name)
  values (v_tidliste, v_selskap, 'time', 'Timepriser')
  on conflict (id) do nothing;
  insert into price_list_items (id, company_id, price_list_id, kind, name, description, unit, unit_price, includes_labour, includes_material)
  values (v_elektriker, v_selskap, v_tidliste, 'time', 'Elektriker', 'Ordinær arbeidstid', 'time', 1150, true, false),
         (v_kjoring, v_selskap, v_tidliste, 'time', 'Kjøring', 'Per oppdrag', 'stk', 450, true, false)
  on conflict (id) do nothing;
  update companies set default_time_type_id = v_elektriker, addon_time_type_ids = array[v_kjoring] where id = v_selskap;

  -- Innloggingane. Kontoret har inga innlogging (ingen passord, og ein
  -- adresse som ikkje kan ta imot e-post), det er berre eit namn på notat
  -- og planlegging.
  insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
                          raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
                          confirmation_token, recovery_token, email_change_token_new, email_change)
  values ('00000000-0000-0000-0000-000000000000', v_montor, 'authenticated', 'authenticated', v_epost,
          extensions.crypt(v_passord, extensions.gen_salt('bf')), now(),
          '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', ''),
         ('00000000-0000-0000-0000-000000000000', v_kontor, 'authenticated', 'authenticated', 'kontor@demo.invalid',
          null, now(), '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', '')
  on conflict (id) do update set encrypted_password = excluded.encrypted_password, banned_until = null, deleted_at = null
    where auth.users.id = v_montor;
  insert into auth.identities (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  values (v_montor::text, v_montor, jsonb_build_object('sub', v_montor::text, 'email', v_epost, 'email_verified', true),
          'email', now(), now(), now())
  on conflict do nothing;

  insert into users (id, company_id, email, full_name, role, phone, sletting_sperra)
  values (v_montor, v_selskap, v_epost, 'Ola Demo', 'standard', null, true),
         (v_kontor, v_selskap, 'kontor@demo.invalid', 'Kari Kontor', 'admin', null, false)
  on conflict (id) do update set company_id = excluded.company_id, role = excluded.role,
    full_name = excluded.full_name, sletting_sperra = excluded.sletting_sperra, deleted_at = null;
  insert into company_memberships (user_id, company_id, role)
  values (v_montor, v_selskap, 'standard'), (v_kontor, v_selskap, 'admin')
  on conflict (user_id, company_id) do update set role = excluded.role;

  -- Nullstill arbeidsdata i demoselskapet.
  delete from calendar_events where company_id = v_selskap;
  delete from order_notes where company_id = v_selskap;
  delete from material_entries where company_id = v_selskap;
  delete from time_entries where company_id = v_selskap;
  delete from order_documents where company_id = v_selskap;
  delete from orders where company_id = v_selskap;
  delete from customers where company_id = v_selskap;
  delete from push_tokens where user_id = v_montor;
  delete from user_notifications where user_id = v_montor;

  -- Fire falske kundar og ordrar. Namn og adresser er oppdikta.
  i := 0;
  for k in
    select * from (values
      ('Hansen, Kari', 'Fjellveien 12', '0371', 'Oslo', '400 00 001', 'Bytte sikringsskap til automater', 'paagaar', 0),
      ('Berg Eiendom AS', 'Storgata 41', '0182', 'Oslo', '400 00 002', 'Elbillader i garasjeanlegg', 'opna', 1),
      ('Nilsen, Per', 'Bakkeveien 3', '1430', 'Ås', '400 00 003', 'Varmekabel bad 6 m²', 'opna', 2),
      ('Lien Bakeri', 'Torget 5', '2000', 'Lillestrøm', '400 00 004', 'Nye kurser til ovner', 'ferdig', -3)
    ) v(namn, adr, postnr, stad, tlf, tittel, status, dag)
  loop
    i := i + 1;
    insert into customers (company_id, name, phone, address, postal_code, city, customer_no, is_person)
    values (v_selskap, k.namn, k.tlf, k.adr, k.postnr, k.stad, 100 + i, k.namn like '%,%')
    returning id into v_kunde;
    insert into orders (company_id, order_no, status, title, description, customer_name, customer_phone,
                        site_address, customer_id, created_by, hovedansvarlig_id, saksbehandler_id, order_type)
    values (v_selskap, 2000 + i, k.status::order_status, k.tittel,
            'Demodata for gjennomgang. Ingen ekte kunde.', k.namn, k.tlf,
            k.adr || ', ' || k.postnr || ' ' || k.stad, v_kunde, v_kontor, v_montor, v_kontor, null)
    returning id into v_ordre;

    -- Oppdraget i kalenderen, så det står under Program.
    insert into calendar_events (company_id, order_id, kind, title, location, starts_at, ends_at, created_by)
    values (v_selskap, v_ordre, 'oppdrag', '', k.adr || ', ' || k.stad,
            ((current_date + k.dag) + time '07:30') at time zone 'Europe/Oslo',
            ((current_date + k.dag) + time '15:00') at time zone 'Europe/Oslo', v_kontor)
    returning id into v_hending;
    insert into calendar_event_users (event_id, user_id, company_id) values (v_hending, v_montor, v_selskap);

    insert into order_notes (company_id, order_id, user_id, text, created_at)
    values (v_selskap, v_ordre, v_kontor, 'Kunden er hjemme fra 07:30. Nøkkel ligger i postkassen om ingen svarer.', now() - interval '2 days');

    if k.status in ('paagaar', 'ferdig') then
      insert into time_entries (company_id, order_id, user_id, work_date, price_item_id, time_type_name, unit_price, hours, note, created_by)
      values (v_selskap, v_ordre, v_montor, current_date + least(k.dag, 0) - 1, v_elektriker, 'Elektriker', 1150, 6.5, 'Demontert gammelt skap', v_montor),
             (v_selskap, v_ordre, v_montor, current_date + least(k.dag, 0) - 1, v_kjoring, 'Kjøring', 450, 1, null, v_montor);
      insert into material_entries (company_id, order_id, source, name, unit, quantity, cost_price, markup_pct, sale_price, registered_by)
      values (v_selskap, v_ordre, 'manuell', 'Jordfeilautomat 16 A', 'stk', 6, 420, 25, 525, v_montor),
             (v_selskap, v_ordre, 'manuell', 'Kabel PFSP 3G2,5', 'm', 25, 24, 25, 30, v_montor);
      insert into order_notes (company_id, order_id, user_id, text, created_at)
      values (v_selskap, v_ordre, v_montor, 'Gammelt skap demontert. Ny kurs til vaskemaskin trekkes i morgen.', now() - interval '1 day');
    end if;
  end loop;
end
$$;
