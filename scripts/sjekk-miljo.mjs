#!/usr/bin/env node
// scripts/sjekk-miljo.mjs — viser kva miljø .env.local peikar på, UTAN å vise hemmelegheiter.
//
// Agentane får ikkje lese .env-filene (vern-hooken). Dette skriptet er vegen deira
// til å vite om dei jobbar mot Devello Demo eller prod.
//
//   node scripts/sjekk-miljo.mjs        → skriv miljøet, exit 1 om Supabase peikar på prod

import { readFileSync, existsSync } from "node:fs";

const DEMO = "tkhgyvgkfaxcjcurtgqz";
const PROD = "ufzpqztolqxcaumkipfk";

const fil = existsSync(".env.local") ? ".env.local" : existsSync(".env") ? ".env" : null;
if (!fil) {
  console.log("Fann ingen .env.local. Sjå docs/demomiljo.md.");
  process.exit(1);
}
const env = Object.fromEntries(
  readFileSync(fil, "utf8").replace(/^﻿/, "").split(/\r?\n/)
    .map((l) => l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)).filter(Boolean)
    .map((m) => [m[1], m[2].replace(/^["']|["']$/g, "")]),
);
const satt = (k) => Boolean(env[k] && !/LIM_INN|<.*>/.test(env[k]));
const url = env.NEXT_PUBLIC_SUPABASE_URL || "";
const ref = (url.match(/https:\/\/([a-z0-9]{20})\.supabase\.co/) || [])[1] || "";
const supa = ref === DEMO ? "Devello Demo ✓" : ref === PROD ? "PROD ✗ — STOPP, utvikling skal aldri gå mot prod" : ref ? `ukjent prosjekt (${ref}) ✗` : "ikkje sett ✗";

const linjer = [
  ["Fil", fil],
  ["Supabase", `${supa}${ref ? ` (${ref})` : ""}`],
  ["Service role-nøkkel", satt("SUPABASE_SERVICE_ROLE_KEY") ? "sett" : "manglar"],
  ["Claude API-nøkkel", satt("ANTHROPIC_API_KEY") ? "sett" : "manglar"],
  ["POGO prod-nøklar", satt("POGO_APPLICATION_KEY") || satt("POGO_SUBSCRIPTION_KEY") ? "SETT ✗ — skal vere tomme lokalt" : "tomme ✓"],
  ["POGO demo-nøklar", satt("POGO_DEMO_APPLICATION_KEY") ? "sett" : "ikkje sett (POGO kan ikkje testast)"],
  ["Boligmappa", satt("BOLIGMAPPA_CLIENT_ID") ? `sett, miljø ${env.BOLIGMAPPA_ENV || "production ✗"}` : "ikkje sett"],
  ["Microsoft 365", satt("MS_CLIENT_ID") ? "sett" : "ikkje sett (Outlook kan ikkje testast)"],
  ["Resend (e-post ut)", satt("RESEND_API_KEY") ? "SETT — sjekk at det berre går til testadresser" : "ikkje sett ✓"],
  ["Testbrukarar", satt("TEST_EMAIL") && satt("TEST_PASSWORD") ? `${env.TEST_EMAIL}${satt("TEST_EMAIL_2") ? ` + ${env.TEST_EMAIL_2}` : ""}` : "manglar — køyr node scripts/demo-brukarar.mjs"],
];
for (const [k, v] of linjer) console.log(`${k.padEnd(22)} ${v}`);
process.exit(ref === DEMO ? 0 : 1);
