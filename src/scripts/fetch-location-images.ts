// Fetches a high-quality photo for each location. Primary source:
// Openverse (CC images, returns width/height metadata — we require
// >=1100px wide). Fallback: Wikipedia page image at 1600px.
// Saves to public/locations/{id}.jpg. Rerunnable; keeps existing
// file if no better image is found.
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";
import { getDb } from "../lib/db";
import { locations } from "../lib/schema";

const OUT = path.join(process.cwd(), "public", "locations");
mkdirSync(OUT, { recursive: true });

const QUERIES: Record<string, string> = {
  "loc-inner-circle": "Connaught Place New Delhi",
  "loc-janpath": "Janpath New Delhi book market",
  "loc-palika": "Palika Bazaar Connaught Place",
  "loc-barakhamba": "Barakhamba Road Delhi",
  "loc-regal": "Regal Cinema Mumbai",
  "loc-national-museum": "National Museum New Delhi",
  "loc-baba-kharak": "Connaught Place Delhi",
  "loc-jantar": "Jantar Mantar Jaipur",
  "loc-chandni-chowk": "Chandni Chowk Delhi",
  "loc-india-gate": "India Gate Delhi",
  "loc-hauz-khas": "Hauz Khas Delhi",
  "loc-hawa-mahal": "Hawa Mahal Jaipur",
  "loc-johari-bazaar": "Johari Bazaar Jaipur",
  "loc-dashashwamedh": "Dashashwamedh Ghat Varanasi",
  "loc-new-market": "New Market Kolkata",
  "loc-howrah-bridge": "Howrah Bridge Kolkata",
  "loc-mylapore": "Mylapore Chennai temple",
  "loc-commercial-street": "Commercial Street Bengaluru",
  "loc-brigade-road": "Brigade Road Bengaluru",
  "loc-charminar": "Charminar Hyderabad",
  "loc-golconda": "Golconda Fort Hyderabad",
  "loc-shaniwar-wada": "Shaniwar Wada Pune",
  "loc-manek-chowk": "Manek Chowk Ahmedabad",
  "loc-sabarmati": "Sabarmati riverfront Ahmedabad",
  "loc-hazratganj": "Hazratganj Lucknow",
  "loc-golden-temple": "Golden Temple Amritsar",
  "loc-assagao": "Assagao Goa village",
  "loc-fort-kochi": "Fort Kochi",
  "loc-dal-lake": "Dal Lake Srinagar",
  "loc-meenakshi": "Meenakshi temple Madurai",
  "loc-chowpatty": "Chowpatty Beach Mumbai",
  "loc-cst": "Chhatrapati Shivaji Terminus Mumbai",
  "loc-dabbawala": "Mumbai dabbawala tiffin",
};

const UA = { "User-Agent": "StreetLore/1.0 (hackathon demo)" };

function dims(file: string): { w: number; h: number } {
  try {
    const out = execSync(`sips -g pixelWidth -g pixelHeight "${file}"`, { encoding: "utf8" });
    const w = parseInt(out.match(/pixelWidth: (\d+)/)?.[1] ?? "0");
    const h = parseInt(out.match(/pixelHeight: (\d+)/)?.[1] ?? "0");
    return { w, h };
  } catch { return { w: 0, h: 0 }; }
}

async function openverse(query: string): Promise<{ url: string; w: number; h: number } | null> {
  const params = new URLSearchParams({
    q: query, license_type: "all", size: "large", page_size: "20", format: "json",
  });
  for (let a = 0; a < 3; a++) {
    try {
      const res = await fetch(`https://api.openverse.org/v1/images/?${params}`, { headers: UA });
      if (res.status === 429 || res.status >= 500) {
        await new Promise((r) => setTimeout(r, 5000 * (a + 1)));
        continue;
      }
      if (!res.ok) return null;
      const j = await res.json();
      const cands = (j.results ?? [])
        .filter((r: any) => r.url && (r.width ?? 0) >= 1100 && (r.height ?? 0) >= 650)
        .sort((a: any, b: any) => (b.width * b.height) - (a.width * a.height));
      return cands[0] ? { url: cands[0].url, w: cands[0].width, h: cands[0].height } : null;
    } catch {
      await new Promise((r) => setTimeout(r, 2000));
    }
  }
  return null;
}

async function wikiThumb(query: string): Promise<string | null> {
  const params = new URLSearchParams({
    action: "query", prop: "pageimages", piprop: "thumbnail",
    pithumbsize: "1600", redirects: "1", format: "json", origin: "*", titles: query,
  });
  for (let a = 0; a < 3; a++) {
    try {
      const res = await fetch(`https://en.wikipedia.org/w/api.php?${params}`, { headers: UA });
      if (res.status === 429 || res.status >= 500) {
        await new Promise((r) => setTimeout(r, 3000 * (a + 1)));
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

async function commonsThumb(query: string): Promise<{ url: string; w: number; h: number } | null> {
  const params = new URLSearchParams({
    action: "query", generator: "search", gsrsearch: query,
    gsrnamespace: "6", gsrlimit: "15", prop: "imageinfo",
    iiprop: "url|size|mime", iiurlwidth: "1600",
    format: "json", origin: "*",
  });
  for (let a = 0; a < 3; a++) {
    try {
      const res = await fetch(`https://commons.wikimedia.org/w/api.php?${params}`, { headers: UA });
      if (res.status === 429 || res.status >= 500) {
        await new Promise((r) => setTimeout(r, 3000 * (a + 1)));
        continue;
      }
      if (!res.ok) return null;
      const j = await res.json();
      const pages = Object.values<any>(j?.query?.pages ?? {});
      const cands = pages
        .map((p: any) => p?.imageinfo?.[0])
        .filter((i: any) => i && i.mime === "image/jpeg" && i.width >= 1400 && i.height >= 900)
        .sort((a: any, b: any) => (b.width * b.height) - (a.width * a.height));
      const best = cands[0];
      if (!best) return null;
      return { url: best.thumburl ?? best.url, w: best.thumbwidth ?? best.width, h: best.thumbheight ?? best.height };
    } catch {
      await new Promise((r) => setTimeout(r, 1500));
    }
  }
  return null;
}

async function download(url: string, file: string): Promise<boolean> {
  try {
    const res = await fetch(url, { headers: UA, redirect: "follow" });
    if (!res.ok) return false;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length < 20000) return false;
    writeFileSync(file, buf);
    return true;
  } catch { return false; }
}

async function main() {
  const db = getDb();
  const all = db.select().from(locations).all();
  let improved = 0, kept = 0;
  const failed: string[] = [];

  for (const loc of all) {
    const file = path.join(OUT, `${loc.id}.jpg`);
    const cur = existsSync(file) ? dims(file) : { w: 0, h: 0 };
    if (cur.w >= 1400) { kept++; continue; }
    const q = QUERIES[loc.id] ?? loc.name;
    let best: { url: string; w: number; h: number } | null = null;

    const ov = await openverse(q);
    if (ov) best = ov;
    if (!best || best.w * best.h <= cur.w * cur.h * 1.5) {
      const cm = await commonsThumb(q);
      if (cm && (!best || cm.w * cm.h > best.w * best.h)) best = cm;
    }
    if (!best || best.w * best.h <= cur.w * cur.h) {
      const w = await wikiThumb(q);
      if (w) {
        // fetch to temp, check dims, compare
        const tmp = file + ".tmp";
        if (await download(w, tmp)) {
          const d = dims(tmp);
          if (d.w * d.h > cur.w * cur.h) {
            const { renameSync } = await import("node:fs");
            renameSync(tmp, file);
            console.log("wiki+", loc.id, `${d.w}x${d.h}`);
            improved++;
            await new Promise((r) => setTimeout(r, 1200));
            continue;
          }
        }
      }
    }
    if (best && best.w * best.h > cur.w * cur.h) {
      if (await download(best.url, file)) {
        console.log("ok", loc.id, `${best.w}x${best.h}`);
        improved++;
      } else failed.push(loc.id);
    } else if (cur.w >= 1000) {
      kept++;
    } else {
      failed.push(loc.id);
    }
    await new Promise((r) => setTimeout(r, 1500));
  }
  console.log(`done: improved=${improved} kept=${kept} failed=${failed.length}`);
  if (failed.length) console.log("failed:", failed.join("; "));
}

main().catch((e) => { console.error(e); process.exit(1); });
