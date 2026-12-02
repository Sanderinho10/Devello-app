#!/usr/bin/env node
// .claude/hooks/utviklingsflyt.mjs — held /utvikle-flyten på.
//
// Modusar (første argument):
//   session-start  SessionStart-hook: legg flytregelen inn i konteksten.
//   spor           PostToolUse-hook (Edit/Write/…): noterer at økta endra kode.
//   stopp          Stop-hook: blokkerer éin gong om økta har endra kode etter
//                  siste flytstatus (klar/venter/avbrote). Aldri meir enn éin
//                  gong per stopp (stop_hook_active) — ingen løkker.
//   status <klar|venter|avbrote> [grunn]
//                  CLI for agenten: set flytstatus med tidsstempel.
//   --sjolvtest    Køyrer ein liten test i ein mellombels mappe.
//
// Tilstand i .claude/state/ (git-ignorert). Node, ingen avhengnader, Windows + Unix.
// Feil i hooken skal aldri stoppe arbeidet: alt er pakka i try/catch, exit 0.

import { readFileSync, writeFileSync, mkdirSync, existsSync, mkdtempSync } from "node:fs";
import { join, resolve, isAbsolute } from "node:path";
import { tmpdir } from "node:os";

const ROT = process.env.CLAUDE_PROJECT_DIR || process.cwd();
const STATE = () => join(ROT, ".claude", "state");
const ENDRINGAR = () => join(STATE(), "endringar.json");
const FLYT = () => join(STATE(), "flyt.json");
const GYLDIG_STATUS = ["klar", "venter", "avbrote"];
const VEKE_MS = 7 * 24 * 3600 * 1000;

/** Stiar (relative, små bokstavar) som tel som kodeendring. */
const KODE_PREFIKS = ["src/", "supabase/", "scripts/", "public/", "e2e/", "agent/", "devello-agent/", "montor/"];
const KODE_FILER = [
  "package.json", "next.config.ts", "dockerfile", "tsconfig.json",
];

function lesJson(fil, fallback) {
  try { return existsSync(fil) ? JSON.parse(readFileSync(fil, "utf8")) : fallback; }
  catch { return fallback; }
}
function skrivJson(fil, data) {
  mkdirSync(STATE(), { recursive: true });
  writeFileSync(fil, JSON.stringify(data, null, 2));
}
function lesStdin() {
  try { const r = readFileSync(0, "utf8"); return r ? JSON.parse(r) : {}; }
  catch { return {}; }
}

export function relativSti(fil, rot = ROT) {
  const f = String(fil || "").replace(/\\/g, "/");
  const r = String(rot).replace(/\\/g, "/").replace(/\/+$/, "");
  const abs = isAbsolute(f) || /^[a-z]:\//i.test(f) ? f : resolve(rot, f).replace(/\\/g, "/");
  const lf = abs.toLowerCase(), lr = r.toLowerCase();
  if (lf.startsWith(lr + "/")) return lf.slice(lr.length + 1);
  return null; // utanfor repoet
}

export function erKode(rel) {
  if (!rel) return false;
  if (rel.startsWith(".claude/") || rel.startsWith("docs/") || rel.startsWith("evaluering/resultat/")) return false;
  if (rel.startsWith("tsconfig") && rel.endsWith(".json")) return true;
  return KODE_FILER.includes(rel) || KODE_PREFIKS.some((p) => rel.startsWith(p));
}

function spor(data) {
  const fil = data?.tool_input?.file_path ?? data?.tool_input?.notebook_path;
  const rel = relativSti(fil);
  if (!erKode(rel)) return;
  const sid = String(data?.session_id || "ukjend");
  const alle = lesJson(ENDRINGAR(), {});
  const no = Date.now();
  for (const [k, v] of Object.entries(alle)) if (!v?.siste || no - v.siste > VEKE_MS) delete alle[k];
  const rec = alle[sid] || { siste: 0, filer: [] };
  rec.siste = no;
  if (!rec.filer.includes(rel)) rec.filer = [...rec.filer, rel].slice(-50);
  alle[sid] = rec;
  skrivJson(ENDRINGAR(), alle);
}

export function stoppAvgjerd(data, endringar, flyt) {
  if (data?.stop_hook_active) return null;
  const rec = endringar?.[String(data?.session_id || "ukjend")];
  if (!rec?.siste) return null;
  if (flyt && GYLDIG_STATUS.includes(flyt.status) && Number(flyt.tid) >= rec.siste) return null;
  const filer = rec.filer.slice(-8).join(", ");
  return {
    decision: "block",
    reason:
      `Utviklingsflyt: økta har endra kode (${filer}) som ikkje har gått gjennom /utvikle-flyten etter siste endring. ` +
      `Fullfør flyten frå der du er (kodegranskar → tryggleiksvakt ved behov → utviklingssjef → demotestar → jurist ved behov), ` +
      `og køyr \`node .claude/hooks/utviklingsflyt.mjs status klar "<tittel>"\` ved klarsignal. ` +
      `Må du spørje Sander fyrst: \`status venter "<spørsmål>"\`. Sa Sander «utan flyt»: \`status avbrote "Sander: utan flyt"\`.`,
  };
}

function sessionStart() {
  const ctx =
    "Devello-app: standard utviklingsflyt er PÅ. Alle kodeendringar (ny funksjon, endring, fiks, refaktor) " +
    "går gjennom /utvikle (.claude/skills/utvikle/SKILL.md): utviklar → kodegranskar (loop til GODKJENT) → " +
    "tryggleiksvakt (ved behov) → utviklingssjef → demotestar (test i Devello Demo tkhgyvgkfaxcjcurtgqz) → " +
    "jurist (ved behov) → klarsignal + LEVERING → prod (ufzpqztolqxcaumkipfk) med Sander sitt ja. " +
    "Utvikling og test skjer ALDRI mot prod. Sjekk miljøet med `node scripts/sjekk-miljo.mjs`. " +
    "Les SKILL.md før du rører kode. Unntak: rein Q&A/diagnose, /revisjon, eller når Sander seier «utan flyt».";
  process.stdout.write(JSON.stringify({
    hookSpecificOutput: { hookEventName: "SessionStart", additionalContext: ctx },
  }));
}

function status(args) {
  const [s, ...grunn] = args;
  if (!GYLDIG_STATUS.includes(s)) {
    console.error(`Bruk: status <${GYLDIG_STATUS.join("|")}> "<grunn>"`);
    process.exit(1);
  }
  skrivJson(FLYT(), { status: s, grunn: grunn.join(" ").slice(0, 300), tid: Date.now() });
  console.log(`Flytstatus: ${s}`);
}

function sjolvtest() {
  const d = mkdtempSync(join(tmpdir(), "flyt-"));
  const ok = (namn, v) => { console.log(`${v ? "✓" : "✗"} ${namn}`); if (!v) process.exitCode = 1; };
  ok("src er kode", erKode(relativSti(join(d, "src", "App.tsx"), d)));
  ok("windows-sti", erKode(relativSti("C:\\Repo\\src\\x.ts", "C:\\Repo")));
  ok(".claude er ikkje kode", !erKode(relativSti(join(d, ".claude", "agents", "x.md"), d)));
  ok("docs er ikkje kode", !erKode(relativSti(join(d, "docs", "a.md"), d)));
  ok("utanfor repo", relativSti("/annan/stad/src/x.ts", d) === null);
  const e = { s1: { siste: 1000, filer: ["src/a.ts"] } };
  ok("blokkerer utan status", stoppAvgjerd({ session_id: "s1" }, e, null)?.decision === "block");
  ok("slepp ved klar etter endring", stoppAvgjerd({ session_id: "s1" }, e, { status: "klar", tid: 2000 }) === null);
  ok("blokkerer ved klar før endring", stoppAvgjerd({ session_id: "s1" }, e, { status: "klar", tid: 500 })?.decision === "block");
  ok("slepp ved stop_hook_active", stoppAvgjerd({ session_id: "s1", stop_hook_active: true }, e, null) === null);
  ok("slepp når økta ikkje endra kode", stoppAvgjerd({ session_id: "s2" }, e, null) === null);
}

const [modus, ...rest] = process.argv.slice(2);
try {
  if (modus === "session-start") sessionStart();
  else if (modus === "spor") spor(lesStdin());
  else if (modus === "stopp") {
    const svar = stoppAvgjerd(lesStdin(), lesJson(ENDRINGAR(), {}), lesJson(FLYT(), null));
    if (svar) process.stdout.write(JSON.stringify(svar));
  } else if (modus === "status") status(rest);
  else if (modus === "--sjolvtest") sjolvtest();
} catch (err) {
  if (modus === "status" || modus === "--sjolvtest") throw err;
  // Hook-feil skal aldri stoppe arbeidet.
}
