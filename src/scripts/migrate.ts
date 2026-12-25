try {
  process.loadEnvFile?.(".env.local");
} catch {
  // env may already be loaded
}
import { getDb } from "../lib/db";

getDb();
console.log("database ready:", process.env.DATABASE_PATH ?? "data/streetlore.db");
