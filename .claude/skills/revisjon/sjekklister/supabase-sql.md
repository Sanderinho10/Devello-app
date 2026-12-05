# Supabase — read-only spørjingar mot levande skjema (Devello)

Køyr via Supabase MCP (`execute_sql`) mot **prod** `ufzpqztolqxcaumkipfk` (Devello) — og §1–§3 i tillegg mot **demo** `tkhgyvgkfaxcjcurtgqz` for å finne skilnader —
berre `SELECT`. Aldri `apply_migration`, aldri DDL/DML. Lim resultata (ikkje
nøklar) i funn-/baseline-fila. Manglar MCP i økta: sei det i rapporten, og
rekonstruer frå migrasjonane med status «USIKKER — ikkje verifisert mot live».

Migrasjonshistorikken (75 filer, fleire køyrde for hand i SQL-editoren) er **forklaring**; desse spørjingane er **fasit**.

**Redigering:** lim aldri inn rader frå `auth.users`, `vault.*`, `cron.job.command`
eller noko med nøklar/tokens ordrett — skriv `[REDIGERT]`. Hooken nektar
`vault.*` og `auth.users` (unntatt `count(*)`) uansett. Funn-filene hamnar i git.

## §1 RLS-status per tabell

```sql
select n.nspname as schema, c.relname as tabell,
       c.relrowsecurity as rls_på, c.relforcerowsecurity as rls_tvinga,
       (select count(*) from pg_policy p where p.polrelid = c.oid) as tal_policyar
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where c.relkind in ('r','p') and n.nspname in ('public','storage')
order by n.nspname, c.relname;
```

Funn: `rls_på = false` i `public`; tabellar med RLS på men 0 policyar (= ingen
tilgang for anon/authenticated — kan vere meint, kan vere gløymt).

## §2 Alle policyar, lesbart

```sql
select schemaname, tablename, policyname,
       permissive, roles, cmd,
       qual as using_uttrykk,
       with_check as with_check_uttrykk
from pg_policies
where schemaname in ('public','storage')
order by tablename, cmd, policyname;
```

Funn: `using_uttrykk = 'true'` / `with_check_uttrykk = 'true'` — vurder kvar;
`roles = '{public}'` på skrivande kommandoar; `cmd = 'ALL'`; policyar som
nemner `auth.uid()` utan `(select auth.uid())` (yting); policyar på
`companies`, `profiles`/medlemskap, `invitations`, tokentabellar (Graph,
Boligmappa, POGO, push), fakturagrunnlag, `customers`, prisrader, referansetilbod.

## §3 SECURITY DEFINER-funksjonar, search_path og kven som kan kalle dei

```sql
select n.nspname as schema, p.proname as funksjon,
       pg_get_function_identity_arguments(p.oid) as argument,
       p.prosecdef as security_definer,
       p.proconfig as konfig,           -- forvent {search_path=...}
       p.proacl as tilgang,             -- null = standard (PUBLIC kan EXECUTE!)
       pg_get_userbyid(p.proowner) as eigar
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
order by p.prosecdef desc, p.proname;
```

Funn: `security_definer = true` og `konfig` er null (ingen `search_path`);
`tilgang` null eller inneheld `=X/` (PUBLIC kan køyre) på funksjonar som ikkje
skal vere anonymt tilgjengelege. Hent kjelda for kvar SECURITY DEFINER-funksjon:

```sql
select p.proname, pg_get_functiondef(p.oid)
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.prosecdef
order by p.proname;
```

## §4 Policyar som evaluerer auth-funksjonar per rad (yting)

`pg_policies` deparsar `(select auth.uid())` som `( SELECT auth.uid() AS uid)`,
og `with_check` er NULL for SELECT-policyar — difor `coalesce` og `regexp_replace`
som fjernar dei optimaliserte variantane før vi leitar etter dei nakne.

```sql
select tablename, policyname, cmd, qual, with_check
from pg_policies
where schemaname = 'public'
  and regexp_replace(
        coalesce(qual, '') || ' ' || coalesce(with_check, ''),
        '\(\s*select\s+auth\.(uid|jwt|role)\(\)[^)]*\)', '', 'gi'
      ) ~* 'auth\.(uid|jwt|role)\(\)'
order by tablename, policyname;
```

## §5 Framandnøklar utan dekkjande indeks

Ein FK er dekt når det finst ein indeks som startar med nøyaktig FK-kolonnene
(i rekkjefølgje). Samansette FK-ar blir handterte rett.

```sql
select c.conrelid::regclass as tabell,
       (select string_agg(a.attname, ', ' order by k.ord)
          from unnest(c.conkey) with ordinality as k(attnum, ord)
          join pg_attribute a on a.attrelid = c.conrelid and a.attnum = k.attnum) as kolonner,
       c.confrelid::regclass as peikar_til
from pg_constraint c
where c.contype = 'f'
  and c.connamespace = 'public'::regnamespace
  and not exists (
    select 1 from pg_index i
    where i.indrelid = c.conrelid
      and (i.indkey::int2[])[0:array_length(c.conkey, 1) - 1] = c.conkey::int2[]
  )
order by 1, 2;
```

## §6 Tabellstorleik, skanningar og indeksbruk

```sql
select relname as tabell, n_live_tup as rader,
       seq_scan, idx_scan,
       pg_size_pretty(pg_total_relation_size(relid)) as storleik
from pg_stat_user_tables
where schemaname = 'public'
order by n_live_tup desc;
```

Dyraste spørjingar (berre om utvidinga er på):

```sql
select exists (select 1 from pg_extension where extname = 'pg_stat_statements') as har_pss;
```

```sql
select calls, round(total_exec_time::numeric, 0) as total_ms,
       round(mean_exec_time::numeric, 1) as snitt_ms, rows,
       left(query, 200) as spørjing
from pg_stat_statements
where query not ilike '%pg_stat%'
order by total_exec_time desc
limit 25;
```

## §7 Storage — bøtter og policyar

```sql
select id, name, public, file_size_limit, allowed_mime_types, created_at
from storage.buckets order by name;
```

```sql
select policyname, cmd, roles, qual, with_check
from pg_policies
where schemaname = 'storage' and tablename = 'objects'
order by policyname;
```

Funn: `public = true` på bøtter med kundedata (vedlegg, dokumentasjon, PDF-ar,
fakturafiler, prislister); policyar utan binding mellom sti og selskap
(`(storage.foldername(name))[1] = auth_company_id()::text` el.l.); manglande `file_size_limit`/`allowed_mime_types`.

## §8 Triggerar og funksjonar på auth-hendingar

`information_schema.triggers` skjuler triggerar på tabellar rolla ikkje eig
(`auth.users` er eigd av `supabase_auth_admin`) — bruk `pg_trigger`.

```sql
select n.nspname as schema, c.relname as tabell, t.tgname as trigger,
       pg_get_triggerdef(t.oid) as definisjon
from pg_trigger t
join pg_class c on c.oid = t.tgrelid
join pg_namespace n on n.oid = c.relnamespace
where not t.tgisinternal and n.nspname in ('public','auth','storage')
order by 1, 2, 3;
```

Les `handle_new_user`-liknande funksjonar: kva frå `raw_user_meta_data` blir
kopiert til `profiles` (rolle? `company_id`? — kan ein brukar registrere seg
inn i eit anna selskap eller som admin?).

## §9 Eksponerte skjema og views

```sql
select table_schema, table_name, table_type
from information_schema.tables
where table_schema in ('public','graphql_public')
  and table_type = 'VIEW'
order by 1, 2;
```

```sql
select c.relname as view, c.reloptions
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind = 'v';
-- security_invoker=true bør stå på views som skal respektere RLS på underliggande tabellar
```

## §10 Rolle-/tilgangsmatrise (snarveg for rapporten)

```sql
select grantee, table_name, string_agg(privilege_type, ',' order by privilege_type) as privilegium
from information_schema.role_table_grants
where table_schema = 'public' and grantee in ('anon','authenticated')
group by grantee, table_name
order by table_name, grantee;
```

Merk: `GRANT` er grovkorna; RLS avgrensar vidare. Begge må lesast saman.

## §11 Typedrift

Bruk MCP `generate_typescript_types` og diff mot
`src/lib/types.ts` (handskrivne typar — samanlikn kolonnenamn og nullbarheit). Avvik = `K-`-funn (og mogleg skjult
feil der koden bruker kolonner som er endra).

## §12 Advisors

MCP `get_advisors` med `type: security` og `type: performance`. Kvar linje skal
anten bli eit funn (med ID) eller ei grunngitt avvising i funn-fila.

## §13 Cron-jobbar, pg_net, utvidingar, realtime (svarar på «kven kan trigge cron-funksjonane»)

```sql
select exists (select 1 from pg_extension where extname = 'pg_cron') as har_cron;
```

```sql
-- REDIGER command før du limer inn: han inneheld ofte service-role-nøkkelen i ein Authorization-header
select jobid, jobname, schedule, active,
       regexp_replace(command, '(Bearer\s+|apikey["'']?\s*[:=]\s*["'']?)[A-Za-z0-9._-]+', '\1[REDIGERT]', 'gi') as command
from cron.job order by jobid;
```

```sql
select extname, extversion from pg_extension order by extname;
-- pg_net / http = HTTP frå SQL (SSRF-flate om funksjonar tek URL frå brukar); pg_cron; pgsodium/vault
```

```sql
select schemaname, tablename from pg_publication_tables
where pubname = 'supabase_realtime' order by 1, 2;
-- alt her blir kringkasta via Realtime — RLS gjeld, men sjekk at ingen sensitive tabellar ligg her utan grunn
```

## §14 Kven kan køyre funksjonane (enklare enn å lese proacl)

```sql
select p.proname,
       p.prosecdef as security_definer,
       has_function_privilege('anon', p.oid, 'execute') as anon_kan,
       has_function_privilege('authenticated', p.oid, 'execute') as auth_kan
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
order by p.prosecdef desc, anon_kan desc, p.proname;
```

## §15 Kolonne-privilegium (B8 — kolonner som ikkje burde vere lesbare)

```sql
select grantee, table_name, column_name, privilege_type
from information_schema.column_privileges
where table_schema = 'public' and grantee in ('anon','authenticated')
order by table_name, column_name, grantee;
```

## §16 Auth-hooks og konfig (frå MCP `get_project`/dashboard — read-only)

Custom access token hook, MFA-hooks, e-postmalar og redirect-URL-ar som peikar feil (localhost, gamle domene),
leaked-password-protection, OTP-levetid, site-URL og redirect-liste. Dette ligg
ikkje i Postgres — hent det frå prosjektkonfigurasjonen og dokumenter kva du
ikkje fekk sett.

## §17 Tenant-isolasjon — kvar tabell med `company_id` skal vere bunden til sesjonen

```sql
select c.table_name,
       bool_or(c.column_name = 'company_id') as har_company_id,
       (select string_agg(p.policyname || ' [' || p.cmd || ']', '; ')
          from pg_policies p
         where p.schemaname = 'public' and p.tablename = c.table_name
           and coalesce(p.qual,'') || coalesce(p.with_check,'') !~* '(auth_company_id|company_id)') as policyar_utan_tenantfilter
from information_schema.columns c
join information_schema.tables t on t.table_schema = c.table_schema and t.table_name = c.table_name
where c.table_schema = 'public' and t.table_type = 'BASE TABLE'
group by c.table_name
order by har_company_id, c.table_name;
```

Funn: tabellar **utan** `company_id` som likevel inneheld kundedata (korleis blir dei
isolerte — via FK til ein forelder? er policyen rett?); policyar som ikkje nemner
`auth_company_id()`/`company_id`. Hugs: ruter som brukar `supabaseAdmin()` omgår
RLS — der er det **koden** som må filtrere. Les òg `auth_company_id()` sjølv
(§3): kva skjer om brukaren er medlem av fleire selskap, eller ingen?

## §18 Demo mot prod — skjemaet skal vere likt

Køyr i **begge** prosjekta og samanlikn:

```sql
select 'kolonnar' as k, count(*) from information_schema.columns where table_schema='public'
union all select 'tabellar', count(*) from information_schema.tables where table_schema='public' and table_type='BASE TABLE'
union all select 'policyar', count(*) from pg_policies where schemaname in ('public','storage')
union all select 'triggerar', count(*) from pg_trigger t join pg_class c on c.oid=t.tgrelid join pg_namespace n on n.oid=c.relnamespace where not t.tgisinternal and n.nspname='public'
union all select 'funksjonar', count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public'
union all select 'bøtter', count(*) from storage.buckets;
```

```sql
select version, name from supabase_migrations.schema_migrations order by version;
```

Utgangspunkt 2026-12-03: 735 kolonnar, 51 tabellar, 41 policyar, 26 triggerar,
7 bøtter. Avvik mellom demo og prod, eller ein migrasjonsfil i repoet som ikkje
er registrert, er eit `K-`-funn (demotestane blir verdilause om demo ikkje er lik prod).
