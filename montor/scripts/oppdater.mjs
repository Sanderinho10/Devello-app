#!/usr/bin/env node
/**
 * Send en oppdatering over lufta (EAS Update) til montørappen.
 *
 *   npm run oppdater:preview   → bare preview-bygg (Noah og Sander)
 *   npm run oppdater:prod      → alle pilot- og Play-bygg (Roger og alle kunder)
 *
 * Vakter: arbeidstreet må være rent (bare committet kode sendes), og
 * production bare fra prod-branchen. Verdier fra montor/.env tas ikke med
 * (EXPO_NO_DOTENV), bare EAS-miljøet. Commit-SHA blir meldingen, så det går
 * an å se hva som ligger på telefonene.
 *
 * production er en prod-endring: krever Sanders «ja, prod». Agenter kjører
 * den aldri selv. Oppskrift: docs/play-bygg.md.
 */
import { execFileSync, spawnSync } from "node:child_process";

const PROD_BRANCH = "claude/tilbudsagent-produktbyggspec-v2-xj6tvj";
const EAS_CLI = "eas-cli@28"; // fast hovedversjon, ikke @latest

const kanal = process.argv[2];
if (kanal !== "preview" && kanal !== "production") {
  console.error("Bruk: node scripts/oppdater.mjs preview|production");
  process.exit(1);
}

const git = (...a) => execFileSync("git", a, { encoding: "utf8" }).trim();

if (git("status", "--porcelain")) {
  console.error("Stopp: arbeidstreet har endringer som ikke er committet. Commit eller stash først.");
  process.exit(1);
}
const branch = git("rev-parse", "--abbrev-ref", "HEAD");
if (kanal === "production" && branch !== PROD_BRANCH) {
  console.error(`Stopp: production sendes bare fra ${PROD_BRANCH} (du står på ${branch}).`);
  process.exit(1);
}
if (kanal === "production") {
  git("fetch", "origin", PROD_BRANCH);
  if (git("rev-parse", "HEAD") !== git("rev-parse", "FETCH_HEAD")) {
    console.error(`Stopp: lokal ${PROD_BRANCH} er ikke lik origin. Pull eller push først.`);
    process.exit(1);
  }
}
const sha = git("rev-parse", "--short", "HEAD");

const npx = process.platform === "win32" ? "npx.cmd" : "npx";
const r = spawnSync(
  npx,
  [EAS_CLI, "update", "--channel", kanal, "--environment", kanal, "--platform", "android", "--message", `${branch}@${sha}`],
  {
    stdio: "inherit",
    env: { ...process.env, EXPO_NO_DOTENV: "1", EXPO_PUBLIC_API_URL: "https://app.devello.no" },
    shell: process.platform === "win32", // npx.cmd krever shell på Windows; argumentene har ingen mellomrom
  },
);
if (r.error) {
  console.error(r.error.message);
  process.exit(1);
}
process.exit(r.status ?? 1);
