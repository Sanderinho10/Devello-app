-- Demodata for Devello Demo (tkhgyvgkfaxcjcurtgqz). ALDRI i prod.
--
-- Kvifor: utvikling og testing skal skje mot eit fiktivt selskap med fullt oppsett,
-- ikkje mot Star Elektro sine ekte postkassetokens og prisrader.
--
-- Køyr etter migrasjonane:
--   npx supabase link --project-ref tkhgyvgkfaxcjcurtgqz
--   npx supabase db query --linked -f supabase/seed-demo.sql
--   node scripts/demo-brukarar.mjs
--
-- Idempotent. Erstattar den utdaterte seed.sql (som brukar adressefelt frå før 0017).

do $$
begin
  if exists (select 1 from companies where name ilike '%star elektro%') then
    raise exception 'Denne databasen har Star Elektro — ser ut som prod. Avbryt.';
  end if;
end
$$;

insert into companies (id, name, org_nr, tone_settings, moduler, abonnement_unntak,
                       billing_address_line, billing_postal_code, billing_city)
values ('d0000000-0000-0000-0000-000000000001', 'Demo Elektro AS', '999999999',
        '{"formalitet": "du", "signatur": "Med vennlig hilsen\nDemo Elektro AS"}'::jsonb,
        '{tilbud,ordre}', true, 'Testvegen 1', '5003', 'Bergen')
on conflict (id) do update set name = excluded.name, moduler = excluded.moduler, abonnement_unntak = true;

insert into company_brand (company_id, primary_color, contact_name, contact_email, contact_phone, website, footer_note)
values ('d0000000-0000-0000-0000-000000000001', '#0071e3', 'Demo Demosen', 'post@demo-elektro.test',
        '00 00 00 00', 'demo-elektro.test', 'DEMO · Org.nr 999 999 999 MVA · Alle priser eks. mva.')
on conflict (company_id) do nothing;

insert into price_lists (id, company_id, kind, name) values
  ('d0000000-0000-0000-0000-0000000000a1', 'd0000000-0000-0000-0000-000000000001', 'punktpris', 'Punktprisliste'),
  ('d0000000-0000-0000-0000-0000000000a2', 'd0000000-0000-0000-0000-000000000001', 'materiell', 'Materielliste'),
  ('d0000000-0000-0000-0000-0000000000a3', 'd0000000-0000-0000-0000-000000000001', 'time', 'Timeprisliste')
on conflict (id) do nothing;

insert into price_list_items (company_id, price_list_id, kind, name, description, unit, unit_price, includes_labour, includes_material)
select 'd0000000-0000-0000-0000-000000000001', l, k::price_item_kind, n, d, u, p, lab, mat from (values
  ('d0000000-0000-0000-0000-0000000000a1'::uuid, 'punktpris', 'Montering stikkontakt, dobbel', 'Standard dobbel stikkontakt i eksisterende vegg', 'stk', 890, true, true),
  ('d0000000-0000-0000-0000-0000000000a1'::uuid, 'punktpris', 'Kursopplegg fra sikringsskap', 'Ny kurs, inkl. kabel og automat', 'stk', 2450, true, true),
  ('d0000000-0000-0000-0000-0000000000a1'::uuid, 'punktpris', 'Montering takpunkt med bryter', null, 'stk', 1340, true, true),
  ('d0000000-0000-0000-0000-0000000000a1'::uuid, 'punktpris', 'Montering varmekabel', 'Per m², inkl. kabel og termostat-tilkobling', 'm²', 1150, true, true),
  ('d0000000-0000-0000-0000-0000000000a1'::uuid, 'punktpris', 'Montering elbillader', 'Lader på vegg, inntil 10 m kabel', 'stk', 9800, true, true),
  ('d0000000-0000-0000-0000-0000000000a2'::uuid, 'materiell', 'Sikringsskap 24 moduler', null, 'stk', 4200, false, true),
  ('d0000000-0000-0000-0000-0000000000a2'::uuid, 'materiell', 'Jordfeilautomat 16 A', null, 'stk', 640, false, true),
  ('d0000000-0000-0000-0000-0000000000a2'::uuid, 'materiell', 'Kabel PFSP 3G2,5', null, 'm', 38, false, true),
  ('d0000000-0000-0000-0000-0000000000a3'::uuid, 'time', 'Timepris elektriker', 'Ordinær arbeidstid', 'time', 1190, true, false),
  ('d0000000-0000-0000-0000-0000000000a3'::uuid, 'time', 'Kjøring', 'Per oppdrag', 'stk', 450, true, false)
) v(l, k, n, d, u, p, lab, mat)
where not exists (select 1 from price_list_items where company_id = 'd0000000-0000-0000-0000-000000000001');
