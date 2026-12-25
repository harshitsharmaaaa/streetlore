try {
  process.loadEnvFile?.(".env.local");
} catch {}
import { getDb } from "../lib/db";
import { locations } from "../lib/schema";
import { ensurePromptsForLocation } from "../lib/prompts";

async function main() {
  const locs = getDb().select().from(locations).all();
  for (const loc of locs) {
    try {
      const prompts = await ensurePromptsForLocation(loc.id);
      console.log(`${loc.name}: ${prompts.length} prompts`);
    } catch (err) {
      console.error(`${loc.name}: FAILED`, err);
    }
  }
  process.exit(0);
}

main();
