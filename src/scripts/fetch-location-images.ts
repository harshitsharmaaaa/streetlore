// Fetches a representative photo for each location from Wikipedia
// (action API pageimages → Wikimedia Commons thumbnails). Saves to
// public/locations/{id}.jpg. Safe to re-run; skips existing files.
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { getDb } from "../lib/db";
import { locations } from "../lib/schema";

const OUT = path.join(process.cwd(), "public", "locations");
mkdirSync(OUT, { recursive: true });

const QUERIES: Record<string, string> = {
  "loc-inner-circle": "Connaught Place, New Delhi",
  "loc-janpath": "Janpath",
  "loc-baba-kharak": "Baba Kharak Singh Marg",
  "loc-hauz-khas": "Hauz Khas",
  "loc-johari-bazaar": "Johari Bazaar",
  "loc-new-market": "New Market, Kolkata",
  "loc-howrah-bridge": "Howrah Bridge",
  "loc-commercial-street": "Commercial Street, Bengaluru",
  "loc-brigade-road": "Brigade Road, Bengaluru",
  "loc-charminar": "Charminar",
  "loc-golconda": "Golconda Fort",
  "loc-shaniwar-wada": "Shaniwar Wada",
  "loc-manek-chowk": "Manek Chowk, Ahmedabad",
  "loc-sabarmati": "Sabarmati Riverfront",
  "loc-hazratganj": "Hazratganj",
  "loc-golden-temple": "Harmandir Sahib",
  "loc-assagao": "Assagao, Goa",
  "loc-fort-kochi": "Fort Kochi",
  "loc-dal-lake": "Dal Lake",
  "loc-chowpatty": "Chowpatty Beach",
  "loc-cst": "Chhatrapati Shivaji Terminus",
  "loc-dabbawala": "Dabbawala",
};

const UA = { "User-Agent": "StreetLore/1.0 (hackathon demo)" };
const API = "https://en.wikipedia.org/w/api.php";

async function thumbFor(title: string): Promise<string | null> {
  const params = new URLSearchParams({
    action: "query",
    prop: "pageimages",
    piprop: "thumbnail",
    pithumbsize: "900",
    redirects: "1",
    format: "json",
    origin: "*",
    titles: title,
  });
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const res = await fetch(`${API}?${params}`, { headers: UA });
      if (res.status === 429 || res.status >= 500) {
        await new Promise((r) => setTimeout(r, 2000 * (attempt + 1)));
        continue;
      }
      if (!res.ok) return null;
      const j = await res.json();
      const pages = Object.values<any>(j?.query?.pages ?? {});
      return pages.find((p) => p?.thumbnail?.source)?.thumbnail?.source ?? null;
    } catch {
      await new Promise((r) => setTimeout(r, 1500));
    }
  }
  return null;
}

// Extra fallback queries for places whose primary title has no image.
const FALLBACKS: Record<string, string[]> = {
  "loc-inner-circle": ["Connaught Place"],
  "loc-janpath": ["Central Park, Connaught Place"],
  "loc-baba-kharak": ["Connaught Place"],
  "loc-hauz-khas": ["Hauz Khas Complex"],
  "loc-johari-bazaar": ["Johari Bazaar, Jaipur", "Johari Bazaar", "Hawa Mahal"],
  "loc-new-market": ["New Market"],
  "loc-howrah-bridge": ["Howrah Bridge"],
  "loc-commercial-street": ["Commercial Street", "MG Road, Bengaluru"],
  "loc-brigade-road": ["Brigade Road"],
  "loc-charminar": ["Charminar"],
  "loc-golconda": ["Golconda Fort"],
  "loc-shaniwar-wada": ["Shaniwar Wada"],
  "loc-manek-chowk": ["Manek Chowk", "Old City, Ahmedabad"],
  "loc-sabarmati": ["Sabarmati River"],
  "loc-hazratganj": ["Hazratganj"],
  "loc-golden-temple": ["Harmandir Sahib"],
  "loc-assagao": ["Assagao", "Chapora Fort"],
  "loc-fort-kochi": ["Fort Kochi"],
  "loc-dal-lake": ["Dal Lake"],
  "loc-chowpatty": ["Chowpatty Beach"],
  "loc-cst": ["Chhatrapati Shivaji Terminus"],
  "loc-dabbawala": ["Dabbawala"],
};

async function main() {
  const db = getDb();
  const all = db.select().from(locations).all();
  const todo = all.filter((l) => !existsSync(path.join(OUT, `${l.id}.jpg`)));
  const failed: string[] = [];
  let ok = all.length - todo.length;

  for (const loc of todo) {
    const file = path.join(OUT, `${loc.id}.jpg`);
    const queries = [QUERIES[loc.id] ?? loc.name, ...(FALLBACKS[loc.id] ?? [])];
    let saved = false;
    for (const q of queries) {
      const url = await thumbFor(q);
      if (!url) continue;
      try {
        const res = await fetch(url, { headers: UA });
        if (!res.ok) continue;
        const buf = Buffer.from(await res.arrayBuffer());
        if (buf.length < 8000) continue;
        writeFileSync(file, buf);
        ok++;
        saved = true;
        console.log("ok", loc.id, "<-", q);
        break;
      } catch {}
      await new Promise((r) => setTimeout(r, 800));
    }
    if (!saved) failed.push(`${loc.id} (${queries[0]})`);
    await new Promise((r) => setTimeout(r, 1200));
  }
  console.log(`done: ${ok}/${all.length}`);
  if (failed.length) console.log("failed:", failed.join("; "));
}

main().catch((e) => { console.error(e); process.exit(1); });
