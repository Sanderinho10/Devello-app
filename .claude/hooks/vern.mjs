#!/usr/bin/env node
// .claude/hooks/vern.mjs — PreToolUse-vern for Devello-app.
//
// Prinsipp (Sander 2026-12-02): prod er OPE for agentane, men kvar skriving mot
// prod krev eitt ja frå Sander («ask»). Demo er heilt ope. Alt anna (andre
// Supabase-prosjekt, hemmelegheiter, sending av e-post) er stengt.
//
//   Devello Demo   tkhgyvgkfaxcjcurtgqz   → lov
//   Devello prod   ufzpqztolqxcaumkipfk   → «ask» ved skriving, lesing lov
//   anna prosjekt                          → «deny» ved skriving
//   .env* (unntatt .env.example)          → «deny» lesing og skriving
//   VERN-filer (tenant/auth/scopes/abonnement/.claude) → «ask»
//   push/merge til main (= prod-deploy på Railway)     → «ask»
//   AI sender aldri e-post                              → «deny»
//
// Node, ingen avhengnader, Windows + Unix. Les hook-JSON frå stdin, skriv avgjerd
// som JSON, exit 0. Ingen regel treff ⇒ inga utskrift ⇒ vanleg flyt.
//
// Test:      node .claude/hooks/vern.mjs --test "<kommando eller sti>" [--tool Bash|Edit|mcp__x__y]
// Sjølvtest: node .claude/hooks/vern.mjs --sjolvtest

import { existsSync, readFileSync, realpathSync } from "node:fs";
import { resolve, isAbsolute } from "node:path";
import { pathToFileURL } from "node:url";

export const DEMO_REF = "tkhgyvgkfaxcjcurtgqz";
export const PROD_REF = "ufzpqztolqxcaumkipfk";
/** Branchar Railway deployer til prod frå. Standardbranchen på GitHub er claude/tilbudsagent-… (ikkje main). */
export const PROD_BRANCHAR = ["main", "master", "claude/tilbudsagent-produktbyggspec-v2-xj6tvj"];
const PB_RE = PROD_BRANCHAR.map((b) => b.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&")).join("|");

/** Filer som krev ja frå Sander (prefiks, små bokstavar, «/»). */
export const VERN = [
  "src/lib/supabase/",          // sesjon, tenant (company_id frå sesjonen), admin-klient
  "src/proxy.ts",               // innlogging/ruting for alle sider
  "src/lib/api.ts",             // sessionOr401 — tilgangsporten for API-et
  "src/lib/api-admin.ts",
  "src/lib/devello-admin.ts",   // Devello-admin-tilgang
  "src/lib/graph/",             // Microsoft-scopes og tokens (aldri Mail.Send)
  "src/lib/billing/",           // abonnement og tilgang per modul
  "dockerfile",
  ".claude/",                   // agentane, hookane og vernet sjølv
];

// ---------- hjelp -----------------------------------------------------------

const norm = (p) => String(p ?? "").replace(/\\/g, "/").replace(/\/{2,}/g, "/").replace(/\/+$/, "").toLowerCase();
const erAbs = (s) => isAbsolute(s) || /^[a-z]:[\\/]/i.test(s);

export function rel(p, rot) {
  if (!p) return null;
  const s = String(p).trim().replace(/^['"`]|['"`]$/g, "");
  const r = norm(rot);
  const a = norm(erAbs(s) ? s : resolve(rot, s));
  if (a === r) return "";
  return a.startsWith(r + "/") ? a.slice(r.length + 1) : norm(s).replace(/^\.\//, "");
}

const erEnv = (r) => r != null && /(^|\/)\.env(\.|$)/.test(r) && !/(^|\/)\.env\.example$/.test(r);
const erVern = (r) => r != null && VERN.some((v) => r === v.replace(/\/$/, "") || r.startsWith(v));

function lenkaRef(rot) {
  try { return readFileSync(resolve(rot, "supabase", ".temp", "project-ref"), "utf8").trim(); } catch { return ""; }
}

/** Les-SQL: SELECT/WITH/EXPLAIN utan skrivande nøkkelord. */
export function erLesSql(q) {
  const u = String(q ?? "")
    .replace(/\$\$[\s\S]*?\$\$/g, "''").replace(/'(?:[^']|'')*'/g, "''")
    .replace(/--[^\n]*/g, " ").replace(/\/\*[\s\S]*?\*\//g, " ").trim().replace(/^\(+\s*/, "");
  const f = (u.split(/\s+/)[0] || "").toLowerCase();
  if (!["select", "with", "explain", "show", "table", "values"].includes(f)) return false;
  return !/\b(insert|update|delete|drop|alter|create|grant|revoke|truncate|call|do|copy|merge|into|set\s+role|lock|refresh|comment|vacuum|reindex)\b/i.test(u)
      && !/\b(set_config|setval|nextval|pg_terminate_backend|net\.http_\w+|dblink|cron\.\w+|lo_\w+)\s*\(/i.test(u)
      && kunTryggeFunksjonar(u);
}

// Ein SELECT kan skrive: `select public.lag_noko(…)` køyrer ein funksjon som kan
// gjere INSERT/UPDATE. Difor: berre innebygde lesefunksjonar og katalogfunksjonar
// tel som lesing. Alle andre funksjonskall (særleg `public.*`) ⇒ ikkje les-SQL ⇒
// «ask» mot prod. (Lærdom frå KP-revisjonen 2026-12-05, R1.)
const SQL_ORD_FØR_PARENTES = new Set([
  "select", "with", "as", "in", "exists", "values", "any", "all", "some", "over", "filter", "within",
  "and", "or", "not", "on", "using", "from", "join", "where", "having", "by", "is", "array", "row",
  "case", "when", "then", "else", "end", "between", "like", "ilike", "similar", "lateral", "union",
  "intersect", "except", "returning", "limit", "offset", "distinct", "group", "order", "partition",
  "numeric", "decimal", "varchar", "char", "character", "timestamp", "timestamptz", "time", "interval",
  "bit", "float", "double", "precision", "recursive", "materialized",
]);
const TRYGGE_FUNKSJONAR = new Set([
  // aggregat og vindauge
  "count", "sum", "avg", "min", "max", "bool_or", "bool_and", "every", "string_agg", "array_agg",
  "json_agg", "jsonb_agg", "json_object_agg", "jsonb_object_agg", "row_number", "rank", "dense_rank",
  "lag", "lead", "first_value", "last_value", "percentile_cont", "percentile_disc", "stddev", "variance",
  // skalar
  "coalesce", "nullif", "greatest", "least", "cast", "lower", "upper", "length", "char_length",
  "left", "right", "substr", "substring", "position", "strpos", "replace", "trim", "btrim", "ltrim",
  "rtrim", "split_part", "concat", "concat_ws", "format", "regexp_replace", "regexp_match",
  "regexp_matches", "regexp_split_to_array", "md5", "encode", "decode", "abs", "round", "ceil",
  "floor", "trunc", "mod", "power", "sqrt", "random", "now", "current_date", "current_timestamp",
  "clock_timestamp", "date_trunc", "date_part", "extract", "age", "to_char", "to_date",
  "to_timestamp", "to_number", "make_interval", "generate_series", "unnest", "array_length",
  "array_to_string", "string_to_array", "array_position", "cardinality", "jsonb_build_object",
  "json_build_object", "jsonb_build_array", "jsonb_array_elements", "jsonb_array_elements_text",
  "jsonb_each", "jsonb_object_keys", "jsonb_typeof", "jsonb_array_length", "to_jsonb", "to_json",
  "row_to_json", "jsonb_pretty", "octet_length", "quote_ident", "quote_literal",
  // katalog og tilgang
  "has_function_privilege", "has_table_privilege", "has_column_privilege", "has_schema_privilege",
  "has_any_column_privilege", "has_database_privilege", "obj_description", "col_description",
  "format_type", "current_setting", "current_user", "session_user", "version", "array_upper",
  "array_lower", "uid", "jwt", "role",
]);
const UTRYGGE_PG = /^pg_(terminate_backend|cancel_backend|reload_conf|rotate_logfile|switch_wal|create_\w+|drop_\w+|advisory\w*|try_advisory\w*|notify|sleep\w*|stat_reset\w*|stat_statements_reset|file_write|promote|replication\w*|logical\w*|import_system_collations|read_file|read_binary_file|ls_dir|stat_file)$/i;

export function kunTryggeFunksjonar(u) {
  for (const m of String(u).matchAll(/((?:"?[a-z_][\w$]*"?\s*\.\s*)?"?[a-z_][\w$]*"?)\s*\(/gi)) {
    if (/\bas\s*$/i.test(u.slice(0, m.index))) continue; // alias med kolonneliste: `as k(a, b)`
    const full = m[1].replace(/["\s]/g, "").toLowerCase();
    const [skjema, namn] = full.includes(".") ? full.split(".", 2) : ["", full];
    if (!skjema && SQL_ORD_FØR_PARENTES.has(namn)) continue;
    if (skjema === "auth" && ["uid", "jwt", "role"].includes(namn)) continue;
    if ((skjema === "" || skjema === "pg_catalog") && (TRYGGE_FUNKSJONAR.has(namn) || (/^pg_/.test(namn) && !UTRYGGE_PG.test(namn)))) continue;
    return false;
  }
  return true;
}

// ---------- MCP -------------------------------------------------------------

const SB_SKRIV = /__(apply_migration|deploy_edge_function|create_edge_function_secret|create_branch|merge_branch|reset_branch|rebase_branch|delete_branch|update_\w+|delete_\w+|enable_\w+|disable_\w+)$/i;
const SB_KOSTNAD = /__(create_project|pause_project|restore_project|confirm_cost)$/i;

function vurderMcp(tool, input) {
  const t = String(tool);
  if (/^mcp__[^_]*lovable/i.test(t)) return ["deny", "Lovable er ikkje i bruk for Devello."];
  // AI sender aldri e-post (Devello-prinsipp 6).
  if (/(gmail|outlook|mail|resend|mailtrap)/i.test(t) && /__(send\w*|reply\w*|forward\w*|batch_send\w*)$/i.test(t)) {
    return ["deny", "AI-en sender aldri e-post. Lag kladd — mennesket trykker send."];
  }
  if (/supabase/i.test(t)) {
    const ref = String(input.project_id ?? input.projectId ?? input.ref ?? "");
    if (SB_KOSTNAD.test(t)) return ["ask", `Supabase-handling som kostar pengar eller stoppar eit prosjekt (${t}). Krev ja frå Sander.`];
    const sql = /__execute_sql$/i.test(t);
    const skriv = SB_SKRIV.test(t) || (sql && !erLesSql(input.query ?? input.sql));
    if (sql && /\bvault\./i.test(String(input.query ?? input.sql ?? ""))) return ["deny", "vault inneheld hemmelegheiter."];
    if (!skriv || !ref) return [null];
    if (ref === DEMO_REF) return [null];
    if (ref === PROD_REF) return ["ask", `PROD (${PROD_REF}): ${t.split("__").pop()}. Køyr berre etter grøn demotest og Sander sitt «ja, prod». Rekkjefølgje: migrasjon → merge.`];
    return ["deny", `Feil prosjekt (${ref}). Devello-agentar skriv berre til Devello Demo, og til prod med ja.`];
  }
  if (/github/i.test(t) && /__(merge_pull_request|push_files|create_or_update_file|delete_file|update_pull_request_branch)$/i.test(t)) {
    return ["ask", `GitHub-skriving (${t.split("__").pop()}). Merge til standardbranchen deployer prod på Railway.`];
  }
  return [null];
}

// ---------- shell -----------------------------------------------------------

const LESAR = /^(cat|type|gc|get-content|more|less|head|tail|grep|egrep|findstr|sed|awk|select-string|sls|strings|xxd|od|base64|cp|copy|copy-item|cpi|mv|move|move-item|scp|curl|iwr|invoke-webrequest|nano|vi|vim|code|notepad)$/i;

function segment(cmd) {
  return String(cmd).split(/\r?\n|&&|\|\||;|\|/).map((s) => s.trim()).filter(Boolean);
}
const tokens = (s) => (s.match(/"[^"]*"|'[^']*'|\S+/g) || []).map((x) => x.replace(/^["']|["']$/g, ""));

function kommandoStart(tk) {
  let i = 0;
  while (i < tk.length && (/^\w+=/.test(tk[i]) || /^(sudo|env|npx|pnpm|yarn|bunx|exec|time|cmd|\/c|&|\.)$/i.test(tk[i]))) i++;
  return i;
}

export function vurderSupabase(rest, heile, rot) {
  const r = String(rest);
  if (/\bsecrets\s+(set|unset)\b/i.test(r)) return ["ask", "Supabase secrets er Sander sine."];
  const eksplisitt = (r.match(/--project-ref(?:=|\s+)([a-z0-9]{20})/i) || [])[1] || "";
  const linkKmd = /^link\b/i.test(r);
  const fjern = /--(remote|linked)\b/i.test(r);
  const mal = eksplisitt || (fjern ? lenkaRef(rot) : "");
  const skriv = linkKmd || /^(db\s+(push|query|reset|execute)|migration\s+(up|repair|squash)|functions\s+(deploy|delete)|storage\s+(cp|mv|rm)|config\s+push|branches\s+(create|delete|update)|projects\s+(create|delete)|orgs\s+create)\b/i.test(r);
  if (!skriv) return [null];
  if (!mal) {
    if (linkKmd) return ["deny", "`supabase link` krev --project-ref."];
    return [null]; // lokal stack
  }
  if (/\bdb\s+reset\b/i.test(r) && mal === PROD_REF) return ["deny", "db reset mot prod slettar alle data. Aldri."];
  if (mal === DEMO_REF) {
    if (/\bdb\s+reset\b/i.test(r)) return ["ask", "db reset nullstiller Devello Demo. Krev ja frå Sander."];
    return [null];
  }
  if (mal === PROD_REF) return ["ask", `PROD (${PROD_REF}): supabase ${r.split(/\s+/).slice(0, 2).join(" ")}. Berre etter grøn demotest og Sander sitt «ja, prod».`];
  return ["deny", `Feil prosjekt (${mal}). Berre Devello Demo, og prod med ja.`];
}

const HTTP = /^(curl|wget|http|https|xh|iwr|invoke-webrequest|irm|invoke-restmethod)$/i;
const HTTP_SKRIV = /(^|\s)(-X|--request|-Method)\s+(POST|PUT|PATCH|DELETE)\b|(^|\s)(-d|--data(-\w+)?|--json|-F|--form|-T|--upload-file|-Body)\b/i;
function prodVert(s) {
  return new RegExp(PROD_REF, "i").test(s)
    || /goapi\.poweroffice\.net\/(?!demo\/)/i.test(s)
    || /(^|[^-])proff-api\.boligmappa\.no/i.test(s)
    || /graph\.microsoft\.com|api\.resend\.com|app\.devello\.no|railway\.(app|com)\/graphql/i.test(s);
}

export function vurderKommando(cmd, rot) {
  const heile = String(cmd ?? "");
  let ask = null;
  for (const seg of segment(heile)) {
    const tk = tokens(seg);
    const i = kommandoStart(tk);
    const kmd = (tk[i] || "").split(/[\\/]/).pop().replace(/\.(exe|cmd|ps1)$/i, "").toLowerCase();
    const argv = tk.slice(i + 1);
    const rest = argv.join(" ");

    // .env: lesing/kopiering/skriving via shell
    const envArg = tk.some((t) => erEnv(rel(t.replace(/^.*=/, ""), rot)) && !/^--env-file/i.test(t));
    const redirEnv = />\s*\S*\.env(?!\.example)/i.test(seg);
    if ((envArg && LESAR.test(kmd)) || redirEnv) return ["deny", ".env-filene inneheld hemmelegheiter. Bruk `node scripts/sjekk-miljo.mjs` for å sjå kva miljø dei peikar på."];
    if (/supabase[\\/]\.temp/i.test(seg) && (/>/.test(seg) || /^(echo|set-content|sc|out-file|tee|cp|copy|mv|move|rm|del|remove-item)$/i.test(kmd))) {
      return ["deny", "supabase/.temp styrer kva prosjekt CLI-en peikar på. Bruk `npx supabase link --project-ref …`."];
    }

    if (kmd === "supabase") {
      const [d, r] = vurderSupabase(rest, heile, rot);
      if (d === "deny") return [d, r];
      if (d === "ask") ask = r;
      continue;
    }
    if (kmd === "railway") {
      if (/^(variables|vars)\b(?![^\n]*--set)/i.test(rest)) return ["deny", "`railway variables` skriv prod-hemmelegheiter inn i samtalen."];
      if (!/^(status|logs|list|whoami|help|--help|-h|--version|environment\s*$|service\s+list|open)\b/i.test(rest)) ask = `Railway-skriving (railway ${rest.split(/\s+/)[0]}) rører prod. Krev ja frå Sander.`;
      continue;
    }
    if (/^(psql|pg_dump|pg_restore|pgcli)$/i.test(kmd)) {
      if (new RegExp(PROD_REF, "i").test(seg) || /pooler\.supabase\.com/i.test(seg) && !new RegExp(DEMO_REF, "i").test(seg)) ask = "Direkte databasetilkopling mot prod. Krev ja frå Sander.";
      continue;
    }
    if (HTTP.test(kmd) && HTTP_SKRIV.test(rest) && prodVert(rest)) { ask = "HTTP-skriving mot ei prod-teneste. Krev ja frå Sander — bruk demo for testar."; continue; }
    if (kmd === "git") {
      const sub = argv.join(" ");
      if (/^push\b[^\n]*(\s--force\b|\s-f\b|\s--force-with-lease\b|\s--delete\b|\s-d\b|\s--mirror\b|\s\+)/i.test(sub)) return ["deny", "Aldri force-push eller sletting av branchar på remote."];
      if (new RegExp(`^push\\b[^\\n]*(\\s|:)(refs/heads/)?(${PB_RE})(\\s|$)`, "i").test(sub)) { ask = "Push til prod-branchen = prod-deploy på Railway. Krev ja frå Sander."; continue; }
      if (/^push\b/i.test(sub) && argv.filter((t) => !t.startsWith("-")).length < 3) {
        try {
          const head = readFileSync(resolve(rot, ".git", "HEAD"), "utf8");
          if (new RegExp(`refs/heads/(${PB_RE})\\s*$`).test(head)) ask = "Du står på prod-branchen — push = prod-deploy. Krev ja frå Sander.";
        } catch { /* worktree e.l. */ }
        continue;
      }
      if (/^(reset\s+--hard|clean\s+[^\n]*-\w*f|checkout\s+--\s+\.|restore\s+\.|branch\s+-D|rebase\b(?!\s+--(abort|continue)))/i.test(sub)) ask = `Destruktiv git-handling (git ${sub.split(/\s+/)[0]}). Krev ja frå Sander.`;
      continue;
    }
    if (kmd === "gh" && /^(pr\s+merge|repo\s+delete|secret\s+set|release\s+create)\b/i.test(rest)) { ask = `gh ${rest.split(/\s+/).slice(0, 2).join(" ")} — krev ja frå Sander.`; continue; }
  }
  return ask ? ["ask", ask] : [null];
}

// ---------- avgjerd ---------------------------------------------------------

export function vurder(tool, input, rot = process.env.CLAUDE_PROJECT_DIR || process.cwd()) {
  const t = String(tool || "");
  const inn = input || {};
  if (/^mcp__/i.test(t)) return vurderMcp(t, inn);
  if (/^(Read|Edit|Write|MultiEdit|NotebookEdit)$/i.test(t)) {
    const original = inn.file_path ?? inn.notebook_path ?? inn.path;
    const r = rel(original, rot);
    if (erEnv(r)) return ["deny", `${r} inneheld hemmelegheiter og er stengd for agentane. Sjå miljøet med \`node scripts/sjekk-miljo.mjs\`.`];
    if (t === "Read") return [null];
    if (r && /^supabase\/migrations\/[^/]+\.sql$/.test(r) && existsSync(resolve(rot, original))) {
      return ["ask", `${r} er ein migrasjon som kan vere køyrd i prod. Lag ei ny fil i staden — endre berre om Sander seier ja.`];
    }
    if (erVern(r)) return ["ask", `VERN: ${r} styrer tilgang, tenant-isolasjon, Microsoft-scopes, abonnement eller agentvernet. Krev ja frå Sander.`];
    return [null];
  }
  if (/^(Bash|PowerShell|Shell)$/i.test(t)) return vurderKommando(inn.command ?? "", rot);
  return [null];
}

// ---------- sjølvtest -------------------------------------------------------

export function sjolvtest(rot) {
  const T = (tool, input, venta) => ({ tool, input, venta });
  const D = DEMO_REF, P = PROD_REF;
  const c = [
    T("Edit", { file_path: "src/lib/supabase/server.ts" }, "ask"),
    T("Edit", { file_path: "SRC\\LIB\\GRAPH\\oauth.ts" }, "ask"),
    T("Edit", { file_path: "src/lib/billing/tilgang.ts" }, "ask"),
    T("Edit", { file_path: "src/proxy.ts" }, "ask"),
    T("Edit", { file_path: ".claude/hooks/vern.mjs" }, "ask"),
    T("Edit", { file_path: "Dockerfile" }, "ask"),
    T("Edit", { file_path: "src/app/tilbud/page.tsx" }, null),
    T("Edit", { file_path: "src/lib/regnskap/poweroffice.ts" }, null),
    T("Write", { file_path: "supabase/migrations/9999_ny_som_ikkje_finst.sql" }, null),
    T("Edit", { file_path: ".env.local" }, "deny"),
    T("Read", { file_path: ".env.local" }, "deny"),
    T("Read", { file_path: ".env.example" }, null),
    T("Read", { file_path: "src/lib/supabase/server.ts" }, null),
    T("Bash", { command: "cat .env.local" }, "deny"),
    T("PowerShell", { command: "Get-Content .env.local" }, "deny"),
    T("Bash", { command: "grep KEY .env" }, "deny"),
    T("Bash", { command: "echo X=1 >> .env.local" }, "deny"),
    T("Bash", { command: "node --env-file=.env.local scripts/test-agent.ts" }, null),
    T("Bash", { command: "npm run test:ordre" }, null),
    T("Bash", { command: "node scripts/sjekk-miljo.mjs" }, null),
    T("Bash", { command: `npx supabase link --project-ref ${D}` }, null),
    T("Bash", { command: `npx supabase link --project-ref ${P}` }, "ask"),
    T("Bash", { command: "npx supabase link" }, "deny"),
    T("Bash", { command: `supabase db push --project-ref ${P}` }, "ask"),
    T("Bash", { command: `supabase db reset --project-ref ${P}` }, "deny"),
    T("Bash", { command: `supabase db reset --project-ref ${D}` }, "ask"),
    T("Bash", { command: "supabase db push --project-ref abcdefghijabcdefghij" }, "deny"),
    T("Bash", { command: "supabase db push" }, null),
    T("Bash", { command: "supabase migration list --remote" }, null),
    T("Bash", { command: `supabase secrets set X=1 --project-ref ${D}` }, "ask"),
    T("Bash", { command: `echo ${P} > supabase/.temp/project-ref && supabase db push --remote` }, "deny"),
    T("Bash", { command: "railway variables" }, "deny"),
    T("Bash", { command: "railway up" }, "ask"),
    T("Bash", { command: "railway logs" }, null),
    T("Bash", { command: "git push origin main" }, "ask"),
    T("Bash", { command: "git push origin feat/x" }, null),
    T("Bash", { command: "git push origin claude/tilbudsagent-produktbyggspec-v2-xj6tvj" }, "ask"),
    T("Bash", { command: "git push origin HEAD:refs/heads/claude/tilbudsagent-produktbyggspec-v2-xj6tvj" }, "ask"),
    T("Bash", { command: "git push --force origin feat/x" }, "deny"),
    T("Bash", { command: "git reset --hard origin/main" }, "ask"),
    T("Bash", { command: "gh pr merge 74 --squash" }, "ask"),
    T("Bash", { command: `curl -X POST https://${P}.supabase.co/rest/v1/leads -d '{}'` }, "ask"),
    T("Bash", { command: `curl -X POST https://${D}.supabase.co/rest/v1/leads -d '{}'` }, null),
    T("Bash", { command: "curl -X POST https://goapi.poweroffice.net/v2/OutgoingInvoices -d '{}'" }, "ask"),
    T("Bash", { command: "curl -X POST https://goapi.poweroffice.net/Demo/v2/OutgoingInvoices -d '{}'" }, null),
    T("Bash", { command: "curl -X POST https://staging-proff-api.boligmappa.no/v1/x -d '{}'" }, null),
    T("Bash", { command: "curl -X POST https://proff-api.boligmappa.no/v1/x -d '{}'" }, "ask"),
    T("Bash", { command: `psql "postgresql://postgres@db.${P}.supabase.co:5432/postgres"` }, "ask"),
    T("mcp__supabase__apply_migration", { project_id: D, name: "x", query: "create table x()" }, null),
    T("mcp__supabase__apply_migration", { project_id: P, name: "x", query: "create table x()" }, "ask"),
    T("mcp__Supabase__apply_migration", { project_id: "zaqgigxpdmrqznyyeafi", name: "x", query: "select 1" }, "deny"),
    T("mcp__supabase__execute_sql", { project_id: P, query: "select count(*) from orders" }, null),
    T("mcp__supabase__execute_sql", { project_id: P, query: "update orders set status='x'" }, "ask"),
    T("mcp__supabase__execute_sql", { project_id: D, query: "delete from leads where id is null" }, null),
    T("mcp__supabase__execute_sql", { project_id: D, query: "select * from vault.decrypted_secrets" }, "deny"),
    T("mcp__supabase__execute_sql", { project_id: P, query: "select public.lag_tilbodsnummer(1)" }, "ask"),
    T("mcp__supabase__execute_sql", { project_id: P, query: "select * from public.ordrar where id = public.neste_id()" }, "ask"),
    T("mcp__supabase__execute_sql", { project_id: P, query: "select ukjend_funksjon()" }, "ask"),
    T("mcp__supabase__execute_sql", { project_id: P, query: "select pg_terminate_backend(1)" }, "ask"),
    T("mcp__supabase__execute_sql", { project_id: P, query: "select p.proname, has_function_privilege('anon', p.oid, 'execute'), pg_get_functiondef(p.oid) from pg_proc p" }, null),
    T("mcp__supabase__execute_sql", { project_id: P, query: "select relname, pg_size_pretty(pg_total_relation_size(relid)), round(x::numeric(10,2), 1) from pg_stat_user_tables where exists (select 1) and relname in ('a')" }, null),
    T("mcp__supabase__execute_sql", { project_id: D, query: "select public.lag_tilbodsnummer(1)" }, null),
    T("mcp__supabase__create_project", { name: "x" }, "ask"),
    T("mcp__supabase__list_tables", { project_id: P }, null),
    T("mcp__Gmail__send_message", {}, "deny"),
    T("mcp__Gmail__create_draft", {}, null),
    T("mcp__Github__merge_pull_request", {}, "ask"),
    T("mcp__Lovable__send_message", {}, "deny"),
  ];
  let feil = 0;
  for (const { tool, input, venta } of c) {
    const fekk = vurder(tool, input, rot)[0] ?? null;
    const ok = fekk === venta;
    if (!ok) feil++;
    console.log(`${ok ? "OK  " : "FEIL"} ${tool.padEnd(34)} ${JSON.stringify(input).slice(0, 70).padEnd(72)} venta=${String(venta).padEnd(5)} fekk=${fekk}`);
  }
  console.log(feil ? `\n${feil} feil av ${c.length}` : `\nAlle ${c.length} sjølvtestar OK`);
  return feil;
}

// ---------- køyring ---------------------------------------------------------

const hovud = (() => {
  if (!process.argv[1]) return false;
  try { return import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href || import.meta.url === pathToFileURL(process.argv[1]).href; }
  catch { return false; }
})();
if (hovud) {
  const a = process.argv.slice(2);
  const rot = process.env.CLAUDE_PROJECT_DIR || process.cwd();
  if (a[0] === "--sjolvtest") process.exit(sjolvtest(rot) ? 1 : 0);
  if (a[0] === "--test") {
    const v = a[1] ?? "", ti = a.indexOf("--tool");
    const tool = ti > -1 ? a[ti + 1] : /\s/.test(v) ? "Bash" : "Edit";
    const input = /^(Bash|PowerShell)$/i.test(tool) ? { command: v } : /^mcp__/.test(tool) ? JSON.parse(v || "{}") : { file_path: v };
    const [d, r] = vurder(tool, input, rot);
    console.log(JSON.stringify({ tool, input, decision: d ?? "allow (ingen regel)", reason: r ?? "" }, null, 2));
    process.exit(0);
  }
  let data = {};
  try { const raw = readFileSync(0, "utf8"); data = raw ? JSON.parse(raw) : {}; } catch { process.exit(0); }
  const [d, r] = vurder(data.tool_name, data.tool_input, process.env.CLAUDE_PROJECT_DIR || data.cwd || rot);
  if (d) process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: d, permissionDecisionReason: r } }));
  process.exit(0);
}
