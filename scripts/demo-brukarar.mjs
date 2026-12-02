#!/usr/bin/env node
// scripts/demo-brukarar.mjs — lagar testbrukarane i Devello Demo og legg innlogginga i .env.local.
//
// Køyr etter supabase/seed-demo.sql. Idempotent: brukarar som finst blir ikkje endra,
// og TEST_*-linjer som finst i .env.local blir ikkje overskrivne.
// Nektar å køyre mot anna enn Devello Demo.
//
//   node scripts/demo-brukarar.mjs

import { readFileSync, appendFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

const DEMO = "tkhgyvgkfaxcjcurtgqz";
const SELSKAP = "d0000000-0000-0000-0000-000000000001";
const BRUKARAR = [
  { email: "kontor@demo-elektro.test", namn: "Kari Kontor (demo)", rolle: "admin", e: "TEST_EMAIL", p: "TEST_PASSWORD" },
  { email: "montor@demo-elektro.test", namn: "Mons Montør (demo)", rolle: "standard", e: "TEST_EMAIL_2", p: "TEST_PASSWORD_2" },
];

const tekst = readFileSync(".env.local", "utf8").replace(/^﻿/, "");
const env = Object.fromEntries(tekst.split(/\r?\n/).map((l) => l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)).filter(Boolean).map((m) => [m[1], m[2]]));
const url = env.NEXT_PUBLIC_SUPABASE_URL || "";
if (!url.includes(DEMO)) {
  console.error(`Nektar: .env.local peikar ikkje på Devello Demo (${DEMO}).`);
  process.exit(1);
}
const db = createClient(url, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });

const { data: selskap, error: sErr } = await db.from("companies").select("id").eq("id", SELSKAP).maybeSingle();
if (sErr || !selskap) {
  console.error("Demo Elektro AS finst ikkje. Køyr fyrst: npx supabase db query --linked -f supabase/seed-demo.sql");
  process.exit(1);
}

const { data: liste, error: lErr } = await db.auth.admin.listUsers({ perPage: 200 });
if (lErr) throw lErr;
const nye = [];
for (const b of BRUKARAR) {
  let brukar = liste.users.find((u) => u.email === b.email);
  if (!brukar) {
    const passord = randomBytes(15).toString("base64url");
    const { data, error } = await db.auth.admin.createUser({ email: b.email, password: passord, email_confirm: true });
    if (error) throw error;
    brukar = data.user;
    if (!env[b.e]) nye.push(`${b.e}=${b.email}`, `${b.p}=${passord}`);
    console.log(`Laga ${b.email}`);
  } else {
    console.log(`Finst: ${b.email}`);
  }
  const { error } = await db.from("users").upsert({ id: brukar.id, company_id: SELSKAP, email: b.email, full_name: b.namn, role: b.rolle });
  if (error) throw error;
}
if (nye.length) {
  appendFileSync(".env.local", `\r\n# --- Demo-brukarar (Demo Elektro AS) — laga av scripts/demo-brukarar.mjs ---\r\n${nye.join("\r\n")}\r\n`);
  console.log("Innlogginga er lagt i .env.local (TEST_EMAIL/TEST_PASSWORD).");
}
