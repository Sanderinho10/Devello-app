#!/usr/bin/env node
/**
 * Liksom-server for montørappen: Supabase Auth og API-et fra docs/api.md i
 * én prosess, med data i minnet. Til forhåndsvisning og testing uten
 * nettappen:
 *
 *   node dev/liksom-server.mjs            (port 4010)
 *   EXPO_PUBLIC_SUPABASE_URL=http://localhost:4010 \
 *   EXPO_PUBLIC_SUPABASE_ANON_KEY=liksom \
 *   EXPO_PUBLIC_API_URL=http://localhost:4010 npx expo start --web
 *
 * Alle e-poster slipper inn; passordet «feil» gir feil passord, og e-posten
 * utenmodul@… gir et selskap uten ordre-modul. POST /__liksom {feil, forsinking}
 * får skrive-kallene til å svare med en feilkode eller tregt.
 */
import { createServer } from "node:http";
import { lagLiksom } from "../lib/demo/liksom.mjs";

// Selve data og logikk ligger i lib/demo/liksom.mjs, som demoversjonen på
// nett også bruker. Her er bare HTTP-skallet rundt.
const PORT = Number(process.env.PORT ?? 4010);
const { behandle, modus } = lagLiksom({ bildeUrl: `http://localhost:${PORT}/__bilde.svg` });

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "*",
  "Access-Control-Allow-Methods": "GET,POST,PATCH,DELETE,OPTIONS",
};

function les(req) {
  return new Promise((resolve) => {
    const deler = [];
    req.on("data", (d) => deler.push(d));
    req.on("end", () => resolve(Buffer.concat(deler)));
  });
}

/** Multipart: plukk tekstfeltene ut med en enkel regex — nok for en liksom-server. */
function multipartFelt(kropp) {
  const tekst = kropp.toString("latin1");
  const felt = (navn) => new RegExp(`name="${navn}"\\r\\n\\r\\n([^\\r]*)`).exec(tekst)?.[1] ?? null;
  return { title: felt("title"), note_id: felt("note_id"), client_id: felt("client_id") };
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  const m = req.method;
  if (m === "OPTIONS") {
    res.writeHead(204, CORS);
    return res.end();
  }
  const kropp = await les(req);
  const type = req.headers["content-type"] ?? "";
  let body = {};
  try {
    if (type.includes("multipart/form-data")) body = multipartFelt(kropp);
    else if (kropp.length && type.includes("json")) body = JSON.parse(kropp.toString());
  } catch {
    body = {};
  }
  const skriving = m !== "GET" && url.pathname.startsWith("/api/");
  if (modus.forsinking) await new Promise((r) => setTimeout(r, modus.forsinking));
  console.log(m, url.pathname + url.search, skriving && modus.feil ? `→ ${modus.feil} (liksom-feil)` : "");

  const svar = behandle({ method: m, url, authorization: req.headers.authorization ?? null, body });
  if (svar.tekst !== undefined) {
    res.writeHead(svar.status, { "Content-Type": svar.type, ...CORS });
    return res.end(svar.tekst);
  }
  res.writeHead(svar.status, { "Content-Type": "application/json; charset=utf-8", ...CORS });
  res.end(JSON.stringify(svar.json));
});

server.listen(PORT, () => console.log(`Liksom-server på http://localhost:${PORT}`));
